const test = require("node:test");
const assert = require("node:assert/strict");
const cfg = require("../config.mjs").default;
const { app } = require("./helpers/app.cjs");
function abrir(t, options) {
  const a = app(options);
  t.after(() => a.dom.window.close());
  a.w.getHistorico = a.w.eval("getHistorico");
  a.w.setHistorico = a.w.eval("setHistorico");
  return a;
}
function radio(a, n, v) {
  const e = a.doc.querySelector(`input[name="${n}"][value="${v}"]`);
  e.checked = true;
  e.dispatchEvent(new a.w.Event("change", { bubbles: true }));
}
function editar(a, id, texto) {
  const e = a.doc.getElementById(id);
  e.value = texto;
  e.dispatchEvent(new a.w.Event("input", { bubbles: true }));
}
function pecas(a) {
  a.w.eval(
    `registrosOS=[{id:'bat',categoria:'Peça',descricao:'Bateria',quantidade:1,valor:100},{id:'tela',categoria:'Peça',descricao:'Tela',quantidade:1,valor:200,selecionado:false},{id:'checklist_mao_de_obra',categoria:'Serviço',descricao:'Mão de obra (MO)',quantidade:1,valor:50},{id:'taxa_x',categoria:'Serviço',descricao:'Taxa de teste',quantidade:1,valor:10}]`,
  );
}
function finalizar(t) {
  const a = abrir(t),
    { w, doc } = a;
  doc.getElementById("aparelhoRecebido").checked = true;
  const foto = "data:image/jpeg;base64,YWJj";
  w.setHistorico([
    {
      numero: "2026-0001",
      status: "Em Manutenção",
      checkout: { financeiroAprovado: true },
      fotos: {
        checkin: [foto, foto],
        checkout: [foto, foto, foto],
        indices: { checkout: { fotoSaida1: 0, fotoSaida2: 1, fotoSaida7: 2 } },
      },
    },
  ]);
  w.eval(
    "osSessaoNumero='2026-0001';financeiroAprovado=true;statusOSAtual='Em Manutenção'",
  );
  pecas(a);
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("formaPagamento").value = "PIX";
  w.alternarModo("checkout", true);
  doc
    .querySelectorAll('input[name^="out_"][value="OK"]')
    .forEach((e) => (e.checked = true));
  doc.getElementById("tipoEntregaFinal").value = "Retirada na loja";
  doc.getElementById("dataHoraAgendamento").value = "2027-01-15T10:00";
  doc.getElementById("chkAparelhoTestado").checked = true;
  doc.getElementById("valorRecebimento").value = String(
    w.obterDadosPagamento().totalFinal,
  );
  w.registrarRecebimento();
  doc.getElementById("chkPagamentoRecebido").checked = true;
  doc.getElementById("respostaAgendamentoEntrega").value = "Sim";
  w.eval("laudoSaidaEnviado=true");
  return a;
}

test("novo link usa a menor codificação e preserva dados, acentos e todas respostas de triagem sem senha", (t) => {
  const { w, doc } = abrir(t);
  const campos = {
    cliente: "Maria da Silva",
    telefone: "(51) 99999-1234",
    cpf: "529.982.247-25",
    modelo: "Galaxy A54",
    defeito: "Bateria fraca",
    observacao: "Aro arranhado",
    enderecoEntrega: "Rua São José, 123",
    pontoReferencia: "Próximo à praça",
    dataHoraRetirada: "2027-01-15T10:00",
    possuiAcessorios: "Sim",
    acessorios: "Capa",
    servicoEntrega: "Sim",
    senha: "NUNCA-NO-LINK",
  };
  for (const [id, v] of Object.entries(campos))
    doc.getElementById(id).value = v;
  w.eval("itensTriagem").forEach((item, i) =>
    radio({ w, doc }, item.id, item.opcoes[i % item.opcoes.length]),
  );
  const antigo = w.eval('comprimirPayload(gerarPayloadCompacto("tecnico"))');
  const link = w.gerarLinkCheckin("tecnico");
  const d = new URL(link).hash.slice(3);
  assert.ok(d.length <= antigo.length);
  assert.ok(d.length < antigo.length, "amostra representativa deve reduzir");
  const dados = w.parsearPayload(w.descomprimirPayload(d)).dados;
  for (const [id, v] of Object.entries(campos))
    if (!["senha", "possuiAcessorios", "acessorios"].includes(id))
      assert.equal(dados[id], v);
  assert.equal(dados.senha, undefined);
  assert.equal(w.parsearPayload(w.descomprimirPayload(d)).modo, "tecnico");
  for (const item of w.eval("itensTriagem"))
    assert.equal(dados.triagem[item.id], w.eval(`radioValor('${item.id}')`));
  const outro = abrir(t, { url: link });
  assert.equal(outro.doc.getElementById("cliente").value, campos.cliente);
  assert.equal(
    outro.doc.getElementById("enderecoEntrega").value,
    campos.enderecoEntrega,
  );
  assert.equal(outro.doc.getElementById("senha").value, "");
  assert.equal(outro.w.location.hash, "");
});

