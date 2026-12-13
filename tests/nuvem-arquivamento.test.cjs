const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { criarBancoNuvem } = require("./helpers/nuvem-banco.cjs");
const { criarPersistenciaNuvem } = require("../modules/nuvem-persistencia.mjs");
const {
  criarSincronizadorNuvem,
} = require("../modules/nuvem-sincronizacao.mjs");
const { arquivarOSNuvem } = require("../modules/nuvem-arquivamento.mjs");
const { validarHistorico } = require("../utils.mjs");
function cache(b, os) {
  const map = new Map(),
    storage = {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k),
    },
    base = "os:cloud:qa";
  storage.setItem(base, JSON.stringify(validarHistorico([os])));
  const p = criarPersistenciaNuvem(storage, base),
    args = {
      api: b.api,
      empresa: b.empresa,
      papel: "administrador",
      persistencia: p,
      numero: os.numero,
      proteger: async () => true,
    };
  return {
    p,
    args,
    sync: criarSincronizadorNuvem({
      ...p,
      api: b.api,
      empresa: b.empresa,
      papel: "administrador",
      novoId: randomUUID,
    }),
  };
}
const ordem = () => ({
  numero: "2026-9901",
  status: "Em Diagnóstico",
  cliente: { nome: "Pessoa QA" },
  aparelho: { modelo: "QA" },
  registros: [],
  pagamento: { total: 100 },
});
test("arquivamento exige confirmação, revoga link e recupera resposta perdida sem repetir exclusão", async (t) => {
  const b = await criarBancoNuvem();
  t.after(() => b.db.close());
  const a = cache(b, ordem());
  await a.sync.sincronizar();
  const remoto = (
    await b.api.rpc("f5_ler_ordens", { p_empresa: b.empresa })
  )[0];
  const token = await b.api.rpc("f5_criar_link", {
    p_empresa: b.empresa,
    p_os: remoto.id,
    p_valores: false,
    p_dias: 1,
  });
  assert.deepEqual(
    await arquivarOSNuvem({ ...a.args, proteger: async () => false }),
    { cancelado: true },
  );
  assert.equal(a.p.lerLocal().length, 1);
  let chamadas = 0;
  const api = {
    ...b.api,
    async rpc(n, args) {
      const r = await b.api.rpc(n, args);
      if (n === "f5_excluir_os") {
        chamadas++;
        throw new Error("Resposta perdida após COMMIT");
      }
      return r;
    },
  };
  await assert.rejects(arquivarOSNuvem({ ...a.args, api }), /perdida/);
  assert.equal(a.p.lerLocal().length, 1);
  assert.ok(a.p.lerEstado().bases["2026-9901"]);
  assert.equal((await arquivarOSNuvem({ ...a.args, api })).cancelado, false);
  assert.equal(chamadas, 1);
  assert.equal(a.p.lerLocal().length, 0);
  assert.equal(Object.keys(a.p.lerEstado().bases).length, 0);
  await assert.rejects(
    b.api.rpc("f5_portal", { p_token: token }),
    /Link inválido/,
  );
  assert.equal(
    (await b.api.rpc("f5_ler_ordens", { p_empresa: b.empresa }))[0].revisao,
    2,
  );
});
test("arquivamento recusa papel insuficiente e histórico financeiro sem retirar a cópia local", async (t) => {
  const b = await criarBancoNuvem();
  t.after(() => b.db.close());
  const os = ordem();
  os.financeiro = {
    versao: 1,
    quitacao: {
      id: "q1",
      forma: "PIX",
      centavos: 10000,
      data: "2026-12-03",
      parcelas: 1,
      taxaOperadoraCentavos: 0,
    },
  };
  const a = cache(b, os);
  await a.sync.sincronizar();
  await assert.rejects(
    arquivarOSNuvem({ ...a.args, papel: "atendente" }),
    /administrador/,
  );
  await assert.rejects(arquivarOSNuvem(a.args), /histórico financeiro/);
  assert.equal(a.p.lerLocal().length, 1);
  assert.equal(
    (await b.api.rpc("f5_ler_ordens", { p_empresa: b.empresa }))[0].excluida,
    false,
  );
});
