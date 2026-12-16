const test = require("node:test");
const assert = require("node:assert/strict");
const {
  validarDeployment,
} = require("../scripts/conferir-deployment-nuvem-sombra.cjs");
const baseline = require("../scripts/producao-menu-pagina-1275-raiz.json");
const fixture = () => ({
  atuais: [
    { id: 8604776408, sha: baseline.commit, environment: "github-pages" },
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
    status: "completed",
    conclusion: "success",
  },
});
test("trava aceita apenas deployment real, status e execução do baseline publicado", () => {
  const { atuais, estados, run } = fixture();
  assert.doesNotThrow(() => validarDeployment(atuais, estados, run));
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
      f.run.conclusion = "failure";
    },
    (f) => {
      f.run = null;
    },
  ]) {
    const f = fixture();
    mudar(f);
    assert.throws(
      () => validarDeployment(f.atuais, f.estados, f.run),
      /Produção atual divergente/,
    );
  }
});
