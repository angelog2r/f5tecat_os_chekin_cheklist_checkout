const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { criarBancoNuvem } = require("./helpers/nuvem-banco.cjs");
const {
  criarSincronizadorNuvem,
  planejarSincronizacao,
  carimboNuvem,
} = require("../modules/nuvem-sincronizacao.mjs");
const { validarHistorico } = require("../utils.mjs");
const ordem = () =>
  validarHistorico([
    {
      numero: "2026-9901",
      status: "Em Diagnóstico",
      cliente: { nome: "Pessoa fictícia" },
      aparelho: { tipo: "Smartphone", modelo: "QA" },
      registros: [],
      pagamento: { total: 100 },
      workflow: { aparelhoRecebido: true },
    },
  ])[0];
function dispositivo(api, empresa, ordens = []) {
  let local = structuredClone(ordens),
    estado = null;
  const copia = (v) => structuredClone(v);
  const sincronizador = criarSincronizadorNuvem({
    api,
    empresa,
    papel: "administrador",
    novoId: randomUUID,
    lerLocal: () => copia(local),
    lerEstado: () => copia(estado),
    gravarEstado: (s) => {
      estado = copia(s);
    },
    async aplicarLocal(dados, s, esperado) {
      if ((await carimboNuvem(local)) !== esperado)
        throw new Error("Conflito local simulado");
      local = copia(dados);
      estado = copia(s);
    },
  });
  return {
    sincronizar: () => sincronizador.sincronizar(),
    get local() {
      return local;
    },
    get estado() {
      return estado;
    },
    set local(v) {
      local = copia(v);
    },
    set estado(v) {
      estado = copia(v);
    },
  };
}
test("dois dispositivos usam o mesmo banco com criação, download, edição e conflito sem sobrescrita", async (t) => {
  const { db, empresa, api } = await criarBancoNuvem();
  t.after(() => db.close());
  const a = dispositivo(api, empresa, [ordem()]),
    b = dispositivo(api, empresa);
  assert.deepEqual(await a.sincronizar(), { enviadas: 1, ordens: 1 });
  await b.sincronizar();
  assert.deepEqual(b.local, a.local);
  a.local[0].aparelho.modelo = "Modelo A2";
  await a.sincronizar();
  b.local[0].aparelho.defeito = "Edição B não pode sumir";
  const antes = JSON.stringify(b.local);
  await assert.rejects(b.sincronizar(), /dois dispositivos/);
  assert.equal(JSON.stringify(b.local), antes);
  const remoto = await api.rpc("f5_ler_ordens", { p_empresa: empresa });
  assert.equal(remoto.length, 1);
  assert.equal(remoto[0].dados.aparelho.modelo, "Modelo A2");
  assert.equal(remoto[0].dados.aparelho.defeito, undefined);
  const c = dispositivo(api, empresa);
  await c.sincronizar();
  assert.equal(c.local[0].aparelho.modelo, "Modelo A2");
});
test("perda da resposta após COMMIT mantém fila durável e retry não duplica OS/revisão", async (t) => {
  const { db, empresa, api } = await criarBancoNuvem();
  t.after(() => db.close());
  let perder = true;
  const rede = {
    ...api,
    async rpc(nome, args) {
      const r = await api.rpc(nome, args);
      if (nome === "f5_salvar_os" && perder) {
        perder = false;
        throw new Error("Rede caiu após commit");
      }
      return r;
    },
  };
  const a = dispositivo(rede, empresa, [ordem()]);
  await assert.rejects(a.sincronizar(), /após commit/);
  assert.equal(a.estado.fila.length, 1);
  assert.equal(a.local.length, 1);
  const idOperacao = a.estado.fila[0].operacao;
  const recarregado = dispositivo(rede, empresa, a.local);
  recarregado.estado = a.estado;
  await recarregado.sincronizar();
  assert.equal(recarregado.estado.fila.length, 0);
  const remoto = await api.rpc("f5_ler_ordens", { p_empresa: empresa });
  assert.equal(remoto.length, 1);
  assert.equal(remoto[0].revisao, 1);
  await db.exec("reset role");
  const recibos = (await db.query("select operacao from public.f5_mutacoes"))
    .rows;
  assert.deepEqual(
    recibos.map((r) => r.operacao),
    [idOperacao],
  );
});
test("edição local durante a rede não é trocada pela cópia enviada e pode ser reenviada depois", async (t) => {
  const { db, empresa, api } = await criarBancoNuvem();
  t.after(() => db.close());
  let a,
    mudar = true;
  const rede = {
    ...api,
    async rpc(nome, args) {
      const r = await api.rpc(nome, args);
      if (nome === "f5_salvar_os" && mudar) {
        mudar = false;
        a.local[0].aparelho.defeito = "Edição enquanto a rede respondia";
      }
      return r;
    },
  };
  a = dispositivo(rede, empresa, [ordem()]);
  await assert.rejects(a.sincronizar(), /local mudou/);
  assert.equal(a.local[0].aparelho.defeito, "Edição enquanto a rede respondia");
  await a.sincronizar();
  const remoto = await api.rpc("f5_ler_ordens", { p_empresa: empresa });
  assert.equal(remoto[0].revisao, 2);
  assert.equal(remoto[0].dados.aparelho.defeito, a.local[0].aparelho.defeito);
});
test("exclusão local ou colisão de número não vira exclusão/mesclagem remota automática", async (t) => {
  const { db, empresa, api } = await criarBancoNuvem();
  t.after(() => db.close());
  const a = dispositivo(api, empresa, [ordem()]);
  await a.sincronizar();
  a.local = [];
  await assert.rejects(a.sincronizar(), /removida localmente/);
  assert.equal(
    (await api.rpc("f5_ler_ordens", { p_empresa: empresa })).length,
    1,
  );
  const novo = dispositivo(api, empresa, [ordem()]);
  await assert.rejects(novo.sincronizar(), /sem vínculo de migração/);
  assert.equal(novo.local[0].aparelho.modelo, "QA");
});
test("fila vinculada a outra conta/empresa/papel é bloqueada antes da rede", async (t) => {
  const { db, empresa, api } = await criarBancoNuvem();
  t.after(() => db.close());
  const a = dispositivo(api, empresa, [ordem()]);
  await a.sincronizar();
  a.estado = {
    ...a.estado,
    contexto: { ...a.estado.contexto, usuario: randomUUID() },
  };
  await assert.rejects(a.sincronizar(), /outra conta/);
});
test("planejador técnico omite movimentos e recusa registro remoto malformado", async () => {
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
  const p = await planejarSincronizacao([os], [], {}, "tecnico");
  assert.equal(p.enviar[0].dados.financeiro, undefined);
  assert.equal(p.enviar[0].dados.workflow.recebimentos, undefined);
  await assert.rejects(
    planejarSincronizacao(
      [],
      [{ id: "invalido", revisao: 1, dados: os }],
      {},
      "tecnico",
    ),
    /inválida/,
  );
});
