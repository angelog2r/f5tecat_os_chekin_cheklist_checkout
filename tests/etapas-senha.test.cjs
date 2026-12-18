const test = require("node:test");
const assert = require("node:assert/strict");
const cfg = require("../config.mjs").default;
const { app } = require("./helpers/app.cjs");
const etapas = [
  "1. Triagem e Check-in",
  "2. Vistoria e Diagnóstico",
  "3. Orçamento e Aprovação",
  "4. Execução e Check-out",
  "5. Histórico e Encerramento",
];
const rotulosMenu = [
  "Triagem",
  "Diagnóstico",
  "Orçamento",
  "Execução",
  "Histórico",
];
function abrir(t, options) {
  const a = app(options);
  t.after(() => a.dom.window.close());
  a.w.getHistorico = a.w.eval("getHistorico");
  a.w.setHistorico = a.w.eval("setHistorico");
  return a;
}
function triagem(doc) {
  const nomes = new Set(
    [...doc.querySelectorAll('#perguntasTriagem input[type="radio"]')].map(
      (el) => el.name,
    ),
  );
  for (const nome of nomes)
    doc.querySelector(`input[name="${nome}"]`).checked = true;
}

test("cinco abas e títulos padronizados mantêm IDs, painéis e proteção técnica", (t) => {
  const { w, doc } = abrir(t);
  assert.deepEqual(
    [...doc.querySelectorAll(".mode-btn .technical-menu-label")]
      .slice(0, 5)
      .map((el) => el.textContent),
    rotulosMenu,
  );
  const paineis = [
    "blocoDadosOS",
    "blocoTecnico",
    "blocoOS",
    "blocoCheckout",
    "blocoHistorico",
  ];
  const titulos = [...etapas];
  titulos[2] = "3. Orçamento e Condições Financeiras";
  paineis.forEach((id, i) =>
    assert.equal(doc.querySelector(`#${id} h2`).textContent, titulos[i]),
  );
  doc.getElementById("entrarAssistencia").click();
  assert.equal(doc.getElementById("dialogAcessoProtegido").open, true);
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "cliente");
  assert.equal(doc.getElementById("btnModoCheckout").disabled, false);
});

test("senha obrigatória rejeita vazio e espaços, aceita texto, sem senha e padrão; limpar invalida", (t) => {
  const { w, doc } = abrir(t);
  const senha = doc.getElementById("senha");
  assert.equal(senha.required, true);
  assert.equal(senha.checkValidity(), false);
  senha.value = "   ";
  assert.equal(senha.checkValidity(), false);
  senha.value = "1234";
  assert.equal(senha.checkValidity(), true);
  senha.value = "Sem senha";
  assert.equal(senha.checkValidity(), true);
  w.limparPadrao();
  doc.querySelector('.dot-btn[data-ponto="1"]').click();
  doc.querySelector('.dot-btn[data-ponto="5"]').click();
  assert.equal(senha.value, "Padrão: 1 -> 5");
  assert.equal(senha.checkValidity(), true);
  w.limparPadrao();
  assert.equal(senha.value, "");
  assert.equal(senha.checkValidity(), false);
});

test("check-in sem senha não abre WhatsApp nem salva OS; padrão satisfaz a pendência", async (t) => {
  const { w, doc } = abrir(t);
  triagem(doc);
  // jsdom não tem layout: os demais controles invisíveis são ignorados pelo validador visível.
  w.abrirWhatsApp = () => {
    throw Error("Não deve abrir WhatsApp");
  };
  w.reservarJanelaWhatsApp = () => {
    throw Error("Não deve reservar janela");
  };
  assert.equal(w.atualizarEstadoEnvio(), false);
  await w.enviarWhatsApp();
  assert.equal(w.getHistorico().length, 0);
  doc.getElementById("senha").value = "   ";
  assert.equal(w.atualizarEstadoEnvio(), false);
  doc.querySelector(".dot-btn").click();
  assert.equal(w.atualizarEstadoEnvio(), true);
  w.limparPadrao();
  assert.equal(w.atualizarEstadoEnvio(), false);
});

