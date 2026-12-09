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
function preparar(t) {
  const a = abrir(t),
    { w, doc } = a;
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("formaPagamento").value = "PIX";
  doc.querySelector('input[name="hw_3"][value="Defeito"]').checked = true;
  doc.querySelector('input[name="hw_4"][value="Defeito"]').checked = true;
  w.eval(
    `registrosOS=[{id:'checklist_hw_3',origem:'checklist',chave:'hw_3',categoria:'Peça',descricao:itensHardware[3],quantidade:1,valor:90,selecionado:false},{id:'checklist_hw_4',origem:'checklist',chave:'hw_4',categoria:'Peça',descricao:itensHardware[4],quantidade:1,valor:30},{id:'mo',categoria:'Serviço',descricao:'Mão de obra',quantidade:1,valor:70}]`,
  );
  return a;
}
const valor = (w, n) => w.eval(`radioValor(${JSON.stringify(n)})`);

test("defeito e observação usam negrito sem espaço junto ao asterisco, mesmo com formatação colada", (t) => {
  const { w, doc } = abrir(t);
  doc.getElementById("defeito").value = "  *Bateria fraca * ";
  doc.getElementById("observacao").value = " **Aro arranhado **  ";
  const msg = w.secaoAparelho();
  assert.match(msg, /- Defeito: \*Bateria fraca\*/);
  assert.match(msg, /- Obs\.: \*Aro arranhado\*/);
  assert.doesNotMatch(msg, /fraca \*|arranhado \*|\*\*Bateria/);
  doc.getElementById("observacao").value = "  ";
  assert.doesNotMatch(w.secaoAparelho(), /- Obs\.:/);
  assert.match(
    new URL("https://wa.me/1?text=" + encodeURIComponent(msg)).searchParams.get(
      "text",
    ),
    /Defeito: \*Bateria fraca\*/,
  );
});

test("diagnóstico permite reenvio após sucesso e recuperação, sem aprovar financeiro", async (t) => {
  const { w, doc } = preparar(t);
  w.alternarModo("os", true);
  w.obterPendenciasDiagnostico = () => [];
  w.reservarJanelaWhatsApp = () => null;
  let envios = 0;
  w.enviarMensagemComFotos = async () => {
    envios++;
    return true;
  };
  await w.reenviarPreOrcamento();
  assert.equal(envios, 1);
  assert.equal(doc.getElementById("btnReenviarPreOrcamento").disabled, false);
  assert.match(
    doc.querySelector("#btnReenviarPreOrcamento span").textContent,
    /Reenviar/,
  );
  await w.reenviarPreOrcamento();
  assert.equal(envios, 2);
  assert.equal(w.eval("financeiroAprovado"), false);
  w.salvarRascunho();
  const outro = abrir(t, {
    storage: {
      [cfg.rascunhoKey]: w.localStorage.getItem(cfg.rascunhoKey),
      [cfg.storageKey]: w.localStorage.getItem(cfg.storageKey),
    },
  });
  assert.equal(
    outro.doc.getElementById("btnReenviarPreOrcamento").disabled,
    false,
  );
  w.reiniciarFormulario();
  assert.equal(doc.getElementById("btnReenviarPreOrcamento").disabled, false);
  w.alternarModo("os", true);
  doc.getElementById("telefone").value = "(51) 99999-0000";
  w.enviarMensagemComFotos = async () => false;
  await w.reenviarPreOrcamento();
  assert.equal(doc.getElementById("btnReenviarPreOrcamento").disabled, false);
  assert.equal(w.eval("preOrcamentoEnviado"), false);
});

