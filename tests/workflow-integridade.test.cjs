const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const cfg = require("../config.mjs").default;
const utils = require("../utils.mjs");
function abrir(t, op) {
  const a = app(op);
  t.after(() => a.dom.window.close());
  a.w.mostrarOpcoesDialogo = async () => "ok";
  return a;
}
function valor(a, id, v) {
  a.doc.getElementById(id).value = v;
}
function evento(a, id, v) {
  valor(a, id, v);
  a.doc
    .getElementById(id)
    .dispatchEvent(new a.w.Event("change", { bubbles: true }));
}
function dinheiro(a, total = 500) {
  a.w.eval(
    `registrosOS = [{id:1,categoria:'Serviço',descricao:'Reparo',quantidade:1,valor:${total}}]`,
  );
  valor(a, "formaPagamento", "PIX");
}
function receber(a, valorRecebido) {
  valor(a, "valorRecebimento", String(valorRecebido));
  a.w.registrarRecebimento();
}
function recibo(id, centavos, extra) {
  return { id, centavos, data: "2026-12-03T12:00:00Z", forma: "PIX", ...extra };
}
function administrativa(a) {
  valor(a, "telefone", "(51) 99999-0000");
  valor(a, "formaPagamento", "PIX");
  evento(a, "statusReparo", "Cancelamento");
}
function finalValida(_a) {
  const f = "data:image/jpeg;base64,YWJj";
  return {
    numero: "2026-0001",
    status: "Agendamento de Entrega",
    checkout: {
      financeiroAprovado: true,
      pagamentoRecebido: true,
      laudoSaidaEnviado: true,
      aparelhoTestado: true,
      servicosRealizados: "Troca de tela",
      tipoEntregaFinal: "Retirada na loja",
      dataHoraAgendamento: "2026-12-07T14:00",
      respostaAgendamentoEntrega: "Sim",
    },
    checklist: {
      out: Object.fromEntries(
        Array.from({ length: 25 }, (_, i) => ["out_" + i, "OK"]),
      ),
    },
    pagamento: { total: 500 },
    workflow: { recebimentos: [recibo("r1", 50000)] },
    fotos: {
      checkout: [f, f, f],
      indices: { checkout: { fotoSaida1: 0, fotoSaida2: 1, fotoSaida7: 2 } },
    },
  };
}
test("QC-01: todos os status terminais bloqueiam fixture incompleta sem gravar", (t) => {
  const a = abrir(t);
  a.w.eval("setHistorico")([{ numero: "2026-0001", status: "Em Diagnóstico" }]);
  for (const status of ["Concluído", "Entregue", "Sem Reparo", "Cancelado"])
    assert.throws(
      () => a.w.alterarStatusOS("2026-0001", status),
      /pendente|saída/i,
    );
  assert.equal(a.w.eval("getHistorico()")[0].status, "Em Diagnóstico");
});
test("QC-01: conclusão usa fotos por índice, sem exigir recebimentos administrados fora da OS", (t) => {
  const a = abrir(t),
    os = finalValida(a);
  a.w.eval("setHistorico")([os]);
  a.w.alterarStatusOS(os.numero, "Concluído");
  assert.equal(a.w.eval("getHistorico()")[0].status, "Concluído");
  os.workflow.recebimentos = [recibo("r1", 20000)];
  assert.equal(a.w.pendenciasEncerramento(os).length, 0);
  delete os.fotos.indices.checkout.fotoSaida7;
  assert.match(a.w.pendenciasEncerramento(os).join(" "), /IMEI/);
});
test("QC-01: salvarOS não oferece outro atalho para Concluído", async (t) => {
  const a = abrir(t);
  await assert.rejects(a.w.salvarOS("Concluído"), /pendente|saída/i);
  assert.equal(a.w.eval("getHistorico()").length, 0);
});
test("QC-02: isenção manual sobrevive renderização, troca de abas e F5", async (t) => {
  const a = abrir(t);
  evento(a, "statusReparo", "Cancelamento");
  assert.equal(a.w.obterDadosPagamento().totalFinal, 50);
  const chk = a.doc.getElementById("chkTaxaDiagnostico");
  chk.checked = false;
  chk.dispatchEvent(new a.w.Event("change", { bubbles: true }));
  a.w.atualizarStatusReparo();
  a.w.alternarModo("checkout", true);
  a.w.alternarModo("os", true);
  assert.equal(a.w.obterDadosPagamento().totalFinal, 0);
  const n = await a.w.salvarOS("Reprovado");
  a.w.salvarRascunho();
  const b = abrir(t, {
    storage: {
      [cfg.rascunhoKey]: a.w.localStorage.getItem(cfg.rascunhoKey),
      [cfg.storageKey]: a.w.localStorage.getItem(cfg.storageKey),
    },
  });
  assert.equal(b.w.obterDadosPagamento().totalFinal, 0);
  b.w.carregarOSNoFormulario(n);
  assert.equal(b.w.obterDadosPagamento().totalFinal, 0);
});
test("QC-03: referência de aceite atravessa C2 sem senha nem autorização implícita", (t) => {
  const a = abrir(t);
  a.doc.getElementById("aceiteTermos").checked = true;
  a.w.registrarAceiteLocal();
  valor(a, "senha", "SEGREDO");
  const link = a.w.gerarLinkCheckin("tecnico");
  const b = abrir(t, { url: link });
  assert.equal(b.doc.getElementById("aceiteTermos").checked, false);
  assert.equal(b.doc.getElementById("senha").value, "");
  assert.match(b.w.textoEvidenciaAceite(), /declaração.*link/);
  assert.equal(
    b.w.eval("obterResumoTermos()"),
    b.w.eval("obterTermosCompletos()"),
    "a API de compatibilidade não produz um resumo divergente",
  );
  assert.match(b.w.textoEvidenciaAceite(), /declaração.*link/i);
  const dados = b.w.coletarDadosOS();
  assert.equal(dados.termosAceitos, false);
  assert.equal(
    JSON.parse(dados.workflow.referenciaAceite).origem,
    "declaracao-via-link",
  );
});
test("QC-03: sem evidência, mensagem não afirma aceite; novo atendimento não herda referência", (t) => {
  const a = abrir(t);
  assert.equal(
    a.w.eval("obterResumoTermos()"),
    a.w.eval("obterTermosCompletos()"),
    "nenhuma mensagem resumida pode divergir da fonte canônica",
  );
  a.doc.getElementById("aceiteTermos").checked = true;
  a.w.registrarAceiteLocal();
  a.w.reiniciarFormulario();
  assert.equal(a.doc.getElementById("referenciaAceite").value, "");
});
test("QC-04: desistência sem recebimento foi removida; cancelamento usa o fluxo normal", (t) => {
  const a = abrir(t);
  administrativa(a);
  assert.equal(a.doc.getElementById("desistenciaSemRecebimento"), null);
  assert.equal(a.w.desistenciaAdministrativa(), false);
  assert.equal(a.w.obterDadosPagamento().totalFinal, 50);
  const m = a.w.gerarMensagemCancelamento("2026-0001");
  assert.doesNotMatch(m, /Não recebemos o aparelho/);
  assert.match(m, /Nenhum reparo foi realizado/);
});
test("QC-04: mensagem de desistência legada continua legível para OS antigas", (t) => {
  const a = abrir(t);
  const antiga = {
    numero: "2026-0001",
    status: "Cancelado",
    workflow: { desistenciaSemRecebimento: true },
    checklist: { hw: {} },
    registros: [],
    fotos: {},
  };
  assert.match(
    a.w.mensagemDesistencia("2026-0001"),
    /Não recebemos o aparelho/,
  );
  assert.equal(a.w.pendenciaDesistencia(antiga), "");
  assert.match(
    a.w.pendenciaDesistencia({
      ...antiga,
      workflow: { ...antiga.workflow, aparelhoRecebido: true },
    }),
    /vistoria/,
  );
  assert.match(
    a.w.pendenciaDesistencia({
      ...antiga,
      checklist: { hw: { hw_3: "Defeito" } },
    }),
    /vistoria/,
  );
  assert.match(
    a.w.pendenciaDesistencia({
      ...antiga,
      workflow: { ...antiga.workflow, comodatoEntregue: true },
    }),
    /comodato/,
  );
});
test("QC-05: modalidade local cobra 30, km cobra ida e volta; sem alterar taxa de diagnóstico", (t) => {
  const a = abrir(t);
  a.doc.getElementById("aparelhoRecebido").checked = true;
  evento(a, "statusReparo", "Cancelamento");
  a.doc.getElementById("chkTaxaDeslocamento").checked = true;
  valor(a, "inputDistancia", "12");
  evento(a, "localidadeDeslocamento", "local");
  assert.equal(a.w.obterDadosPagamento().totalFinal, 80);
  assert.match(
    a.w.eval("registrosOS").find((r) => r.id === "taxa_Taxa de Deslocamento")
      .descricao,
    /Arroio do Sal/,
  );
  evento(a, "localidadeDeslocamento", "km");
  assert.equal(a.w.obterDadosPagamento().totalFinal, 74);
});
test("QA-01: parcial mantém saldo; integral quita; estorno preserva o original e reabre saldo", (t) => {
  const a = abrir(t);
  dinheiro(a);
  receber(a, 200);
  assert.equal(a.w.saldoQuitado(), false);
  receber(a, 300);
  assert.equal(a.w.saldoQuitado(), true);
  const id = a.w.lerRecebimentos()[0].id;
  a.w.registrarRecebimento(id);
  assert.equal(a.w.saldoQuitado(), false);
  assert.equal(a.w.lerRecebimentos().length, 3);
  a.w.registrarRecebimento(id);
  assert.equal(a.w.lerRecebimentos().length, 3);
});
test("QA-01: recebimentos persistem na OS e no rascunho e não vazam ao reiniciar", async (t) => {
  const a = abrir(t);
  dinheiro(a);
  const n = await a.w.salvarOS("Em Diagnóstico");
  receber(a, 200);
  assert.equal(
    a.w.eval("getHistorico()")[0].workflow.recebimentos[0].centavos,
    20000,
  );
  a.w.salvarRascunho();
  const b = abrir(t, {
    storage: {
      [cfg.rascunhoKey]: a.w.localStorage.getItem(cfg.rascunhoKey),
      [cfg.storageKey]: a.w.localStorage.getItem(cfg.storageKey),
    },
  });
  assert.equal(b.w.lerRecebimentos().length, 1);
  a.w.carregarOSNoFormulario(n);
  assert.equal(a.w.lerRecebimentos().length, 1);
  a.w.reiniciarFormulario();
  assert.equal(a.w.lerRecebimentos().length, 0);
});
test("QA-01: valor inválido, três casas, negativo e recebimento acima do saldo não entram", (t) => {
  const a = abrir(t);
  dinheiro(a);
  for (const v of ["abc", "-1", "1,001", "501"]) receber(a, v);
  assert.equal(a.w.lerRecebimentos().length, 0);
});
test("QA-01: cobrança extra exige nova aprovação e não apaga pagamentos anteriores", (t) => {
  const a = abrir(t);
  dinheiro(a);
  receber(a, 500);
  a.w.eval("financeiroAprovado=true");
  a.w.alternarModo("os", true);
  valor(a, "categoriaRegistro", "Serviço");
  valor(a, "descricaoRegistro", "Avaria");
  valor(a, "valorRegistro", "150");
  valor(a, "quantidadeRegistro", "1");
  a.w.adicionarRegistroOS();
  assert.equal(a.w.eval("financeiroAprovado"), false);
  assert.equal(a.w.saldoQuitado(), false);
  assert.equal(a.w.lerRecebimentos()[0].centavos, 50000);
});
test("QA-02: estado avariado ou kit incompleto exigem resolução documentada", (t) => {
  const a = abrir(t);
  assert.equal(a.w.avariaResolvida({}, "Defeito"), false);
  assert.equal(
    a.w.avariaResolvida({ resolucaoAvaria: "pendente" }, "OK"),
    false,
  );
  assert.equal(
    a.w.avariaResolvida(
      { resolucaoAvaria: "resolvida", motivoResolucaoAvaria: "  " },
      "Defeito",
    ),
    false,
  );
  assert.equal(
    a.w.avariaResolvida(
      {
        resolucaoAvaria: "resolvida",
        motivoResolucaoAvaria: "Peça paga e substituída",
      },
      "Defeito",
    ),
    true,
  );
});
test("QA-03: sem identificador único, controle do reserva é pela descrição e fotos; unicidade local removida", (t) => {
  const a = abrir(t);
  assert.equal(typeof a.w.validarReservaLocal, "undefined");
  for (const id of ["comodatoUnidade", "comodatoKit", "comodatoEntregue"])
    assert.equal(a.doc.getElementById(id), null);
  assert.doesNotThrow(() =>
    utils.validarHistorico([
      { numero: "2026-0001", comodato: { disponivel: true } },
    ]),
  );
  assert.doesNotThrow(() =>
    utils.validarHistorico([
      {
        numero: "2026-0001",
        comodato: { disponivel: true },
        workflow: {
          comodatoUnidade: "RESERVA-01",
          comodatoKit: "carregador e cabo",
          comodatoEntregue: true,
        },
      },
    ]),
  );
});
test("QA-03: reserva apenas agendada é liberada na desistência sem entrega", (t) => {
  const a = abrir(t);
  const os = {
    status: "Cancelado",
    diagnostico: { statusReparo: "Cancelamento" },
    comodato: { disponivel: true },
    workflow: { desistenciaSemRecebimento: true, comodatoEntregue: false },
    registros: [],
  };
  assert.equal(a.w.comodatoLiberado(os), true);
  os.workflow.comodatoEntregue = true;
  assert.equal(a.w.comodatoLiberado(os), false);
});
test("QC-06: resumo final usa só o estado consolidado da coleta", (t) => {
  const a = abrir(t);
  valor(a, "servicoEntrega", "Sim");
  valor(a, "dataHoraRetirada", "2026-12-04T10:00");
  a.doc.querySelector(
    'input[name="confirmacaoAgendamento"][value="Sim"]',
  ).checked = true;
  const m = a.w.gerarMensagemCheckout("2026-0001");
  assert.doesNotMatch(m, /aguardando aceite da assistência/);
  assert.match(m, /Resposta da assistência: \*Aceita/);
});
test("backup recusa recebimentos forjados, duplicados e estornos sem original", () => {
  for (const rs of [
    [recibo("a", 1.1)],
    [recibo("a", 1), recibo("a", 2)],
    [recibo("a", -100, { estornoDe: "x" })],
    [
      recibo("a", 100),
      recibo("b", -100, { estornoDe: "a" }),
      recibo("c", -100, { estornoDe: "a" }),
    ],
  ])
    assert.throws(() =>
      utils.validarHistorico([
        { numero: "2026-0001", workflow: { recebimentos: rs } },
      ]),
    );
  const validos = [recibo("a", 100), recibo("b", -100, { estornoDe: "a" })];
  assert.deepEqual(utils.validarRecebimentos(validos), validos);
});
test("QC-02: decisão de cobrar também é restaurada ao sair e voltar ao cancelamento", (t) => {
  const a = abrir(t);
  evento(a, "statusReparo", "Cancelamento");
  assert.equal(a.w.obterDadosPagamento().totalFinal, 50);
  evento(a, "statusReparo", "Pendente");
  assert.equal(a.w.obterDadosPagamento().totalFinal, 0);
  evento(a, "statusReparo", "Cancelamento");
  assert.equal(a.w.obterDadosPagamento().totalFinal, 50);
});
test("QC-05: tarifa local independe do campo de km vazio; envio exige localidade explícita", (t) => {
  const a = abrir(t);
  a.doc.getElementById("aparelhoRecebido").checked = true;
  evento(a, "statusReparo", "Cancelamento");
  a.doc.getElementById("chkTaxaDeslocamento").checked = true;
  valor(a, "inputDistancia", "");
  evento(a, "localidadeDeslocamento", "local");
  assert.equal(a.w.obterDadosPagamento().totalFinal, 80);
  valor(a, "formaPagamento", "PIX");
  assert.equal(a.w.orcamentoProntoParaEnvio(), true);
  evento(a, "localidadeDeslocamento", "");
  assert.equal(a.w.orcamentoProntoParaEnvio(), false);
});
test("QC-03: texto de aceite para PDF usa a OS solicitada, não o formulário de outro cliente", (t) => {
  const a = abrir(t);
  a.doc.getElementById("aceiteTermos").checked = true;
  a.w.registrarAceiteLocal();
  assert.match(
    a.w.textoEvidenciaAceite({ termosAceitos: false }),
    /ainda não registrado/,
  );
  assert.match(a.w.textoEvidenciaAceite({ termosAceitos: true }), /legado/);
});
test("QA-01: falha de persistência não incorpora recebimento só na tela e estorno de encerrada exige reabertura", async (t) => {
  const a = abrir(t);
  dinheiro(a);
  await a.w.salvarOS("Em Diagnóstico");
  a.w.eval("conflitoHistorico=true");
  valor(a, "valorRecebimento", "200");
  assert.throws(() => a.w.registrarRecebimento(), /outra aba/);
  assert.equal(a.w.lerRecebimentos().length, 0);
});

test("aceite não permanece marcado se o navegador não gera identificador operacional", (t) => {
  const a = abrir(t);
  const avisos = [];
  a.w.mostrarAlerta = (mensagem) => avisos.push(mensagem);
  Object.defineProperty(a.w, "crypto", { configurable: true, value: {} });
  const aceite = a.doc.getElementById("aceiteTermos");
  aceite.checked = true;
  aceite.dispatchEvent(new a.w.Event("change", { bubbles: true }));
  assert.equal(aceite.checked, false);
  assert.equal(a.doc.getElementById("referenciaAceite").value, "");
  assert.match(avisos[0], /não permite gerar identificadores seguros/i);
});
