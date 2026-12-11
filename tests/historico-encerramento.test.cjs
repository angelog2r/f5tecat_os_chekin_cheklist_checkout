const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
function abrir(t) {
  const a = app();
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
function pecas(a) {
  a.w.eval(
    `registrosOS=[{id:'bat',categoria:'Peça',descricao:'Bateria',quantidade:1,valor:100},{id:'tela',categoria:'Peça',descricao:'Tela',quantidade:1,valor:200,selecionado:false},{id:'checklist_mao_de_obra',categoria:'Serviço',descricao:'Mão de obra (MO)',quantidade:1,valor:50},{id:'taxa_x',categoria:'Serviço',descricao:'Taxa de teste',quantidade:1,valor:10}]`,
  );
}
function atendimento(t, extraOS) {
  const a = abrir(t),
    { w, doc } = a;
  const foto = "data:image/jpeg;base64,YWJj";
  w.setHistorico([
    {
      numero: "2026-0001",
      status: "Concluído",
      criadoEm: "2026-12-03T12:00:00Z",
      atualizadoEm: "2026-12-04T12:00:00Z",
      cliente: { nome: "Maria da Silva", telefone: "(51) 99999-0000" },
      checkout: { financeiroAprovado: true },
      fotos: {
        checkin: [foto],
        checkout: [foto, foto, foto],
        indices: { checkout: { fotoSaida1: 0, fotoSaida2: 1, fotoSaida7: 2 } },
      },
      ...(extraOS || {}),
    },
  ]);
  w.eval(
    "osSessaoNumero='2026-0001';financeiroAprovado=true;statusOSAtual='Concluído'",
  );
  pecas(a);
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("cliente").value = "Maria da Silva";
  doc.getElementById("modelo").value = "Galaxy A54";
  doc.getElementById("senha").value = "SEGREDO-123";
  doc.getElementById("formaPagamento").value = "PIX";
  doc.getElementById("statusReparo").value = "Aprovado";
  w.alternarModo("checkout", true);
  doc
    .querySelectorAll('input[name^="out_"][value="OK"]')
    .forEach((e) => (e.checked = true));
  doc.getElementById("tipoEntregaFinal").value = "Retirada na loja";
  doc.getElementById("dataHoraAgendamento").value = "2027-01-15T10:00";
  doc.getElementById("chkAparelhoTestado").checked = true;
  doc.getElementById("respostaAgendamentoEntrega").value = "Sim";
  w.eval("laudoSaidaEnviado=true");
  return a;
}
function mockPDFTexto(w, largura) {
  const textos = [];
  w.gerarQRCodeDataURL = async () => null;
  w.jspdf = {
    jsPDF: function () {
      return {
        internal: { pageSize: { getWidth: () => largura } },
        setFontSize() {},
        setFont() {},
        setDrawColor() {},
        setFillColor() {},
        line() {},
        rect() {},
        text(t) {
          textos.push(String(t));
        },
        splitTextToSize: (t) => [String(t)],
        addPage() {},
        addImage() {},
        save() {},
      };
    },
  };
  return textos;
}

test("T1: cabeçalho do histórico traz nº da OS e datas de abertura e encerramento", (t) => {
  const { w } = atendimento(t);
  const m = w.gerarMensagemCheckout("2026-0001");
  assert.match(m, /\*HISTÓRICO DE ATENDIMENTO — OS 2026-0001\*/);
  assert.match(m, /- Abertura: \*03\/12\/2026\*/);
  assert.match(m, /- Encerramento: \*04\/12\/2026\*/);
  assert.doesNotMatch(m, /RESUMO COMPLETO DO ATENDIMENTO/);
});
test("T2: garantia conta 90 dias a partir do encerramento, não da abertura", (t) => {
  const { w } = atendimento(t);
  const m = w.gerarMensagemCheckout("2026-0001");
  assert.match(
    m,
    /- Garantia: \*até 04\/03\/2027\* \(90 dias a partir do encerramento do atendimento\)/,
  );
  assert.doesNotMatch(m, /03\/03\/2027/);
});
test("T3: resposta ao orçamento e aprovação financeira são explícitas", (t) => {
  const { w } = atendimento(t);
  const m = w.gerarMensagemCheckout("2026-0001");
  assert.match(m, /- Resposta do cliente ao orçamento: \*Aprovado\*/);
  assert.match(m, /- Aprovação financeira: \*Confirmada\*/);
});
test("T4: itens adiados aparecem em seção própria", (t) => {
  const { w } = atendimento(t);
  const m = w.gerarMensagemCheckout("2026-0001");
  assert.match(m, /\*ITENS NÃO INCLUÍDOS \(FICAM PARA DEPOIS\)\*/);
  assert.match(m, /- \*Tela\*/);
});
test("T5: taxas são discriminadas em seção própria sem duplicar o total", (t) => {
  const { w } = atendimento(t);
  const m = w.gerarMensagemCheckout("2026-0001");
  assert.match(
    m,
    /\*TAXAS\*\n- Taxa de teste: \*R\$ 10,00\*\n- Total de taxas: \*R\$ 10,00\*/,
  );
  assert.match(m, /- Total: \*R\$ 160,00\*/);
});
test("T6: prioridades e observações do pré-orçamento têm linhas próprias", (t) => {
  const a = atendimento(t),
    { w, doc } = a;
  radio(a, "hw_3", "Defeito");
  const c = doc.getElementById("prioridade_hw_3");
  c.checked = true;
  c.dispatchEvent(new w.Event("change", { bubbles: true }));
  doc.getElementById("preOrcamentoObs").value =
    "Cliente preferiu reparar só a tela";
  const m = w.gerarMensagemCheckout("2026-0001");
  const nome = w.eval("itensHardware[3]");
  assert.match(
    m,
    new RegExp(
      "- Prioridades: \\*" +
        nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") +
        "\\*",
    ),
  );
  assert.match(m, /- Observações: \*Cliente preferiu reparar só a tela\*/);
});
test("T7: aparelho testado é confirmado por escrito", (t) => {
  const { w } = atendimento(t);
  const m = w.gerarMensagemCheckout("2026-0001");
  assert.match(m, /- Aparelho testado e funcionando plenamente: \*Sim\*/);
});
test("T8: aceite continua registrado, sem anexar termos ao histórico final", (t) => {
  const a = atendimento(t),
    { w, doc } = a;
  doc.getElementById("aceiteTermos").checked = true;
  w.registrarAceiteLocal();
  const evidencia = w.textoEvidenciaAceite();
  assert.ok(evidencia.length > 0);
  const m = w.gerarMensagemCheckout("2026-0001");
  assert.ok(!m.includes(evidencia));
  assert.doesNotMatch(m, /TERMOS COMPLETOS|RESUMO DOS TERMOS/);
  assert.equal(doc.getElementById("aceiteTermos").checked, true);
});
test("T9: cancelamento lista itens retirados, informa Não verdadeiro e não oferece garantia", (t) => {
  const a = atendimento(t),
    { w, doc } = a;
  doc.getElementById("statusReparo").value = "Cancelamento";
  doc.getElementById("chkAparelhoTestado").checked = false;
  doc.getElementById("confirmacaoAparelhoTestado").value = "Não";
  w.eval(
    `registrosCancelados=[{id:'bat',categoria:'Peça',descricao:'Bateria',quantidade:1,valor:100},{id:'tela',categoria:'Peça',descricao:'Tela',quantidade:1,valor:200}]`,
  );
  const mc = w.gerarMensagemCancelamento("2026-0001");
  assert.match(mc, /\*ITENS RETIRADOS DO ORÇAMENTO\*/);
  assert.match(mc, /- \*Bateria\*/);
  const m = w.gerarMensagemCheckout("2026-0001");
  assert.match(m, /\*ITENS RETIRADOS DO ORÇAMENTO\*/);
  assert.match(
    m,
    /- Resposta do cliente ao orçamento: \*Cancelado — devolver sem reparo\*/,
  );
  assert.doesNotMatch(m, /^- Garantia:/m);
  assert.match(m, /Aparelho testado e funcionando plenamente: \*Não\*/);
  assert.doesNotMatch(m, /Aparelho testado e funcionando plenamente: \*Sim\*/);
});
test("T10: negrito só na resposta, sem espaço antes do asterisco final", (t) => {
  const { w } = atendimento(t);
  assert.equal(
    w.respostaEmNegritoWhatsApp("reserva mia2lite "),
    "*reserva mia2lite*",
  );
  assert.equal(
    w.respostaEmNegritoWhatsApp("*reserva mia2lite *"),
    "*reserva mia2lite*",
  );
  const m = w.gerarMensagemCheckout("2026-0001");
  for (const [, conteudo] of m.matchAll(/\*([^*]*)\*/g))
    assert.ok(
      conteudo.length > 0 && !/^\s|\s$/.test(conteudo),
      `negrito quebrado: *${conteudo}*`,
    );
});
test("T11: histórico não traz recebido/saldo, PDF, unidade/kit, desistência, acessórios nem senha", (t) => {
  const { w } = atendimento(t);
  const m = w.gerarMensagemCheckout("2026-0001");
  for (const trecho of [
    "Recebido:",
    "Saldo pendente",
    "VERSÃO PARA IMPRESSÃO",
    "Formato solicitado",
    "Unidade:",
    "Kit:",
    "DESISTÊNCIA",
    "ENTREGA DOS ACESSÓRIOS",
  ])
    assert.doesNotMatch(
      m,
      new RegExp(trecho.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
      trecho,
    );
  assert.doesNotMatch(m, /SEGREDO-123/);
});
test("T12: PDF usa a mesma garantia do histórico (encerramento + 90 dias)", async (t) => {
  const a = abrir(t),
    { w } = a;
  const os = {
    numero: "2026-0001",
    status: "Concluído",
    criadoEm: "2026-12-03T12:00:00Z",
    atualizadoEm: "2026-12-04T12:00:00Z",
    fotos: { checkin: [], checkout: [] },
  };
  w.setHistorico([os]);
  const tA4 = mockPDFTexto(w, 210);
  await w.gerarPDFA4(os.numero, os);
  assert.ok(
    tA4.some((x) => x.includes("Garantia: 04/03/2027")),
    "A4",
  );
  assert.ok(
    !tA4.some((x) => x.includes("Garantia: 03/03/2027")),
    "A4 não usa abertura",
  );
  const t58 = mockPDFTexto(w, 58);
  await w.gerarPDFTermico(os.numero, 58, os);
  assert.ok(
    t58.some((x) => x.includes("Garantia: 04/03/2027")),
    "58mm",
  );
});
test("T13: ordem das seções do histórico", (t) => {
  const { w } = atendimento(t);
  const m = w.gerarMensagemCheckout("2026-0001");
  const ordem = [
    "*HISTÓRICO DE ATENDIMENTO",
    "*RESPOSTA AO ORÇAMENTO",
    "*ITENS NÃO INCLUÍDOS",
    "*TAXAS*",
    "*GARANTIA*",
  ];
  let pos = -1;
  for (const trecho of ordem) {
    const i = m.indexOf(trecho);
    assert.ok(i > pos, trecho);
    pos = i;
  }
});
test("botão de envio do pré-orçamento fica na aba 3, acima do botão de orçamento final", (t) => {
  const { doc } = abrir(t);
  const botao = doc.getElementById("btnReenviarPreOrcamento");
  assert.equal(botao.closest("section[role=tabpanel]").id, "blocoOS");
  assert.ok(
    botao.compareDocumentPosition(doc.getElementById("statusReparoField")) & 4,
  );
});
