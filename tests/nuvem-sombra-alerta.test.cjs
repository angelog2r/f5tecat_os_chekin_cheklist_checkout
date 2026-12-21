const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { criarFilaSombra } = require("../modules/nuvem-sombra.mjs");
const { carimboNuvem } = require("../modules/nuvem-sincronizacao.mjs");

function fixture() {
  const dados = new Map();
  const storage = {
    getItem: (chave) => (dados.has(chave) ? dados.get(chave) : null),
    setItem: (chave, valor) => dados.set(chave, String(valor)),
    removeItem: (chave) => dados.delete(chave),
  };
  const base = "ensaio-alerta";
  storage.setItem(base, "[]");
  const usuario = randomUUID();
  let falhar = true;
  const fila = criarFilaSombra({
    storage,
    base,
    empresa: randomUUID(),
    papel: "administrador",
    novoId: randomUUID,
    api: {
      projeto: "https://example.invalid",
      usuario: () => ({ id: usuario }),
      rpc: async (nome) => {
        if (nome === "f5_ler_ordens") return [];
        throw new Error(`RPC inesperada: ${nome}`);
      },
    },
    calcularCarimbo: async (valor) => {
      if (falhar) throw new Error("Falha sintética no cálculo");
      return carimboNuvem(valor);
    },
  });
  return {
    fila,
    permitirCalculo: () => {
      falhar = false;
    },
  };
}
const ordem = {
  numero: "2026-9901",
  status: "Em Diagnóstico",
  cliente: { nome: "Pessoa fictícia" },
  aparelho: { modelo: "QA" },
  registros: [],
  pagamento: { total: 100 },
};

test("falha de inclusão continua visível após sincronização e inclusão posteriores", async () => {
  const { fila, permitirCalculo } = fixture();
  await assert.rejects(fila.enfileirar(ordem), /Falha sintética/);
  assert.equal(fila.indicador().tipo, "falha");
  assert.match(fila.indicador().texto, /não está garantida/);
  const resultado = await fila.sincronizarAgora();
  assert.equal(resultado.ok, true);
  assert.match(fila.indicador().texto, /não foi possível confirmar a inclusão/);
  permitirCalculo();
  await fila.enfileirar(ordem);
  assert.equal(fila.pendencias(), 1);
  assert.equal(fila.indicador().tipo, "falha");
});

test("falha síncrona de validação também fica visível", () => {
  const { fila } = fixture();
  assert.throws(() => fila.enfileirar(null));
  assert.equal(fila.indicador().tipo, "falha");
  assert.match(fila.indicador().texto, /Preserve a base local/);
});
