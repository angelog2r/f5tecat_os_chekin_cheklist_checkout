const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const {
  criarPersistenciaNuvem,
  recuperarJournalNuvem,
} = require("../modules/nuvem-persistencia.mjs");
const { carimboNuvem } = require("../modules/nuvem-sincronizacao.mjs");
const {
  aplicarConfigNuvem,
  escolherCacheNuvem,
  voltarCacheLocal,
  conectarContaNuvem,
  reservarNumeroNuvem,
  desconectarContaNuvem,
} = require("../modules/nuvem-ambiente.mjs");
const { criarConfiguracao } = require("../config.mjs");
const { validarHistorico } = require("../utils.mjs");
function storage() {
  const m = new Map();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}
const ordem = (numero = "2026-9999") =>
  validarHistorico([
    {
      numero,
      status: "Em Diagnóstico",
      cliente: { nome: "Pessoa QA" },
      aparelho: { modelo: "QA" },
      registros: [],
    },
  ]);
const estado = { versao: 1, bases: {}, fila: [] };
test("cache, rascunho e IndexedDB isolam projeto/empresa/usuário/papel sem mudar a base original", () => {
  const root = { sessionStorage: storage() },
    cfg = criarConfiguracao(false),
    c = {
      empresa: randomUUID(),
      usuario: randomUUID(),
      papel: "administrador",
      url: "https://abcdefghijklmnopqrst.supabase.co",
      chave: "sb_publishable_ficticia_para_testes",
    };
  assert.deepEqual(aplicarConfigNuvem(root, cfg), cfg);
  escolherCacheNuvem(root, c);
  const a = aplicarConfigNuvem(root, cfg);
  for (const propriedade of ["storageKey", "rascunhoKey", "fotosRascunhoDB"])
    assert.notEqual(a[propriedade], cfg[propriedade]);
  for (const alteracao of [
    { empresa: randomUUID() },
    { usuario: randomUUID() },
    { papel: "tecnico" },
    { url: "https://tsrqponmlkjihgfedcba.supabase.co" },
  ]) {
    escolherCacheNuvem(root, { ...c, ...alteracao });
    const b = aplicarConfigNuvem(root, cfg);
    for (const p of ["storageKey", "rascunhoKey", "fotosRascunhoDB"])
      assert.notEqual(a[p], b[p]);
  }
  voltarCacheLocal(root);
  assert.deepEqual(aplicarConfigNuvem(root, cfg), cfg);
  root.sessionStorage.setItem(
    cfg.storageKey + ":nuvem-contexto",
    "JSON-invalido",
  );
  assert.throws(() => aplicarConfigNuvem(root, cfg));
  root.sessionStorage.removeItem(cfg.storageKey + ":nuvem-contexto");
  aplicarConfigNuvem(root, cfg);
});
test("reserva exige conta e projeto corretos e recusa número inválido antes de criar OS", async () => {
  const root = { sessionStorage: storage() },
    cfg = criarConfiguracao(false),
    c = {
      empresa: randomUUID(),
      usuario: randomUUID(),
      papel: "tecnico",
      url: "https://abcdefghijklmnopqrst.supabase.co",
      chave: "sb_publishable_ficticia_para_testes",
    };
  aplicarConfigNuvem(root, cfg);
  escolherCacheNuvem(root, c);
  aplicarConfigNuvem(root, cfg);
  await assert.rejects(reservarNumeroNuvem(2026), /entre na conta/);
  const api = {
      projeto: c.url,
      usuario: () => ({ id: c.usuario }),
      rpc: async () => "2026-10001",
    },
    empresa = { id: c.empresa, papel: c.papel };
  assert.throws(
    () =>
      conectarContaNuvem(
        { ...api, projeto: "https://tsrqponmlkjihgfedcba.supabase.co" },
        empresa,
      ),
    /recarregue/,
  );
  conectarContaNuvem(api, empresa);
  assert.equal(await reservarNumeroNuvem(2026), "2026-10001");
  conectarContaNuvem({ ...api, rpc: async () => "2025-0001" }, empresa);
  await assert.rejects(reservarNumeroNuvem(2026), /inválida/);
  desconectarContaNuvem();
  voltarCacheLocal(root);
  aplicarConfigNuvem(root, cfg);
  assert.equal(await reservarNumeroNuvem(2026), null);
});
test("aplicação grava OS/metadados/contador e rejeita base legada ou CAS divergente", async () => {
  const s = storage(),
    base = "os:cloud:qa";
  assert.throws(() => criarPersistenciaNuvem(s, "os-local"), /isolado/);
  s.setItem(base, JSON.stringify(ordem()));
  s.setItem(base + ":sequencias", JSON.stringify({ 2026: 10001, 2025: 9999 }));
  const p = criarPersistenciaNuvem(s, base),
    dados = ordem("2027-0001"),
    hash = await carimboNuvem(p.lerLocal());
  await assert.rejects(
    p.aplicarLocal(dados, estado, "hash-incorreto"),
    /mudou/,
  );
  assert.equal(p.lerLocal()[0].numero, "2026-9999");
  await p.aplicarLocal(dados, estado, hash);
  assert.deepEqual(p.lerLocal(), dados);
  assert.deepEqual(p.lerEstado(), estado);
  assert.deepEqual(JSON.parse(s.getItem(base + ":sequencias")), {
    2025: 9999,
    2026: 10001,
    2027: 1,
  });
  assert.equal(s.getItem(base + ":nuvem-journal"), null);
});
test("falta de espaço no meio de aplicação desfaz o conjunto inteiro sem perder fila anterior", async () => {
  const s = storage(),
    base = "os:cloud:qa";
  s.setItem(base, JSON.stringify(ordem()));
  s.setItem(base + ":sequencias", '{"2026":9999}');
  const p = criarPersistenciaNuvem(s, base);
  p.gravarEstado(estado);
  const antes = [base, base + ":nuvem-sync", base + ":sequencias"].map((k) =>
      s.getItem(k),
    ),
    set = s.setItem;
  let falhar = true;
  s.setItem = (k, v) => {
    if (k === base + ":nuvem-sync" && falhar) {
      falhar = false;
      throw new Error("QuotaExceededError");
    }
    return set(k, v);
  };
  await assert.rejects(
    p.aplicarLocal(
      ordem("2027-0001"),
      estado,
      await carimboNuvem(p.lerLocal()),
    ),
    /anterior recuperado/,
  );
  assert.deepEqual(
    [base, base + ":nuvem-sync", base + ":sequencias"].map((k) => s.getItem(k)),
    antes,
  );
  assert.equal(s.getItem(base + ":nuvem-journal"), null);
});
test("queda com journal pendente recupera originais; journal adulterado não altera dados", () => {
  const s = storage(),
    base = "os:cloud:qa",
    antes = [JSON.stringify(ordem()), null, '{"2026":9999}'];
  s.setItem(base + ":nuvem-journal", JSON.stringify({ versao: 1, antes }));
  s.setItem(base, "[]");
  s.setItem(base + ":nuvem-sync", "NOVO-PARCIAL");
  assert.equal(recuperarJournalNuvem(s, base), true);
  assert.equal(s.getItem(base), antes[0]);
  assert.equal(s.getItem(base + ":nuvem-sync"), null);
  assert.equal(recuperarJournalNuvem(s, base), false);
  s.setItem(
    base + ":nuvem-journal",
    JSON.stringify({ versao: 1, antes: ["[]"] }),
  );
  assert.throws(() => recuperarJournalNuvem(s, base), /inválido/);
  assert.equal(s.getItem(base), antes[0]);
  assert.notEqual(s.getItem(base + ":nuvem-journal"), null);
});

test("cache da nuvem recusa leituras e gravações enquanto outra recuperação está pendente", async () => {
  const s = storage(),
    base = "os:cloud:qa";
  const original = JSON.stringify(ordem());
  s.setItem(base, original);
  const p = criarPersistenciaNuvem(s, base);
  const hash = await carimboNuvem(p.lerLocal());
  s.setItem(base + "_clientes_v1:nuvem-journal", "recuperação pendente");
  assert.throws(() => p.lerLocal(), /operação interrompida/);
  assert.throws(() => p.lerEstado(), /operação interrompida/);
  assert.throws(() => p.gravarEstado(estado), /operação interrompida/);
  await assert.rejects(
    p.aplicarLocal(ordem("2027-0001"), estado, hash),
    /operação interrompida/,
  );
  assert.equal(s.getItem(base), original);
  assert.equal(s.getItem(base + ":nuvem-sync"), null);
  assert.equal(s.getItem(base + ":nuvem-journal"), null);
  assert.equal(
    s.getItem(base + "_clientes_v1:nuvem-journal"),
    "recuperação pendente",
  );
});
