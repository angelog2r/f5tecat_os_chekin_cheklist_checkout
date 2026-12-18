const test = require("node:test");
const assert = require("node:assert/strict");
const cfg = require("../config.mjs").default;
const { app } = require("./helpers/app.cjs");
const foto = (n) =>
  `data:image/jpeg;base64,${Buffer.from(`foto-${n}`).toString("base64")}`;
function abrir(t, options) {
  const a = app(options);
  t.after(() => a.dom.window.close());
  a.w.getHistorico = a.w.eval("getHistorico");
  a.w.setHistorico = a.w.eval("setHistorico");
  return a;
}
function radio(a, name, value, change = false) {
  const el = a.doc.querySelector(`input[name="${name}"][value="${value}"]`);
  el.checked = true;
  if (change) el.dispatchEvent(new a.w.Event("change", { bubbles: true }));
}
function orcamento(t) {
  const a = abrir(t),
    { w, doc } = a;
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("formaPagamento").value = "PIX";
  doc.getElementById("aparelhoRecebido").checked = true;
  doc.getElementById("statusReparo").value = "Pendente";
  w.eval("preOrcamentoEnviado=true");
  w.eval(
    `registrosOS = [{id:'tela',categoria:'Peça',descricao:'Tela prioritária',quantidade:1,valor:200},{id:'bateria',categoria:'Peça',descricao:'Bateria adicional',quantidade:1,valor:100},{id:'checklist_mao_de_obra',origem:'checklist',chave:'mao_de_obra',categoria:'Serviço',descricao:'Mão de obra',quantidade:1,valor:50}]`,
  );
  w.alternarModo("os", true);
  w.renderizarRegistrosOS();
  return a;
}
function saida(t, cancelado = false) {
  const a = abrir(t),
    { w, doc } = a;
  w.setHistorico([
    {
      numero: "2026-0001",
      status: "Em Manutenção",
      checkout: { financeiroAprovado: true },
      fotos: {
        checkin: [foto(1), foto(2)],
        checkout: [foto(3), foto(4), foto(5)],
        indices: {
          checkin: { fotoEntrada1: 0, fotoEntrada2: 1 },
          checkout: { fotoSaida1: 0, fotoSaida2: 1, fotoSaida7: 2 },
        },
      },
    },
  ]);
  w.eval(
    "osSessaoNumero='2026-0001'; financeiroAprovado=true; statusOSAtual='Em Manutenção'",
  );
  if (cancelado) doc.getElementById("statusReparo").value = "Cancelamento";
  w.alternarModo("checkout", true);
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("servicosRealizados").value = cancelado
    ? "Nenhum reparo realizado"
    : "Troca da tela";
  doc
    .querySelectorAll('input[name^="out_"][value="OK"]')
    .forEach((el) => (el.checked = true));
  w.mostrarAlerta = async () => {
    throw Error("Não pode abrir modal no checkout");
  };
  w.reservarJanelaWhatsApp = () => {
    throw Error("Não pode abrir janela vazia no checkout");
  };
  return a;
}

test("senha e padrão seguem somente no check-in para a assistência, nunca no link ou laudos do cliente", async (t) => {
  const { w, doc } = abrir(t);
  doc.getElementById("senha").value = "senha-ficticia-123";
  assert.match(
    w.gerarMensagemCheckin(""),
    /DESBLOQUEIO PARA USO TÉCNICO[\s\S]*senha-ficticia-123/,
  );
  for (const mensagem of [
    w.gerarMensagemTecnico("2026-0001"),
    w.gerarMensagemOrcamento("2026-0001"),
    w.gerarMensagemLaudoSaida("2026-0001"),
    w.gerarMensagemCheckout("2026-0001"),
  ])
    assert.ok(!mensagem.includes("senha-ficticia-123"));
  w.salvarRascunho();
  await w.salvarOS("Pré-Check-in Recebido");
  assert.ok(
    !w.localStorage.getItem(cfg.storageKey).includes("senha-ficticia-123"),
  );
  assert.ok(
    !w.localStorage.getItem(cfg.rascunhoKey).includes("senha-ficticia-123"),
  );
  const outro = abrir(t, { url: w.gerarLinkCheckin("tecnico") });
  assert.equal(outro.doc.getElementById("senha").value, "");
  w.limparPadrao();
  doc.querySelector('[data-ponto="2"]').click();
  doc.querySelector('[data-ponto="5"]').click();
  assert.match(w.gerarMensagemCheckin(""), /Padrão: 2 -> 5/);
});

