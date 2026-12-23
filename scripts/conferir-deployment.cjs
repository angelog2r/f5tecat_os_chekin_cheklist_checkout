"use strict";
// A trava valida o deployment efetivo do GitHub Pages, seu status vinculado ao
// workflow publicador oficial (.github/workflows/deploy.yml), os jobs concluídos
// e a linhagem Git (âncora verificada -> deployment vivo -> main). O workflow
// geral pode ficar vermelho por qa-live depois que o Pages já publicou; nesse
// caso, validar build/deploy e a consistência de qa-live preserva o artefato
// que de fato está ao vivo sem enfraquecer a trava.
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const ANCORA = require("./producao-base.json");
const REPO = "angelog2r/f5tecat_os_chekin_cheklist_checkout";
const DEPLOYMENT = ANCORA.deployment;
const WORKFLOW_PATH = ".github/workflows/deploy.yml";
const URL = "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/";
const LOG_URL_RE = new RegExp(
  `^https://github\\.com/${REPO.replace("/", "\\/")}/actions/runs/(\\d+)/job/(\\d+)$`,
);
const SHA_RE = /^[a-f0-9]{40}$/;

function extrairExecucaoDoStatus(logUrl) {
  if (typeof logUrl !== "string") return null;
  const match = LOG_URL_RE.exec(logUrl);
  if (!match) return null;
  const runId = Number(match[1]);
  const jobId = Number(match[2]);
  if (
    !Number.isSafeInteger(runId) ||
    runId <= 0 ||
    !Number.isSafeInteger(jobId) ||
    jobId <= 0
  )
    return null;
  return { runId, jobId };
}

function validarAncestralidade(comparacao) {
  return Boolean(
    comparacao &&
    ((comparacao.status === "identical" &&
      comparacao.ahead_by === 0 &&
      comparacao.behind_by === 0) ||
      (comparacao.status === "ahead" &&
        comparacao.ahead_by > 0 &&
        comparacao.behind_by === 0)),
  );
}

function validarAncora(ancora) {
  if (
    !ancora ||
    !SHA_RE.test(ancora.commit) ||
    !Number.isSafeInteger(ancora.run) ||
    ancora.run <= 0 ||
    !Number.isSafeInteger(ancora.deployment) ||
    ancora.deployment <= 0 ||
    !Number.isSafeInteger(ancora.artefato) ||
    ancora.artefato <= 0 ||
    !/^[a-f0-9]{64}$/.test(ancora.digest)
  )
    throw new Error("Âncora de produção inválida em producao-base.json.");
}

