const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const dados = require("../modules/atendimento-dados.mjs");
const { coletarCamposRascunho } = require("../modules/rascunho-formulario.mjs");
const esperados = [
  "Carcaça",
  "Dobradiças (notebook)",
  "Tela / Monitor",
  "Teclado",
  "Touchpad",
  "Bateria (notebook)",
  "Carregamento / Fonte",
  "Alto-falantes",
  "Microfone",
  "Webcam",
  "Wi-Fi",
  "Bluetooth",
  "Rede cabeada (Ethernet)",
  "Portas USB",
  "Saída de vídeo (HDMI / DisplayPort / VGA)",
  "Armazenamento (HD / SSD)",
  "Memória RAM",
  "Ventoinha / Aquecimento",
  "Sistema operacional",
];
function abrir(t, laboratorio = false) {
  const a = app({
    url: laboratorio
      ? "https://app.example/dark-tech/"
      : "https://app.example/",
  });
  t.after(() => a.dom.window.close());
  a.tipo = (tipo) => {
    a.doc.getElementById("tipo").value = tipo;
    a.doc
      .getElementById("tipo")
      .dispatchEvent(new a.w.Event("change", { bubbles: true }));
  };
  a.radio = (nome, valor) => {
    const el = a.doc.querySelector(`input[name="${nome}"][value="${valor}"]`);
    assert.ok(el, `${nome} ${valor}`);
    el.checked = true;
    el.dispatchEvent(new a.w.Event("change", { bubbles: true }));
  };
  return a;
}
const lista = (doc, id) =>
  Array.from(doc.querySelectorAll(`#${id} legend`), (el) => el.textContent);