test("todos os campos compatíveis, inclusive editor PDF e quantidade dinâmica, têm placeholder sem perder rótulos", (t) => {
  const { w, doc } = orcamento(t);
  const compativeis = [...doc.querySelectorAll("input,textarea")].filter(
    (el) =>
      el.tagName === "TEXTAREA" ||
      ["text", "tel", "number", "password", "search", "email", "url"].includes(
        el.type,
      ),
  );
  assert.deepEqual(
    compativeis
      .filter((el) => !el.placeholder.trim())
      .map((el) => el.id || el.outerHTML),
    [],
  );
  assert.ok(doc.querySelector('label[for="senha"]'));
  assert.ok(doc.querySelector('label[for="editCliente"]'));
  assert.match(
    doc.querySelector(
      'input[name="clienteConfirmouAgendamento"][value="Propor"]',
    ).parentElement.textContent,
    /Adicionar nova data proposta pelo cliente/,
  );
  assert.ok(
    w
      .criarItemRegistro({
        id: 1,
        categoria: "Peça",
        descricao: "Teste",
        quantidade: 1,
        valor: 1,
      })
      .querySelector('input[type="number"]').placeholder,
  );
});

test("nova proposta revoga confirmação antiga e a mensagem nunca informa confirmado enquanto aguarda resposta", async (t) => {
  const a = abrir(t),
    { w, doc } = a;
  doc.getElementById("servicoEntrega").value = "Sim";
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("dataHoraRetirada").value = "2026-12-10T10:00";
  radio(a, "confirmacaoAgendamento", "Sim", true);
  assert.equal(w.eval("statusOSAtual"), "Agendamento");
  radio(a, "clienteConfirmouAgendamento", "Sim");
  radio(a, "confirmacaoAgendamento", "Não", true);
  doc.getElementById("dataHoraColetaTecnico").value = "2026-12-11T11:00";
  assert.equal(
    w.eval("radioValor('clienteConfirmouAgendamento')"),
    "Aguardando",
  );
  let texto;
  w.abrirWhatsApp = (url) => {
    texto = new URL(url).searchParams.get("text");
    return true;
  };
  await w.enviarConfirmacaoColeta();
  assert.equal(w.eval("statusOSAtual"), "Agendamento Pendente");
  assert.match(
    texto,
    /STATUS DO ATENDIMENTO: Em agendamento \(aguardando confirmação\)/,
  );
  assert.doesNotMatch(texto, /STATUS DO ATENDIMENTO: Agendamento Confirmado/);
  radio(a, "clienteConfirmouAgendamento", "Sim", true);
  await w.enviarConfirmacaoColeta();
  assert.equal(w.eval("statusOSAtual"), "Agendamento");
  assert.match(texto, /Novo horário confirmado/);
});

test("calendário salva nova proposta como aguardando e não dispara WhatsApp automaticamente", (t) => {
  const a = abrir(t),
    { w, doc } = a;
  doc.getElementById("servicoEntrega").value = "Sim";
  radio(a, "confirmacaoAgendamento", "Não", true);
  doc
    .querySelector('input[name="clienteConfirmouAgendamento"][value="Propor"]')
    .click();
  assert.equal(doc.getElementById("dialogoDataHoraRetirada").open, true);
  w.enviarConfirmacaoColeta = () => {
    throw Error("Não deve enviar automaticamente");
  };
  const amanha = new Date(Date.now() + 86400000 * 2);
  const data = `${amanha.getFullYear()}-${String(amanha.getMonth() + 1).padStart(2, "0")}-${String(amanha.getDate()).padStart(2, "0")}`;
  w.eval(`dataRascunhoCalendario=${JSON.stringify(data)}`);
  doc.getElementById("horarioRetiradaRascunho").value = "14:00";
  w.confirmarDataHoraCalendario();
  assert.equal(
    doc.getElementById("dataHoraColetaTecnico").value,
    `${data}T14:00`,
  );
  assert.equal(
    w.eval("radioValor('clienteConfirmouAgendamento')"),
    "Aguardando",
  );
  assert.equal(w.eval("statusOSAtual"), "Agendamento Pendente");
  assert.equal(doc.getElementById("origemDataColeta").value, "Cliente");
  assert.match(w.resumoAgendamentoColeta(), /data sugerida por você/);
});