test("senha obrigatória continua fora de rascunho, histórico e link técnico", async (t) => {
  const { w, doc } = abrir(t);
  doc.getElementById("senha").value = "segredo-apenas-em-memoria";
  w.salvarRascunho();
  await w.salvarOS("Pré-Check-in Recebido");
  assert.ok(
    !w.localStorage
      .getItem(cfg.rascunhoKey)
      .includes("segredo-apenas-em-memoria"),
  );
  assert.ok(
    !w.localStorage
      .getItem(cfg.storageKey)
      .includes("segredo-apenas-em-memoria"),
  );
  const link = w.gerarLinkCheckin("tecnico");
  const outro = abrir(t, { url: link });
  assert.equal(outro.doc.getElementById("senha").value, "");
});

test("aviso de privacidade mantém link e esclarece retenção do histórico após envio", (t) => {
  const { doc } = abrir(t);
  assert.match(
    doc.getElementById("formOS").textContent,
    /envio seguro da solicitação para o WhatsApp oficial da F5 Tec/,
  );
  assert.match(
    doc.getElementById("formOS").textContent,
    /histórico do atendimento permanece neste navegador após o envio/,
  );
  assert.ok(doc.querySelector('#formOS a[href="./politica-privacidade.html"]'));
});

test("histórico agrupa os 18 status em cinco optgroups e preserva os nove valores antigos", (t) => {
  const { w, doc } = abrir(t);
  const card = w.criarCardOS({
    numero: "2026-0001",
    status: "Agendamento de Entrega",
  });
  const select = card.querySelector(".status-select");
  assert.deepEqual(
    [...select.querySelectorAll("optgroup")].map((el) => el.label),
    etapas,
  );
  assert.deepEqual(
    [...select.querySelectorAll("optgroup")].map((el) => el.children.length),
    [4, 2, 4, 4, 4],
  );
  assert.equal(select.options.length, 18);
  assert.equal(select.value, "Agendamento de Entrega");
  assert.equal(select.selectedOptions[0].textContent, "Tele-entrega Agendada");
  const legados = [
    "Agendamento",
    "Em Diagnóstico",
    "Em Orçamento",
    "Aprovado",
    "Reprovado",
    "Aguardando Peça",
    "Em Manutenção",
    "Agendamento de Entrega",
    "Concluído",
  ];
  for (const key of legados)
    assert.ok([...select.options].some((el) => el.value === key));
  assert.equal(cfg.storageKey, "f5tec_os_history_v1");
  assert.equal(cfg.rascunhoKey, "f5tec_os_rascunho_v1");
  assert.equal(
    doc.querySelectorAll(".status-os-field select").length,
    0,
    "Andamento automático continua somente leitura",
  );
});

test("histórico preserva status e dados, mas bloqueia avanço financeiro e encerramento sem requisitos", (t) => {
  const { w } = abrir(t);
  const numero = "2026-0001";
  w.setHistorico([
    { numero, status: "Em Diagnóstico", cliente: { nome: "Cliente Teste" } },
  ]);
  w.eval("osSessaoNumero='2026-0001'");
  for (const item of cfg.statusOS) {
    if (
      [
        "Aprovado",
        "Em Manutenção",
        "Aguardando Peça",
        "Check-out Concluído",
        "Agendamento de Entrega",
        "Concluído",
        "Entregue",
        "Sem Reparo",
        "Cancelado",
      ].includes(item.key)
    ) {
      assert.throws(
        () => w.alterarStatusOS(numero, item.key),
        /aprovação|Aprovação/,
      );
      continue;
    }
    w.alterarStatusOS(numero, item.key);
    assert.equal(w.getHistorico()[0].status, item.key);
    assert.equal(w.getHistorico()[0].cliente.nome, "Cliente Teste");
    assert.equal(w.eval("financeiroAprovado"), false);
    assert.equal(
      w.criarCardOS(w.getHistorico()[0]).querySelector(".status-select").value,
      item.key,
    );
  }
});

