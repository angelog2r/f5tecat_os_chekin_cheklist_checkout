const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const cfg = require("../config.mjs").default;
function abrir(t, options) {
  const a = app(options);
  t.after(() => a.dom.window.close());
  return a;
}
function itemSemPreco(w) {
  w.eval(
    'registrosOS = [{id:1,categoria:"Peça",descricao:"Tela",quantidade:1,valor:0}]; preOrcamentoEnviado = false;',
  );
  w.renderizarRegistrosOS();
}

test("aba 3 é selecionável antes de preencher preços/enviar diagnóstico, mantendo acesso técnico protegido", (t) => {
  const { w, doc } = abrir(t);
  assert.equal(doc.getElementById("btnModoOS").disabled, false);
  doc.getElementById("entrarAssistencia").click();
  assert.equal(doc.getElementById("dialogAcessoProtegido").open, true);
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "cliente");
  doc.getElementById("dialogAcessoProtegido").close();
  w.alternarModo("tecnico", true);
  itemSemPreco(w);
  doc.getElementById("btnModoOS").click();
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "os");
  assert.equal(doc.getElementById("btnModoOS").disabled, false);
  assert.equal(w.eval("preOrcamentoEnviado"), false);
});

test("botão Preencher valores navega ao topo da aba 3, sem validar telefone, enviar mensagens ou aprovar serviço", async (t) => {
  const { w, doc } = abrir(t);
  const rolagens = [];
  doc.getElementById("aparelhoRecebido").checked = true;
  w.scrollTo = (options) => rolagens.push(options);
  w.alternarModo("tecnico", true);
  itemSemPreco(w);
  w.reservarJanelaWhatsApp = () => {
    throw Error("Não deve abrir WhatsApp");
  };
  w.enviarMensagemComFotos = async () => {
    throw Error("Não deve fazer upload");
  };
  assert.equal(w.atualizarEstadoEnvio(), true);
  assert.equal(doc.querySelector(".btn-submit").disabled, false);
  assert.equal(
    doc.querySelector(".btn-submit").getAttribute("aria-disabled"),
    "false",
  );
  assert.match(
    doc.getElementById("textoBotaoEnvio").textContent,
    /Preencher ou revisar valores/,
  );
  await w.enviarWhatsApp();
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "os");
  assert.equal(doc.activeElement.id, "blocoOS");
  assert.equal(rolagens.at(-1).top, 0);
  assert.equal(rolagens.at(-1).left, 0);
  assert.equal(rolagens.at(-1).behavior, "instant");
  assert.equal(w.eval("financeiroAprovado"), false);
  assert.equal(w.eval("preOrcamentoEnviado"), false);
  assert.equal(w.eval("getHistorico().length"), 0);
  assert.equal(doc.getElementById("btnModoCheckout").disabled, false);
});

test("valores podem ser editados na aba 3 sem pré-orçamento enviado e são preservados ao voltar ao diagnóstico", (t) => {
  const { w, doc } = abrir(t);
  w.alternarModo("tecnico", true);
  itemSemPreco(w);
  doc.getElementById("btnModoOS").click();
  const valor = doc.querySelector(".registro-valor-input");
  valor.value = "150,50";
  valor.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.equal(w.eval("registrosOS[0].valor"), 150.5);
  w.alternarModo("tecnico", true);
  assert.equal(w.eval("registrosOS[0].valor"), 150.5);
  assert.equal(w.eval("preOrcamentoEnviado"), false);
  assert.equal(w.obterPendenciasDiagnostico().length === 0, false);
});

test("passagem pelo histórico não deixa o botão principal desabilitado ao retornar ao técnico", (t) => {
  const { w, doc } = abrir(t);
  w.alternarModo("historico", true);
  assert.equal(doc.querySelector(".btn-submit").disabled, true);
  w.alternarModo("tecnico", true);
  itemSemPreco(w);
  assert.equal(doc.querySelector(".btn-submit").disabled, false);
  assert.equal(doc.getElementById("btnModoOS").disabled, false);
  w.reiniciarFormulario();
  assert.equal(doc.getElementById("btnModoOS").disabled, false);
  // Novo atendimento não derruba a sessão: sem senha de novo.
  doc.getElementById("entrarAssistencia").click();
  assert.equal(doc.getElementById("dialogAcessoProtegido").open, false);
  assert.equal(doc.getElementById("conteudoAssistencia").hidden, false);
});

