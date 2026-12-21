const test = require("node:test");
const assert = require("node:assert/strict");
const { IDBFactory } = require("fake-indexeddb");
const {
  abrirRepositorioTransacionalExperimental,
} = require("../modules/repositorio-transacional-experimental.mjs");
const {
  criarBackupCompleto,
  validarBackupCompleto,
} = require("../modules/backup-completo.mjs");
const { validarHistorico } = require("../utils.mjs");
const { validarCatalogo } = require("../modules/catalogo.mjs");
const { validarLancamentos } = require("../modules/financeiro.mjs");
const { validarClientes } = require("../modules/clientes-importacao.mjs");
const { validarGestaoLocal } = require("../modules/gestao-local.mjs");
const { validarRevendas } = require("../modules/revenda.mjs");

const chaves = [
  "ordens",
  "catalogo",
  "manuais",
  "sequencias",
  "clientes",
  "gestaoLocal",
  "revendas",
];
const validadores = {
  ordens: validarHistorico,
  catalogo: validarCatalogo,
  manuais: validarLancamentos,
  clientes: validarClientes,
  gestaoLocal: validarGestaoLocal,
  revendas: validarRevendas,
  sequencias(valor) {
    if (
      !valor ||
      typeof valor !== "object" ||
      Array.isArray(valor) ||
      Object.entries(valor).some(
        ([ano, n]) =>
          !/^\d{4}$/.test(ano) ||
          !Number.isSafeInteger(n) ||
          n < 0 ||
          n > 9999999999,
      )
    )
      throw new Error("Sequências inválidas");
    return { ...valor };
  },
};
const validar = (valor, chave) => {
  if (!Object.hasOwn(validadores, chave)) throw new Error("Base desconhecida");
  return validadores[chave](valor);
};
const item = (id) => ({
  id,
  categoria: "Serviço",
  descricao: `Item fictício ${id}`,
  precoCentavos: 100,
  foto: "",
  ativo: true,
});
async function backup(numero, id) {
  const os = [
    {
      numero,
      status: "Em Diagnóstico",
      cliente: { nome: "Pessoa fictícia" },
      aparelho: { modelo: "QA" },
      registros: [],
      pagamento: { total: 100 },
    },
  ];
  const dados = [
    JSON.stringify(os),
    JSON.stringify({ formato: 1, itens: [item(id)] }),
    null,
    JSON.stringify({ 2026: Number(numero.split("-")[1]) }),
    null,
    null,
    null,
  ];
  return validarBackupCompleto(await criarBackupCompleto(dados, "QA"));
}

test("backup validado em bases fictícias rejeita restauração obsoleta integralmente", async (t) => {
  const indexedDB = new IDBFactory();
  const abrir = () =>
    abrirRepositorioTransacionalExperimental({
      indexedDB,
      nome: "backup-sintetico",
      validar,
    });
  const repo = await abrir(),
    outra = await abrir();
  t.after(() => {
    repo.fechar();
    outra.fechar();
  });
  const original = await backup("2026-9901", "original");
  const restaurar = await backup("2026-9902", "restaurado");
  await repo.compararEGravarConjunto(
    chaves.map((chave) => ({ chave, revisao: 0, valor: original[chave] })),
  );
  const antigo = await repo.lerConjunto(chaves);
  await outra.compararEGravar("catalogo", 1, [item("alterado")]);
  const antes = await outra.lerConjunto(chaves);
  await assert.rejects(
    repo.compararEGravarConjunto(
      antigo.map(({ chave, revisao }) => ({
        chave,
        revisao,
        valor: restaurar[chave],
      })),
    ),
    /Conflito/,
  );
  assert.deepEqual(await repo.lerConjunto(chaves), antes);
  await repo.compararEGravarConjunto(
    antes.map(({ chave, revisao }) => ({
      chave,
      revisao,
      valor: restaurar[chave],
    })),
  );
  const atualizado = await repo.lerConjunto(chaves);
  const valores = Object.fromEntries(
    atualizado.map(({ chave, valor }) => [chave, valor]),
  );
  assert.deepEqual(valores, restaurar);
  const raws = [
    JSON.stringify(valores.ordens),
    JSON.stringify({ formato: 1, itens: valores.catalogo }),
    JSON.stringify({ formato: 1, itens: valores.manuais }),
    JSON.stringify(valores.sequencias),
    JSON.stringify({ formato: 1, itens: valores.clientes }),
    JSON.stringify(valores.gestaoLocal),
    JSON.stringify({ formato: 1, itens: valores.revendas }),
  ];
  assert.deepEqual(
    await validarBackupCompleto(await criarBackupCompleto(raws, "QA")),
    restaurar,
  );
});
