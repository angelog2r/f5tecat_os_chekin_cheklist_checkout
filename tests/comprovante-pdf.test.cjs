const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const { coletarCamposRascunho } = require("../modules/rascunho-formulario.mjs");
function os(formato = "a4", solicitacao = "Sim") {
  return {
    numero: "2026-0001",
    status: "Concluído",
    cliente: { nome: "Cliente sintético", telefone: "(51) 99999-0000" },
    diagnostico: { statusReparo: "Aprovado" },
    pagamento: { forma: "PIX", total: 100 },
    registros: [
      {
        id: 1,
        categoria: "Serviço",
        descricao: "Serviço realizado",
        quantidade: 1,
        valor: 100,
      },
    ],
    workflow: { confirmacaoRecebimentoExplicita: true, aparelhoRecebido: true },
    checkout: {
      solicitacaoPDF: solicitacao,
      formatoComprovantePDF: formato,
      financeiroAprovado: true,
      laudoSaidaEnviado: true,
      resumoFinalEnviado: true,
      aparelhoTestado: true,
      servicosRealizados: "Serviço realizado",
      tipoEntregaFinal: "Retirada na loja",
      dataHoraAgendamento: "2027-01-15T10:00",
      respostaAgendamentoEntrega: "Sim",
    },
    checklist: {
      out: Object.fromEntries(
        Array.from({ length: 25 }, (_, i) => [`out_${i}`, "OK"]),
      ),
    },
    fotos: {
      checkout: ["data:image/jpeg;base64,YWJj"],
      indices: { checkout: { fotoSaida1: 0, fotoSaida2: 0, fotoSaida7: 0 } },
    },
  };
}
function abrir(t) {
  const a = app();
  t.after(() => a.dom.window.close());
  a.responder = (resposta) => {
    const el = a.doc.querySelector(
      `input[name="solicitacaoPDF"][value="${resposta}"]`,
    );
    el.checked = true;
    el.dispatchEvent(new a.w.Event("change", { bubbles: true }));
  };
  a.chamadas = [];
  for (const nome of ["gerarPDFA4", "gerarPDFTermico"])
    a.w[nome] = async (...args) => {
      a.chamadas.push({ nome, args });
      return {
        nome:
          nome === "gerarPDFA4"
            ? "F5Tec_OS_2026-0001_A4.pdf"
            : "F5Tec_OS_2026-0001_58mm.pdf",
        doc: {
          output: () =>
            new a.w.Blob(["%PDF-1.3\ncomprovante sintético"], {
              type: "application/pdf",
            }),
        },
      };
    };
  a.preparar = async (registro = os()) => {
    a.w.setHistorico([registro]);
    return a.w.prepararComprovanteSolicitado(registro.numero);
  };
  return a;
}

test("pergunta fica ao fim da aba 4, sem padrão; Sim exige escolher formato, Não limpa e não envia", async (t) => {
  const a = abrir(t),
    { doc, w } = a;
  assert.equal(
    doc.getElementById("blocoCheckout").lastElementChild.id,
    "solicitacaoComprovantePDF",
  );
  assert.equal(doc.querySelector('input[name="solicitacaoPDF"]:checked'), null);
  assert.equal(doc.getElementById("formatoComprovantePDF").value, "");
  a.responder("Sim");
  assert.equal(doc.getElementById("formatoComprovantePDF").disabled, false);
  assert.equal(w.pendenciaFormatoComprovantePDF(), true);
  doc.getElementById("formatoComprovantePDF").value = "58mm";
  assert.equal(w.pendenciaFormatoComprovantePDF(), false);
  a.responder("Não");
  assert.equal(doc.getElementById("formatoComprovantePDF").disabled, true);
  assert.equal(doc.getElementById("formatoComprovantePDF").value, "");
  for (const resposta of ["Não", ""])
    assert.equal(await a.preparar(os("a4", resposta)), false);
  const legado = os();
  delete legado.checkout.solicitacaoPDF;
  assert.equal(await a.preparar(legado), false);
  assert.equal(a.chamadas.length, 0);
});

test("histórico completo termina oferecendo PDF A4/58 mm somente sob solicitação, inclusive sem reparo", (t) => {
  const { w, doc } = abrir(t);
  for (const status of ["Aprovado", "Cancelamento"]) {
    doc.getElementById("statusReparo").value = status;
    const mensagem = w.gerarMensagemCheckout("2026-0001");
    assert.match(
      mensagem,
      /histórico deste atendimento disponível em PDF, nos formatos A4 ou 58 mm/,
    );
    assert.ok(
      mensagem.indexOf("Se desejar receber, solicite à F5 Tec.") >
        mensagem.indexOf("Obrigado pela confiança"),
    );
    assert.doesNotMatch(mensagem, /PDF enviado|PDF anexado/);
  }
});

