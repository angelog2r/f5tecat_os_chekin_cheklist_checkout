const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const foto = "data:image/jpeg;base64,Zm90bw==";
function abrir(t) {
  const a = app();
  t.after(() => a.dom.window.close());
  a.w.setHistorico = a.w.eval("setHistorico");
  a.w.getHistorico = a.w.eval("getHistorico");
  return a;
}
function emprestar(doc) {
  doc.querySelector('input[name="comodato"][value^="Sim"]').checked = true;
  doc.querySelector(
    'input[name="disponibilidadeComodato"][value="Sim"]',
  ).checked = true;
}
function saida(t) {
  const a = abrir(t),
    { w, doc } = a;
  w.setHistorico([
    {
      numero: "2026-0001",
      status: "Em Manutenção",
      checkout: { financeiroAprovado: true },
      fotos: {
        checkout: [foto, foto, foto],
        indices: { checkout: { fotoSaida1: 0, fotoSaida2: 1, fotoSaida7: 2 } },
      },
    },
  ]);
  w.eval(
    "osSessaoNumero='2026-0001'; financeiroAprovado=true; statusOSAtual='Em Manutenção'",
  );
  w.alternarModo("checkout", true);
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("servicosRealizados").value = "Troca da bateria";
  doc
    .querySelectorAll('input[name^="out_"][value="OK"]')
    .forEach((el) => (el.checked = true));
  w.reservarJanelaWhatsApp = () => ({
    closed: false,
    location: {},
    close() {
      this.closed = true;
    },
  });
  w.mostrarOpcoesDialogo = async () => "ok";
  return a;
}

test("pré-orçamento mantém PIX padrão e oferece até 18 vezes conforme liberação da maquininha", (t) => {
  const { w } = abrir(t);
  w.eval(
    `registrosOS = [{id:'pre',categoria:'Serviço',descricao:'Limpeza',quantidade:1,valor:100}]`,
  );
  const mensagem = w.gerarMensagemTecnico("2026-0001");
  assert.match(mensagem, /Sugestão de pagamento: \*PIX\*/);
  // A chave Pix (do config.mjs) sai já no pré-orçamento, uma única vez.
  const { default: CFG } = require("../config.mjs");
  assert.ok(mensagem.includes(`- PIX: *${CFG.pix}*`), "chave Pix no pré");
  assert.equal(
    mensagem.split(CFG.pix).length - 1,
    1,
    "a chave Pix aparece uma única vez na mensagem",
  );
  assert.match(mensagem, /Dinheiro: precisa de troco/);
  assert.match(
    mensagem,
    /Cartão de crédito: parcelamento em \*até 18 vezes\*, conforme a liberação da maquininha\. Informe a quantidade de parcelas desejada\./,
  );
  assert.match(mensagem, /enviaremos o orçamento final para sua aprovação/);
  assert.doesNotMatch(mensagem, /sem juros/i);
  assert.doesNotMatch(mensagem, /intenção de pagamento/);
});

test("Cancelado é o rótulo visível; Cancelamento continua a chave compatível com histórico", (t) => {
  const { w, doc } = abrir(t);
  const op = doc.querySelector('#statusReparo option[value="Cancelamento"]');
  assert.equal(op.textContent, "Cancelado — devolver sem reparo");
  w.setHistorico([
    { numero: "2026-0001", diagnostico: { statusReparo: "Cancelamento" } },
  ]);
  w.carregarOSNoFormulario("2026-0001");
  assert.equal(doc.getElementById("statusReparo").value, "Cancelamento");
});

test("comodato fica depois do agendamento e mostra a situação mesmo sem empréstimo, sem exigir fotos", (t) => {
  const { w, doc } = abrir(t);
  w.alternarModo("checkout", true);
  w.atualizarAreaComodatoDevolucao();
  assert.ok(
    doc
      .getElementById("camposEntregaFinal")
      .compareDocumentPosition(doc.getElementById("areaComodatoDevolucao")) & 4,
  );
  assert.equal(
    doc.getElementById("areaComodatoDevolucao").classList.contains("hidden"),
    false,
  );
  assert.equal(
    doc
      .getElementById("camposRecolhimentoComodato")
      .classList.contains("hidden"),
    true,
  );
  assert.match(
    doc.getElementById("statusRecolhimentoComodato").textContent,
    /Nenhum aparelho/,
  );
  assert.equal(doc.getElementById("comodatoDevFrente").required, false);
  assert.equal(doc.getElementById("chkComodatoRecolhido").required, false);
});

test("empréstimo confirmado mostra estado, fotos Frente/Verso/IMEI e situação do recolhimento", (t) => {
  const { w, doc } = abrir(t);
  emprestar(doc);
  w.alternarModo("checkout", true);
  assert.equal(
    doc
      .getElementById("camposRecolhimentoComodato")
      .classList.contains("hidden"),
    false,
  );
  for (const id of ["comodatoDevFrente", "comodatoDevVerso", "comodatoDevIMEI"])
    assert.equal(doc.getElementById(id).required, false);
  assert.match(
    doc.getElementById("statusRecolhimentoComodato").textContent,
    /pendente/,
  );
  doc.getElementById("chkComodatoRecolhido").checked = true;
  w.atualizarEstadoEnvio();
  for (const id of ["comodatoDevFrente", "comodatoDevVerso", "comodatoDevIMEI"])
    assert.equal(doc.getElementById(id).required, true);
  assert.match(
    doc.getElementById("statusRecolhimentoComodato").textContent,
    /registrado/,
  );
});

