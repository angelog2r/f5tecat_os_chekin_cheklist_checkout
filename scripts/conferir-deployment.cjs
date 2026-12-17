"use strict";
// A trava usa o deployment efetivo do Pages e seu status, sem afrouxar o
// baseline fixado da produção 1.29.1 (renovar baseline + artefato + deployment
// após cada publicação, antes da seguinte).
const { execFileSync } = require("node:child_process");
const baseline = require("./producao-base.json");
const REPO = "angelog2r/f5tecat_os_chekin_cheklist_checkout";
const DEPLOYMENT = 8622173769;
const URL = "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/";
function validarDeployment(atuais, estados, run) {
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
    run?.status !== "completed" ||
    run?.conclusion !== "success"
  )
    throw new Error(
      "Produção atual divergente: interrompa e revise deployment, status e baseline antes de publicar.",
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
  validarDeployment(atuais, estados, run);
  return {
    deployment: DEPLOYMENT,
    sha: baseline.commit,
    run: baseline.run,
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
