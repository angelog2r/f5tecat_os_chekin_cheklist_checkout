const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const foto = (n) =>
  `data:image/jpeg;base64,${Buffer.from(`foto-${n}`).toString("base64")}`;
function abrir(t) {
  const a = app();
  t.after(() => a.dom.window.close());
  a.w.setHistorico = a.w.eval("setHistorico");
  a.w.getHistorico = a.w.eval("getHistorico");
  return a;
}
function anexar(
  w,
  id,
  file = new w.File(["nova"], `${id}.jpg`, { type: "image/jpeg" }),
) {
  Object.defineProperty(w.document.getElementById(id), "files", {
    configurable: true,
    value: [file],
  });
  return file;
}
function historico(w) {
  w.setHistorico([
    {
      numero: "2026-0001",
      criadoEm: "2026-12-03T12:00:00Z",
      status: "Agendamento de Entrega",
      fotos: {
        checkin: [foto("entrada")],
        checkout: [foto(1), foto(2), foto(7)],
        indices: {
          checkin: { fotoEntrada1: 0 },
          checkout: { fotoSaida1: 0, fotoSaida2: 1, fotoSaida7: 2 },
        },
      },
    },
  ]);
  w.eval(
    "osSessaoNumero = '2026-0001'; statusOSAtual = 'Agendamento de Entrega'",
  );
}

test("resposta do cliente fica na aba 3 com seletor e apenas uma ação principal", (t) => {
  const { doc } = abrir(t);
  const field = doc.getElementById("statusReparoField");
  assert.equal(field.closest("section").id, "blocoOS");
  assert.equal(
    doc.querySelectorAll("#blocoTecnico [name=statusReparo]").length,
    0,
  );
  assert.ok(
    doc
      .getElementById("btnReenviarPreOrcamento")
      .compareDocumentPosition(field) & 4,
  );
  assert.ok(
    field.compareDocumentPosition(doc.querySelector(".btn-submit")) & 4,
  );
  assert.deepEqual(
    [...field.querySelectorAll("option")].map((el) => el.value).sort(),
    ["", "Aprovado", "Cancelamento", "Pendente", "Reprovado"],
  );
  for (const id of [
    "btnAjustarValoresOS",
    "btnEnviarOrcamentoFinal",
    "btnAprovarFinanceiro",
    "btnComprovanteReprovado",
  ])
    assert.equal(doc.getElementById(id), null);
});

test("combina fotos salvas e anexos novos por campo sem ignorar substituições", (t) => {
  const { w } = abrir(t);
  historico(w);
  const nova = anexar(w, "fotoSaida2");
  const extra = anexar(w, "fotoSaida3");
  const fotos = w.obterFotosEtapaAtual("checkout");
  assert.equal(fotos.length, 4);
  assert.equal(fotos[1], nova);
  assert.ok(fotos.includes(extra));
  assert.equal(fotos[0].name, "fotoSaida1.jpg");
  assert.equal(fotos[2].name, "fotoSaida7.jpg");
  // Um campo opcional sem índice não deve herdar a imagem de outra posição.
  assert.equal(w.obterFotoSalva("checkout", "fotoSaida4"), null);
});

test("fotos legadas sem mapa continuam recuperáveis", (t) => {
  const { w } = abrir(t);
  w.setHistorico([
    { numero: "2026-0001", fotos: { checkout: [foto(1), foto(2), foto(7)] } },
  ]);
  w.eval(
    "osSessaoNumero = '2026-0001'; statusOSAtual = 'Agendamento de Entrega'",
  );
  assert.equal(w.obterFotoSalva("checkout", "fotoSaida7"), foto(7));
  assert.equal(w.obterFotosEtapaAtual("checkout").length, 3);
});

test("salvar checkout não relê fotos temporárias da entrada já persistida", async (t) => {
  const { w } = abrir(t);
  historico(w);
  w.eval("sessao.definirModo('checkout')");
  const lidos = [];
  w.converterFotoBase64 = async (id) => {
    lidos.push(id);
    if (id.startsWith("fotoEntrada")) throw Error("arquivo de câmera expirado");
    return null;
  };
  const numero = await w.salvarOS("Agendamento de Entrega");
  assert.equal(numero, "2026-0001");
  assert.equal(
    lidos.some((id) => id.startsWith("fotoEntrada")),
    false,
  );
  assert.equal(w.getHistorico()[0].fotos.checkin[0], foto("entrada"));
});

