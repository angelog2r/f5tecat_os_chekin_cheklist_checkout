const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const foto = (n) =>
  "data:image/jpeg;base64," + Buffer.from("foto-" + n).toString("base64");
function abrir(t) {
  const a = app();
  t.after(() => a.dom.window.close());
  a.w.getHistorico = a.w.eval("getHistorico");
  a.w.setHistorico = a.w.eval("setHistorico");
  a.w.alternarModo("checkout", true);
  return a;
}
function preparar(t) {
  const a = abrir(t),
    { w, doc } = a;
  w.setHistorico([
    {
      numero: "2026-0001",
      status: "Em Manutenção",
      fotos: {
        checkout: [foto(1), foto(2), foto(3)],
        indices: { checkout: { fotoSaida1: 0, fotoSaida2: 1, fotoSaida7: 2 } },
      },
    },
  ]);
  w.eval(
    "osSessaoNumero='2026-0001';statusOSAtual='Em Manutenção';financeiroAprovado=true;registrosOS=[{id:1,categoria:'Serviço',descricao:'Limpeza',quantidade:1,valor:100}]",
  );
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("formaPagamento").value = "PIX";
  doc.getElementById("servicosRealizados").value = "Limpeza";
  doc
    .querySelectorAll('input[name^="out_"][value="OK"]')
    .forEach((e) => (e.checked = true));
  w.atualizarEstadoEnvio();
  return a;
}

test("botão de envio está visível desde o início da aba4 e informa pendências sem desaparecer", async (t) => {
  const { w, doc } = abrir(t),
    area = doc.getElementById("avisoEnviarLaudoSaida"),
    btn = doc.getElementById("btnEnviarLaudoSaida");
  assert.equal(area.classList.contains("hidden"), false);
  assert.equal(btn.disabled, false);
  assert.match(
    doc.getElementById("pendenciasEnvioLaudoSaida").textContent,
    /foto de frente[\s\S]*foto de verso[\s\S]*foto do IMEI[\s\S]*resultado/,
  );
  assert.match(btn.textContent, /Enviar checklist de saída/);
  w.enviarMensagemComFotos = () => {
    throw Error("não deve enviar incompleto");
  };
  await w.enviarLaudoSaidaAntecipado();
  assert.equal(area.classList.contains("hidden"), false);
  assert.equal(doc.querySelectorAll("dialog[open]").length, 0);
  assert.match(
    doc.getElementById("retornoEnvioCheckout").textContent,
    /aprovação financeira/,
  );
  w.eval("financeiroAprovado=true");
  await w.enviarLaudoSaidaAntecipado();
  assert.match(
    doc.getElementById("retornoEnvioCheckout").textContent,
    /foto\(s\) de frente, verso, IMEI e resultados do checklist/,
  );
});

test("checklist completo sem IMEI mantém botão e aponta foto faltante, sem exigir entrega ou agendamento", (t) => {
  const { w, doc } = preparar(t),
    h = w.getHistorico();
  h[0].fotos.checkout.pop();
  delete h[0].fotos.indices.checkout.fotoSaida7;
  w.setHistorico(h);
  w.atualizarEstadoEnvio();
  assert.equal(
    doc.getElementById("avisoEnviarLaudoSaida").classList.contains("hidden"),
    false,
  );
  assert.equal(doc.getElementById("btnEnviarLaudoSaida").disabled, false);
  assert.match(
    doc.getElementById("pendenciasEnvioLaudoSaida").textContent,
    /foto do IMEI/,
  );
  assert.equal(doc.getElementById("tipoEntregaFinal").value, "");
});

test("envio dedicado prepara checklist, pagamento e pergunta de recebimento antes da entrega; não encerra OS nem abre popup", async (t) => {
  const { w, doc } = preparar(t);
  let captura;
  w.enviarMensagemComFotos = async (n, msg, fotos) => {
    captura = { msg, nomes: fotos.map((f) => f.name) };
    return true;
  };
  await w.enviarLaudoSaidaAntecipado();
  assert.match(captura.msg, /RELATÓRIO DE REPARO E TESTES/);
  assert.match(captura.msg, /PAGAMENTO DO ORÇAMENTO FINAL APROVADO/);
  assert.match(captura.msg, /PIX/);
  assert.match(
    captura.msg,
    /COMO DESEJA RECEBER O APARELHO\?[\s\S]*Retirada na bancada[\s\S]*Tele-entrega/,
  );
  assert.deepEqual(Array.from(captura.nomes), [
    "fotoSaida1.jpg",
    "fotoSaida2.jpg",
    "fotoSaida7.jpg",
  ]);
  assert.equal(w.getHistorico()[0].status, "Check-out Concluído");
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "checkout");
  assert.equal(doc.getElementById("tipoEntregaFinal").value, "");
  assert.equal(doc.querySelectorAll("dialog[open]").length, 0);
  assert.equal(
    doc.getElementById("avisoEnviarLaudoSaida").classList.contains("hidden"),
    false,
  );
  assert.equal(doc.getElementById("btnEnviarLaudoSaida").disabled, false);
  assert.match(
    doc.getElementById("btnEnviarLaudoSaida").textContent,
    /Reenviar checklist/,
  );
});