test("restauração respeita disponibilidade explícita e infere solicitação de legados que registraram empréstimo", (t) => {
  const { w, doc } = abrir(t);
  for (const comodato of [
    { solicitado: true, disponibilidade: "Sim", disponivel: false },
    { disponivel: true },
  ]) {
    w.setHistorico([{ numero: "2026-0001", comodato }]);
    w.carregarOSNoFormulario("2026-0001");
    w.alternarModo("checkout", true);
    assert.equal(w.temComodatoDisponibilizado(), true);
    assert.equal(
      doc
        .getElementById("camposRecolhimentoComodato")
        .classList.contains("hidden"),
      false,
    );
  }
});

test("primeiro clique no checkout envia laudo sem exigir agendamento ou recolhimento ainda, e não conclui OS", async (t) => {
  const { w, doc } = saida(t);
  emprestar(doc);
  w.atualizarAreaComodatoDevolucao();
  let arquivos;
  w.enviarMensagemComFotos = async (numero, texto, fotos) => {
    arquivos = fotos;
    assert.match(texto, /RELATÓRIO DE REPARO E TESTES/);
    return true;
  };
  assert.equal(w.atualizarEstadoEnvio(), true);
  assert.match(
    doc.getElementById("textoBotaoEnvio").textContent,
    /Enviar laudo do checklist/,
  );
  await w.enviarWhatsApp();
  assert.equal(
    arquivos.length,
    3,
    "Devolução do comodato é conferida depois do primeiro laudo",
  );
  assert.equal(w.eval("laudoSaidaEnviado"), true);
  assert.equal(w.getHistorico()[0].status, "Check-out Concluído");
  assert.equal(doc.getElementById("tipoEntregaFinal").value, "");
  assert.equal(
    w.atualizarEstadoEnvio(),
    false,
    "Ainda faltam agendamento e conferências finais",
  );
});

test("erro nas fotos não marca primeiro laudo como enviado nem conclui checkout", async (t) => {
  const { w } = saida(t);
  w.enviarMensagemComFotos = async () => {
    throw Error("Falha no upload");
  };
  assert.equal(await w.enviarWhatsApp(), false);
  assert.equal(w.eval("laudoSaidaEnviado"), false);
  assert.equal(w.getHistorico()[0].checkout.laudoSaidaEnviado, false);
  assert.equal(w.getHistorico()[0].status, "Em Manutenção");
});

test("alterar checklist ou fotos de saída invalida laudo preparado; agendar entrega não invalida", (t) => {
  const { w, doc } = saida(t);
  w.eval("laudoSaidaEnviado=true");
  doc.getElementById("tipoEntregaFinal").value = "Retirada na loja";
  doc
    .getElementById("tipoEntregaFinal")
    .dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.equal(w.eval("laudoSaidaEnviado"), true);
  const radio = doc.querySelector('input[name="out_0"][value="Não Testado"]');
  radio.checked = true;
  radio.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.equal(w.eval("laudoSaidaEnviado"), false);
});

test("Tmpfiles alfanumérico continua como alternativa quando OnlyFiles está indisponível", async (t) => {
  const { w } = abrir(t);
  const chamadas = [];
  w.fetch = async (url, opcoes) => {
    chamadas.push(url);
    if (url.includes("onlyfiles")) return { ok: false, status: 503 };
    assert.equal(opcoes.body.get("file").name, "foto.jpg");
    return {
      ok: true,
      url,
      json: async () => ({
        status: "success",
        data: { url: "https://tmpfiles.org/wxAn9fnHfgkk/foto.jpg" },
      }),
    };
  };
  assert.equal(
    await w.uploadFotoPublica(new w.File(["f"], "foto.jpg")),
    "https://tmpfiles.org/wxAn9fnHfgkk/foto.jpg",
  );
  assert.deepEqual(chamadas, [
    "https://api.onlyfiles.com/v1/upload",
    "https://tmpfiles.org/api/v1/upload",
  ]);
  assert.equal(
    w.validarLinkFotoPublica(
      "https://tmpfiles.org/dl/12345/foto.jpg",
      "tmpfiles",
    ),
    "https://tmpfiles.org/dl/12345/foto.jpg",
  );
});

test("todas as fotos de comodato entram nas etapas certas; primeiro laudo de saída só inclui aparelho do cliente", (t) => {
  const { w, doc } = abrir(t);
  emprestar(doc);
  const ids = [
    "fotoEntrada1",
    "fotoEntrada2",
    "comodatoFotoFrente",
    "comodatoFotoVerso",
    "comodatoFotoIMEI",
    "fotoSaida1",
    "fotoSaida2",
    "fotoSaida7",
    "comodatoDevFrente",
    "comodatoDevVerso",
    "comodatoDevIMEI",
  ];
  for (const id of ids)
    Object.defineProperty(doc.getElementById(id), "files", {
      value: [new w.File(["f"], id + ".jpg")],
      configurable: true,
    });
  assert.equal(w.obterFotosEtapaAtual("checkin").length, 5);
  assert.equal(w.obterFotosEtapaAtual("checkout").length, 6);
  assert.equal(w.obterFotosEtapaAtual("checkout", false).length, 3);
});