test("links C1 antigos e JSON legados continuam compatíveis; C2 vazio/com parcial e fallback base64 são legíveis", (t) => {
  const { w, doc } = abrir(t);
  doc.getElementById("cliente").value = "João";
  for (const raw of [
    w.gerarPayloadCompacto("os"),
    JSON.stringify({ cliente: "João" }),
  ])
    assert.equal(w.parsearPayload(raw, "os").dados.cliente, "João");
  const bruto = w.gerarPayloadCompactoV2("tecnico");
  w.LZString = undefined;
  assert.equal(w.descomprimirPayload(w.comprimirPayload(bruto)), bruto);
  assert.equal(w.parsearPayload(bruto).dados.cliente, "João");
  assert.throws(
    () => w.parsearPayload("C2\x1f\x1f99999999999999999999999999999999"),
    /inválida/,
  );
});

test("prioridade aparece somente no defeito, entra automaticamente no laudo e não autoriza o orçamento", (t) => {
  const a = abrir(t),
    { w, doc } = a;
  assert.equal(doc.getElementById("prioridade_hw_3").disabled, true);
  radio(a, "hw_3", "Defeito");
  const c = doc.getElementById("prioridade_hw_3");
  assert.equal(c.disabled, false);
  assert.equal(
    doc.getElementById("linhaPrioridade_hw_3").classList.contains("hidden"),
    false,
  );
  c.checked = true;
  c.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.match(
    w.obterSolucaoRecomendada(),
    new RegExp("PRIORIDADE: " + w.eval("itensHardware[3]")),
  );
  assert.equal(doc.getElementById("preOrcamentoObs").value, "");
  assert.equal(w.eval("financeiroAprovado"), false);
  radio(a, "hw_3", "OK");
  assert.equal(c.checked, false);
  assert.equal(c.disabled, true);
  assert.doesNotMatch(w.obterSolucaoRecomendada(), /PRIORIDADE:/);
});

test("prioridades persistem no histórico e rascunho sem exigir observação, e não passam para novo atendimento", async (t) => {
  const a = abrir(t),
    { w, doc } = a;
  radio(a, "hw_3", "Defeito");
  doc.getElementById("prioridade_hw_3").checked = true;
  const n = await w.salvarOS("Em Diagnóstico");
  assert.deepEqual(Array.from(w.getHistorico()[0].preOrcamento.prioridades), [
    "hw_3",
  ]);
  w.reiniciarFormulario();
  w.carregarOSNoFormulario(n);
  assert.equal(doc.getElementById("prioridade_hw_3").checked, true);
  w.salvarRascunho();
  const outro = abrir(t, {
    storage: { [cfg.rascunhoKey]: w.localStorage.getItem(cfg.rascunhoKey) },
  });
  assert.equal(outro.doc.getElementById("prioridade_hw_3").checked, true);
  assert.equal(outro.doc.getElementById("prioridade_hw_3").disabled, false);
  w.reiniciarFormulario();
  assert.equal(doc.getElementById("prioridade_hw_3").checked, false);
});

test("serviços automáticos incluem somente itens autorizados e não duplicam MO nem taxas", (t) => {
  const a = abrir(t),
    { w, doc } = a;
  pecas(a);
  w.alternarModo("checkout", true);
  assert.equal(
    doc.getElementById("servicosRealizados").value,
    "Troca de Bateria",
  );
  assert.equal(w.eval("financeiroAprovado"), false);
  w.eval(
    "registrosOS.find(r=>r.id==='bat').selecionado=false;registrosOS.find(r=>r.id==='tela').selecionado=true",
  );
  w.alternarModo("os", true);
  w.alternarModo("checkout", true);
  assert.equal(doc.getElementById("servicosRealizados").value, "Troca de Tela");
  assert.match(w.gerarMensagemLaudoSaida("2026-0001"), /Troca de Tela/);
});

test("edição manual de serviços é preservada; botão restaura automação e mudança invalida laudo", (t) => {
  const a = abrir(t),
    { w, doc } = a;
  pecas(a);
  w.alternarModo("checkout", true);
  editar(a, "servicosRealizados", "Limpeza e ajuste real");
  w.eval("registrosOS.find(r=>r.id==='tela').selecionado=true");
  w.alternarModo("os", true);
  w.alternarModo("checkout", true);
  assert.equal(
    doc.getElementById("servicosRealizados").value,
    "Limpeza e ajuste real",
  );
  w.eval("laudoSaidaEnviado=true");
  doc.getElementById("btnUsarServicosAutorizados").click();
  assert.equal(
    doc.getElementById("servicosRealizados").value,
    "Troca de Bateria; Troca de Tela",
  );
  assert.equal(w.eval("laudoSaidaEnviado"), false);
  editar(a, "servicosRealizados", "");
  w.atualizarEstadoEnvio();
  assert.equal(doc.getElementById("servicosRealizados").value, "");
});

