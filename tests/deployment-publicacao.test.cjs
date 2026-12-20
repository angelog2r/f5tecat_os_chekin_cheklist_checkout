const test = require("node:test");
const assert = require("node:assert/strict");
const {
  validarDeployment,
  DEPLOYMENT,
} = require("../scripts/conferir-deployment.cjs");
const baseline = require("../scripts/producao-base.json");
const fixture = () => ({
  atuais: [
    { id: DEPLOYMENT, sha: baseline.commit, environment: "github-pages" },
  ],
  estados: [
    {
      state: "success",
      environment_url:
        "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/",
    },
  ],
  run: {
    id: baseline.run,
    head_sha: baseline.commit,
    event: "workflow_dispatch",
    status: "completed",
    conclusion: "failure",
  },
  jobs: {
    jobs: [
      { name: "build", status: "completed", conclusion: "success" },
      { name: "deploy", status: "completed", conclusion: "success" },
      { name: "qa-live", status: "completed", conclusion: "failure" },
    ],
  },
});
test("trava aceita deployment real publicado mesmo quando qa-live posterior falhou", () => {
  const { atuais, estados, run, jobs } = fixture();
  assert.doesNotThrow(() => validarDeployment(atuais, estados, run, jobs));
  run.conclusion = "success";
  jobs.jobs.find((job) => job.name === "qa-live").conclusion = "success";
  assert.doesNotThrow(() => validarDeployment(atuais, estados, run, jobs));
});
test("trava recusa alteração de origem, deploy em andamento/falho, outra raiz e estado ausente", () => {
  for (const mudar of [
    (f) => {
      f.atuais = [];
    },
    (f) => {
      f.atuais = null;
    },
    (f) => {
      f.atuais[0].id = 1;
    },
    (f) => {
      f.atuais[0].sha = "0".repeat(40);
    },
    (f) => {
      f.atuais[0].environment = "outro";
    },
    (f) => {
      f.estados = [];
    },
    (f) => {
      f.estados = null;
    },
    (f) => {
      f.estados[0].state = "pending";
    },
    (f) => {
      f.estados[0].state = "failure";
    },
    (f) => {
      f.estados[0].environment_url = "https://example.invalid/";
    },
    (f) => {
      f.run.id = 1;
    },
    (f) => {
      f.run.head_sha = "0".repeat(40);
    },
    (f) => {
      f.run.status = "in_progress";
    },
    (f) => {
      f.run.event = "push";
    },
    (f) => {
      f.jobs = null;
    },
    (f) => {
      f.jobs.jobs.find((job) => job.name === "build").conclusion = "failure";
    },
    (f) => {
      f.jobs.jobs.find((job) => job.name === "deploy").conclusion = "skipped";
    },
    (f) => {
      f.jobs.jobs.find((job) => job.name === "qa-live").conclusion = "success";
    },
    (f) => {
      f.jobs.jobs.push({
        name: "unexpected",
        status: "completed",
        conclusion: "failure",
      });
    },
    (f) => {
      f.run = null;
    },
  ]) {
    const f = fixture();
    mudar(f);
    assert.throws(
      () => validarDeployment(f.atuais, f.estados, f.run, f.jobs),
      /divergente/,
    );
  }
});
