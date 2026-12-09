const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
function abrir(t) {
  const a = app();
  t.after(() => a.dom.window.close());
  return a;
}
function clicar(a, id, v) {
  const el = a.doc.querySelector(
    `[data-confirmacao="${id}"] input[value="${v}"]`,
  );
  el.checked = true;
  el.dispatchEvent(new a.w.Event("change", { bubbles: true }));
}

test("confirmações exibem Sim/Não como radios de checklist, não selects visíveis", (t) => {
  const a = abrir(t);
  for (const id of [
    "aparelhoRecebido",
    "respostaAgendamentoEntrega",
    "confirmacaoComodatoRecolhido",
    "confirmacaoAparelhoTestado",
  ]) {
    const radios = a.doc.querySelectorAll(
      `[data-confirmacao="${id}"] .radio-pill input[type=radio]`,
    );
    assert.deepEqual(
      [...radios].map((e) => e.value),
      ["Sim", "Não"],
    );
    assert.ok(a.doc.getElementById(id).closest("[hidden]"));
  }
});
test("botões propagam Sim/Não aos dados legados sem inventar aceite", (t) => {
  const a = abrir(t);
  a.w.alternarModo("tecnico", true);
  clicar(a, "aparelhoRecebido", "Sim");
  assert.equal(a.doc.getElementById("aparelhoRecebido").checked, true);
  clicar(a, "aparelhoRecebido", "Não");
  assert.equal(a.doc.getElementById("aparelhoRecebido").checked, false);
  for (const id of [
    "respostaAgendamentoEntrega",
    "confirmacaoComodatoRecolhido",
    "confirmacaoAparelhoTestado",
  ]) {
    clicar(a, id, "Não");
    assert.equal(a.doc.getElementById(id).value, "Não");
    clicar(a, id, "Sim");
    assert.equal(a.doc.getElementById(id).value, "Sim");
  }
  a.doc.getElementById("tipoEntregaFinal").value = "Retirada na loja";
  a.doc
    .getElementById("tipoEntregaFinal")
    .dispatchEvent(new a.w.Event("change", { bubbles: true }));
  assert.equal(
    a.doc.getElementById("respostaAgendamentoEntrega").value,
    "Aguardando",
  );
  assert.equal(
    a.doc.querySelector(
      '[data-confirmacao="respostaAgendamentoEntrega"] input:checked',
    ),
    null,
  );
});