test("serviços automáticos persistem em OS e rascunho; OS legada manual não é sobrescrita", async (t) => {
  const a = abrir(t),
    { w, doc } = a;
  pecas(a);
  w.alternarModo("checkout", true);
  const n = await w.salvarOS("Em Manutenção");
  assert.equal(w.getHistorico()[0].checkout.servicosAutomaticos, true);
  w.salvarRascunho();
  const outro = abrir(t, {
    storage: { [cfg.rascunhoKey]: w.localStorage.getItem(cfg.rascunhoKey) },
  });
  outro.w.eval("registrosOS.find(r=>r.id==='tela').selecionado=true");
  outro.w.alternarModo("checkout", true);
  assert.match(
    outro.doc.getElementById("servicosRealizados").value,
    /Troca de Tela/,
  );
  const h = w.getHistorico();
  h[0].checkout.servicosRealizados = "Serviço legado real";
  delete h[0].checkout.servicosAutomaticos;
  w.setHistorico(h);
  w.carregarOSNoFormulario(n);
  w.alternarModo("checkout", true);
  assert.equal(
    doc.getElementById("servicosRealizados").value,
    "Serviço legado real",
  );
});

test("cancelamento sugere nenhum reparo e não transforma taxas em manutenção realizada", (t) => {
  const a = abrir(t),
    { w, doc } = a;
  pecas(a);
  w.alternarModo("checkout", true);
  doc.getElementById("statusReparo").value = "Cancelamento";
  w.atualizarStatusReparo();
  w.atualizarEstadoEnvio();
  assert.equal(
    doc.getElementById("servicosRealizados").value,
    "Nenhum serviço realizado (cancelamento).",
  );
});

test("avaliação coloca cinco estrelas emoji na linha do título sem corromper na codificação WhatsApp", (t) => {
  const { w } = abrir(t);
  const msg = w.gerarMensagemCheckout("2026-0001"),
    linha = msg.split("\n").find((l) => l.includes("Avalie nosso atendimento"));
  assert.equal(linha, "*Avalie nosso atendimento* " + "\u2B50\uFE0F".repeat(5));
  const url = new URL("https://wa.me/1?text=" + encodeURIComponent(msg));
  assert.equal(url.searchParams.get("text"), msg);
  assert.doesNotMatch(msg, /[\uFFFD\uD800-\uDFFF]/);
  assert.match(msg, /Avalie de 1 a 5 estrelas/);
});

test("histórico mantém aba 4 e termos abrem aba 5 sem modal nem download; botão PDF tem texto fixo", async (t) => {
  const { w, doc } = finalizar(t);
  w.enviarMensagemComFotos = async () => true;
  let pdfs = 0;
  w.gerarPDFA4 = async () => {
    pdfs++;
  };
  w.gerarPDFTermico = async () => {
    pdfs++;
  };
  await w.enviarWhatsApp();
  assert.equal(w.getHistorico()[0].status, "Concluído");
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "checkout");
  assert.equal(
    doc.getElementById("resumoEncerramentoPDF").classList.contains("hidden"),
    true,
  );
  w.abrirWhatsApp = () => true;
  await w.enviarTermosCompletosWhatsApp();
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "historico");
  assert.equal(
    doc.getElementById("resumoEncerramentoPDF").classList.contains("hidden"),
    false,
  );
  assert.equal(doc.querySelectorAll("dialog[open]").length, 0);
  assert.equal(pdfs, 0);
  const mensagem = w.gerarMensagemCheckout("2026-0001");
  assert.doesNotMatch(
    mensagem,
    /VERSÃO PARA IMPRESSÃO|Formato solicitado|Você deseja uma cópia em PDF/,
  );
  assert.equal(
    doc.getElementById("btnPDFEncerramento").textContent,
    "Preparar PDF / escolher formato",
  );
  doc.getElementById("btnPDFEncerramento").click();
  assert.equal(doc.getElementById("dialogoEditarPDF").open, true);
  assert.equal(
    doc.querySelector('input[name="formatoPDF"]:checked').value,
    "a4",
  );
  w.fecharEditorPDF();
});

test("falha/cancelamento no resumo não pula à aba 5 nem encerra OS", async (t) => {
  const { w, doc } = finalizar(t);
  w.enviarMensagemComFotos = async () => false;
  await w.enviarWhatsApp();
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "checkout");
  assert.notEqual(w.getHistorico()[0].status, "Concluído");
  assert.equal(
    doc.getElementById("resumoEncerramentoPDF").classList.contains("hidden"),
    true,
  );
});
