const test = require("node:test");
const assert = require("node:assert/strict");
const cfg = require("../config.mjs").default;
const { app } = require("./helpers/app.cjs");
function abrir(t, op) {
  const a = app(op);
  t.after(() => a.dom.window.close());
  a.w.getHistorico = a.w.eval("getHistorico");
  a.w.setHistorico = a.w.eval("setHistorico");
  return a;
}
function radio(a, n, v, change = false) {
  const el = a.doc.querySelector(`input[name="${n}"][value="${v}"]`);
  el.checked = true;
  if (change) el.dispatchEvent(new a.w.Event("change", { bubbles: true }));
}
function editar(a, id, v) {
  const el = a.doc.getElementById(id);
  el.value = v;
  el.dispatchEvent(new a.w.Event("change", { bubbles: true }));
}
const foto = (i) =>
  "data:image/jpeg;base64," + Buffer.from("foto-" + i).toString("base64");
function comodato(t, coleta = true) {
  const a = abrir(t),
    { w, doc } = a;
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("servicoEntrega").value = coleta ? "Sim" : "Não";
  doc.getElementById("dataHoraRetirada").value = "2027-01-10T10:00";
  radio(a, "comodato", "Sim (Sujeito a disponibilidade)");
  radio(a, "disponibilidadeComodato", "Sim");
  radio(a, "confirmacaoAgendamento", "Sim");
  for (const [id, v] of Object.entries({
    comodatoMarca: "Motorola",
    comodatoModelo: "Reserva",
    comodatoCor: "Preto",
    comodatoObservacao: "Marcas de uso",
  }))
    doc.getElementById(id).value = v;
  w.setHistorico([
    {
      numero: "2026-0001",
      status: "Em Diagnóstico",
      fotos: {
        checkin: [foto(1), foto(2), foto(3), foto(4), foto(5)],
        indices: {
          checkin: {
            fotoEntrada1: 0,
            fotoEntrada2: 1,
            comodatoFotoFrente: 2,
            comodatoFotoVerso: 3,
            comodatoFotoIMEI: 4,
          },
        },
      },
    },
  ]);
  w.eval("osSessaoNumero='2026-0001';statusOSAtual='Em Diagnóstico'");
  w.alternarModo("tecnico", true);
  w.reservarJanelaWhatsApp = () => null;
  return a;
}
function checkout(t) {
  const a = abrir(t),
    { w, doc } = a;
  doc.getElementById("telefone").value = "(51) 99999-0000";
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
    "osSessaoNumero='2026-0001';statusOSAtual='Em Manutenção';financeiroAprovado=true",
  );
  doc.getElementById("servicosRealizados").value = "Troca de bateria";
  w.alternarModo("checkout", true);
  doc
    .querySelectorAll('input[name^="out_"][value="OK"]')
    .forEach((e) => (e.checked = true));
  doc.getElementById("tipoEntregaFinal").value = "Retirada na loja";
  doc.getElementById("dataHoraAgendamento").value = "2027-01-10T10:00";
  doc.getElementById("respostaAgendamentoEntrega").value = "Sim";
  doc.getElementById("chkAparelhoTestado").checked = true;
  doc.getElementById("chkPagamentoRecebido").checked = true;
  w.eval("laudoSaidaEnviado=true");
  return a;
}

