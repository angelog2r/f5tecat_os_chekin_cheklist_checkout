const test = require("node:test");
const assert = require("node:assert/strict");
const cfg = require("../config.mjs").default;
const { app } = require("./helpers/app.cjs");
const foto = (n) =>
  `data:image/jpeg;base64,${Buffer.from("foto" + n).toString("base64")}`;
function preparar(t, options) {
  const a = app(options);
  t.after(() => a.dom.window.close());
  const { w, doc } = a;
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("aparelhoRecebido").checked = true;
  w.alternarModo("tecnico", true);
  doc
    .querySelectorAll('input[name^="hw_"][value="OK"]')
    .forEach((el) => (el.checked = true));
  for (const id of ["fotoEntrada1", "fotoEntrada2"])
    Object.defineProperty(doc.getElementById(id), "files", {
      configurable: true,
      value: [new w.File(["foto"], id + ".jpg")],
    });
  w.converterFotoBase64 = async (id) =>
    ["fotoEntrada1", "fotoEntrada2"].includes(id) ? foto(id) : null;
  w.reservarJanelaWhatsApp = () => ({
    closed: false,
    location: {},
    close() {
      this.closed = true;
    },
  });
  w.mostrarOpcoesDialogo = async () => "ok";
  w.alternarModo("os", true);
  return a;
}
function defeitoComValores(w, doc) {
  doc.querySelector('input[name="hw_3"][value="Defeito"]').checked = true;
  w.sincronizarPecasChecklist();
  w.eval(
    'registrosOS.forEach(r=>{r.valor=100; registrarAjusteChecklist(r,"valor",100);})',
  );
  w.renderizarRegistrosOS();
}

test("diagnóstico totalmente preenchido continua pronto na aba 3 e envia uma única vez", async (t) => {
  const { w, doc } = preparar(t);
  defeitoComValores(w, doc);
  let envios = 0;
  assert.equal(w.obterPendenciasDiagnostico().length, 0);
  assert.equal(w.obterPendenciasDiagnostico().length === 0, true);
  w.enviarMensagemComFotos = async (n, txt, arquivos) => {
    envios++;
    assert.equal(arquivos.length, 2);
    return true;
  };
  await w.reenviarPreOrcamento();
  assert.equal(envios, 1);
  assert.equal(w.eval("preOrcamentoEnviado"), true);
  assert.equal(w.eval("financeiroAprovado"), false);
  assert.equal(doc.getElementById("btnModoCheckout").disabled, true);
});

test("retirar peça do orçamento não apaga diagnóstico concluído nem recria a peça na sincronização", (t) => {
  const { w, doc } = preparar(t);
  defeitoComValores(w, doc);
  w.removerRegistroOS("checklist_hw_3");
  assert.equal(w.eval("radioValor('hw_3')"), "Defeito");
  assert.equal(w.obterPendenciasDiagnostico().length === 0, true);
  w.sincronizarPecasChecklist();
  assert.equal(w.eval('registrosOS.some(r=>r.id==="checklist_hw_3")'), false);
  assert.equal(w.obterPendenciasDiagnostico().length, 0);
});

test("remoção de peça preserva checklist e escolha do orçamento após salvar/reabrir a OS", async (t) => {
  const { w, doc } = preparar(t);
  defeitoComValores(w, doc);
  w.removerRegistroOS("checklist_hw_3");
  const numero = await w.salvarOS("Em Orçamento");
  w.carregarOSNoFormulario(numero);
  w.alternarModo("os", true);
  assert.equal(w.eval("radioValor('hw_3')"), "Defeito");
  w.sincronizarPecasChecklist();
  assert.equal(w.eval('registrosOS.some(r=>r.id==="checklist_hw_3")'), false);
  assert.equal(w.obterPendenciasDiagnostico().length === 0, true);
});