test("escolher apenas prioridade recalcula sem apagar diagnóstico e registra pagamento, adiados e análise", async (t) => {
  const { w, doc } = orcamento(t);
  const numero = await w.salvarOS("Em Orçamento");
  w.marcarPreOrcamentoEnviado(numero);
  doc
    .querySelector('[data-registro-id="bateria"] .registro-selecionado')
    .click();
  assert.equal(w.eval("registrosOS.length"), 3);
  assert.equal(w.obterDadosPagamento().total, 250);
  assert.equal(
    w.orcamentoProntoParaEnvio(),
    true,
    "A própria seleção registra a escolha, sem confirmação duplicada",
  );
  doc.getElementById("clienteAnalisouDiagnostico").checked = true;
  doc.getElementById("escolhasClienteObs").value =
    "Cliente preferiu reparar só a tela";
  doc.getElementById("formaPagamento").value = "Dinheiro";
  assert.equal(w.orcamentoProntoParaEnvio(), true);
  const mensagem = w.gerarMensagemOrcamento(numero);
  assert.match(mensagem, /REGISTRO DAS ESCOLHAS DO CLIENTE/);
  assert.match(
    mensagem,
    /Não incluídos neste orçamento \(ficam para depois\): \*Bateria adicional\*/,
  );
  assert.match(mensagem, /Forma de pagamento escolhida: \*Dinheiro\*/);
  assert.doesNotMatch(w.gerarResumoRegistrosOS(), /Bateria adicional/);
  assert.match(mensagem, /responda \*POSITIVAMENTE\*/);
  assert.equal(w.eval("financeiroAprovado"), false);
  await w.salvarOS("Orçamento Final Enviado");
  const os = w.getHistorico()[0];
  assert.equal(os.preOrcamento.registrosOriginais.length, 3);
  assert.equal(
    os.preOrcamento.registrosOriginais.find((r) => r.id === "bateria")
      .selecionado,
    undefined,
  );
  assert.equal(os.registros.find((r) => r.id === "bateria").selecionado, false);
  assert.equal(os.preOrcamento.escolhasCliente.analisouDiagnostico, true);
  assert.equal(os.pagamento.total, 250);
  w.carregarOSNoFormulario(numero);
  w.alternarModo("os", true);
  assert.equal(
    doc.querySelector('[data-registro-id="bateria"] .registro-selecionado')
      .checked,
    false,
  );
  assert.equal(doc.getElementById("clienteAnalisouDiagnostico").checked, true);
  assert.equal(doc.getElementById("formaPagamento").value, "Dinheiro");
  assert.equal(w.obterDadosPagamento().total, 250);
  w.salvarRascunho();
  const outro = abrir(t, {
    storage: {
      [cfg.rascunhoKey]: w.localStorage.getItem(cfg.rascunhoKey),
      [cfg.storageKey]: w.localStorage.getItem(cfg.storageKey),
    },
  });
  assert.equal(outro.w.obterDadosPagamento().total, 250);
  assert.equal(
    outro.doc.getElementById("escolhasClienteObs").value,
    "Cliente preferiu reparar só a tela",
  );
});