test("coleta distingue proposta inicial do cliente aceita/recusada e nova proposta de cada autor", (t) => {
  const a = abrir(t),
    { w, doc } = a;
  doc.getElementById("servicoEntrega").value = "Sim";
  doc.getElementById("dataHoraRetirada").value = "2027-01-10T10:00";
  radio(a, "confirmacaoAgendamento", "Sim", true);
  assert.match(
    w.secaoAgendamento(),
    /Proposta inicial do cliente:[\s\S]*Resposta da assistência: \*Aceita/,
  );
  radio(a, "confirmacaoAgendamento", "Não", true);
  doc.getElementById("dataHoraColetaTecnico").value = "2027-01-11T10:00";
  assert.match(
    w.secaoAgendamento(),
    /Resposta da assistência: \*Recusada[\s\S]*Nova proposta da assistência:[\s\S]*Resposta do cliente: \*Aguardando/,
  );
  editar(a, "origemDataColeta", "Cliente");
  assert.match(
    doc.getElementById("rotuloRespostaNovaData").textContent,
    /A assistência aceitou/,
  );
  radio(a, "clienteConfirmouAgendamento", "Não", true);
  assert.match(
    w.secaoAgendamento(),
    /Nova proposta do cliente:[\s\S]*Resposta da assistência: \*Recusada/,
  );
  assert.equal(w.isBancadaLiberada(), false);
  radio(a, "clienteConfirmouAgendamento", "Sim", true);
  assert.equal(w.isBancadaLiberada(), false);
  doc.getElementById("aparelhoRecebido").checked = true;
  assert.equal(w.isBancadaLiberada(), true);
  assert.match(
    w.secaoAgendamento(),
    /Nova proposta do cliente:[\s\S]*Resposta da assistência: \*Aceita/,
  );
  assert.doesNotMatch(
    w.secaoAgendamento(),
    /NOVA DATA PROPOSTA PELA ASSISTÊNCIA/,
  );
  editar(a, "dataHoraColetaTecnico", "2027-01-12T10:00");
  assert.equal(w.isBancadaLiberada(), false);
  assert.equal(
    w.eval("radioValor('clienteConfirmouAgendamento')"),
    "Aguardando",
  );
});

for (const coleta of [true, false])
  test(`mensagem própria de agenda/comodato envia só fotos do reserva (coleta=${coleta}) e guarda em histórico`, async (t) => {
    const { w, doc } = comodato(t, coleta);
    let captura;
    w.enviarMensagemComFotos = async (n, msg, files) => {
      captura = { msg, nomes: files.map((f) => f.name) };
      return true;
    };
    assert.equal(
      doc
        .getElementById("areaBotaoPropostaAgendamento")
        .classList.contains("hidden"),
      false,
    );
    await w.enviarConfirmacaoColeta();
    assert.deepEqual(Array.from(captura.nomes), [
      "comodatoFotoFrente.jpg",
      "comodatoFotoVerso.jpg",
      "comodatoFotoIMEI.jpg",
    ]);
    assert.match(captura.msg, /Motorola Reserva/);
    assert.match(captura.msg, /Fotos do aparelho em comodato/);
    assert.doesNotMatch(captura.msg, /LAUDO TÉCNICO|DIAGNÓSTICO CONSTATADO/);
    if (!coleta)
      assert.doesNotMatch(
        captura.msg,
        /localização fixa|Agendamento de coleta/,
      );
    assert.equal(w.getHistorico()[0].fotos.checkin.length, 5);
  });

test("laudo do cliente exclui dados/fotos do comodato; fotos novas substituem somente sua etapa", async (t) => {
  const { w, doc } = comodato(t);
  let nomes, msg;
  const novo = new w.File(["foto nova"], "reserva-novo.jpg", {
    type: "image/jpeg",
  });
  Object.defineProperty(doc.getElementById("comodatoFotoFrente"), "files", {
    configurable: true,
    value: [novo],
  });
  assert.equal(w.obterFotosComodatoEntrada()[0].name, "reserva-novo.jpg");
  Object.defineProperty(doc.getElementById("comodatoFotoFrente"), "files", {
    configurable: true,
    value: [],
  });
  w.enviarMensagemComFotos = async (n, texto, f) => {
    msg = texto;
    nomes = f.map((x) => x.name);
    return true;
  };
  await w.enviarDiagnosticoCliente("5551999990000", null);
  assert.deepEqual(Array.from(nomes), ["fotoEntrada1.jpg", "fotoEntrada2.jpg"]);
  assert.doesNotMatch(
    msg,
    /APARELHO EM COMODATO|Motorola Reserva|Fotos do aparelho em comodato/,
  );
  assert.equal(w.getHistorico()[0].fotos.checkin.length, 5);
});

test("links do comodato são de fato incluídos na mensagem WhatsApp pelo pipeline compartilhado", async (t) => {
  const { w } = comodato(t);
  let msg;
  const enviados = [];
  w.obterLinkFotoPublica = async (arquivo) => {
    enviados.push(arquivo.name);
    return "https://tmpfiles.org/123/" + arquivo.name;
  };
  w.abrirWhatsApp = (url) => {
    msg = new URL(url).searchParams.get("text");
    return true;
  };
  await w.enviarConfirmacaoColeta();
  assert.equal(enviados.length, 3);
  assert.match(
    msg,
    /FOTOS DO ATENDIMENTO[\s\S]*comodatoFotoFrente.jpg[\s\S]*comodatoFotoVerso.jpg[\s\S]*comodatoFotoIMEI.jpg/,
  );
  assert.doesNotMatch(msg, /fotoEntrada1.jpg/);
});