for (const formato of ["a4", "58mm"])
  test(`solicitação ${formato} prepara só o snapshot salvo, sem baixar nem compartilhar automaticamente`, async (t) => {
    const a = abrir(t),
      { w } = a;
    let envios = 0;
    w.navigator.share = async () => {
      envios++;
    };
    const registro = os(formato);
    w.setHistorico([registro]);
    const antes = JSON.stringify(w.getHistorico());
    assert.equal(await w.prepararComprovanteSolicitado(registro.numero), true);
    const chamada = a.chamadas[0];
    assert.equal(
      chamada.nome,
      formato === "a4" ? "gerarPDFA4" : "gerarPDFTermico",
    );
    const opcoes = chamada.args.at(-1);
    assert.equal(opcoes.baixar, false);
    assert.equal(opcoes.somenteSnapshot, true);
    assert.equal(opcoes.conteudo.pdfIncluirCheckout, true);
    assert.equal(envios, 0);
    assert.equal(JSON.stringify(w.getHistorico()), antes);
    w.navigator.canShare = () => true;
    let arquivo;
    w.navigator.share = async (dados) => {
      arquivo = dados.files[0];
    };
    assert.equal(await w.compartilharComprovantePDF(), true);
    assert.equal(arquivo.type, "application/pdf");
    assert.ok(arquivo.size > 0);
    assert.match(arquivo.name, formato === "a4" ? /_A4\.pdf$/ : /_58mm\.pdf$/);
    assert.match(
      a.doc.getElementById("statusComprovantePDF").textContent,
      /não confirma a entrega/,
    );
  });

test("cancelamento e erro do compartilhamento não abrem conversa nem fazem download; permitem nova tentativa", async (t) => {
  const a = abrir(t),
    { w, doc } = a;
  await a.preparar();
  let aberturas = 0;
  w.abrirWhatsApp = () => {
    aberturas++;
  };
  w.navigator.canShare = () => true;
  w.navigator.share = async () => {
    throw new w.DOMException("cancelado", "AbortError");
  };
  assert.equal(await w.compartilharComprovantePDF(), false);
  assert.match(
    doc.getElementById("statusComprovantePDF").textContent,
    /cancelado/,
  );
  w.navigator.share = async () => {
    throw Error("bloqueado");
  };
  assert.equal(await w.compartilharComprovantePDF(), false);
  assert.equal(aberturas, 0);
  w.navigator.share = async () => {};
  assert.equal(await w.compartilharComprovantePDF(), true);
});

test("navegador sem compartilhamento oferece download e conversa da OS salva, nunca do formulário diferente", async (t) => {
  const a = abrir(t),
    { w, doc } = a;
  await a.preparar();
  w.navigator.canShare = () => false;
  assert.equal(await w.compartilharComprovantePDF(), false);
  assert.match(
    doc.getElementById("statusComprovantePDF").textContent,
    /não anexa o arquivo/,
  );
  doc.getElementById("telefone").value = "(11) 98888-1111";
  let url;
  w.abrirWhatsApp = (destino) => {
    url = destino;
    return true;
  };
  assert.equal(w.abrirConversaComprovantePDF(), true);
  assert.equal(new URL(url).pathname, "/5551999990000");
  assert.match(decodeURIComponent(url), /2026-0001/);
  w.URL.createObjectURL = () => "blob:sintetico";
  w.URL.revokeObjectURL = () => {};
  let baixado;
  w.HTMLAnchorElement.prototype.click = function () {
    baixado = { url: this.href, nome: this.download };
  };
  assert.equal(w.baixarComprovantePDF(), true);
  assert.equal(baixado.nome, "F5Tec_OS_2026-0001_A4.pdf");
  assert.match(baixado.url, /^blob:/);
});

test("revisão alterada, exclusão, resposta Não e reinício revogam arquivo preparado", async (t) => {
  const a = abrir(t),
    { w } = a;
  let envios = 0;
  w.navigator.canShare = () => true;
  w.navigator.share = async () => {
    envios++;
  };
  await a.preparar();
  let h = w.getHistorico();
  h[0].cliente.nome = "Nome atualizado";
  w.setHistorico(h);
  assert.equal(await w.compartilharComprovantePDF(), false);
  await a.preparar();
  w.setHistorico([]);
  assert.equal(await w.compartilharComprovantePDF(), false);
  await a.preparar();
  a.responder("Não");
  assert.equal(await w.compartilharComprovantePDF(), false);
  await a.preparar();
  w.reiniciarFormulario();
  assert.equal(a.doc.getElementById("formatoComprovantePDF").disabled, true);
  assert.equal(
    a.doc
      .getElementById("campoFormatoComprovantePDF")
      .classList.contains("hidden"),
    true,
  );
  assert.equal(await w.compartilharComprovantePDF(), false);
  assert.equal(envios, 0);
});

test("resultado de geração atrasado não repõe arquivo revogado nem mistura atendimento", async (t) => {
  const a = abrir(t),
    { w, doc } = a;
  let liberar;
  w.gerarPDFA4 = () =>
    new Promise((resolve) => {
      liberar = resolve;
    });
  const gerando = a.preparar();
  w.limparComprovantePDF();
  liberar({ doc: { output: () => new w.Blob(["%PDF"]) }, nome: "antigo.pdf" });
  assert.equal(await gerando, false);
  assert.equal(
    doc.getElementById("comprovantePDFResultado").classList.contains("hidden"),
    true,
  );
});

