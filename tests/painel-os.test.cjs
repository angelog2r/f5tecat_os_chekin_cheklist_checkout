const test = require("node:test");
const assert = require("node:assert/strict");
const {
  calcularPainelOS,
  valorRegistradoOS,
  ETAPAS_PAINEL,
} = require("../modules/painel-os.mjs");
const { coletarCamposRascunho } = require("../modules/rascunho-formulario.mjs");
const { app } = require("./helpers/app.cjs");
const cfg = require("../config.mjs").default;
const agora = new Date("2026-12-03T12:00:00");
const dados = () => [
  {
    numero: "2026-1001",
    status: "Em Diagnóstico",
    cliente: { nome: "João sintético" },
    pagamento: { total: 0 },
    registros: [
      {
        id: 1,
        categoria: "Serviço",
        descricao: "Teste",
        quantidade: 1,
        valor: 999,
      },
    ],
    operacao: {
      prazo: "2020-01-01",
      paradas: [{ motivo: "QA", inicio: "2020-01-01T12:00:00Z" }],
    },
  },
  {
    numero: "2026-1002",
    status: "Aguardando Peça",
    cliente: { nome: "João sintético 2" },
    pagamento: { total: 100.1 },
  },
  {
    numero: "2026-1003",
    status: "Entregue",
    cliente: { nome: "Outro QA" },
    pagamento: { total: 200 },
    operacao: { prazo: "2020-01-01" },
  },
  {
    numero: "2026-1004",
    status: "Em Manutenção",
    cliente: { nome: "Outro QA 2" },
  },
];
function abrir(t) {
  const a = app();
  t.after(() => a.dom.window.close());
  return a;
}

test("Painel soma valores registrados em centavos, sem transformar orçamento em recebimento", () => {
  const ordens = dados();
  const antes = JSON.stringify(ordens);
  const painel = calcularPainelOS(ordens, { agora });
  assert.deepEqual(painel.totais, {
    quantidade: 4,
    centavos: 30010,
    semValor: 1,
  });
  assert.deepEqual(painel.situacoes, {
    abertas: 3,
    paradas: 1,
    atrasadas: 1,
    "sem-prazo": 2,
    encerradas: 1,
    "sem-receber": 2,
  });
  assert.equal(painel.etapas.find((g) => g.etapa === "Em análise").centavos, 0);
  assert.equal(JSON.stringify(ordens), antes);
});

test("Valor da OS: zero salvo prevalece; fallback selecionado; sem valor não vira receita zero inferida", () => {
  assert.equal(
    valorRegistradoOS({
      pagamento: { total: 0 },
      registros: [{ quantidade: 2, valor: 100 }],
    }),
    0,
  );
  assert.equal(
    valorRegistradoOS({
      registros: [
        { quantidade: 3, valor: 0.1 },
        { quantidade: 1, valor: 999, selecionado: false },
      ],
    }),
    30,
  );
  assert.equal(valorRegistradoOS({ registros: [] }), null);
  assert.equal(
    valorRegistradoOS({
      registros: [{ quantidade: 1, valor: 999, selecionado: false }],
    }),
    null,
  );
  assert.equal(
    valorRegistradoOS({ registros: [{ quantidade: 0, valor: 1 }] }),
    null,
  );
  assert.equal(valorRegistradoOS({ pagamento: { total: Infinity } }), null);
  assert.equal(valorRegistradoOS({ pagamento: { total: 1e30 } }), null);
});

test("Total fora da precisão segura não apresenta soma inexata", () => {
  const valor = Math.floor(Number.MAX_SAFE_INTEGER / 100);
  const painel = calcularPainelOS([
    { pagamento: { total: valor } },
    { pagamento: { total: valor } },
  ]);
  assert.equal(painel.totais.centavos, null);
  assert.equal(painel.totais.quantidade, 2);
});

for (const [etapa, situacao, esperadas] of [
  ["Todas", "paradas", ["2026-1001"]],
  ["Todas", "atrasadas", ["2026-1001"]],
  ["Todas", "abertas", ["2026-1001", "2026-1002", "2026-1004"]],
  ["Todas", "encerradas", ["2026-1003"]],
  ["Todas", "sem-prazo", ["2026-1002", "2026-1004"]],
  ["Aguardando peça", "Todas", ["2026-1002"]],
  ["Aguardando peça", "paradas", []],
])
  test(`Etapa/situação refinam lista sem mudar a base de facetas: ${etapa}/${situacao}`, () => {
    const painel = calcularPainelOS(dados(), { etapa, situacao, agora });
    assert.deepEqual(
      painel.filtradas.map((os) => os.numero),
      esperadas,
    );
    assert.equal(painel.totais.quantidade, 4);
  });

test("Sete etapas sempre presentes; auxiliares legadas legíveis; aprovação não equivale a reparo iniciado", () => {
  const painel = calcularPainelOS([
    { status: "Pré-Check-in Recebido" },
    { status: "Aprovado" },
    { status: "Cancelado" },
  ]);
  assert.equal(painel.etapas.length, 10);
  assert.equal(
    painel.etapas.find((g) => g.etapa === "Em reparo").quantidade,
    0,
  );
  assert.equal(
    painel.etapas.find((g) => g.etapa === "Aprovado — aguardando execução")
      .quantidade,
    1,
  );
  assert.equal(
    painel.etapas.find((g) => g.etapa === "Pré-check-in").quantidade,
    1,
  );
  assert.ok(ETAPAS_PAINEL.includes("Cancelado"));
  assert.equal(
    calcularPainelOS([], { etapa: "Agendamento" }).etapas.at(-1).etapa,
    "Agendamento",
  );
});