test("checkout preenche somente defeito documentado e não autorizado, com aviso e sem aprovar financeiro", (t) => {
  const { w, doc } = preparar(t);
  w.alternarModo("checkout", true);
  assert.equal(valor(w, "out_3"), "Defeito");
  assert.equal(valor(w, "out_4"), "Não informado");
  assert.equal(valor(w, "out_0"), "Não informado");
  assert.equal(
    doc.getElementById("avisoDefeitosPorEscolha").classList.contains("hidden"),
    false,
  );
  assert.match(
    doc.getElementById("avisoDefeitosPorEscolha").textContent,
    /Não reparados por escolha do cliente/,
  );
  assert.equal(w.eval("financeiroAprovado"), false);
  assert.equal(w.eval("laudoSaidaEnviado"), false);
  const texto = w.gerarMensagemLaudoSaida("2026-0001");
  assert.match(texto, /DEFEITOS MANTIDOS POR ESCOLHA DO CLIENTE/);
  assert.match(texto, /não incluído no reparo por escolha do cliente/);
});

test("teste individual já preenchido não é sobrescrito e Marcar Todos OK preserva defeito adiado", (t) => {
  const { w, doc } = preparar(t);
  doc.querySelector('input[name="out_4"][value="Não Testado"]').checked = true;
  w.alternarModo("checkout", true);
  w.marcarTodosOK("out");
  assert.equal(valor(w, "out_3"), "Defeito");
  const ok = doc.querySelector('input[name="out_3"][value="OK"]');
  ok.checked = true;
  ok.dispatchEvent(new w.Event("change", { bubbles: true }));
  w.alternarModo("tecnico", true);
  w.alternarModo("checkout", true);
  assert.equal(valor(w, "out_3"), "OK");
  assert.doesNotMatch(
    w.gerarMensagemLaudoSaida("2026-0001"),
    /DEFEITOS MANTIDOS POR ESCOLHA DO CLIENTE/,
  );
  w.marcarTodosOK("out");
  assert.equal(valor(w, "out_3"), "OK");
});

test("reautorizar reparo limpa somente a marcação automática, sem apagar teste manual", (t) => {
  const { w, doc } = preparar(t);
  w.alternarModo("checkout", true);
  w.eval("registrosOS.find(r=>r.chave==='hw_3').selecionado=true");
  w.alternarModo("os", true);
  w.alternarModo("checkout", true);
  assert.equal(valor(w, "out_3"), "Não informado");
  w.eval("registrosOS.find(r=>r.chave==='hw_3').selecionado=false");
  w.alternarModo("os", true);
  w.alternarModo("checkout", true);
  const defeito = doc.querySelector('input[name="out_3"][value="Defeito"]');
  defeito.checked = true;
  defeito.dispatchEvent(new w.Event("change", { bubbles: true }));
  w.eval("registrosOS.find(r=>r.chave==='hw_3').selecionado=true");
  w.alternarModo("os", true);
  w.alternarModo("checkout", true);
  assert.equal(valor(w, "out_3"), "Defeito");
});

test("origem do preenchimento automático persiste em histórico/rascunho e não vaza para novo atendimento", async (t) => {
  const { w, doc } = preparar(t);
  w.alternarModo("checkout", true);
  const numero = await w.salvarOS("Em Manutenção");
  assert.deepEqual(Array.from(w.getHistorico()[0].checkout.saidaPorEscolha), [
    "out_3",
  ]);
  assert.deepEqual(
    Array.from(w.defeitosMantidosPorEscolha(w.getHistorico()[0])),
    [w.eval("itensHardware[3]")],
  );
  w.carregarOSNoFormulario(numero);
  w.alternarModo("checkout", true);
  assert.equal(valor(w, "out_3"), "Defeito");
  w.salvarRascunho();
  const outro = abrir(t, {
    storage: {
      [cfg.rascunhoKey]: w.localStorage.getItem(cfg.rascunhoKey),
      [cfg.storageKey]: w.localStorage.getItem(cfg.storageKey),
    },
  });
  outro.w.eval("registrosOS.find(r=>r.chave==='hw_3').selecionado=true");
  outro.w.alternarModo("checkout", true);
  assert.equal(valor(outro.w, "out_3"), "Não informado");
  w.reiniciarFormulario();
  w.alternarModo("checkout", true);
  assert.equal(valor(w, "out_3"), "Não informado");
  assert.equal(
    doc.getElementById("avisoDefeitosPorEscolha").classList.contains("hidden"),
    true,
  );
});