test("novo check-in começa aguardando confirmação, independentemente da telebusca", (t) => {
  const { w, doc } = abrir(t);
  for (const servico of ["Sim", "Não"]) {
    doc.getElementById("servicoEntrega").value = servico;
    w.atualizarCamposEntrega();
    assert.equal(w.eval("statusOSAtual"), "Pré-Check-in Recebido");
    assert.match(
      w.gerarMensagemCheckin(""),
      /Pré-Check-in Recebido \(Aguardando Confirmação\)/,
    );
  }
  w.alternarModo("os", true);
  assert.equal(
    w.eval("statusOSAtual"),
    "Pré-Check-in Recebido",
    "Abrir orçamento não significa enviá-lo",
  );
});

test("coleta só muda para agendamento confirmado com confirmação efetiva", async (t) => {
  const { w, doc } = abrir(t);
  w.abrirWhatsApp = () => true;
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("servicoEntrega").value = "Sim";
  await w.enviarConfirmacaoColeta();
  assert.equal(w.eval("statusOSAtual"), "Pré-Check-in Recebido");
  doc.querySelector(
    'input[name="confirmacaoAgendamento"][value="Sim"]',
  ).checked = true;
  await w.enviarConfirmacaoColeta();
  assert.equal(w.eval("statusOSAtual"), "Agendamento");
});

test("retirada no balcão não é rotulada como tele-entrega, sem encerrar ou aprovar OS", async (t) => {
  const { w, doc } = abrir(t);
  w.abrirWhatsApp = () => true;
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("dataHoraAgendamento").value = "2026-12-10T14:30";
  doc.getElementById("tipoEntregaFinal").value = "Retirada na loja";
  doc.getElementById("respostaAgendamentoEntrega").value = "Sim";
  await w.enviarConfirmacaoAgendamento();
  assert.equal(w.eval("statusOSAtual"), "Check-out Concluído");
  doc.getElementById("tipoEntregaFinal").value = "Tele-busca e Entrega";
  await w.enviarConfirmacaoAgendamento();
  assert.equal(w.eval("statusOSAtual"), "Agendamento de Entrega");
  assert.equal(w.eval("financeiroAprovado"), false);
  assert.equal(w.eval("laudoSaidaEnviado"), false);
});

test("falha ao abrir orçamento final preserva status anterior e não libera checkout", async (t) => {
  const { w, doc } = abrir(t);
  doc.getElementById("aparelhoRecebido").checked = true;
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("formaPagamento").value = "PIX";
  doc.getElementById("statusReparo").value = "Pendente";
  w.eval("preOrcamentoEnviado=true");
  w.alternarModo("os", true);
  const statusAnterior = w.eval("statusOSAtual");
  w.abrirWhatsApp = () => false;
  assert.equal(await w.processarOrcamentoCliente(), false);
  assert.equal(w.getHistorico()[0].status, statusAnterior);
  assert.equal(w.eval("financeiroAprovado"), false);
  assert.equal(doc.getElementById("btnModoCheckout").disabled, false);
});

test("abrir e restaurar OS com novo status não regride nem exige senha de cliente na área técnica", (t) => {
  const { w, doc } = abrir(t);
  w.setHistorico([
    {
      numero: "2026-0001",
      status: "Orçamento Final Enviado",
      cliente: { nome: "Cliente Teste" },
    },
  ]);
  w.carregarOSNoFormulario("2026-0001");
  w.alternarModo("os", true);
  assert.equal(w.eval("statusOSAtual"), "Orçamento Final Enviado");
  assert.equal(doc.getElementById("senha").value, "");
  assert.equal(
    doc.getElementById("statusOSOrcamento").textContent,
    "Orçamento Final Enviado",
  );
  w.salvarRascunho();
  const outro = abrir(t, {
    storage: {
      [cfg.storageKey]: w.localStorage.getItem(cfg.storageKey),
      [cfg.rascunhoKey]: w.localStorage.getItem(cfg.rascunhoKey),
    },
  });
  assert.equal(outro.w.eval("statusOSAtual"), "Orçamento Final Enviado");
});
