const test = require("node:test");
const assert = require("node:assert/strict");
const {
  mesclarListasExperimentais,
} = require("../modules/mescla-revisao-experimental.mjs");
const item = (id, updatedAt, texto, tombstone = false) => ({
  id,
  updatedAt,
  texto,
  tombstone,
});

test("mescla alterações independentes por id e mantém tombstone", () => {
  const a = item("a", 1, "antigo"),
    b = item("b", 1, "antigo");
  const exclusao = item("a", 2, "antigo", true),
    alteracao = item("b", 2, "novo");
  const base = [a, b],
    atual = [exclusao, b],
    edicao = [a, alteracao];
  const resultado = mesclarListasExperimentais(base, atual, edicao);
  assert.deepEqual(resultado, [exclusao, alteracao]);
  resultado[0].texto = "outra alteração";
  assert.equal(exclusao.texto, "antigo");
});

test("mudanças conflitantes no mesmo id são recusadas, mesmo com relógios distintos", () => {
  const base = [item("a", 1, "antes")];
  assert.throws(
    () =>
      mesclarListasExperimentais(
        base,
        [item("a", 100, "remoto")],
        [item("a", 999, "local")],
      ),
    /Conflito/,
  );
  assert.throws(
    () =>
      mesclarListasExperimentais(
        base,
        [item("a", 100, "remoto", true)],
        [item("a", 999, "local")],
      ),
    /Conflito/,
  );
});

test("exclusão física, duplicatas e valores que não são JSON são recusados", () => {
  const base = [item("a", 1, "antes")];
  assert.throws(() => mesclarListasExperimentais(base, [], base), /tombstone/);
  assert.throws(
    () => mesclarListasExperimentais([], [base[0], base[0]], []),
    /duplicado/,
  );
  assert.throws(
    () =>
      mesclarListasExperimentais([], [{ ...base[0], extra: undefined }], []),
    /JSON/,
  );
});

test("inserções e edições idênticas são preservadas sem conflitos falsos por ordem das chaves", () => {
  const a = item("a", 10, "novo");
  const igual = { tombstone: false, texto: "novo", updatedAt: 10, id: "a" };
  assert.deepEqual(mesclarListasExperimentais([], [a], [igual]), [igual]);
});

test("mesclagem experimental não integra o pacote publicado", () => {
  assert.equal(
    require("../scripts/public-files.cjs").includes(
      "modules/mescla-revisao-experimental.mjs",
    ),
    false,
  );
});
