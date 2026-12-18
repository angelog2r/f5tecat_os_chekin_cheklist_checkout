const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const cfg = require("../config.mjs").default;
function abrir(t, options) {
  const a = app(options);
  t.after(() => a.dom.window.close());
  a.w.getHistorico = a.w.eval("getHistorico");
  a.w.setHistorico = a.w.eval("setHistorico");
  return a;
}
function preparar(t) {
  const a = abrir(t),
    { w, doc } = a;
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("formaPagamento").value = "PIX";
  doc.getElementById("aparelhoRecebido").checked = true;
  doc.getElementById("statusReparo").value = "Pendente";
  w.eval("preOrcamentoEnviado=true");
  w.eval(
    `registrosOS=[{id:'tela',categoria:'Peça',descricao:'Tela',quantidade:1,valor:100},{id:'bateria',categoria:'Peça',descricao:'Bateria',quantidade:1,valor:80},{id:'mo',categoria:'Serviço',descricao:'Mão de obra',quantidade:1,valor:70}]`,
  );
  w.alternarModo("os", true);
  w.renderizarRegistrosOS();
  return a;
}

test("escolhas são registradas só pela seleção, sem texto ou confirmação extra e sem liberar checkout", async (t) => {
  const { w, doc } = preparar(t);
  doc
    .querySelector('[data-registro-id="bateria"] .registro-selecionado')
    .click();
  assert.equal(doc.getElementById("clienteAnalisouDiagnostico").checked, false);
  assert.equal(doc.getElementById("escolhasClienteObs").value, "");
  assert.equal(w.orcamentoProntoParaEnvio(), true);
  assert.equal(w.atualizarEstadoEnvio(), true);
  assert.ok(
    doc.getElementById("clienteAnalisouDiagnostico").closest("[hidden]"),
  );
  assert.ok(doc.getElementById("escolhasClienteObs").closest("[hidden]"));
  assert.equal(doc.querySelector("#escolhasCliente [required]"), null);
  const resumo = doc.getElementById("resumoEscolhasCliente").textContent;
  assert.match(resumo, /Escolhidos pelo cliente: Tela, Mão de obra/);
  assert.match(resumo, /Deixados para depois: Bateria/);
  assert.match(resumo, /Pagamento: PIX/);
  assert.match(resumo, /170,00/);
  const escolhas = w.coletarEscolhasCliente();
  assert.deepEqual(Array.from(escolhas.itensSelecionados), ["tela", "mo"]);
  assert.deepEqual(Array.from(escolhas.itensAdiados), ["bateria"]);
  let mensagem;
  w.abrirWhatsApp = (url) => {
    mensagem = new URL(url).searchParams.get("text");
    return true;
  };
  w.reservarJanelaWhatsApp = () => null;
  await w.enviarWhatsApp();
  assert.match(mensagem, /escolhas do cliente registradas pela assistência/);
  assert.doesNotMatch(mensagem, /ainda não registrada como autorizada/);
  assert.match(mensagem, /responda \*POSITIVAMENTE\*/);
  assert.equal(w.eval("financeiroAprovado"), false);
  assert.equal(doc.getElementById("btnModoCheckout").disabled, false);
  const salvo = w.getHistorico()[0];
  assert.equal(salvo.pagamento.total, 170);
  assert.deepEqual(
    Array.from(salvo.preOrcamento.escolhasCliente.itensSelecionados),
    ["tela", "mo"],
  );
});

test("resumo acompanha inclusão, adiamento e pagamento sem digitação", (t) => {
  const { w, doc } = preparar(t);
  doc
    .querySelector('[data-registro-id="bateria"] .registro-selecionado')
    .click();
  doc.getElementById("formaPagamento").value = "Dinheiro";
  doc
    .getElementById("formaPagamento")
    .dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.match(
    doc.getElementById("resumoEscolhasCliente").textContent,
    /Pagamento: Dinheiro/,
  );
  doc
    .querySelector('[data-registro-id="bateria"] .registro-selecionado')
    .click();
  const resumo = doc.getElementById("resumoEscolhasCliente").textContent;
  assert.match(resumo, /Escolhidos pelo cliente: Tela, Bateria, Mão de obra/);
  assert.match(resumo, /Deixados para depois: Nenhum/);
  assert.match(resumo, /250,00/);
  assert.equal(w.eval("registrosOS.length"), 3);
});

test("anotações legadas são preservadas ao restaurar sem reaparecer ou contradizer a seleção atual", async (t) => {
  const { w, doc } = preparar(t);
  doc.getElementById("clienteAnalisouDiagnostico").checked = true;
  doc.getElementById("escolhasClienteObs").value = "Anotação antiga preservada";
  const numero = await w.salvarOS("Em Orçamento");
  w.marcarPreOrcamentoEnviado(numero);
  doc
    .querySelector('[data-registro-id="bateria"] .registro-selecionado')
    .click();
  await w.salvarOS("Orçamento Final Enviado");
  w.carregarOSNoFormulario(numero);
  w.alternarModo("os", true);
  assert.equal(
    doc.getElementById("escolhasClienteObs").value,
    "Anotação antiga preservada",
  );
  assert.ok(doc.getElementById("escolhasClienteObs").closest("[hidden]"));
  assert.doesNotMatch(w.secaoEscolhasCliente(), /Anotação antiga preservada/);
  assert.match(
    doc.getElementById("resumoEscolhasCliente").textContent,
    /Deixados para depois: Bateria/,
  );
  assert.equal(w.getHistorico()[0].preOrcamento.registrosOriginais.length, 3);
  w.salvarRascunho();
  const outra = abrir(t, {
    storage: {
      [cfg.storageKey]: w.localStorage.getItem(cfg.storageKey),
      [cfg.rascunhoKey]: w.localStorage.getItem(cfg.rascunhoKey),
    },
  });
  assert.equal(
    outra.doc.getElementById("escolhasClienteObs").value,
    "Anotação antiga preservada",
  );
  assert.equal(outra.w.obterDadosPagamento().total, 170);
});

test("desmarcar todos não inventa autorização nem libera orçamento sem valor", (t) => {
  const { w, doc } = preparar(t);
  for (const id of ["tela", "bateria", "mo"])
    doc
      .querySelector(`[data-registro-id="${id}"] .registro-selecionado`)
      .click();
  assert.match(
    doc.getElementById("resumoEscolhasCliente").textContent,
    /Nenhum item de reparo selecionado/,
  );
  assert.equal(w.orcamentoProntoParaEnvio(), false);
  assert.equal(w.eval("financeiroAprovado"), false);
});
