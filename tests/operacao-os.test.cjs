const test = require("node:test");
const assert = require("node:assert/strict");
const {
  etapaOperacional,
  registrarEtapaOperacional,
  alterarOperacaoOS,
  resumoOperacional,
  validarOperacaoOS,
  dataCivilValida,
} = require("../modules/operacao-os.mjs");
const { app } = require("./helpers/app.cjs");
const { fixture } = require("./helpers/qaqc-fixture.cjs");
const cfg = require("../config.mjs").default;
const inicio = "2026-12-01T12:00:00Z";
const fim = "2026-12-03T12:00:00Z";
const osTeste = () => fixture("Em Diagnóstico");
function abrir(t) {
  const a = app();
  t.after(() => a.dom.window.close());
  a.w.setHistorico([osTeste()]);
  return a;
}

test("Etapas: projeção dos sete nomes sem mudar status legado ou inventar recebimento/aprovação", () => {
  const mapa = {
    "Recebido na Bancada": "Recebido",
    "Em Diagnóstico": "Em análise",
    "Orçamento Final Enviado": "Aguardando aprovação",
    "Aguardando Peça": "Aguardando peça",
    "Em Manutenção": "Em reparo",
    "Check-out Concluído": "Pronto",
    Entregue: "Entregue",
  };
  for (const [status, etapa] of Object.entries(mapa))
    assert.equal(etapaOperacional({ status }), etapa);
  assert.equal(
    etapaOperacional({ status: "Pré-Check-in Recebido" }),
    "Pré-check-in",
  );
  assert.equal(
    etapaOperacional({ status: "Aprovado" }),
    "Aprovado — aguardando execução",
  );
  assert.equal(
    etapaOperacional({
      status: "Recebido na Bancada",
      workflow: {
        confirmacaoRecebimentoExplicita: true,
        aparelhoRecebido: false,
      },
    }),
    "Aguardando recebimento",
  );
  assert.equal(etapaOperacional({ status: "Cancelado" }), "Cancelado");
});

test("Leitura legada não migra, não inventa eventos/datas e não grava", (t) => {
  const { w } = abrir(t);
  const antes = w.localStorage.getItem(cfg.storageKey);
  w.renderizarHistorico();
  resumoOperacional(w.getHistorico()[0]);
  assert.equal(w.getHistorico()[0].operacao, undefined);
  assert.equal(w.localStorage.getItem(cfg.storageKey), antes);
});

test("Parada paralela: motivo obrigatório, início, retomada e dias corridos sem mudar status/garantia/financeiro", () => {
  const os = osTeste();
  const antes = JSON.stringify(os);
  assert.throws(() => alterarOperacaoOS(os, "parar", " ", inicio), /motivo/);
  assert.throws(
    () => alterarOperacaoOS(os, "parar", "x".repeat(501), inicio),
    /motivo/,
  );
  os.operacao = alterarOperacaoOS(
    os,
    "parar",
    "Aguardando autorização do cliente",
    inicio,
  );
  const resumo = resumoOperacional(os, new Date(fim));
  assert.equal(resumo.etapa, "Em análise");
  assert.equal(resumo.diasParada, 2);
  assert.equal(alterarOperacaoOS(os, "parar", "Outro motivo", fim), null);
  os.operacao = alterarOperacaoOS(os, "retomar", "", fim);
  assert.equal(resumoOperacional(os, new Date(fim)).parada, null);
  assert.equal(resumoOperacional(os, new Date(fim)).diasParadosTotal, 2);
  assert.equal(alterarOperacaoOS(os, "retomar", "", fim), null);
  delete os.operacao;
  assert.equal(JSON.stringify(os), antes);
});

test("Prazo: hoje não atrasa, atraso deriva do calendário, parada não suspende e encerrada não continua atrasando", () => {
  const os = osTeste();
  os.operacao = alterarOperacaoOS(os, "prazo", "2026-12-01", inicio);
  assert.equal(resumoOperacional(os, new Date(inicio)).atrasoDias, 0);
  os.operacao = alterarOperacaoOS(os, "parar", "Peça em transporte", inicio);
  assert.equal(resumoOperacional(os, new Date(fim)).atrasoDias, 2);
  assert.equal(alterarOperacaoOS(os, "prazo", "2026-12-01", fim), null);
  os.status = "Concluído";
  assert.equal(resumoOperacional(os, new Date(fim)).atrasoDias, 0);
  assert.throws(() => alterarOperacaoOS(os, "prazo", "", fim), /encerrada/);
  assert.ok(dataCivilValida("2028-02-29"));
  for (const invalida of [
    "2026-02-29",
    "2026-02-31",
    "2026-13-01",
    "2026-12-1",
    "",
    123,
  ])
    assert.equal(dataCivilValida(invalida), false);
});