test("editar teste após preparar mensagem reativa botão; erro no compartilhamento mantém tentativa disponível", async (t) => {
  const { w, doc } = preparar(t);
  w.enviarMensagemComFotos = async () => true;
  await w.enviarLaudoSaidaAntecipado();
  const radio = doc.querySelector('input[name="out_3"][value="Defeito"]');
  radio.checked = true;
  radio.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.equal(w.eval("laudoSaidaEnviado"), false);
  assert.equal(doc.getElementById("btnEnviarLaudoSaida").disabled, false);
  w.enviarMensagemComFotos = async () => {
    throw Error("foto indisponível");
  };
  await w.enviarLaudoSaidaAntecipado();
  assert.equal(doc.getElementById("btnEnviarLaudoSaida").disabled, false);
  assert.equal(
    doc.getElementById("avisoEnviarLaudoSaida").classList.contains("hidden"),
    false,
  );
  assert.match(
    doc.getElementById("retornoEnvioCheckout").textContent,
    /foto indisponível/,
  );
  assert.equal(doc.querySelectorAll("dialog[open]").length, 0);
});

test("reenvio permanece disponível sem modalidade/data e preserva agendamento já confirmado", async (t) => {
  const { w, doc } = preparar(t);
  let chamadas = 0;
  w.enviarMensagemComFotos = async () => {
    chamadas++;
    return true;
  };
  await w.enviarLaudoSaidaAntecipado();
  await w.enviarLaudoSaidaAntecipado();
  assert.equal(chamadas, 2);
  assert.equal(doc.getElementById("tipoEntregaFinal").value, "");
  assert.equal(doc.getElementById("dataHoraAgendamento").value, "");
  assert.equal(w.getHistorico()[0].status, "Check-out Concluído");
  doc.getElementById("tipoEntregaFinal").value = "Tele-busca e Entrega";
  doc.getElementById("enderecoEntregaFinal").value = "Rua Teste, 1";
  doc.getElementById("dataHoraAgendamento").value = "2026-12-09T14:00";
  doc.getElementById("respostaAgendamentoEntrega").value = "Sim";
  w.atualizarStatusOS("Agendamento de Entrega");
  await w.salvarOS("Agendamento de Entrega");
  await w.enviarLaudoSaidaAntecipado();
  assert.equal(chamadas, 3);
  assert.equal(w.getHistorico()[0].status, "Agendamento de Entrega");
  assert.equal(doc.getElementById("respostaAgendamentoEntrega").value, "Sim");
  assert.equal(doc.getElementById("btnEnviarLaudoSaida").disabled, false);
});

test("IMEI pendente aponta o campo correto, sem abrir WhatsApp ou exigir modalidade", async (t) => {
  const { w, doc } = preparar(t),
    h = w.getHistorico();
  h[0].fotos.checkout.pop();
  delete h[0].fotos.indices.checkout.fotoSaida7;
  w.setHistorico(h);
  w.enviarMensagemComFotos = async () => {
    throw Error("não deve enviar sem IMEI");
  };
  await w.enviarLaudoSaidaAntecipado();
  assert.equal(doc.activeElement.id, "fotoSaida7");
  assert.match(doc.getElementById("retornoEnvioCheckout").textContent, /IMEI/);
  assert.match(
    doc.getElementById("retornoEnvioCheckout").textContent,
    /Não é necessário escolher entrega/,
  );
  assert.equal(
    doc.getElementById("retornoEnvioCheckout").closest("#avisoEnviarLaudoSaida")
      .id,
    "avisoEnviarLaudoSaida",
  );
  assert.equal(doc.getElementById("tipoEntregaFinal").value, "");
  assert.equal(w.eval("laudoSaidaEnviado"), false);
});
