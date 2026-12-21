const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { criarBancoNuvem } = require("./helpers/nuvem-banco.cjs");
const {
  sincronizarBaseNuvem,
  recuperarJournalBaseNuvem,
} = require("../modules/nuvem-bases.mjs");
function storage() {
  const m = new Map();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}
const item = (descricao = "Serviço QA") => ({
  id: "p1",
  descricao,
  categoria: "Serviço",
  precoCentavos: 10000,
  foto: "",
  ativo: true,
});
function dispositivo(
  b,
  tipo = "catalogo",
  papel = "administrador",
  api = b.api,
) {
  const s = storage(),
    base = "os:cloud:qa",
    k = base + (tipo === "catalogo" ? "_catalogo_v1" : "_financeiro_v1");
  return {
    s,
    k,
    get dados() {
      return JSON.parse(s.getItem(k) || '{"itens":[]}').itens;
    },
    set dados(itens) {
      s.setItem(k, JSON.stringify({ formato: 1, itens }));
    },
    sync: () =>
      sincronizarBaseNuvem({
        storage: s,
        base,
        tipo,
        papel,
        api,
        empresa: b.empresa,
        novoId: randomUUID,
      }),
  };
}
test("catálogo vai e volta entre dois dispositivos com revisão e conflito sem sobrescrita", async (t) => {
  const b = await criarBancoNuvem();
  t.after(() => b.db.close());
  const a = dispositivo(b),
    c = dispositivo(b);
  a.dados = [item()];
  assert.deepEqual(await a.sync(), {
    tipo: "catalogo",
    itens: 1,
    enviou: true,
  });
  await c.sync();
  assert.deepEqual(c.dados, a.dados);
  a.dados = [item("Editado A")];
  await a.sync();
  c.dados = [item("Editado B")];
  await assert.rejects(c.sync(), /dois dispositivos/);
  assert.equal(c.dados[0].descricao, "Editado B");
  assert.equal(
    (
      await b.api.rpc("f5_ler_base", {
        p_empresa: b.empresa,
        p_tipo: "catalogo",
      })
    ).dados[0].descricao,
    "Editado A",
  );
});
test("base sem vínculo e dados nos dois lados não é mesclada por identificação/nome", async (t) => {
  const b = await criarBancoNuvem();
  t.after(() => b.db.close());
  const a = dispositivo(b),
    c = dispositivo(b);
  a.dados = [item()];
  await a.sync();
  c.dados = [item("Outro serviço")];
  await assert.rejects(c.sync(), /sem vínculo/);
  assert.equal(c.dados[0].descricao, "Outro serviço");
});
test("perda de resposta depois do commit repete o mesmo recibo e não duplica manuais", async (t) => {
  const b = await criarBancoNuvem();
  t.after(() => b.db.close());
  let perder = true;
  const api = {
    ...b.api,
    async rpc(n, args) {
      const r = await b.api.rpc(n, args);
      if (n === "f5_salvar_base" && perder) {
        perder = false;
        throw new Error("resposta perdida");
      }
      return r;
    },
  };
  const a = dispositivo(b, "manuais", "administrador", api);
  a.dados = [
    {
      id: "d1",
      tipo: "despesa",
      centavos: 12345,
      forma: "PIX",
      categoria: "Peças",
      observacao: "QA",
      vinculo: "",
      data: "2026-12-03",
    },
  ];
  await assert.rejects(a.sync(), /perdida/);
  assert.ok(JSON.parse(a.s.getItem(a.k + ":nuvem-sync")).pendente);
  await a.sync();
  const r = await b.api.rpc("f5_ler_base", {
    p_empresa: b.empresa,
    p_tipo: "manuais",
  });
  assert.equal(r.revisao, 1);
  assert.equal(r.dados.length, 1);
});
test("técnico só baixa catálogo e alteração local durante a rede é preservada", async (t) => {
  const b = await criarBancoNuvem();
  t.after(() => b.db.close());
  const a = dispositivo(b);
  a.dados = [item()];
  await a.sync();
  const tecnico = dispositivo(b, "catalogo", "tecnico");
  await tecnico.sync();
  tecnico.dados = [item("Edição indevida")];
  await assert.rejects(tecnico.sync(), /Somente administrador/);
  const manual = dispositivo(b, "manuais", "tecnico");
  await assert.rejects(manual.sync(), /exigem administrador/);
  let edicao = true,
    c;
  const api = {
    ...b.api,
    async rpc(n, args) {
      const r = await b.api.rpc(n, args);
      if (n === "f5_ler_base" && edicao) {
        edicao = false;
        c.dados = [item("Alterado durante rede")];
      }
      return r;
    },
  };
  c = dispositivo(b, "catalogo", "administrador", api);
  await assert.rejects(c.sync(), /local mudou/);
  assert.equal(c.dados[0].descricao, "Alterado durante rede");
});
test("journal de base restaura cache e metadados juntos e rejeita adulteração", () => {
  const s = storage(),
    base = "os:cloud:qa",
    k = base + "_catalogo_v1";
  s.setItem(k, "PARCIAL");
  s.setItem(
    k + ":nuvem-journal",
    JSON.stringify({ versao: 1, antes: ['{"formato":1,"itens":[]}', null] }),
  );
  assert.equal(recuperarJournalBaseNuvem(s, base, "catalogo"), true);
  assert.equal(s.getItem(k), ' {"formato":1,"itens":[]}'.trim());
  assert.equal(s.getItem(k + ":nuvem-sync"), null);
  s.setItem(k + ":nuvem-journal", JSON.stringify({ versao: 1, antes: [] }));
  assert.throws(
    () => recuperarJournalBaseNuvem(s, base, "catalogo"),
    /inválido/,
  );
  assert.equal(s.getItem(k), '{"formato":1,"itens":[]}');
});