test("Etapas: eventos só nas transições observadas; salvar mesmo status não duplica nem apaga operação", () => {
  const anterior = osTeste();
  anterior.operacao = alterarOperacaoOS(
    anterior,
    "parar",
    "Aguardando peça",
    inicio,
  );
  const dados = { ...anterior, status: "Em Manutenção" };
  registrarEtapaOperacional(dados, anterior, fim);
  assert.equal(dados.operacao.eventosEtapa.length, 1);
  assert.equal(dados.operacao.eventosEtapa[0].em, fim);
  assert.equal(dados.operacao.paradas[0].fim, undefined);
  const copia = { ...dados };
  registrarEtapaOperacional(copia, dados, fim);
  assert.deepEqual(copia.operacao, dados.operacao);
  const encerrada = { ...dados, status: "Concluído" };
  registrarEtapaOperacional(encerrada, dados, fim);
  assert.equal(encerrada.operacao.paradas[0].fimPor, "Encerramento da OS");
  assert.equal(encerrada.operacao.paradas[0].fim, fim);
  assert.equal(dados.operacao.paradas[0].fim, undefined);
});

for (const operacao of [
  { prazo: "2026-02-30" },
  { prazo: 12 },
  { paradas: {} },
  { paradas: [{ motivo: "", inicio }] },
  {
    paradas: [
      { motivo: "QA", inicio, fim: "2026-11-30T12:00:00Z", fimPor: "Retomada" },
    ],
  },
  {
    paradas: [
      { motivo: "QA", inicio },
      { motivo: "QA2", inicio: fim },
    ],
  },
  { eventosEtapa: [{ em: inicio, status: "Inexistente", etapa: "Em reparo" }] },
  {
    eventosEtapa: [{ em: inicio, status: "Em Diagnóstico", etapa: "Entregue" }],
  },
])
  test(`Backup: rejeita operação inválida ${JSON.stringify(operacao)}`, (t) => {
    const { w } = abrir(t);
    const antes = w.localStorage.getItem(cfg.storageKey);
    assert.throws(() => validarOperacaoOS(operacao), /inválido/);
    const os = osTeste();
    os.operacao = operacao;
    assert.throws(() => w.setHistorico([os]), /inválidos/);
    assert.equal(w.localStorage.getItem(cfg.storageKey), antes);
  });

test("Gravação operacional preserva outra OS, sobrevive reload/backup e formulário não apaga paradas", async (t) => {
  const { w } = abrir(t);
  const outra = fixture("Concluído");
  outra.numero = "2026-0002";
  w.setHistorico([osTeste(), outra]);
  const outraAntes = JSON.stringify(w.getHistorico()[1]);
  await w.salvarOperacaoLocal("2026-0001", "prazo", "2026-12-31");
  await w.salvarOperacaoLocal("2026-0001", "parar", "QA motivo");
  const anterior = w.getHistorico()[0];
  assert.equal(JSON.stringify(w.getHistorico()[1]), outraAntes);
  w.carregarOSNoFormulario("2026-0001");
  await w.salvarOS("Em Diagnóstico");
  assert.deepEqual(w.getHistorico()[0].operacao, anterior.operacao);
  const raw = w.localStorage.getItem(cfg.storageKey);
  const b = app({ storage: { [cfg.storageKey]: raw } });
  t.after(() => b.dom.window.close());
  assert.deepEqual(
    JSON.parse(JSON.stringify(b.w.getHistorico())),
    JSON.parse(JSON.stringify(w.getHistorico())),
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(b.w.validarHistorico(JSON.parse(raw)))),
    JSON.parse(raw),
  );
});

test("Operação: clique repetido é idempotente; card obsoleto é rejeitado; falha de storage não muda base", async (t) => {
  const { w } = abrir(t);
  const os = w.getHistorico()[0];
  assert.equal(await w.salvarOperacaoLocal(os.numero, "parar", "QA"), true);
  assert.equal(await w.salvarOperacaoLocal(os.numero, "parar", "QA"), false);
  await assert.rejects(
    w.salvarOperacaoLocal(os.numero, "prazo", "2026-12-31", os),
    /mudou/,
  );
  const antes = w.localStorage.getItem(cfg.storageKey);
  const prototype = Object.getPrototypeOf(w.localStorage),
    original = prototype.setItem;
  prototype.setItem = () => {
    const e = new Error("quota");
    e.name = "QuotaExceededError";
    throw e;
  };
  try {
    await assert.rejects(
      w.salvarOperacaoLocal(os.numero, "retomar", ""),
      /espaço/,
    );
  } finally {
    prototype.setItem = original;
  }
  assert.equal(w.localStorage.getItem(cfg.storageKey), antes);
});