test("comodato indisponível não envia fotos antigas e upload com falha permite tentar novamente sem enviar mensagem parcial", async (t) => {
  const a = comodato(t),
    { w } = a;
  radio(a, "disponibilidadeComodato", "Não");
  assert.equal(w.obterFotosComodatoEntrada().length, 0);
  let quantidade;
  w.enviarMensagemComFotos = async (n, msg, f) => {
    quantidade = f.length;
    return true;
  };
  await w.enviarConfirmacaoColeta();
  assert.equal(quantidade, 0);
  radio(a, "disponibilidadeComodato", "Sim");
  w.enviarMensagemComFotos = async () => {
    throw Error("upload falhou");
  };
  let erro;
  w.mostrarOpcoesDialogo = async (texto) => {
    erro = texto;
    return "ok";
  };
  assert.equal(await w.enviarConfirmacaoColeta(), false);
  assert.match(erro, /upload falhou/);
  assert.equal(w.eval("sessao.obterEstado().enviando"), false);
  w.enviarMensagemComFotos = async () => true;
  assert.equal(await w.enviarConfirmacaoColeta(), true);
});

test("acessórios legados ficam ocultos/inativos e preservados na OS, sem mensagens ou novos links", async (t) => {
  const a = abrir(t),
    { w, doc } = a;
  const legado = {
    possuiAcessorios: "Sim",
    acessorios: "Capa e chip",
    situacaoAcessorios: "Na assistência",
    observacaoAcessorios: "Dado antigo",
  };
  w.setHistorico([
    {
      numero: "2026-0001",
      status: "Em Diagnóstico",
      aparelho: legado,
      checkout: { situacaoAcessoriosSaida: "Entrega parcial — ver observação" },
    },
  ]);
  w.carregarOSNoFormulario("2026-0001");
  for (const id of [
    "possuiAcessorios",
    "acessorios",
    "situacaoAcessorios",
    "observacaoAcessorios",
    "situacaoAcessoriosSaida",
    "observacaoAcessoriosSaida",
  ]) {
    assert.equal(doc.getElementById(id).disabled, true);
    assert.equal(doc.getElementById(id).required, false);
    assert.ok(doc.getElementById(id).closest("[hidden]"));
  }
  assert.doesNotMatch(w.secaoAparelho(), /Acessórios|Capa e chip|Dado antigo/);
  assert.doesNotMatch(
    w.gerarMensagemCheckout("2026-0001"),
    /ENTREGA DOS ACESSÓRIOS|Capa e chip|Dado antigo/,
  );
  const dados = w.parsearPayload(
    w.descomprimirPayload(new URL(w.gerarLinkCheckin("tecnico")).hash.slice(3)),
  ).dados;
  for (const id of Object.keys(legado)) assert.equal(dados[id], undefined);
  await w.salvarOS("Em Diagnóstico");
  assert.equal(w.getHistorico()[0].aparelho.acessorios, "Capa e chip");
  w.salvarRascunho();
  const b = abrir(t, {
    storage: { [cfg.rascunhoKey]: w.localStorage.getItem(cfg.rascunhoKey) },
  });
  assert.equal(b.doc.getElementById("acessorios").value, "Capa e chip");
  assert.equal(b.doc.getElementById("acessorios").disabled, true);
});

test("acessórios não bloqueiam encerramento, nem quando OS antiga tem entrega parcial sem observação", (t) => {
  const { w, doc } = checkout(t);
  doc.getElementById("possuiAcessorios").value = "Sim";
  doc.getElementById("acessorios").value = "Capa";
  doc.getElementById("situacaoAcessoriosSaida").value =
    "Entrega parcial — ver observação";
  w.atualizarCampoAcessorios();
  assert.equal(w.atualizarEstadoEnvio(), true);
  assert.equal(doc.getElementById("situacaoAcessoriosSaida").required, false);
  assert.equal(doc.getElementById("observacaoAcessoriosSaida").required, false);
});