test("endereço no check-in usa negrito WhatsApp sem espaços/asteriscos duplicados e aceite destaca a resposta", (t) => {
  const { w, doc } = abrir(t);
  doc.getElementById("servicoEntrega").value = "Sim";
  doc.getElementById("enderecoEntrega").value =
    "  **Rua das Flores, 123, Centro, Osório**  ";
  doc.getElementById("aceiteTermos").checked = true;
  const mensagem = w.gerarMensagemCheckin("");
  assert.match(mensagem, /- Endereço: \*Rua das Flores, 123, Centro, Osório\*/);
  assert.doesNotMatch(mensagem, /Endereço: \*\s|Osório\s+\*|\*\*Rua/);
  assert.match(mensagem, /Termos de serviço: \*Aceitos digitalmente\*/);
  assert.doesNotMatch(mensagem, /\*Termos de serviço:\*/);
  doc.getElementById("aceiteTermos").checked = false;
  assert.doesNotMatch(w.gerarMensagemCheckin(""), /Aceitos digitalmente/);
});

test("negrito de endereços normaliza espaços e quebras, sem perder rua, número, bairro e cidade", (t) => {
  const { w } = abrir(t);
  assert.equal(
    w.respostaEmNegritoWhatsApp(
      " \u200bRua A, 12\nBairro Centro\u00a0\u00a0Osório  ",
    ),
    "*Rua A, 12 Bairro Centro Osório*",
  );
  assert.equal(w.respostaEmNegritoWhatsApp("  "), "*—*");
});

test("agendamentos usam os novos rótulos e preservam chaves do histórico", (t) => {
  const { w, doc } = abrir(t);
  assert.equal(
    cfg.statusOS.find((s) => s.key === "Agendamento").label,
    "Agendamento Confirmado (Coleta / Balcão)",
  );
  assert.equal(
    cfg.statusOS.find((s) => s.key === "Agendamento de Entrega").label,
    "Tele-entrega Agendada",
  );
  doc.getElementById("servicoEntrega").value = "Sim";
  doc.getElementById("enderecoEntrega").value = "  Rua A, 12, Centro, Osório  ";
  assert.match(w.secaoColetaCliente(), /AGENDAMENTO DE COLETA/);
  assert.match(w.secaoAgendamento(), /Endereço: \*Rua A, 12, Centro, Osório\*/);
  doc.getElementById("tipoEntregaFinal").value = "Tele-busca e Entrega";
  doc.getElementById("enderecoEntregaFinal").value =
    "  Rua B, 45, Centro, Osório  ";
  const mensagem = w.gerarMensagemCheckout("2026-0001");
  assert.match(mensagem, /AGENDAMENTO DE ENTREGA/);
  assert.match(mensagem, /Endereço: \*Rua B, 45, Centro, Osório\*/);
  assert.match(mensagem, /Avalie nosso atendimento\* — de 1 a 5 estrelas/);
  assert.doesNotMatch(mensagem, /\uFFFD|\uFE0F/);
  assert.match(mensagem, /Sua opinião sincera/);
  assert.doesNotMatch(mensagem, /COLETA\/BUSCA|ENTREGA\/DEVOLUÇÃO/);
});

test("avisos extras de links públicos foram retirados da tela, sem modificar a rotina de upload", (t) => {
  const { doc, w } = abrir(t);
  assert.equal(doc.getElementById("avisoLinksFotos"), null);
  for (const modo of ["tecnico", "os", "checkout"]) {
    w.alternarModo(modo, true);
    assert.doesNotMatch(
      doc.getElementById("formOS").textContent,
      /links públicos|Qualquer pessoa com o link/,
    );
  }
  assert.equal(typeof w.uploadFotoPublica, "function");
});

test("todas as abas retornam ao topo sem depender do guia; acesso negado não navega", (t) => {
  const { w, doc } = abrir(t);
  const rolagens = [];
  w.scrollTo = (options) => rolagens.push(options);
  w.alternarModo("tecnico");
  assert.equal(doc.getElementById("dialogAcessoProtegido").open, true);
  assert.equal(rolagens.length, 0);
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "cliente");
  doc.getElementById("dialogAcessoProtegido").close();
  for (const modo of ["tecnico", "os", "checkout", "historico", "cliente"]) {
    w.alternarModo(modo, true);
    assert.equal(w.eval("sessao.obterEstado().modoAtual"), modo);
    assert.equal(rolagens.at(-1).top, 0);
    assert.equal(rolagens.at(-1).left, 0);
    assert.equal(rolagens.at(-1).behavior, "instant");
  }
  assert.equal(rolagens.length, 5);
});