function validarDeployment(
  atuais,
  estados,
  run,
  jobs,
  { baseline = ANCORA, mainSha, compareAncora, compareMain, esperado } = {},
) {
  validarAncora(baseline);
  const execucoes = jobs?.jobs;
  const buscarJob = (nome) =>
    Array.isArray(execucoes)
      ? execucoes.find((job) => job.name === nome)
      : null;
  const conclusaoPublicacao = (nome) => {
    const job = buscarJob(nome);
    return Boolean(
      job && job.status === "completed" && job.conclusion === "success",
    );
  };
  const jobDeploy = buscarJob("deploy");
  const qa = buscarJob("qa-live");
  const execucaoConsistente =
    Array.isArray(execucoes) &&
    execucoes.every(
      (job) =>
        job.status === "completed" &&
        (job.name === "qa-live"
          ? ["success", "failure"].includes(job.conclusion)
          : job.conclusion === "success"),
    ) &&
    ((run?.conclusion === "success" && qa?.conclusion === "success") ||
      (run?.conclusion === "failure" && qa?.conclusion === "failure"));

  // Coleta todas as divergências (esperado x atual) para o diagnóstico, sem
  // enfraquecer nenhuma condição de trava. Dados mostrados são metadados
  // operacionais públicos: ids, sha, status, url do ambiente — sem segredo
  // nem dado de cliente.
  const divergencias = [];
  const umDeployment =
    Array.isArray(atuais) && atuais.length === 1 ? atuais[0] : null;
  if (!Array.isArray(atuais) || atuais.length !== 1)
    divergencias.push({
      condição: "deployments",
      esperado: "exatamente 1 deployment github-pages",
      atual: Array.isArray(atuais)
        ? `${atuais.length} encontrado(s)`
        : "ausente",
    });
  else {
    if (
      !Number.isSafeInteger(umDeployment.id) ||
      umDeployment.id < baseline.deployment
    )
      divergencias.push({
        condição: "deployment.id",
        esperado: `>= ${baseline.deployment}`,
        atual: String(umDeployment.id),
      });
    if (
      umDeployment.id === baseline.deployment &&
      umDeployment.sha !== baseline.commit
    )
      divergencias.push({
        condição: "deployment.sha (âncora)",
        esperado: baseline.commit,
        atual: umDeployment.sha,
      });
    if (esperado && umDeployment.id !== esperado.deployment)
      divergencias.push({
        condição: "deployment.id (esperado)",
        esperado: String(esperado.deployment),
        atual: String(umDeployment.id),
      });
    if (esperado && umDeployment.sha !== esperado.commit)
      divergencias.push({
        condição: "deployment.sha (esperado)",
        esperado: esperado.commit,
        atual: umDeployment.sha,
      });
    if (!SHA_RE.test(umDeployment.sha || ""))
      divergencias.push({
        condição: "deployment.sha",
        esperado: "SHA Git de 40 caracteres hexadecimais",
        atual: String(umDeployment.sha),
      });
    if (umDeployment.environment !== "github-pages")
      divergencias.push({
        condição: "deployment.environment",
        esperado: "github-pages",
        atual: umDeployment.environment,
      });
    if (umDeployment.ref !== "main")
      divergencias.push({
        condição: "deployment.ref",
        esperado: "main",
        atual: umDeployment.ref,
      });
    if (umDeployment.task !== "deploy")
      divergencias.push({
        condição: "deployment.task",
        esperado: "deploy",
        atual: umDeployment.task,
      });
  }

  let execucaoStatus = null;
  if (!Array.isArray(estados) || !estados[0])
    divergencias.push({
      condição: "statuses",
      esperado: "ao menos 1 status",
      atual: "ausente",
    });
  else {
    if (estados[0].state !== "success")
      divergencias.push({
        condição: "status.state",
        esperado: "success",
        atual: estados[0].state,
      });
    if (estados[0].environment_url !== URL)
      divergencias.push({
        condição: "status.environment_url",
        esperado: URL,
        atual: estados[0].environment_url,
      });
    execucaoStatus = extrairExecucaoDoStatus(estados[0].log_url);
    if (!execucaoStatus)
      divergencias.push({
        condição: "status.log_url",
        esperado: `https://github.com/${REPO}/actions/runs/<id>/job/<id>`,
        atual: String(estados[0].log_url || ""),
      });
  }

  if (!Number.isSafeInteger(run?.id) || run.id < baseline.run)
    divergencias.push({
      condição: "run.id",
      esperado: `>= ${baseline.run}`,
      atual: String(run?.id),
    });
  if (umDeployment?.id === baseline.deployment && run?.id !== baseline.run)
    divergencias.push({
      condição: "run.id (âncora)",
      esperado: String(baseline.run),
      atual: String(run?.id),
    });
  if (execucaoStatus && run?.id !== execucaoStatus.runId)
    divergencias.push({
      condição: "run.id (status.log_url)",
      esperado: String(execucaoStatus.runId),
      atual: String(run?.id),
    });
  if (esperado && run?.id !== esperado.run)
    divergencias.push({
      condição: "run.id (esperado)",
      esperado: String(esperado.run),
      atual: String(run?.id),
    });
  if (run?.path !== WORKFLOW_PATH)
    divergencias.push({
      condição: "run.path",
      esperado: WORKFLOW_PATH,
      atual: String(run?.path),
    });
  if (run?.head_branch !== "main")
    divergencias.push({
      condição: "run.head_branch",
      esperado: "main",
      atual: String(run?.head_branch),
    });
  if (umDeployment && run?.head_sha !== umDeployment.sha)
    divergencias.push({
      condição: "run.head_sha",
      esperado: umDeployment.sha,
      atual: run?.head_sha,
    });
  if (run?.repository?.full_name !== REPO)
    divergencias.push({
      condição: "run.repository",
      esperado: REPO,
      atual: String(run?.repository?.full_name),
    });
  if (run?.head_repository?.full_name !== REPO)
    divergencias.push({
      condição: "run.head_repository",
      esperado: REPO,
      atual: String(run?.head_repository?.full_name),
    });
  if (run?.event !== "workflow_dispatch")
    divergencias.push({
      condição: "run.event",
      esperado: "workflow_dispatch",
      atual: run?.event,
    });
  if (run?.status !== "completed")
    divergencias.push({
      condição: "run.status",
      esperado: "completed",
      atual: run?.status,
    });
  if (!["success", "failure"].includes(run?.conclusion))
    divergencias.push({
      condição: "run.conclusion",
      esperado: "success|failure",
      atual: run?.conclusion,
    });
  if (!conclusaoPublicacao("build"))
    divergencias.push({
      condição: "jobs.build",
      esperado: "completed/success",
      atual: "ausente ou divergente",
    });
  if (!conclusaoPublicacao("deploy"))
    divergencias.push({
      condição: "jobs.deploy",
      esperado: "completed/success",
      atual: "ausente ou divergente",
    });
  else if (execucaoStatus && jobDeploy.id !== execucaoStatus.jobId)
    divergencias.push({
      condição: "jobs.deploy.id",
      esperado: String(execucaoStatus.jobId),
      atual: String(jobDeploy.id),
    });
  if (!execucaoConsistente)
    divergencias.push({
      condição: "jobs.consistência",
      esperado: "jobs concluídos e run/qa-live consistentes",
      atual: "inconsistente",
    });

  if (!SHA_RE.test(mainSha || ""))
    divergencias.push({
      condição: "main.sha",
      esperado: "SHA Git de 40 caracteres hexadecimais",
      atual: String(mainSha),
    });
  if (!validarAncestralidade(compareAncora))
    divergencias.push({
      condição: "linhagem.ancora->deployment",
      esperado: `identical ou ahead (behind_by=0) desde ${baseline.commit}`,
      atual: compareAncora
        ? `${compareAncora.status} (ahead=${compareAncora.ahead_by}, behind=${compareAncora.behind_by})`
        : "ausente",
    });
  else if (
    umDeployment?.sha === baseline.commit &&
    compareAncora.status !== "identical"
  )
    divergencias.push({
      condição: "linhagem.ancora->deployment",
      esperado: "identical",
      atual: compareAncora.status,
    });
  if (!validarAncestralidade(compareMain))
    divergencias.push({
      condição: "linhagem.deployment->main",
      esperado: "identical ou ahead (behind_by=0) até main",
      atual: compareMain
        ? `${compareMain.status} (ahead=${compareMain.ahead_by}, behind=${compareMain.behind_by})`
        : "ausente",
    });

  if (divergencias.length > 0)
    throw new Error(
      "Produção atual divergente: interrompa e revise deployment, status, jobs e baseline antes de publicar.\n" +
        divergencias
          .map(
            (d) =>
              `  - ${d.condição}: esperado ${d.esperado}, atual ${d.atual}`,
          )
          .join("\n"),
    );

  return {
    deployment: umDeployment.id,
    sha: umDeployment.sha,
    run: run.id,
    deployJob: jobDeploy.id,
    build: "success",
    deploy: "success",
    state: "success",
  };
}

