const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const cfg = require("../config.mjs").default;
function abrir(t, options) {
  const a = app(options);
  t.after(() => a.dom.window.close());
  return a;
}
const { fixture } = require("./helpers/qaqc-fixture.cjs");

test("cancelamento aceita Não explícito, mas não omissão; reparado continua exigindo Sim", (t) => {
  const { w } = abrir(t);
  for (const [reparo, resposta, esperado] of [
    ["Cancelamento", "Não", true],
    ["Cancelamento", "Sim", true],
    ["Cancelamento", "", false],
    ["Aprovado", "Não", false],
    ["Aprovado", "Sim", true],
  ]) {
    const os = fixture();
    os.diagnostico.statusReparo = reparo;
    os.checkout.confirmacaoAparelhoTestado = resposta;
    os.checkout.aparelhoTestado = resposta === "Sim";
    assert.equal(
      w.pendenciasEncerramento(os).length === 0,
      esperado,
      `${reparo}/${resposta}`,
    );
  }
});

test("devolução sem reparo conclui mantendo Não, Defeitos e demais guardas", async (t) => {
  const { w, doc } = abrir(t);
  w.setHistorico([fixture()]);
  w.carregarOSNoFormulario("2026-0001");
  w.alternarModo("checkout", true);
  assert.equal(w.atualizarEstadoEnvio(), true);
  await w.salvarOS("Concluído");
  const os = w.getHistorico()[0];
  assert.equal(os.status, "Concluído");
  assert.equal(os.checkout.aparelhoTestado, false);
  assert.equal(os.checkout.confirmacaoAparelhoTestado, "Não");
  assert.equal(os.checklist.out.out_0, "Defeito");
  assert.match(
    w.gerarMensagemCheckout("2026-0001"),
    /funcionando plenamente: \*Não\*/,
  );
  doc.getElementById("respostaAgendamentoEntrega").value = "Aguardando";
  assert.equal(w.atualizarEstadoEnvio(), false);
});

for (const status of ["Concluído", "Cancelado", "Entregue", "Sem Reparo"])
  test(`Editar cadastro em ${status}: telefone persiste sem alterar status, garantia ou snapshot`, async (t) => {
    const { w, doc } = abrir(t);
    const original = fixture(status);
    w.setHistorico([original]);
    const antes = w.getHistorico()[0];
    w.renderizarHistorico();
    doc.querySelector(".btn-os-edit").click();
    assert.equal(doc.getElementById("dialogoEditarCadastro").open, true);
    doc.getElementById("cadastroTelefone").value = "(51) 98888-0000";
    assert.equal(await w.salvarEdicaoCadastro(), true);
    const salvo = w.getHistorico()[0];
    const esperado = JSON.parse(JSON.stringify(antes));
    esperado.cliente.telefone = "(51) 98888-0000";
    assert.deepEqual(JSON.parse(JSON.stringify(salvo)), esperado);
    const b = abrir(t, {
      storage: { [cfg.storageKey]: w.localStorage.getItem(cfg.storageKey) },
    });
    assert.equal(
      b.w.getHistorico()[0].cliente.telefone,
      esperado.cliente.telefone,
    );
    assert.equal(b.w.getHistorico()[0].status, status);
    assert.equal(doc.querySelector(".status-select").value, status);
  });

test("reset ao editar uma OS não muda visualmente os status das outras", (t) => {
  const { w, doc } = abrir(t);
  const segunda = fixture("Entregue");
  segunda.numero = "2026-0002";
  w.setHistorico([fixture("Concluído"), segunda]);
  w.renderizarHistorico();
  w.carregarOSNoFormulario("2026-0001");
  assert.deepEqual(
    Array.from(doc.querySelectorAll(".status-select"), (el) => el.value).sort(),
    ["Concluído", "Entregue"],
  );
});

test("editor recusa revisão obsoleta, exclusão, dados inválidos; cancelar não grava", async (t) => {
  const { w, doc } = abrir(t);
  w.setHistorico([fixture("Concluído")]);
  w.abrirEdicaoCadastro("2026-0001");
  doc.getElementById("cadastroTelefone").value = "111";
  assert.equal(await w.salvarEdicaoCadastro(), false);
  doc.getElementById("cadastroTelefone").value = "(51) 98888-0000";
  let h = w.getHistorico();
  h[0].cliente.nome = "Outra revisão";
  w.setHistorico(h);
  assert.equal(await w.salvarEdicaoCadastro(), false);
  assert.equal(w.getHistorico()[0].cliente.telefone, "(51) 99999-0000");
  w.abrirEdicaoCadastro("2026-0001");
  doc.getElementById("btnCancelarCadastro").click();
  assert.equal(await w.salvarEdicaoCadastro(), false);
  w.abrirEdicaoCadastro("2026-0001");
  w.setHistorico([]);
  assert.equal(await w.salvarEdicaoCadastro(), false);
  assert.equal(w.getHistorico().length, 0);
});

test("Não no cancelamento não dispensa fotos, checklist, aceite ou comodato", (t) => {
  const { w } = abrir(t);
  for (const mudar of [
    (os) => {
      os.fotos = {};
    },
    (os) => {
      os.checklist.out = {};
    },
    (os) => {
      os.checkout.respostaAgendamentoEntrega = "Aguardando";
    },
    (os) => {
      os.comodato = { disponivel: true, recolhido: false };
    },
    (os) => {
      os.workflow.aparelhoRecebido = false;
    },
  ]) {
    const os = fixture();
    mudar(os);
    assert.ok(w.pendenciasEncerramento(os).length > 0);
  }
});

test("editor preserva gravação em falha de storage e não confirma sucesso", async (t) => {
  const { w, doc } = abrir(t);
  w.setHistorico([fixture("Concluído")]);
  const antes = w.localStorage.getItem(cfg.storageKey);
  w.abrirEdicaoCadastro("2026-0001");
  doc.getElementById("cadastroTelefone").value = "(51) 98888-0000";
  const original = w.Storage.prototype.setItem;
  w.Storage.prototype.setItem = function (key, value) {
    if (key === cfg.storageKey) throw new Error("Quota excedida");
    return original.call(this, key, value);
  };
  try {
    assert.equal(await w.salvarEdicaoCadastro(), false);
    assert.equal(w.localStorage.getItem(cfg.storageKey), antes);
    assert.equal(doc.getElementById("dialogoEditarCadastro").open, true);
    assert.notEqual(
      doc.getElementById("retornoEdicaoCadastro").textContent,
      "",
    );
  } finally {
    w.Storage.prototype.setItem = original;
  }
});

test("cadastro editado da OS carregada não é sobrescrito por novo salvamento", async (t) => {
  const { w, doc } = abrir(t);
  w.setHistorico([fixture("Concluído")]);
  w.carregarOSNoFormulario("2026-0001");
  w.abrirEdicaoCadastro("2026-0001");
  doc.getElementById("cadastroTelefone").value = "(51) 98888-0000";
  assert.equal(await w.salvarEdicaoCadastro(), true);
  assert.equal(doc.getElementById("telefone").value, "(51) 98888-0000");
  await w.salvarOS("Concluído");
  assert.equal(w.getHistorico()[0].cliente.telefone, "(51) 98888-0000");
});