test("sincronização de base recusa recuperação pendente antes e durante a rede", async () => {
  for (const duranteRede of [false, true]) {
    const s = storage(),
      base = "os:cloud:qa",
      journal = base + ":restauracao-completa";
    const usuario = randomUUID(),
      empresa = randomUUID();
    let chamadas = 0;
    if (!duranteRede) s.setItem(journal, "recuperação pendente");
    const api = {
      projeto: "https://abcdefghijklmnopqrst.supabase.co",
      usuario: () => ({ id: usuario }),
      async rpc(nome) {
        chamadas++;
        assert.equal(nome, "f5_ler_base");
        s.setItem(journal, "recuperação pendente");
        return { revisao: 0, dados: [] };
      },
    };
    await assert.rejects(
      sincronizarBaseNuvem({
        storage: s,
        base,
        tipo: "catalogo",
        api,
        empresa,
        papel: "administrador",
        novoId: randomUUID,
      }),
      /operação interrompida/,
    );
    assert.equal(chamadas, duranteRede ? 1 : 0);
    assert.equal(s.getItem(journal), "recuperação pendente");
    assert.equal(s.getItem(base + "_catalogo_v1"), null);
    assert.equal(s.getItem(base + "_catalogo_v1:nuvem-sync"), null);
    assert.equal(s.getItem(base + "_catalogo_v1:nuvem-journal"), null);
  }
});

test("recuperação pendente após confirmação remota preserva recibo para repetição idempotente", async () => {
  const s = storage(),
    base = "os:cloud:qa",
    chave = base + "_catalogo_v1";
  const journal = base + ":restauracao-completa";
  const usuario = randomUUID(),
    empresa = randomUUID();
  let remoto = { revisao: 0, dados: [] },
    primeira = true;
  const operacoes = [];
  s.setItem(chave, JSON.stringify({ formato: 1, itens: [item()] }));
  const api = {
    projeto: "https://abcdefghijklmnopqrst.supabase.co",
    usuario: () => ({ id: usuario }),
    async rpc(nome, args) {
      if (nome === "f5_ler_base") return remoto;
      assert.equal(nome, "f5_salvar_base");
      operacoes.push(args.p_mutacao);
      if (primeira) {
        primeira = false;
        remoto = { revisao: 1, dados: args.p_dados };
        s.setItem(journal, "recuperação pendente");
      }
      return 1;
    },
  };
  const parametros = {
    storage: s,
    base,
    tipo: "catalogo",
    api,
    empresa,
    papel: "administrador",
    novoId: randomUUID,
  };
  await assert.rejects(
    sincronizarBaseNuvem(parametros),
    /operação interrompida/,
  );
  const estadoPendente = JSON.parse(s.getItem(chave + ":nuvem-sync"));
  assert.equal(estadoPendente.pendente.operacao, operacoes[0]);
  assert.equal(s.getItem(journal), "recuperação pendente");
  assert.equal(JSON.parse(s.getItem(chave)).itens[0].descricao, "Serviço QA");
  s.removeItem(journal); // simula recuperação concluída; nunca toca banco real
  const resultado = await sincronizarBaseNuvem(parametros);
  assert.equal(resultado.itens, 1);
  assert.deepEqual(operacoes, [operacoes[0], operacoes[0]]);
  assert.equal(
    JSON.parse(s.getItem(chave + ":nuvem-sync")).pendente,
    undefined,
  );
  assert.equal(JSON.parse(s.getItem(chave)).itens[0].descricao, "Serviço QA");
});