test("Painel vazio, filtros inválidos e status desconhecido não quebram visão", () => {
  const vazio = calcularPainelOS([], {
    etapa: "Inválida",
    situacao: "financeiro-nao-implementado",
  });
  assert.equal(vazio.etapa, "Todas");
  assert.equal(vazio.situacao, "Todas");
  assert.equal(vazio.totais.quantidade, 0);
  assert.equal(vazio.etapas.length, 7);
  const desconhecido = calcularPainelOS([{ status: "Legado desconhecido" }]);
  assert.equal(desconhecido.etapas.at(-1).etapa, "Não informada");
});

test("UI: busca/status definem contagens, filtros combinam, limpar não altera histórico e zero salvo aparece no card", (t) => {
  const { w, doc } = abrir(t);
  w.setHistorico(dados());
  const original = w.localStorage.getItem(cfg.storageKey);
  w.renderizarHistorico();
  assert.equal(doc.getElementById("painelTotalOS").textContent, "4");
  assert.match(doc.querySelector(".historico-total").textContent, /0,00/);
  doc.getElementById("buscaHistorico").value = "joao";
  w.renderizarHistorico();
  assert.equal(doc.getElementById("painelTotalOS").textContent, "2");
  w.definirFiltrosPainel("Em análise", "paradas");
  assert.equal(doc.querySelectorAll(".os-card").length, 1);
  assert.equal(doc.getElementById("painelTotalOS").textContent, "2");
  doc.getElementById("filtroStatus").value = "Aguardando Peça";
  doc.getElementById("filtroStatus").dispatchEvent(new w.Event("change"));
  assert.equal(doc.querySelectorAll(".os-card").length, 0);
  assert.equal(doc.getElementById("painelTotalOS").textContent, "1");
  doc.getElementById("btnLimparFiltrosHistorico").click();
  assert.equal(doc.getElementById("buscaHistorico").value, "");
  assert.equal(doc.getElementById("filtroStatus").value, "Todos");
  assert.equal(doc.getElementById("filtroEtapaHistorico").value, "Todas");
  assert.equal(doc.getElementById("painelTotalOS").textContent, "4");
  assert.equal(w.localStorage.getItem(cfg.storageKey), original);
});

test("Contagem não se limita à paginação; carregar mais reutiliza cards e quadro; filtro reinicia limite", (t) => {
  const { w, doc } = abrir(t);
  const registros = Array.from({ length: 95 }, (_, i) => ({
    numero: `2026-${String(i + 1).padStart(4, "0")}`,
    status: "Em Diagnóstico",
    pagamento: { total: 10 },
  }));
  w.setHistorico(registros);
  w.renderizarHistorico();
  const card = doc.querySelector(".os-card"),
    botao = doc.querySelector('[data-etapa="Em análise"]');
  assert.equal(doc.querySelectorAll(".os-card").length, 30);
  assert.equal(doc.getElementById("painelTotalOS").textContent, "95");
  w.carregarMaisHistorico();
  assert.equal(doc.querySelectorAll(".os-card").length, 60);
  assert.equal(doc.querySelector(".os-card"), card);
  assert.equal(doc.querySelector('[data-etapa="Em análise"]'), botao);
  botao.click();
  assert.equal(doc.querySelectorAll(".os-card").length, 30);
  assert.equal(botao.getAttribute("aria-pressed"), "true");
  assert.match(doc.getElementById("painelResultadoOS").textContent, /30 de 95/);
});

test("Render e filtros não migram base e não entram no rascunho", (t) => {
  const { w, doc } = abrir(t);
  w.setHistorico(dados());
  w.renderizarHistorico();
  const antes = w.localStorage.getItem(cfg.storageKey);
  w.definirFiltrosPainel("Aguardando peça", "sem-prazo");
  const rascunho = coletarCamposRascunho(doc);
  assert.equal(rascunho.fields.filtroEtapaHistorico, undefined);
  assert.equal(rascunho.fields.filtroSituacaoHistorico, undefined);
  assert.equal(w.localStorage.getItem(cfg.storageKey), antes);
  const atualizadas = w.getHistorico();
  atualizadas[0].pagamento.total = 42;
  w.setHistorico(atualizadas);
  w.limparFiltrosHistorico();
  assert.match(doc.getElementById("painelValorOS").textContent, /342,10/);
});

test("Falha de leitura não deixa valores antigos no painel", (t) => {
  const { w, doc } = abrir(t);
  w.setHistorico(dados());
  w.renderizarHistorico();
  w.localStorage.setItem(cfg.storageKey, "{invalido");
  w.renderizarHistorico();
  assert.equal(doc.getElementById("painelTotalOS").textContent, "0");
  assert.equal(doc.querySelectorAll(".os-card").length, 0);
  assert.equal(w.localStorage.getItem(cfg.storageKey), "{invalido");
});
