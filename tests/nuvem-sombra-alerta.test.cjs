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
  const parametros = {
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
  };
  const fila = criarFilaSombra(parametros);
  return {
    fila,
    storage,
    base,
    reabrir: () => criarFilaSombra(parametros),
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
  const { fila, permitirCalculo, reabrir, storage, base } = fixture();
  await assert.rejects(fila.enfileirar(ordem), /Falha sintética/);
  assert.equal(
    storage.getItem(base + ":nuvem-sombra-alerta-inclusao"),
    "pendente",
  );
  assert.equal(reabrir().indicador().tipo, "falha");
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

test("falha ao gravar marcador mantém alerta em memória sem prometer persistência", async () => {
  const { fila, storage, base, reabrir } = fixture();
  const gravar = storage.setItem;
  storage.setItem = (chave, valor) => {
    if (chave === base + ":nuvem-sombra-alerta-inclusao")
      throw new Error("Quota sintética");
    gravar(chave, valor);
  };
  await assert.rejects(fila.enfileirar(ordem), /Falha sintética/);
  assert.equal(fila.indicador().tipo, "falha");
  assert.match(fila.indicador().texto, /pode desaparecer ao recarregar/);
  assert.equal(storage.getItem(base), "[]");
  assert.equal(storage.getItem(base + ":nuvem-sombra-alerta-inclusao"), null);
  storage.setItem = gravar;
  assert.equal(reabrir().indicador(), null);
});

test("falha ao ler marcador não é apresentada como cópia confirmada", () => {
  const { fila, storage, base } = fixture();
  const ler = storage.getItem;
  storage.getItem = (chave) => {
    if (chave === base + ":nuvem-sombra-alerta-inclusao")
      throw new Error("Acesso negado");
    return ler(chave);
  };
  assert.equal(fila.indicador().tipo, "falha");
  assert.match(fila.indicador().texto, /não foi possível consultar o alerta/);
});
