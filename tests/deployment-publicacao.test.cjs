const test = require("node:test");
const assert = require("node:assert/strict");
const {
  validarDeployment,
  extrairExecucaoDoStatus,
  DEPLOYMENT,
} = require("../scripts/conferir-deployment.cjs");
const baseline = require("../scripts/producao-base.json");

const REPO = "angelog2r/f5tecat_os_chekin_cheklist_checkout";
const URL = "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/";
const DEPLOY_JOB_ID = 157972521431;
const MAIN_SHA = "6e72ab062edcd8d7086700f3bfdaf1d044155f79";
const NEXT_SHA = "a".repeat(40);

const fixture = () => ({
  atuais: [
    {
      id: DEPLOYMENT,
      sha: baseline.commit,
      environment: "github-pages",
      ref: "main",
      task: "deploy",
    },
  ],
  estados: [
    {
      state: "success",
      environment_url: URL,
      log_url: `https://github.com/${REPO}/actions/runs/${baseline.run}/job/${DEPLOY_JOB_ID}`,
    },
  ],
  run: {
    id: baseline.run,
    path: ".github/workflows/deploy.yml",
    head_branch: "main",
    head_sha: baseline.commit,
    repository: { full_name: REPO },
    head_repository: { full_name: REPO },
    event: "workflow_dispatch",
    status: "completed",
    conclusion: "failure",
  },
  jobs: {
    jobs: [
      { id: 1, name: "build", status: "completed", conclusion: "success" },
      {
        id: DEPLOY_JOB_ID,
        name: "deploy",
        status: "completed",
        conclusion: "success",
      },
      { id: 3, name: "qa-live", status: "completed", conclusion: "failure" },
    ],
  },
  opcoes: {
    baseline,
    mainSha: MAIN_SHA,
    compareAncora: { status: "identical", ahead_by: 0, behind_by: 0 },
    compareMain: { status: "ahead", ahead_by: 5, behind_by: 0 },
  },
});

test("trava aceita deployment real publicado mesmo quando qa-live posterior falhou", () => {
  const { atuais, estados, run, jobs, opcoes } = fixture();
  const resultado = validarDeployment(atuais, estados, run, jobs, opcoes);
  assert.equal(resultado.deployment, DEPLOYMENT);
  assert.equal(resultado.run, baseline.run);
  assert.equal(resultado.deployJob, DEPLOY_JOB_ID);
  run.conclusion = "success";
  jobs.jobs.find((job) => job.name === "qa-live").conclusion = "success";
  assert.doesNotThrow(() =>
    validarDeployment(atuais, estados, run, jobs, opcoes),
  );
});

test("trava aceita deployment futuro legítimo da main descendente da âncora", () => {
  const f = fixture();
  f.atuais[0].id = DEPLOYMENT + 100;
  f.atuais[0].sha = NEXT_SHA;
  f.run.id = baseline.run + 100;
  f.run.head_sha = NEXT_SHA;
  f.run.conclusion = "success";
  f.jobs.jobs.find((job) => job.name === "deploy").id = DEPLOY_JOB_ID + 5;
  f.jobs.jobs.find((job) => job.name === "qa-live").conclusion = "success";
  f.estados[0].log_url = `https://github.com/${REPO}/actions/runs/${f.run.id}/job/${DEPLOY_JOB_ID + 5}`;
  f.opcoes.compareAncora = { status: "ahead", ahead_by: 2, behind_by: 0 };
  f.opcoes.compareMain = { status: "identical", ahead_by: 0, behind_by: 0 };
  f.opcoes.mainSha = NEXT_SHA;
  f.opcoes.esperado = {
    deployment: f.atuais[0].id,
    commit: NEXT_SHA,
    run: f.run.id,
  };
  const r = validarDeployment(f.atuais, f.estados, f.run, f.jobs, f.opcoes);
  assert.equal(r.sha, NEXT_SHA);
  assert.equal(r.deployment, DEPLOYMENT + 100);
});

test("trava extrai run e job apenas de log_url oficial do repositório", () => {
  assert.deepEqual(
    extrairExecucaoDoStatus(
      `https://github.com/${REPO}/actions/runs/51146690792/job/157972521431`,
    ),
    { runId: 51146690792, jobId: 157972521431 },
  );
  for (const url of [
    "",
    null,
    `https://github.com/outro/repo/actions/runs/1/job/2`,
    `https://github.com/${REPO}/actions/runs/0/job/2`,
    `https://github.com/${REPO}/actions/runs/1/job/2?x=1`,
  ])
    assert.equal(extrairExecucaoDoStatus(url), null);
});

test("trava recusa alteração de origem, branch divergente, workflow não oficial e corrida no deploy", () => {
  for (const mudar of [
    (f) => {
      f.atuais = [];
    },
    (f) => {
      f.atuais = null;
    },
    (f) => {
      f.atuais[0].id = DEPLOYMENT - 1;
    },
    (f) => {
      f.atuais[0].sha = "0".repeat(40);
    },
    (f) => {
      f.atuais[0].environment = "outro";
    },
    (f) => {
      f.atuais[0].ref = "feature";
    },
    (f) => {
      f.atuais[0].task = "pages-build-deployment";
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
      f.estados[0].log_url = "https://example.invalid/";
    },
    (f) => {
      f.run.id = baseline.run - 1;
    },
    (f) => {
      f.run.id = baseline.run + 1;
    },
    (f) => {
      f.run.path = ".github/workflows/outro.yml";
    },
    (f) => {
      f.run.head_branch = "feature";
    },
    (f) => {
      f.run.head_sha = "0".repeat(40);
    },
    (f) => {
      f.run.repository = { full_name: "outro/repo" };
    },
    (f) => {
      f.run.head_repository = { full_name: "outro/repo" };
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
      f.jobs.jobs.find((job) => job.name === "deploy").id = 999;
    },
    (f) => {
      f.jobs.jobs.find((job) => job.name === "qa-live").conclusion = "success";
    },
    (f) => {
      f.jobs.jobs.push({
        id: 4,
        name: "unexpected",
        status: "completed",
        conclusion: "failure",
      });
    },
    (f) => {
      f.run = null;
    },
    (f) => {
      f.opcoes.mainSha = "invalido";
    },
    (f) => {
      f.opcoes.compareAncora = { status: "behind", ahead_by: 0, behind_by: 1 };
    },
    (f) => {
      f.opcoes.compareAncora = {
        status: "diverged",
        ahead_by: 1,
        behind_by: 1,
      };
    },
    (f) => {
      f.opcoes.compareMain = { status: "diverged", ahead_by: 2, behind_by: 1 };
    },
    (f) => {
      f.opcoes.compareMain = { status: "behind", ahead_by: 0, behind_by: 2 };
    },
    (f) => {
      f.opcoes.compareMain = null;
    },
    (f) => {
      f.opcoes.esperado = {
        deployment: DEPLOYMENT + 1,
        commit: baseline.commit,
        run: baseline.run,
      };
    },
    (f) => {
      f.opcoes.esperado = {
        deployment: DEPLOYMENT,
        commit: NEXT_SHA,
        run: baseline.run,
      };
    },
    (f) => {
      f.opcoes.esperado = {
        deployment: DEPLOYMENT,
        commit: baseline.commit,
        run: baseline.run + 1,
      };
    },
  ]) {
    const f = fixture();
    mudar(f);
    assert.throws(
      () => validarDeployment(f.atuais, f.estados, f.run, f.jobs, f.opcoes),
      /divergente/,
    );
  }
});