test("PC exporta 19 testes exatos e mantém perfil legado e ordem do protocolo de links", () => {
  assert.deepEqual(dados.itensHardwarePC, esperados);
  assert.equal(dados.itensHardware.length, 25);
  assert.equal(dados.itensTriagem[6].id, "comodato");
  assert.equal(dados.perfilDaOS({ aparelho: { tipo: "PC / Notebook" } }), "pc");
  assert.equal(
    dados.perfilDaOS({
      aparelho: { tipo: "PC / Notebook" },
      checklist: { perfil: "movel" },
    }),
    "movel",
  );
});
for (const lab of [false, true]) {
  test(`PC troca imediatamente entrada, saída, fotos e volta ao celular (lab=${lab})`, (t) => {
    const a = abrir(t, lab),
      { doc, w } = a;
    assert.equal(doc.getElementById("tipo").value, "Smartphone");
    assert.deepEqual(
      Array.from(
        doc.querySelectorAll("#tipo option"),
        (e) => e.textContent,
      ).filter((x) => x !== "Selecione"),
      ["Smartphone", "Tablet", "PC / Notebook", "Outro Eletrônico"],
    );
    a.tipo("PC / Notebook");
    assert.deepEqual(lista(doc, "listaHardware"), esperados);
    assert.deepEqual(lista(doc, "listaHardwareSaida"), esperados);
    assert.deepEqual(
      Array.from(
        { length: 6 },
        (_, i) =>
          doc.querySelector(`label[for="fotoEntrada${i + 1}"]`).textContent,
      ),
      [
        "Frente *",
        "Verso *",
        "Tela / Monitor",
        "Teclado",
        "Portas e laterais",
        "Etiqueta / serial",
      ],
    );
    assert.equal(doc.getElementById("fotoEntrada1").required, true);
    assert.equal(doc.getElementById("fotoEntrada2").required, true);
    assert.equal(
      doc.getElementById("btnAparelhoNaoLiga").textContent,
      "PC Não Liga",
    );
    w.marcarTodosOK("hw");
    w.marcarTodosOK("out");
    assert.equal(w.gerarRelatorioDiagnostico("hw_").ok.length, 19);
    assert.equal(w.gerarRelatorioDiagnostico("out_").ok.length, 19);
    w.marcarTodosNaoTestados("hw");
    assert.equal(w.radioValor("hw_0"), "OK");
    assert.equal(w.radioValor("hw_1"), "OK");
    assert.equal(w.radioValor("hw_18"), "Não Testado");
    for (const tipo of ["Smartphone", "Tablet", "Outro Eletrônico"]) {
      a.tipo(tipo);
      assert.deepEqual(lista(doc, "listaHardware"), dados.itensHardware);
      assert.equal(
        doc.querySelector('label[for="fotoEntrada4"]').textContent,
        "Foto 4",
      );
      assert.equal(
        doc
          .getElementById("grp_comodato")
          .closest("fieldset")
          .classList.contains("hidden"),
        false,
      );
    }
    w.marcarTodosOK("hw");
    assert.equal(w.radioValor("hw_22"), "Não Testado");
    assert.deepEqual(a.errors, []);
  });
  test(`PC dispensa reserva mas mantém coleta/entrega e triagem funcional (lab=${lab})`, (t) => {
    const a = abrir(t, lab),
      { doc, w } = a;
    a.radio("comodato", "Sim (Sujeito a disponibilidade)");
    a.radio("disponibilidadeComodato", "Sim");
    a.tipo("PC / Notebook");
    for (const item of dados.itensTriagem.slice(0, 6)) a.radio(item.id, "Não");
    assert.equal(w.triagemAtual().length, 6);
    assert.ok(!w.secaoTriagem().includes("Reserva"));
    assert.equal(w.temComodatoDisponibilizado(), false);
    assert.equal(
      doc
        .getElementById("grp_comodato")
        .closest("fieldset")
        .classList.contains("hidden"),
      true,
    );
    assert.deepEqual(Array.from(w.pendenciasComodatoTecnico()), []);
    doc.getElementById("servicoEntrega").value = "Sim";
    w.alternarModo("tecnico", true);
    w.atualizarCamposEntrega();
    assert.equal(
      doc.getElementById("areaAgendamentoColeta").classList.contains("hidden"),
      false,
    );
    assert.equal(
      doc.getElementById("areaComodato").classList.contains("hidden"),
      true,
    );
    assert.equal(doc.getElementById("comodatoMarca").required, false);
    assert.equal(w.coletarDadosOS().comodato.disponivel, false);
    assert.equal(w.coletarDadosOS().triagem.comodato, undefined);
    w.alternarModo("checkout", true);
    assert.equal(
      doc.getElementById("areaComodatoDevolucao").classList.contains("hidden"),
      true,
    );
    for (const entrega of ["Tele-busca e Entrega", "Retirada na loja"]) {
      doc.getElementById("tipoEntregaFinal").value = entrega;
      w.atualizarCamposEntregaFinal();
      assert.equal(
        doc.getElementById("camposEntregaFinal").classList.contains("hidden"),
        false,
      );
    }
    // C2 conserva índices; ausência de reserva não desloca os demais campos.
    const payload = w.gerarPayloadCompactoV2("tecnico");
    const { dados: restaurado } = w.parsearPayload(payload, "tecnico");
    assert.equal(restaurado.tipo, "PC / Notebook");
    assert.equal(restaurado.triagem.carrega, "Não");
    assert.deepEqual(a.errors, []);
  });
}
test("troca de família não reinterpreta índices, preços, prioridades e escolhas canceladas", (t) => {
  const a = abrir(t),
    { doc, w } = a;
  a.radio("hw_3", "Defeito");
  w.eval(
    'ajustesChecklist.hw_3={valor:399}; registrosCancelados=[{id:"checklist_hw_3",origem:"checklist",descricao:"Tela"}]; saidaPorEscolha.add("out_3"); financeiroAprovado=true; preOrcamentoEnviado=true;',
  );
  doc.getElementById("prioridade_hw_3").checked = true;
  doc.getElementById("clienteAnalisouDiagnostico").checked = true;
  w.eval(
    'registrosOS.push({id:777,categoria:"Serviço",descricao:"Manual",quantidade:1,valor:50})',
  );
  a.tipo("PC / Notebook");
  assert.equal(w.radioValor("hw_3"), "Não informado");
  assert.equal(doc.getElementById("prioridade_hw_3").checked, false);
  assert.equal(w.financeiroAprovado, false);
  assert.equal(w.preOrcamentoEnviado, false);
  assert.equal(w.registrosCancelados.length, 0);
  assert.equal(w.saidaPorEscolha.size, 0);
  assert.equal(Object.keys(w.ajustesChecklist).length, 0);
  assert.ok(w.registrosOS.some((r) => r.id === 777));
  assert.ok(!w.registrosOS.some((r) => r.id === "checklist_hw_3"));
  a.radio("hw_3", "Defeito");
  const registro = w.registrosOS.find((r) => r.id === "checklist_hw_3");
  assert.equal(registro.descricao, "Teclado");
  assert.equal(registro.valor, 0);
  assert.ok(w.gerarMensagemOrcamento("2026-0001").includes("Teclado"));
  assert.ok(!w.gerarMensagemOrcamento("2026-0001").includes("Tela: *Defeito*"));
});
test("histórico e rascunho preparam perfil antes de restaurar os radios e preservam editTipo livre", (t) => {
  const a = abrir(t),
    { doc, w } = a;
  a.tipo("PC / Notebook");
  a.radio("hw_18", "Defeito");
  a.radio("out_18", "Não Testado");
  doc.getElementById("prioridade_hw_18").checked = true;
  const snapshot = w.coletarDadosOS();
  snapshot.numero = "2026-0001";
  snapshot.aparelho.tipo = "Computador personalizado";
  assert.equal(snapshot.checklist.perfil, "pc");
  w.setHistorico([snapshot]);
  a.tipo("Smartphone");
  w.carregarOSNoFormulario(snapshot.numero);
  assert.deepEqual(lista(doc, "listaHardware"), esperados);
  assert.equal(w.radioValor("hw_18"), "Defeito");
  assert.equal(w.radioValor("out_18"), "Não Testado");
  assert.equal(doc.getElementById("prioridade_hw_18").checked, true);
  w.abrirMenuPDF(snapshot.numero);
  assert.equal(doc.getElementById("editTipo").tagName, "INPUT");
  assert.equal(
    doc.getElementById("editTipo").value,
    "Computador personalizado",
  );
  const campos = coletarCamposRascunho(doc);
  a.tipo("Smartphone");
  assert.equal(w.carregarRascunho(JSON.stringify({ ...campos }), true), true);
  assert.equal(w.radioValor("hw_18"), "Defeito");
  assert.deepEqual(lista(doc, "listaHardware"), esperados);
  w.reiniciarFormulario();
  assert.equal(doc.getElementById("tipo").value, "Smartphone");
  assert.deepEqual(lista(doc, "listaHardware"), dados.itensHardware);
});
test("PDF A4/58mm e guarda usam perfil da OS, nunca o aparelho aberto no formulário", async (t) => {
  const { w, doc } = abrir(t);
  const textos = [];
  w.gerarQRCodeDataURL = async () => null;
  w.jspdf = {
    jsPDF: function () {
      return {
        internal: { pageSize: { getWidth: () => 210 } },
        setFontSize() {},
        setFont() {},
        setDrawColor() {},
        setFillColor() {},
        setTextColor() {},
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
  const os = {
    numero: "2026-0001",
    aparelho: { tipo: "Nome editável" },
    checklist: {
      perfil: "pc",
      hw: Object.fromEntries(esperados.map((_, i) => [`hw_${i}`, "Defeito"])),
      out: Object.fromEntries(esperados.map((_, i) => [`out_${i}`, "OK"])),
    },
  };
  doc.getElementById("pdfIncluirCheckin").checked = true;
  doc.getElementById("pdfIncluirCheckout").checked = true;
  for (const formato of ["a4", "58"]) {
    textos.length = 0;
    if (formato === "a4") await w.gerarPDFA4(os.numero, os);
    else await w.gerarPDFTermico(os.numero, 58, os);
    const texto = textos.join("\n");
    assert.ok(texto.includes("Sistema operacional"));
    assert.ok(texto.includes("Teclado"));
    assert.ok(!texto.includes("Botão Assistente"));
    if (formato === "a4")
      assert.ok(
        textos.filter((t) => t === "Sistema operacional:").length === 2,
      );
  }
  assert.ok(
    !w.pendenciasEncerramento(os).includes("Complete o checklist de saída."),
  );
  delete os.checklist.out.out_18;
  assert.ok(
    w.pendenciasEncerramento(os).includes("Complete o checklist de saída."),
  );
  assert.deepEqual(
    Array.from(
      w.defeitosMantidosPorEscolha({
        ...os,
        diagnostico: { statusReparo: "Cancelamento" },
        checklist: { ...os.checklist, out: { out_18: "Defeito" } },
      }),
    ),
    ["Sistema operacional"],
  );
});

test("link PC prepara a família antes da triagem sem conceder acesso técnico", (t) => {
  const a = abrir(t),
    { w, doc } = a;
  a.tipo("PC / Notebook");
  a.radio("carrega", "Não");
  const link = w.gerarLinkCheckin("tecnico");
  a.tipo("Smartphone");
  w.history.replaceState(null, "", new URL(link).hash);
  w.carregarDadosDaURL();
  assert.equal(doc.getElementById("tipo").value, "PC / Notebook");
  assert.deepEqual(lista(doc, "listaHardware"), esperados);
  assert.equal(w.radioValor("carrega"), "Não");
  assert.equal(w.sessao.obterEstado().abasProtegidasDesbloqueadas, false);
});

test("coleta PC envia agendamento sem pedir/afirmar reserva ou anexar fotos de comodato", async (t) => {
  const a = abrir(t),
    { w, doc } = a;
  a.tipo("PC / Notebook");
  doc.getElementById("cliente").value = "Cliente sintético";
  doc.getElementById("telefone").value = "51999990000";
  doc.getElementById("servicoEntrega").value = "Sim";
  doc.getElementById("enderecoEntrega").value = "Rua sintética";
  doc.getElementById("dataHoraRetirada").value = "2027-01-10T10:00";
  a.radio("confirmacaoAgendamento", "Sim");
  w.alternarModo("tecnico", true);
  let captura;
  w.reservarJanelaWhatsApp = () => null;
  w.enviarMensagemComFotos = async (n, msg, arquivos) => {
    captura = { msg, arquivos };
    return true;
  };
  assert.equal(await w.enviarConfirmacaoColeta(), true);
  assert.match(captura.msg, /Agendamento de coleta/);
  assert.doesNotMatch(captura.msg, /comodato|reserva/i);
  assert.equal(captura.arquivos.length, 0);
  assert.equal(w.getHistorico()[0].checklist.perfil, "pc");
});
