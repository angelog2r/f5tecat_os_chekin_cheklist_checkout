const test = require("node:test");
const assert = require("node:assert/strict");
const { IDBFactory } = require("fake-indexeddb");
const {
  abrirRepositorioTransacionalExperimental,
} = require("../modules/repositorio-transacional-experimental.mjs");
const {
  abrirRepositorioRevisaoExperimental,
} = require("../modules/repositorio-revisao-experimental.mjs");

const validarDados = (dados) => structuredClone(dados);
test("revisão antiga é recusada atomicamente e preserva o registro mais novo", async (t) => {
  const indexedDB = new IDBFactory();
  const abrir = (writerId, updatedAt) =>
    abrirRepositorioRevisaoExperimental({
      indexedDB,
      nome: "revisao-ficticia",
      writerId,
      agora: () => updatedAt,
      validarDados,
    });
  const a = await abrir("aba-a", 100),
    b = await abrir("aba-b", 200);
  t.after(() => {
    a.fechar();
    b.fechar();
  });
  const [originalA, originalB] = await Promise.all([
    a.ler("catalogo"),
    b.ler("catalogo"),
  ]);
  assert.equal(originalA.rev, 0);
  assert.equal(originalB.rev, 0);
  await a.gravar("catalogo", originalA.rev, [
    { id: "item", updatedAt: 100, tombstone: false },
  ]);
  await assert.rejects(b.gravar("catalogo", originalB.rev, []), (erro) => {
    assert.equal(erro.codigo, "REVISAO_OBSOLETA");
    assert.equal(erro.atual.rev, 1);
    assert.equal(erro.atual.writerId, "aba-a");
    assert.deepEqual(erro.atual.dados, [
      { id: "item", updatedAt: 100, tombstone: false },
    ]);
    return true;
  });
  assert.deepEqual(await b.ler("catalogo"), {
    rev: 1,
    writerId: "aba-a",
    updatedAt: 100,
    dados: [{ id: "item", updatedAt: 100, tombstone: false }],
  });
  await b.gravar("catalogo", 1, [
    { id: "item", updatedAt: 200, tombstone: true },
  ]);
  await assert.rejects(
    a.gravar("catalogo", 1, [{ id: "item", updatedAt: 100, tombstone: false }]),
    /Conflito/,
  );
  assert.deepEqual((await a.ler("catalogo")).dados, [
    { id: "item", updatedAt: 200, tombstone: true },
  ]);
});

test("registros malformados não podem ser lidos nem substituídos", async (t) => {
  const indexedDB = new IDBFactory(),
    nome = "invalido";
  await assert.rejects(
    abrirRepositorioRevisaoExperimental({
      indexedDB,
      nome,
      writerId: "",
      agora: Date.now,
      validarDados,
    }),
    /Configuração/,
  );
  const repo = await abrirRepositorioRevisaoExperimental({
    indexedDB,
    nome,
    writerId: "aba",
    agora: () => 100,
    validarDados,
  });
  const base = await abrirRepositorioTransacionalExperimental({
    indexedDB,
    nome,
    validar: (v) => v,
  });
  t.after(() => {
    repo.fechar();
    base.fechar();
  });
  await base.compararEGravar("base", 0, {
    updatedAt: -1,
    writerId: "aba",
    dados: [],
  });
  await assert.rejects(repo.ler("base"), /inválido/);
  await assert.rejects(repo.gravar("base", 1, []), /inválido/);
  assert.equal((await base.ler("base")).valor.updatedAt, -1);
});

test("camada experimental de revisão permanece fora dos arquivos públicos", () => {
  const arquivos = require("../scripts/public-files.cjs");
  assert.equal(
    arquivos.includes("modules/repositorio-revisao-experimental.mjs"),
    false,
  );
});

test("conjunto é rejeitado integralmente e releitura é coerente quando uma revisão mudou", async (t) => {
  const indexedDB = new IDBFactory();
  const abrir = (writerId) =>
    abrirRepositorioRevisaoExperimental({
      indexedDB,
      nome: "conjunto",
      writerId,
      agora: () => 100,
      validarDados,
    });
  const a = await abrir("aba-a"),
    b = await abrir("aba-b");
  t.after(() => {
    a.fechar();
    b.fechar();
  });
  await a.gravarConjunto([
    { chave: "catalogo", revBase: 0, dados: ["inicial"] },
    { chave: "historico", revBase: 0, dados: ["inicial"] },
  ]);
  const leituraAntiga = await b.lerConjunto(["catalogo", "historico"]);
  await a.gravar("catalogo", 1, ["atualizado"]);
  await assert.rejects(
    b.gravarConjunto([
      { chave: "catalogo", revBase: leituraAntiga[0].rev, dados: ["antigo"] },
      {
        chave: "historico",
        revBase: leituraAntiga[1].rev,
        dados: ["não gravar"],
      },
    ]),
    (erro) => {
      assert.equal(erro.codigo, "REVISAO_OBSOLETA");
      assert.deepEqual(
        erro.atual.map((v) => [v.chave, v.rev, v.dados]),
        [
          ["catalogo", 2, ["atualizado"]],
          ["historico", 1, ["inicial"]],
        ],
      );
      return true;
    },
  );
  assert.deepEqual((await a.ler("historico")).dados, ["inicial"]);
});