test("solicitação/formato sobrevivem a OS e rascunho; histórico antigo volta sem resposta marcada", (t) => {
  const a = abrir(t),
    { w, doc } = a;
  w.setHistorico([os("58mm")]);
  w.carregarOSNoFormulario("2026-0001");
  assert.equal(
    doc.querySelector('input[name="solicitacaoPDF"]:checked').value,
    "Sim",
  );
  assert.equal(doc.getElementById("formatoComprovantePDF").value, "58mm");
  assert.equal(w.coletarDadosOS().checkout.formatoComprovantePDF, "58mm");
  const rascunho = coletarCamposRascunho(doc);
  w.reiniciarFormulario();
  assert.equal(w.carregarRascunho(JSON.stringify(rascunho), true), true);
  assert.equal(
    doc.querySelector('input[name="solicitacaoPDF"]:checked').value,
    "Sim",
  );
  assert.equal(doc.getElementById("formatoComprovantePDF").value, "58mm");
  const legado = os();
  delete legado.checkout.solicitacaoPDF;
  w.setHistorico([legado]);
  w.carregarOSNoFormulario(legado.numero);
  assert.equal(doc.querySelector('input[name="solicitacaoPDF"]:checked'), null);
});

test("resumo concluído prepara o formato solicitado; falha só no PDF não desfaz fechamento nem repete WhatsApp", async (t) => {
  const a = abrir(t),
    { w, doc } = a;
  const registro = os();
  registro.status = "Agendamento de Entrega";
  registro.checkout.resumoFinalEnviado = false;
  w.setHistorico([registro]);
  w.carregarOSNoFormulario(registro.numero);
  w.alternarModo("checkout", true);
  let envios = 0;
  w.reservarJanelaWhatsApp = () => null;
  w.enviarMensagemComFotos = async () => {
    envios++;
    return true;
  };
  w.gerarPDFA4 = async () => {
    throw Error("Falha sintética PDF");
  };
  await w.enviarWhatsApp();
  assert.equal(envios, 1);
  assert.equal(w.getHistorico()[0].status, "Concluído");
  assert.equal(w.getHistorico()[0].checkout.resumoFinalEnviado, true);
  assert.match(
    doc.getElementById("statusComprovantePDF").textContent,
    /histórico foi concluído/,
  );
  assert.equal(
    doc.getElementById("btnTentarComprovantePDF").classList.contains("hidden"),
    false,
  );
  await w.enviarWhatsApp();
  assert.equal(envios, 1);
});

test("Sim sem formato bloqueia o resumo, enquanto ausência de solicitação não exige PDF", async (t) => {
  const a = abrir(t),
    { w, doc } = a;
  const registro = os("");
  registro.status = "Agendamento de Entrega";
  registro.checkout.resumoFinalEnviado = false;
  w.setHistorico([registro]);
  w.carregarOSNoFormulario(registro.numero);
  w.alternarModo("checkout", true);
  let envios = 0;
  w.enviarMensagemComFotos = async () => {
    envios++;
    return true;
  };
  assert.equal(await w.enviarWhatsApp(), false);
  assert.equal(envios, 0);
  assert.equal(a.chamadas.length, 0);
  assert.equal(doc.activeElement.id, "formatoComprovantePDF");
  assert.ok(
    w
      .pendenciasEncerramento(registro)
      .some((p) => p.includes("comprovante solicitado")),
  );
  a.responder("Não");
  assert.equal(w.pendenciaFormatoComprovantePDF(), false);
});

test("compartilhamento não duplica chamadas concorrentes e reentrada pelo histórico mantém formato salvo", async (t) => {
  const a = abrir(t),
    { w, doc } = a;
  await a.preparar(os("58mm"));
  let liberar,
    contagem = 0;
  w.navigator.canShare = () => true;
  w.navigator.share = () => {
    contagem++;
    return new Promise((resolve) => {
      liberar = resolve;
    });
  };
  const primeiro = w.compartilharComprovantePDF();
  assert.equal(await w.compartilharComprovantePDF(), false);
  liberar();
  assert.equal(await primeiro, true);
  assert.equal(contagem, 1);
  w.limparComprovantePDF();
  w.concluirNaAbaHistorico("2026-0001");
  assert.match(doc.getElementById("btnPDFEncerramento").textContent, /58 mm/);
  doc.getElementById("btnPDFEncerramento").click();
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(a.chamadas.length, 2);
  assert.equal(a.chamadas[1].nome, "gerarPDFTermico");
});

test("pergunta PDF visível sem resposta não cria pendência no formulário completo", (t) => {
  const { w, doc } = abrir(t);
  w.alternarModo("checkout", true);
  const grupo = doc.getElementById("solicitacaoComprovantePDF");
  grupo.getClientRects = () => [{ width: 300, height: 100 }];
  const pendencias = w.atualizarIndicadoresPendencia(true);
  assert.equal(
    pendencias.some((p) => grupo.contains(p.campo)),
    false,
  );
  assert.equal(grupo.querySelector('[aria-invalid="true"]'), null);
});