test("voltar a testar uma peça permite sugeri-la novamente sem perder outros resultados", (t) => {
  const { w, doc } = preparar(t);
  defeitoComValores(w, doc);
  w.removerRegistroOS("checklist_hw_3");
  doc.querySelector('input[name="hw_3"][value="OK"]').checked = true;
  w.sincronizarPecasChecklist();
  doc.querySelector('input[name="hw_3"][value="Defeito"]').checked = true;
  w.sincronizarPecasChecklist();
  assert.equal(w.eval('registrosOS.some(r=>r.id==="checklist_hw_3")'), true);
  assert.equal(w.eval("radioValor('hw_4')"), "OK");
});

test("fotos salvas são reconhecidas sem obrigar reanexar arquivos", async (t) => {
  const { w, doc } = preparar(t);
  const numero = await w.salvarOS("Em Orçamento");
  w.carregarOSNoFormulario(numero);
  w.alternarModo("os", true);
  for (const id of ["fotoEntrada1", "fotoEntrada2"])
    Object.defineProperty(doc.getElementById(id), "files", {
      configurable: true,
      value: [],
    });
  assert.equal(doc.getElementById("fotoEntrada1").files.length, 0);
  assert.equal(w.obterPendenciasDiagnostico().length, 0);
  assert.equal(w.obterPendenciasDiagnostico().length === 0, true);
});

test("foto realmente ausente informa frente/verso, abre aba 2 e foca o anexo sem iniciar upload", async (t) => {
  const { w, doc } = preparar(t);
  let mensagem;
  Object.defineProperty(doc.getElementById("fotoEntrada2"), "files", {
    value: [],
    configurable: true,
  });
  w.mostrarOpcoesDialogo = async (txt) => {
    mensagem = txt;
    return "ok";
  };
  w.enviarMensagemComFotos = () => {
    throw Error("Não deve enviar");
  };
  assert.equal(await w.reenviarPreOrcamento(), false);
  assert.match(mensagem, /foto de verso/);
  assert.doesNotMatch(mensagem, /preços do diagnóstico/);
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "tecnico");
  assert.equal(doc.activeElement.id, "fotoEntrada2");
  assert.equal(doc.activeElement.getAttribute("aria-invalid"), "true");
});

test("valor ausente aponta a peça correta e mantém a aba de orçamento", async (t) => {
  const { w, doc } = preparar(t);
  defeitoComValores(w, doc);
  w.eval('registrosOS.find(r=>r.id==="checklist_hw_3").valor=0');
  w.renderizarRegistrosOS();
  let mensagem;
  w.mostrarOpcoesDialogo = async (txt) => {
    mensagem = txt;
    return "ok";
  };
  await w.reenviarPreOrcamento();
  assert.match(mensagem, /Informe o valor/);
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "os");
  assert.equal(
    doc.activeElement.closest(".registro-item").dataset.registroId,
    "checklist_hw_3",
  );
});

test("confirmação de coleta e resultado de hardware são discriminados sem relaxar obrigatoriedades", (t) => {
  const { w, doc } = preparar(t);
  doc.getElementById("servicoEntrega").value = "Sim";
  doc.querySelector('input[name="hw_4"]:checked').checked = false;
  const pendencias = Array.from(w.obterPendenciasDiagnostico(), (p) => p.texto);
  assert.ok(pendencias.some((p) => /agendamento de coleta/.test(p)));
  assert.ok(pendencias.some((p) => /Checklist: informe o resultado/.test(p)));
  assert.equal(w.obterPendenciasDiagnostico().length === 0, false);
});

test("comodato é validado na mensagem própria, sem bloquear laudo do aparelho do cliente", (t) => {
  const { w, doc } = preparar(t);
  doc.querySelector('input[name="comodato"][value^="Sim"]').checked = true;
  doc.querySelector(
    'input[name="disponibilidadeComodato"][value="Não"]',
  ).checked = true;
  assert.equal(w.obterPendenciasDiagnostico().length === 0, true);
  doc.querySelector(
    'input[name="disponibilidadeComodato"][value="Sim"]',
  ).checked = true;
  const pendencias = Array.from(w.pendenciasComodatoTecnico(), (p) => p.texto);
  assert.ok(pendencias.some((p) => /Comodato: preencha descrição/.test(p)));
  assert.ok(pendencias.some((p) => /Comodato: anexe a foto de frente/.test(p)));
  assert.equal(w.obterPendenciasDiagnostico().length === 0, true);
});