test("processamento de imagem é reutilizado por File e falha permite tentar novamente", async (t) => {
  const { w } = abrir(t);
  let leituras = 0,
    falhar = false;
  w.FileReader = class {
    readAsDataURL() {
      leituras++;
      queueMicrotask(() =>
        falhar
          ? this.onerror()
          : this.onload({
              target: {
                result:
                  "data:image/jpeg;base64," +
                  require("node:fs")
                    .readFileSync("tests/fixtures/photo-probe.jpg")
                    .toString("base64"),
              },
            }),
      );
    }
  };
  w.Image = class {
    constructor() {
      this.width = 1600;
      this.height = 1200;
    }
    set src(v) {
      queueMicrotask(() => this.onload());
    }
  };
  w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} });
  w.HTMLCanvasElement.prototype.toDataURL = () => foto("comprimida");
  anexar(w, "fotoSaida1");
  const valores = await Promise.all([
    w.converterFotoBase64("fotoSaida1"),
    w.converterFotoBase64("fotoSaida1"),
  ]);
  assert.equal(valores[0], foto("comprimida"));
  assert.equal(leituras, 1);
  await w.converterFotoBase64("fotoSaida1");
  assert.equal(leituras, 1);
  anexar(w, "fotoSaida1");
  falhar = true;
  await assert.rejects(
    w.converterFotoBase64("fotoSaida1"),
    /Selecione novamente.*JPEG/,
  );
  falhar = false;
  await w.converterFotoBase64("fotoSaida1");
  assert.equal(leituras, 3);
});

function prepararCheckout(t) {
  const a = abrir(t),
    { w, doc } = a;
  historico(w);
  doc.getElementById("aparelhoRecebido").checked = true;
  w.alternarModo("checkout", true);
  w.eval("financeiroAprovado = true; laudoSaidaEnviado = false;");
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("servicosRealizados").value =
    "Limpeza e troca de conector";
  doc
    .querySelectorAll('#blocoCheckout input[name^="out_"][value="OK"]')
    .forEach((el) => {
      el.checked = true;
    });
  doc.getElementById("tipoEntregaFinal").value = "Retirada na loja";
  doc.getElementById("dataHoraAgendamento").value = "2026-12-05T14:30";
  doc.getElementById("respostaAgendamentoEntrega").value = "Sim";
  doc.getElementById("chkAparelhoTestado").checked = true;
  doc.getElementById("chkPagamentoRecebido").checked = true;
  w.reservarJanelaWhatsApp = () => null;
  w.mostrarOpcoesDialogo = async () => "ok";
  return a;
}

test("checkout envia primeiro o laudo e depois finaliza com agendamento e conferências", async (t) => {
  const { w, doc } = prepararCheckout(t);
  assert.equal(w.atualizarEstadoEnvio(), true);
  assert.match(
    doc.getElementById("textoBotaoEnvio").textContent,
    /Enviar laudo do checklist de saída/,
  );
  let compartilhado;
  w.enviarMensagemComFotos = async (numero, mensagem, arquivos) => {
    compartilhado = { numero, mensagem, arquivos };
    return true;
  };
  w.mostrarOpcoesDialogo = async () => "ok";
  await w.enviarWhatsApp();
  assert.equal(w.getHistorico()[0].status, "Agendamento de Entrega");
  assert.equal(w.getHistorico()[0].checkout.laudoSaidaEnviado, true);
  await w.enviarWhatsApp();
  assert.equal(compartilhado.arquivos.length, 4);
  assert.match(compartilhado.mensagem, /RELATÓRIO DE REPARO E TESTES/);
  assert.match(compartilhado.mensagem, /Limpeza e troca de conector/);
  assert.doesNotMatch(
    compartilhado.mensagem,
    /TERMOS COMPLETOS|RESUMO DOS TERMOS/,
  );
  assert.equal(w.getHistorico()[0].status, "Concluído");
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "checkout");
  assert.equal(
    doc
      .getElementById("areaEnviarTermosCompletos")
      .classList.contains("hidden"),
    false,
  );
  assert.equal(w.getHistorico()[0].checkout.laudoSaidaEnviado, true);
  assert.equal(w.getHistorico()[0].checkout.resumoFinalEnviado, true);
  assert.equal(doc.querySelector(".btn-submit").disabled, true);
  let repetidos = 0;
  w.enviarMensagemComFotos = async () => {
    repetidos++;
    return true;
  };
  await w.enviarWhatsApp();
  assert.equal(repetidos, 0);
  assert.equal(w.getHistorico().length, 1);
});