test("orçamento só pode enviar/liberar manutenção com aceite da agenda e situação do orçamento selecionada", async (t) => {
  const a = abrir(t),
    { w, doc } = a;
  doc.getElementById("aparelhoRecebido").checked = true;
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("formaPagamento").value = "PIX";
  w.eval(
    "registrosOS=[{id:1,categoria:'Serviço',descricao:'Limpeza',quantidade:1,valor:100}]",
  );
  w.alternarModo("os", true);
  assert.equal(doc.getElementById("statusReparo").value, "Pendente");
  w.eval("preOrcamentoEnviado=true");
  doc.getElementById("statusReparo").value = "";
  assert.equal(w.orcamentoProntoParaEnvio(), false);
  assert.equal(w.atualizarEstadoEnvio(), false);
  doc.getElementById("statusReparo").value = "Pendente";
  assert.equal(w.orcamentoProntoParaEnvio(), true);
  doc.getElementById("servicoEntrega").value = "Sim";
  radio(a, "confirmacaoAgendamento", "Não");
  doc.getElementById("dataHoraColetaTecnico").value = "2027-01-15T10:00";
  radio(a, "clienteConfirmouAgendamento", "Aguardando");
  assert.equal(w.orcamentoProntoParaEnvio(), false);
  let alerta;
  w.mostrarOpcoesDialogo = async (t) => {
    alerta = t;
    return "ok";
  };
  w.abrirWhatsApp = () => {
    throw Error("não deve enviar");
  };
  assert.equal(await w.processarOrcamentoCliente(), false);
  assert.match(alerta, /Confirme o agendamento, o recebimento físico/);
  assert.equal(w.eval("financeiroAprovado"), false);
  radio(a, "clienteConfirmouAgendamento", "Sim");
  assert.equal(w.orcamentoProntoParaEnvio(), true);
});

test("aprovação confirmada navega automaticamente ao checkout e força topo, sem scroll no botão do rodapé", async (t) => {
  const { w, doc } = abrir(t),
    rolagens = [];
  doc.getElementById("aparelhoRecebido").checked = true;
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("statusReparo").value = "Aprovado";
  w.alternarModo("os", true);
  w.scrollTo = (op) => rolagens.push(op);
  w.abrirWhatsApp = () => true;
  await w.processarOrcamentoCliente();
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "checkout");
  assert.equal(doc.activeElement.id, "blocoCheckout");
  assert.equal(rolagens.at(-1).top, 0);
  assert.equal(w.getHistorico()[0].status, "Em Manutenção");
});

test("entrega identifica autor e recusa/aceite; só aceite libera encerramento e nova proposta revoga confirmação", async (t) => {
  const a = checkout(t),
    { w, doc } = a;
  let msg;
  w.abrirWhatsApp = (url) => {
    msg = new URL(url).searchParams.get("text");
    return true;
  };
  editar(a, "origemAgendamentoEntrega", "Cliente");
  assert.equal(
    doc.getElementById("respostaAgendamentoEntrega").value,
    "Aguardando",
  );
  assert.equal(w.atualizarEstadoEnvio(), false);
  await w.enviarConfirmacaoAgendamento();
  assert.match(
    msg,
    /Proposta do cliente\. Resposta da assistência: \*Aguardando resposta — não confirmado/,
  );
  assert.doesNotMatch(msg, /Passando para confirmar/);
  assert.equal(w.eval("statusOSAtual"), "Em Manutenção");
  editar(a, "respostaAgendamentoEntrega", "Não");
  await w.enviarConfirmacaoAgendamento();
  assert.match(msg, /Recusada — combinar outra data/);
  assert.equal(w.atualizarEstadoEnvio(), false);
  editar(a, "respostaAgendamentoEntrega", "Sim");
  await w.enviarConfirmacaoAgendamento();
  assert.match(msg, /Aceita — horário confirmado/);
  assert.equal(w.atualizarEstadoEnvio(), true);
  const n = w.getHistorico()[0].numero;
  w.carregarOSNoFormulario(n);
  assert.equal(doc.getElementById("origemAgendamentoEntrega").value, "Cliente");
  assert.equal(doc.getElementById("respostaAgendamentoEntrega").value, "Sim");
  editar(a, "dataHoraAgendamento", "2027-01-12T10:00");
  assert.equal(
    doc.getElementById("respostaAgendamentoEntrega").value,
    "Aguardando",
  );
});