test("Transição por histórico mantém guardas de aprovação e registra etapa/encerramento sem reiniciar garantia", async (t) => {
  const { w } = abrir(t);
  const os = osTeste();
  os.checkout.financeiroAprovado = false;
  w.setHistorico([os]);
  assert.throws(
    () => w.alterarStatusOS(os.numero, "Em Manutenção"),
    /aprovação/,
  );
  assert.equal(w.getHistorico()[0].operacao, undefined);
  os.checkout.financeiroAprovado = true;
  w.setHistorico([os]);
  await w.salvarOperacaoLocal(os.numero, "parar", "QA");
  w.alterarStatusOS(os.numero, "Aguardando Peça");
  const parada = w.getHistorico()[0].operacao.paradas[0];
  assert.equal(parada.fim, undefined);
  w.alterarStatusOS(os.numero, "Concluído");
  const encerrada = w.getHistorico()[0];
  const garantia = w.calcularDataGarantia(encerrada).toISOString();
  assert.equal(encerrada.operacao.paradas[0].fimPor, "Encerramento da OS");
  w.alterarStatusOS(os.numero, "Entregue");
  assert.equal(
    w.calcularDataGarantia(w.getHistorico()[0]).toISOString(),
    garantia,
  );
  assert.equal(
    w.getHistorico()[0].operacao.eventosEtapa.at(-1).etapa,
    "Entregue",
  );
});

test("Parada é texto, não HTML, e controles encerrados ficam desabilitados", async (t) => {
  const { w, doc } = abrir(t);
  await w.salvarOperacaoLocal(
    "2026-0001",
    "parar",
    '<img src=x onerror="alert(1)">',
  );
  w.renderizarHistorico();
  assert.equal(doc.querySelector(".os-operacao img"), null);
  assert.match(doc.querySelector(".operacao-parada").textContent, /<img/);
  w.alterarStatusOS("2026-0001", "Concluído");
  for (const btn of doc.querySelectorAll(".os-operacao button"))
    assert.equal(btn.disabled, true);
});

test("Calendário: virada de mês/ano e dia bissexto, sem atraso negativo", () => {
  const os = osTeste();
  for (const [prazo, hoje, esperado] of [
    ["2026-12-31", "2027-01-02T12:00:00", 2],
    ["2028-02-28", "2028-03-01T12:00:00", 2],
    ["2026-12-31", "2026-12-30T12:00:00", 0],
  ]) {
    os.operacao = { prazo };
    assert.equal(resumoOperacional(os, new Date(hoje)).atrasoDias, esperado);
  }
});

test("Operação: retomadas sobrepostas, instante impossível e listas não tipadas são rejeitados", () => {
  for (const invalida of [
    { paradas: false },
    { eventosEtapa: 0 },
    { paradas: [{ motivo: "QA", inicio: "2026-02-31T12:00:00Z" }] },
    {
      paradas: [
        { motivo: "QA", inicio, fim, fimPor: "Retomada" },
        { motivo: "QA2", inicio },
      ],
    },
    {
      eventosEtapa: [
        { em: fim, etapa: "Em análise", status: "Em Diagnóstico" },
        { em: inicio, etapa: "Em reparo", status: "Em Manutenção" },
      ],
    },
  ])
    assert.throws(() => validarOperacaoOS(invalida), /inválido/);
});

test("Link público não transporta motivo interno, prazo ou eventos de operação", async (t) => {
  const { w } = abrir(t);
  await w.salvarOperacaoLocal(
    "2026-0001",
    "parar",
    "MOTIVO-INTERNO-QA-NAO-PUBLICAR",
  );
  w.carregarOSNoFormulario("2026-0001");
  const link = w.gerarLinkCheckin("tecnico");
  const bruto = w.descomprimirPayload(new URL(link).hash.slice(3));
  assert.equal(bruto.includes("MOTIVO-INTERNO-QA-NAO-PUBLICAR"), false);
  const dados = w.parsearPayload(bruto).dados;
  assert.equal(dados.operacao, undefined);
});

test("Encerrada com parada ativa é rejeitada na importação sem substituir histórico", (t) => {
  const { w } = abrir(t);
  const antes = w.localStorage.getItem(cfg.storageKey);
  const os = fixture("Concluído");
  os.operacao = { paradas: [{ motivo: "QA", inicio }] };
  assert.throws(() => w.setHistorico([os]), /inválidos/);
  assert.equal(w.localStorage.getItem(cfg.storageKey), antes);
});

test("Controles do histórico não entram no rascunho do atendimento e reset mantém prazo salvo", async (t) => {
  const { w, doc } = abrir(t);
  await w.salvarOperacaoLocal("2026-0001", "prazo", "2026-12-31");
  const {
    coletarCamposRascunho,
  } = require("../modules/rascunho-formulario.mjs");
  const prazo = doc.querySelector('.os-operacao input[type="date"]');
  const motivo = doc.querySelector(".os-operacao textarea");
  motivo.value = "MOTIVO-NAO-SALVO-NO-CARD";
  const draft = JSON.stringify(coletarCamposRascunho(doc));
  assert.equal(draft.includes("MOTIVO-NAO-SALVO-NO-CARD"), false);
  assert.equal(draft.includes("2026-12-31"), false);
  prazo.value = "2027-01-01";
  doc.getElementById("formOS").reset();
  assert.equal(prazo.value, "2026-12-31");
  assert.equal(w.getHistorico()[0].operacao.paradas.length, 0);
});