function lerEsperado(arquivoEsperado) {
  if (!arquivoEsperado) return undefined;
  const dados = JSON.parse(fs.readFileSync(arquivoEsperado, "utf8"));
  if (
    !dados ||
    !SHA_RE.test(dados.commit || "") ||
    !Number.isSafeInteger(dados.run) ||
    !Number.isSafeInteger(dados.deployment)
  )
    throw new Error("Baseline temporário esperado inválido.");
  return dados;
}

function conferir({ esperado } = {}) {
  validarAncora(ANCORA);
  const ler = (endpoint) =>
    JSON.parse(
      execFileSync("gh", ["api", `repos/${REPO}/${endpoint}`], {
        encoding: "utf8",
      }),
    );
  const atuais = ler("deployments?environment=github-pages&per_page=1");
  const umDeployment =
    Array.isArray(atuais) && atuais.length === 1 ? atuais[0] : null;
  if (!umDeployment || !Number.isSafeInteger(umDeployment.id))
    throw new Error(
      "Produção atual divergente: interrompa e revise deployment, status, jobs e baseline antes de publicar.\n" +
        "  - deployments: esperado exatamente 1 deployment github-pages com id válido, atual ausente ou inválido",
    );
  const estados = ler(`deployments/${umDeployment.id}/statuses`);
  const execucaoStatus = extrairExecucaoDoStatus(estados?.[0]?.log_url);
  if (!execucaoStatus)
    throw new Error(
      "Produção atual divergente: interrompa e revise deployment, status, jobs e baseline antes de publicar.\n" +
        `  - status.log_url: esperado https://github.com/${REPO}/actions/runs/<id>/job/<id>, atual ${estados?.[0]?.log_url || ""}`,
    );
  const run = ler(`actions/runs/${execucaoStatus.runId}`);
  const jobs = ler(`actions/runs/${execucaoStatus.runId}/jobs?per_page=100`);
  const main = ler("branches/main");
  const mainSha = main?.commit?.sha;
  const compareAncora = SHA_RE.test(umDeployment.sha || "")
    ? ler(`compare/${ANCORA.commit}...${umDeployment.sha}`)
    : null;
  const compareMain =
    SHA_RE.test(umDeployment.sha || "") && SHA_RE.test(mainSha || "")
      ? ler(`compare/${umDeployment.sha}...${mainSha}`)
      : null;
  return validarDeployment(atuais, estados, run, jobs, {
    baseline: ANCORA,
    mainSha,
    compareAncora,
    compareMain,
    esperado,
  });
}

if (require.main === module) {
  try {
    const esperado = lerEsperado(process.argv[2]);
    console.log(conferir({ esperado }));
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 1;
  }
}

module.exports = {
  validarDeployment,
  validarAncestralidade,
  extrairExecucaoDoStatus,
  conferir,
  DEPLOYMENT,
};
