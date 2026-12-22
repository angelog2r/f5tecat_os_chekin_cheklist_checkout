"use strict";
// A trava usa o deployment efetivo do Pages, seu status e os jobs build/deploy
// concluídos. O workflow geral pode ficar vermelho por qa-live depois que Pages
// já publicou; nesse caso, validar os jobs de publicação é essencial para
// preservar como baseline o artefato que de fato está ao vivo, sem apagá-lo.
const { execFileSync } = require("node:child_process");
const baseline = require("./producao-base.json");
const REPO = "angelog2r/f5tecat_os_chekin_cheklist_checkout";
const DEPLOYMENT = 8747544872;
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
  if (
    !Array.isArray(atuais) ||
    atuais.length !== 1 ||
    atuais[0]?.id !== DEPLOYMENT ||
    atuais[0]?.sha !== baseline.commit ||
    atuais[0]?.environment !== "github-pages" ||
    !Array.isArray(estados) ||
    estados[0]?.state !== "success" ||
    estados[0]?.environment_url !== URL ||
    run?.id !== baseline.run ||
    run?.head_sha !== baseline.commit ||
    run?.event !== "workflow_dispatch" ||
    run?.status !== "completed" ||
    !["success", "failure"].includes(run?.conclusion) ||
    !conclusaoPublicacao("build") ||
    !conclusaoPublicacao("deploy") ||
    !execucaoConsistente
  )
    throw new Error(
      "Produção atual divergente: interrompa e revise deployment, status, jobs e baseline antes de publicar.",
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