test("item sem defeito na entrada e serviço adiado não criam falso defeito; cancelamento mantém só defeitos constatados", (t) => {
  const { w, doc } = preparar(t);
  doc.querySelector('input[name="hw_3"][value="OK"]').checked = true;
  w.eval(
    "registrosOS.push({id:100,categoria:'Serviço',descricao:itensHardware[0],quantidade:1,valor:10,selecionado:false})",
  );
  w.alternarModo("checkout", true);
  assert.equal(valor(w, "out_3"), "Não informado");
  assert.equal(valor(w, "out_0"), "Não informado");
  doc.getElementById("statusReparo").value = "Cancelamento";
  w.atualizarStatusReparo();
  w.alternarModo("checkout", true);
  assert.equal(valor(w, "out_4"), "Defeito");
  assert.equal(valor(w, "out_3"), "Não informado");
});

test("Tele-Busca é exibido com B maiúsculo, mantendo valor legado do select e agendamento", async (t) => {
  const { w, doc } = preparar(t);
  const opcao = doc.querySelector(
    '#tipoEntregaFinal option[value="Tele-busca e Entrega"]',
  );
  assert.equal(opcao.textContent, "Tele-Busca e Entrega");
  doc.getElementById("tipoEntregaFinal").value = "Tele-busca e Entrega";
  doc.getElementById("dataHoraAgendamento").value = "2027-01-15T10:00";
  doc.getElementById("respostaAgendamentoEntrega").value = "Sim";
  let mensagem;
  w.abrirWhatsApp = (url) => {
    mensagem = new URL(url).searchParams.get("text");
    return true;
  };
  await w.enviarConfirmacaoAgendamento();
  assert.match(mensagem, /Modalidade:\* Tele-Busca e Entrega/);
  assert.doesNotMatch(mensagem, /Tele-busca/);
  assert.equal(w.eval("statusOSAtual"), "Agendamento de Entrega");
  assert.match(w.gerarMensagemLaudoSaida("2026-0001"), /Tele-entrega/);
  assert.doesNotMatch(w.gerarMensagemCheckout("2026-0001"), /Tele-busca/);
});

test("novo preenchimento automático invalida laudo anterior para não liberar encerramento com resultado antigo", async (t) => {
  const { w } = preparar(t);
  const numero = await w.salvarOS("Em Manutenção");
  w.eval("laudoSaidaEnviado=true");
  const h = w.getHistorico();
  h[0].checkout.laudoSaidaEnviado = true;
  w.setHistorico(h);
  w.alternarModo("checkout", true);
  assert.equal(valor(w, "out_3"), "Defeito");
  assert.equal(w.eval("laudoSaidaEnviado"), false);
  assert.equal(
    w.getHistorico().find((o) => o.numero === numero).checkout
      .laudoSaidaEnviado,
    false,
  );
});

test("pré-diagnóstico bloqueia clique duplicado somente durante o envio e libera nova tentativa", async (t) => {
  const { w, doc } = preparar(t);
  w.alternarModo("tecnico", true);
  w.obterPendenciasDiagnostico = () => [];
  w.reservarJanelaWhatsApp = () => null;
  let liberar, iniciou;
  const aguardarInicio = new Promise((r) => (iniciou = r));
  let envios = 0;
  w.enviarMensagemComFotos = () => {
    envios++;
    iniciou();
    return new Promise((r) => (liberar = r));
  };
  const primeiro = w.reenviarPreOrcamento();
  await aguardarInicio;
  assert.equal(doc.getElementById("btnReenviarPreOrcamento").disabled, true);
  assert.equal(await w.reenviarPreOrcamento(), false);
  assert.equal(envios, 1);
  liberar(true);
  await primeiro;
  assert.equal(doc.getElementById("btnReenviarPreOrcamento").disabled, false);
  assert.equal(w.eval("financeiroAprovado"), false);
  w.enviarMensagemComFotos = async () => {
    envios++;
    return false;
  };
  await w.reenviarPreOrcamento();
  assert.equal(envios, 2);
  assert.equal(doc.getElementById("btnReenviarPreOrcamento").disabled, false);
  assert.equal(w.eval("preOrcamentoEnviado"), true);
});