test("cancelamento retira peças, serviços e MO sem desfazer checklist; taxas por km de ida e volta e reversão preservadas", async (t) => {
  const a = orcamento(t),
    { w, doc } = a;
  radio(a, "hw_3", "Defeito");
  const numero = await w.salvarOS("Em Orçamento");
  w.marcarPreOrcamentoEnviado(numero);
  doc.getElementById("statusReparo").value = "Cancelamento";
  doc
    .getElementById("statusReparo")
    .dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.equal(w.eval("registrosOS.length"), 1);
  assert.equal(w.eval("registrosOS[0].id"), "taxa_Taxa de Diagnóstico");
  assert.equal(w.eval("radioValor('hw_3')"), "Defeito");
  w.sincronizarPecasChecklist();
  assert.equal(w.eval("registrosOS.length"), 1);
  doc.getElementById("inputDistancia").value = "12";
  doc.getElementById("chkTaxaDeslocamento").checked = true;
  w.toggleTaxaDeslocamento();
  assert.equal(w.obterDadosPagamento().total, 74);
  assert.match(w.gerarResumoRegistrosOS(), /12 km de ida × 2 = 24 km/);
  await w.salvarOS("Reprovado");
  const os = w.getHistorico()[0];
  assert.equal(os.registros.length, 2);
  assert.equal(os.preOrcamento.registrosOriginais.length, 3);
  assert.equal(os.preOrcamento.registrosCancelados.length, 3);
  w.carregarOSNoFormulario(numero);
  w.alternarModo("os", true);
  assert.equal(doc.getElementById("chkTaxaDeslocamento").checked, true);
  assert.equal(w.obterDadosPagamento().total, 74);
  doc.getElementById("statusReparo").value = "Pendente";
  w.atualizarStatusReparo();
  assert.equal(w.eval("registrosOS.length"), 3);
  assert.equal(w.obterDadosPagamento().total, 350);
});

test("distância inválida não libera cobrança parcial e cancelar não exige confirmação adicional", async (t) => {
  const { w, doc } = orcamento(t);
  doc.getElementById("statusReparo").value = "Cancelamento";
  w.atualizarStatusReparo();
  doc.getElementById("localidadeDeslocamento").value = "km";
  doc.getElementById("chkTaxaDeslocamento").checked = true;
  doc.getElementById("inputDistancia").value = "";
  w.toggleTaxaDeslocamento();
  assert.equal(w.orcamentoProntoParaEnvio(), false);
  doc.getElementById("inputDistancia").value = "10";
  w.atualizarTaxaDeslocamento();
  assert.equal(w.orcamentoProntoParaEnvio(), true);
  w.confirmarAcao = () => {
    throw Error("Não deve pedir confirmação extra");
  };
  w.abrirWhatsApp = () => true;
  await w.processarOrcamentoCliente();
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "checkout");
  assert.equal(w.getHistorico()[0].pagamento.total, 70);
  assert.equal(w.getHistorico()[0].preOrcamento.registrosOriginais.length, 3);
});

for (const cancelado of [false, true])
  test(`relatório de saída ${cancelado ? "sem reparo" : "reparado"} informa conclusão técnica correta e não abre modal/janela vazia`, async (t) => {
    const { w, doc } = saida(t, cancelado);
    let mensagem;
    w.enviarMensagemComFotos = async (numero, texto) => {
      mensagem = texto;
      return true;
    };
    await w.enviarWhatsApp();
    assert.equal(w.eval("laudoSaidaEnviado"), true);
    assert.match(
      mensagem,
      cancelado
        ? /STATUS DO ATENDIMENTO: Sem reparo — aguardando devolução/
        : /STATUS DO ATENDIMENTO: Serviço concluído/,
    );
    assert.match(
      mensagem,
      cancelado
        ? /RELATÓRIO DE SAÍDA SEM REPARO/
        : /RELATÓRIO DE REPARO E TESTES/,
    );
    assert.doesNotMatch(
      mensagem,
      /STATUS DO ATENDIMENTO: Em Manutenção|LAUDO DE ENCERRAMENTO/,
    );
    assert.equal(w.getHistorico()[0].status, "Check-out Concluído");
    assert.equal(
      doc.getElementById("retornoEnvioCheckout").classList.contains("hidden"),
      false,
    );
    assert.equal(doc.getElementById("dialogoModal").open, false);
  });

test("falha nas fotos da saída é inline, não marca laudo enviado ou finalizado", async (t) => {
  const { w, doc } = saida(t);
  w.enviarMensagemComFotos = async () => {
    throw Error("Foto indisponível");
  };
  await w.enviarWhatsApp();
  assert.equal(w.eval("laudoSaidaEnviado"), false);
  assert.equal(w.getHistorico()[0].status, "Em Manutenção");
  assert.match(
    doc.getElementById("retornoEnvioCheckout").textContent,
    /Foto indisponível/,
  );
  assert.equal(doc.getElementById("dialogoModal").open, false);
});

