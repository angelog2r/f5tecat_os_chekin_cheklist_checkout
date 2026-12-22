"use strict";
// A trava usa o deployment efetivo do Pages, seu status e os jobs build/deploy
// concluídos. O workflow geral pode ficar vermelho por qa-live depois que Pages
// já publicou; nesse caso, validar os jobs de publicação é essencial para
// preservar como baseline o artefato que de fato está ao vivo, sem apagá-lo.
const { execFileSync } = require("node:child_process");
const baseline = require("./producao-base.json");
const REPO = "angelog2r/f5tecat_os_chekin_cheklist_checkout";
const DEPLOYMENT = 8758928917;
const URL = "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/";
function validarDeployment(atuais, estados, run, jobs) {
  const execucoes = jobs?.jobs;
  const conclusaoPublicacao = (nome) =>
    Array.isArray(execucoes) &&
    execucoes.some(
      (job) =>
        job.name === nome &&
        job.status === "completed" &&
        job.conclusion === "success",
    );
  const qa = Array.isArray(execucoes)
    ? execucoes.find((job) => job.name === "qa-live")
    : null;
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
    if (umDeployment.id !== DEPLOYMENT)
      divergencias.push({
        condição: "deployment.id",
        esperado: String(DEPLOYMENT),
        atual: String(umDeployment.id),
      });
    if (umDeployment.sha !== baseline.commit)
      divergencias.push({
        condição: "deployment.sha",
        esperado: baseline.commit,
        atual: umDeployment.sha,
      });
    if (umDeployment.environment !== "github-pages")
      divergencias.push({
        condição: "deployment.environment",
        esperado: "github-pages",
        atual: umDeployment.environment,
      });
  }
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
  }
  if (run?.id !== baseline.run)
    divergencias.push({
      condição: "run.id",
      esperado: String(baseline.run),
      atual: String(run?.id),
    });
  if (run?.head_sha !== baseline.commit)
    divergencias.push({
      condição: "run.head_sha",
      esperado: baseline.commit,
      atual: run?.head_sha,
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
  if (!execucaoConsistente)
    divergencias.push({
      condição: "jobs.consistência",
      esperado: "jobs concluídos e run/qa-live consistentes",
      atual: "inconsistente",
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
}
function conferir() {
  const ler = (endpoint) =>
    JSON.parse(
      execFileSync("gh", ["api", `repos/${REPO}/${endpoint}`], {
        encoding: "utf8",
      }),
    );
  const atuais = ler("deployments?environment=github-pages&per_page=1");
  const estados = ler(`deployments/${DEPLOYMENT}/statuses`);
  const run = ler(`actions/runs/${baseline.run}`);
  const jobs = ler(`actions/runs/${baseline.run}/jobs?per_page=100`);
  validarDeployment(atuais, estados, run, jobs);
  return {
    deployment: DEPLOYMENT,
    sha: baseline.commit,
    run: baseline.run,
    build: "success",
    deploy: "success",
    state: "success",
  };
}
if (require.main === module) {
  try {
    console.log(conferir());
  } catch (erro) {
    console.error(erro.message);
    process.exitCode = 1;
  }
}
module.exports = { validarDeployment, conferir, DEPLOYMENT };