test("cancelar compartilhamento final mantém status e encerramento pendente", async (t) => {
  const { w } = prepararCheckout(t);
  w.enviarMensagemComFotos = async () => false;
  await w.enviarWhatsApp();
  assert.equal(w.getHistorico()[0].status, "Agendamento de Entrega");
  assert.equal(w.getHistorico()[0].checkout.laudoSaidaEnviado, false);
});

test("checklist, financeiro, serviços e fotos continuam obrigatórios no encerramento", (t) => {
  const { w, doc } = prepararCheckout(t);
  w.eval("laudoSaidaEnviado = true");
  assert.equal(w.atualizarEstadoEnvio(), true);
  doc.getElementById("servicosRealizados").value = "";
  assert.equal(w.atualizarEstadoEnvio(), false);
  doc.getElementById("servicosRealizados").value = "Teste";
  doc.getElementById("chkPagamentoRecebido").checked = false;
  assert.equal(w.atualizarEstadoEnvio(), true);
  doc.getElementById("chkPagamentoRecebido").checked = true;
  w.eval("financeiroAprovado = false");
  assert.equal(w.atualizarEstadoEnvio(), false);
  w.eval("financeiroAprovado = true");
  const h = w.getHistorico();
  h[0].fotos.checkout = [];
  w.setHistorico(h);
  assert.equal(w.atualizarEstadoEnvio(), false);
});

test("agendamentos exibem coleta e entrega sem migrar chaves históricas", async (t) => {
  const { w, doc } = abrir(t);
  assert.match(
    w.secaoStatusAtendimento("Agendamento"),
    /Agendamento Confirmado/,
  );
  assert.match(
    w.secaoStatusAtendimento("Agendamento de Entrega"),
    /Tele-entrega Agendada/,
  );
  w.sincronizarStatusEtapas("Agendamento");
  assert.match(doc.getElementById("statusOSCheckout").textContent, /Coleta/);
  w.renderizarFiltroStatus();
  assert.ok(
    [...doc.querySelectorAll("#filtroStatus option")].some((b) =>
      /entrega/i.test(b.textContent),
    ),
  );
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("servicoEntrega").value = "Sim";
  const urls = [];
  w.abrirWhatsApp = (url) => urls.push(decodeURIComponent(url));
  await w.enviarConfirmacaoColeta();
  doc.getElementById("tipoEntregaFinal").value = "Retirada na loja";
  doc.getElementById("dataHoraAgendamento").value = "2026-12-05T14:30";
  await w.enviarConfirmacaoAgendamento();
  assert.match(urls[0], /Agendamento de coleta/);
  assert.match(urls[1], /agendamento de entrega/i);
});

test("substituir foto em histórico legado preserva o mapa das demais fotos", async (t) => {
  const { w } = abrir(t);
  w.converterFotoBase64 = async (id) =>
    id === "fotoSaida2" ? foto("nova") : null;
  const resultado = await w.capturarFotosEtapa(
    ["fotoSaida1", "fotoSaida2", "fotoSaida7"],
    [foto(1), foto(2), foto(7)],
  );
  assert.equal(resultado.fotos.length, 3);
  assert.equal(resultado.fotos[resultado.indices.fotoSaida1], foto(1));
  assert.equal(resultado.fotos[resultado.indices.fotoSaida2], foto("nova"));
  assert.equal(resultado.fotos[resultado.indices.fotoSaida7], foto(7));
});

test("falha na geração de links fecha a janela e não declara envio completo", async (t) => {
  const { w } = abrir(t);
  const janela = {
    closed: false,
    close() {
      this.closed = true;
    },
  };
  w.obterLinkFotoPublica = async () => {
    throw Error("Serviço indisponível");
  };
  await assert.rejects(
    w.enviarMensagemComFotos("5551999990000", "Laudo", [{}], janela),
    /Foto 1: Serviço indisponível/,
  );
  assert.equal(janela.closed, true);
});