test("rascunho conserva a peça removida do orçamento sem desmarcar o checklist", (t) => {
  const { w, doc } = preparar(t);
  defeitoComValores(w, doc);
  w.removerRegistroOS("checklist_hw_3");
  w.salvarRascunho();
  const armazenamento = w.localStorage.getItem(cfg.rascunhoKey);
  const b = app({ storage: { [cfg.rascunhoKey]: armazenamento } });
  t.after(() => b.dom.window.close());
  assert.equal(b.w.eval("radioValor('hw_3')"), "Defeito");
  b.w.sincronizarPecasChecklist();
  assert.equal(b.w.eval('registrosOS.some(r=>r.id==="checklist_hw_3")'), false);
});

test("rascunho afetado pela versão antiga recupera Defeito a partir do ajuste salvo, sem recolocar a peça", (t) => {
  const { w, doc } = preparar(t);
  defeitoComValores(w, doc);
  w.removerRegistroOS("checklist_hw_3");
  doc.querySelector('input[name="hw_3"]:checked').checked = false; // reproduz o bug antigo
  w.salvarRascunho();
  const armazenamento = w.localStorage.getItem(cfg.rascunhoKey);
  const b = app({ storage: { [cfg.rascunhoKey]: armazenamento } });
  t.after(() => b.dom.window.close());
  assert.equal(b.w.eval("radioValor('hw_3')"), "Defeito");
  b.w.sincronizarPecasChecklist();
  assert.equal(b.w.eval('registrosOS.some(r=>r.id==="checklist_hw_3")'), false);
});

test("recuperação legada não inventa resultado sem evidência válida nem sobrescreve resultado informado", (t) => {
  const { w, doc } = preparar(t);
  doc.querySelector('input[name="hw_3"]:checked').checked = false;
  w.recuperarChecklistDeAjustesLegados({
    hw_3: { valor: "100" },
    hw_4: { valor: 100 },
  });
  assert.equal(doc.querySelector('input[name="hw_3"]:checked'), null);
  assert.equal(w.eval("radioValor('hw_4')"), "OK");
});

test("primeiro envio principal é estimativa pendente; seguinte confirma escolhas e valores finais", async (t) => {
  const { w, doc } = preparar(t);
  defeitoComValores(w, doc);
  assert.equal(doc.getElementById("statusReparo").value, "Pendente");
  let estimativa;
  w.enviarMensagemComFotos = async (n, txt) => {
    estimativa = txt;
    return true;
  };
  await w.enviarWhatsApp();
  assert.match(estimativa, /PRÉ-ORÇAMENTO/);
  assert.doesNotMatch(estimativa, /CONFIRMAÇÃO DAS ESCOLHAS/);
  assert.equal(w.eval("preOrcamentoEnviado"), true);
  assert.equal(w.eval("financeiroAprovado"), false);
  const numero = w.eval("osSessaoNumero");
  assert.equal(
    w.eval("getHistorico()")[0].diagnostico.statusReparo,
    "Pendente",
  );
  doc.getElementById("formaPagamento").value = "PIX";
  let final;
  w.abrirWhatsApp = (url) => {
    final = new URL(url).searchParams.get("text");
    return true;
  };
  await w.enviarWhatsApp();
  assert.match(final, /CONFIRMAÇÃO DAS ESCOLHAS/);
  assert.match(final, /REGISTRO DAS ESCOLHAS DO CLIENTE/);
  assert.equal(w.eval("getHistorico()").length, 1);
  assert.equal(w.eval("osSessaoNumero"), numero);
  assert.equal(w.eval("financeiroAprovado"), false);
});