test("WhatsApp nunca navega a aba atual e oferece link de recuperação no checkout", (t) => {
  const { w, doc } = saida(t);
  let link;
  w.HTMLAnchorElement.prototype.click = function () {
    link = { href: this.href, target: this.target, rel: this.rel };
  };
  const antes = w.location.href;
  const url = "https://wa.me/5551999990000?text=teste";
  assert.equal(w.abrirWhatsApp(url, null, true), true);
  assert.equal(w.location.href, antes);
  assert.equal(link.target, "_blank");
  assert.match(link.rel, /noopener/);
  assert.equal(doc.getElementById("linkWhatsAppCheckout").href, url);
  assert.equal(
    doc.getElementById("linkWhatsAppCheckout").classList.contains("hidden"),
    false,
  );
  assert.ok(
    !require("./helpers/fontes-aplicacao.cjs")().includes(
      "window.location.assign(url)",
    ),
  );
});

test("agendamento de entrega lembra devolução, sem dizer que comodato está disponível", async (t) => {
  const a = saida(t),
    { w, doc } = a;
  radio(a, "comodato", "Sim (Sujeito a disponibilidade)");
  radio(a, "disponibilidadeComodato", "Sim");
  doc.getElementById("tipoEntregaFinal").value = "Tele-busca e Entrega";
  doc.getElementById("dataHoraAgendamento").value = "2026-12-12T10:00";
  let mensagem;
  w.abrirWhatsApp = (url) => {
    mensagem = new URL(url).searchParams.get("text");
    return true;
  };
  await w.enviarConfirmacaoAgendamento();
  assert.match(mensagem, /DEVOLUÇÃO DO COMODATO/);
  assert.match(mensagem, /O aparelho reserva está com você/);
  assert.doesNotMatch(mensagem, /Há aparelho.*disponível/);
  radio(a, "disponibilidadeComodato", "Não");
  await w.enviarConfirmacaoAgendamento();
  assert.doesNotMatch(
    mensagem,
    /DEVOLUÇÃO DO COMODATO|O aparelho reserva está com você/,
  );
});

test("avaliação usa escala textual estável, preservada no encode do WhatsApp", (t) => {
  const { w } = abrir(t);
  const msg = w.secaoAvaliacaoAtendimento();
  const decodificada = new URL(
    "https://wa.me/1?text=" + encodeURIComponent(msg),
  ).searchParams.get("text");
  assert.match(decodificada, /Avalie nosso atendimento\* — de 1 a 5 estrelas/);
  assert.doesNotMatch(decodificada, /\uFE0F/);
  assert.match(decodificada, /Avalie de 1 a 5 estrelas/);
  assert.doesNotMatch(decodificada, /\uFFFD/);
});

test("PDF A4 reserva altura completa e coloca duas fotos por linha, inclusive ao começar perto do rodapé", (t) => {
  const { w } = abrir(t);
  const imgs = [],
    paginas = [];
  let pagina = 1;
  const doc = {
    addPage() {
      pagina++;
      paginas.push(pagina);
    },
    setFillColor() {},
    rect() {},
    setFontSize() {},
    setFont() {},
    text() {},
    addImage(data, tipo, x, y, width, height) {
      imgs.push({ data, pagina, x, y, width, height });
    },
  };
  const fim = w.adicionarFotosPDF(
    doc,
    240,
    270,
    210,
    "Entrada",
    [foto(1), foto(2), foto(3), foto(4)],
    182,
  );
  assert.equal(imgs.length, 4);
  assert.equal(imgs[0].pagina, 2);
  assert.equal(imgs[0].y, imgs[1].y);
  assert.notEqual(imgs[0].x, imgs[1].x);
  for (const img of imgs) assert.ok(img.y + img.height <= 270);
  assert.ok(fim <= 270);
  assert.equal(paginas.length, 1);
});

for (const formato of ["A4", 58, 80])
  test(`PDF ${formato} inclui pelo menos duas fotos de cada etapa, sem cobrar item adiado`, async (t) => {
    const { w, doc } = abrir(t);
    const imgs = [],
      texts = [];
    let pagina = 1;
    let limite;
    w.gerarQRCodeDataURL = async () => null;
    w.jspdf = {
      jsPDF: function (options) {
        limite = options.format === "a4" ? 270 : 385;
        return {
          internal: {
            pageSize: {
              getWidth: () =>
                options.format === "a4" ? 210 : options.format[0],
            },
          },
          addPage() {
            pagina++;
          },
          setFillColor() {},
          rect() {},
          setFontSize() {},
          setFont() {},
          setDrawColor() {},
          line() {},
          splitTextToSize: (t) => [String(t)],
          text(t) {
            texts.push(t);
          },
          addImage(data, tipo, x, y, width, height) {
            imgs.push({ data, y, height, pagina });
          },
          save() {},
        };
      },
    };
    for (const id of ["pdfIncluirFotosCheckin", "pdfIncluirFotosCheckout"])
      doc.getElementById(id).checked = true;
    const os = {
      numero: "2026-0001",
      criadoEm: "2026-12-03T10:00:00Z",
      registros: [
        {
          id: 1,
          categoria: "Peça",
          descricao: "Tela",
          quantidade: 1,
          valor: 200,
        },
        {
          id: 2,
          categoria: "Peça",
          descricao: "Bateria adiada",
          quantidade: 1,
          valor: 100,
          selecionado: false,
        },
      ],
      fotos: { checkin: [foto(1), foto(2)], checkout: [foto(3), foto(4)] },
    };
    if (formato === "A4") await w.gerarPDFA4(os.numero, os);
    else await w.gerarPDFTermico(os.numero, formato, os);
    assert.deepEqual(
      imgs.map((i) => i.data),
      [foto(1), foto(2), foto(3), foto(4)],
    );
    for (const img of imgs)
      assert.ok(img.y + img.height <= limite, `Imagem cortada em ${formato}`);
    assert.ok(!texts.flat().join("\n").includes("Bateria adiada"));
  });

test("ações técnicas avançam diagnóstico sem regredir orçamento final ou aprovação", (t) => {
  const a = abrir(t),
    { w, doc } = a;
  doc.getElementById("aparelhoRecebido").checked = true;
  w.alternarModo("tecnico", true);
  radio(a, "hw_0", "OK", true);
  assert.equal(w.eval("statusOSAtual"), "Em Diagnóstico");
  w.setHistorico([
    {
      numero: "2026-0001",
      status: "Em Diagnóstico",
      fotos: {
        checkin: [foto(1), foto(2)],
        indices: { checkin: { fotoEntrada1: 0, fotoEntrada2: 1 } },
      },
    },
  ]);
  w.eval("osSessaoNumero='2026-0001'");
  w.marcarTodosOK("hw");
  assert.equal(w.eval("statusOSAtual"), "Laudo Preliminar Concluído");
  w.atualizarStatusOS("Orçamento Final Enviado");
  radio(a, "hw_1", "OK", true);
  assert.equal(w.eval("statusOSAtual"), "Orçamento Final Enviado");
  assert.equal(w.eval("financeiroAprovado"), false);
});

test("erro síncrono ou assíncrono em ação da aba 4 continua inline, sem modal", async (t) => {
  const { w, doc } = saida(t);
  await w.executarAcao(() => {
    throw Error("Falha de gravação");
  });
  assert.match(
    doc.getElementById("retornoEnvioCheckout").textContent,
    /Falha de gravação/,
  );
  await w.executarAcao(async () => {
    throw Error("Falha de agendamento");
  });
  assert.match(
    doc.getElementById("retornoEnvioCheckout").textContent,
    /Falha de agendamento/,
  );
});

test("cópia de recuperação do cancelamento permanece no rascunho sem reintroduzir reparos na cobrança", (t) => {
  const { w, doc } = orcamento(t);
  doc.getElementById("statusReparo").value = "Cancelamento";
  w.atualizarStatusReparo();
  w.salvarRascunho();
  const outro = abrir(t, {
    storage: { [cfg.rascunhoKey]: w.localStorage.getItem(cfg.rascunhoKey) },
  });
  assert.equal(outro.w.eval("registrosOS.length"), 1);
  assert.equal(outro.w.eval("registrosCancelados.length"), 3);
  outro.doc.getElementById("statusReparo").value = "Pendente";
  outro.w.atualizarStatusReparo();
  assert.equal(outro.w.eval("registrosOS.length"), 3);
  assert.equal(outro.w.obterDadosPagamento().total, 350);
});
