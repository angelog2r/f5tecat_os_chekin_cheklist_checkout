const test = require("node:test");
const assert = require("node:assert/strict");
const {
  naturezaItem,
  vendaDeOS,
  dataVendaOS,
  eventosRecebidosVenda,
  faixaPeriodo,
  serieGrafico,
  resumoVendas,
  vendasDoHistorico,
} = require("../modules/financeiro-vendas.mjs");

const TAXAS = { 1: 3.08, 18: 28.7, padrao: 3.08 };

function osAprovada(extra = {}) {
  return {
    numero: "2026-1001",
    cliente: { nome: "Cliente QA" },
    status: "Em Manutenção",
    venda: {
      dataVenda: "2026-12-10T15:30:00.000Z",
      forma: "PIX",
      parcelas: 1,
      itens: [
        {
          id: "a",
          categoria: "Peça",
          descricao: "Tela",
          quantidade: 1,
          valor: 100,
          selecionado: true,
        },
        {
          id: "b",
          categoria: "Serviço",
          descricao: "Mão de obra",
          quantidade: 1,
          valor: 80,
          selecionado: true,
          custoRepassado: false,
        },
        {
          id: "c",
          categoria: "Serviço",
          descricao: "Frete da peça",
          quantidade: 1,
          valor: 20,
          selecionado: true,
          custoRepassado: true,
        },
      ],
      custoRepassadoCentavos: 12000,
      lucroMaoDeObraCentavos: 8000,
      totalCentavos: 20000,
    },
    registros: [],
    ...extra,
  };
}

test("natureza do item: peça e terceirizado/frete são custo; mão de obra é lucro", () => {
  assert.equal(naturezaItem({ categoria: "Peça", descricao: "Tela" }), "custo");
  assert.equal(
    naturezaItem({
      categoria: "Serviço",
      descricao: "Troca de tela",
      custoRepassado: false,
    }),
    "lucro",
  );
  assert.equal(
    naturezaItem({
      categoria: "Serviço",
      descricao: "Serviço terceirizado",
      custoRepassado: true,
    }),
    "custo",
  );
  assert.equal(
    naturezaItem({ categoria: "Serviço", descricao: "Frete rodoviário" }),
    "custo",
  );
  assert.equal(
    naturezaItem({ categoria: "Serviço", descricao: "Reparo de placa" }),
    "lucro",
  );
});

test("fechamento do orçamento registra data da venda e espelha itens e forma", () => {
  const venda = vendaDeOS(osAprovada());
  assert.equal(venda.dataVenda, "2026-12-10T15:30:00.000Z");
  assert.equal(venda.forma, "PIX");
  assert.equal(venda.custoRepassadoCentavos, 12000);
  assert.equal(venda.lucroMaoDeObraCentavos, 8000);
  assert.equal(venda.totalCentavos, 20000);
  assert.equal(venda.itens.length, 3);
});

test("OS antiga entra pelas datas já registradas, sem duplicar", () => {
  const antiga = {
    numero: "2025-0042",
    cliente: { nome: "Antiga" },
    status: "Concluído",
    atualizadoEm: "2025-11-20T10:00:00.000Z",
    registros: [
      {
        id: "x",
        categoria: "Serviço",
        descricao: "Mão de obra",
        quantidade: 1,
        valor: 120,
        selecionado: true,
      },
    ],
    pagamento: { total: 120 },
    checkout: { financeiroAprovado: true },
  };
  const venda = vendaDeOS(antiga);
  assert.equal(dataVendaOS(antiga), "2025-11-20T10:00:00.000Z");
  assert.equal(venda.lucroMaoDeObraCentavos, 12000);
  assert.equal(vendasDoHistorico([antiga]).length, 1); // uma venda por OS
});

test("Pix/dinheiro sem registro conta como recebido no fechamento; registro contrário prevalece", () => {
  const os = osAprovada();
  const venda = vendaDeOS(os);
  const [ev] = eventosRecebidosVenda(os, venda, TAXAS);
  assert.equal(ev.previsto, true);
  assert.equal(ev.centavos, 20000);
  const comQuitacao = osAprovada({
    financeiro: {
      versao: 1,
      quitacao: {
        id: "q1",
        forma: "PIX",
        centavos: 20000,
        data: "2026-12-12",
        parcelas: 1,
        taxaOperadoraCentavos: 0,
      },
    },
  });
  const [ev2] = eventosRecebidosVenda(
    comQuitacao,
    vendaDeOS(comQuitacao),
    TAXAS,
  );
  assert.equal(ev2.data, "2026-12-12");
  assert.equal(ev2.previsto, false);
});

test("cartão conta vendido na aprovação e recebido no repasse líquido da taxa", () => {
  const os = osAprovada({
    venda: {
      ...osAprovada().venda,
      forma: "Cartão de Crédito",
      parcelas: 1,
    },
    financeiro: {
      versao: 1,
      quitacao: {
        id: "q2",
        forma: "Cartão de Crédito",
        centavos: 20000,
        data: "2026-12-11",
        parcelas: 1,
        taxaOperadoraCentavos: 616,
        repassePrevisto: "2026-12-14",
      },
    },
  });
  const venda = vendaDeOS(os);
  const [ev] = eventosRecebidosVenda(os, venda, TAXAS);
  assert.equal(ev.data, "2026-12-14");
  assert.equal(ev.centavos, 20000 - 616);
  // Sem quitação: repasse previsto já descontado da taxa conhecida (3,08%).
  const solta = osAprovada({
    venda: { ...osAprovada().venda, forma: "Cartão de Crédito", parcelas: 1 },
  });
  const [ev2] = eventosRecebidosVenda(solta, vendaDeOS(solta), TAXAS);
  assert.equal(ev2.previsto, true);
  assert.equal(ev2.centavos, 20000 - Math.round((20000 * 3.08) / 100));
});

test("períodos dia/semana/mês/ano e série do gráfico com quebra custo/lucro/revenda", () => {
  const fDia = faixaPeriodo("dia", "2026-12-10");
  assert.equal(fDia.inicio, "2026-12-10");
  assert.equal(fDia.fim, "2026-12-11");
  const fSemana = faixaPeriodo("semana", "2026-12-10");
  assert.equal(fSemana.inicio, "2026-12-07"); // segunda
  assert.equal(fSemana.fim, "2026-12-14");
  const fAno = faixaPeriodo("ano", "2026");
  assert.equal(fAno.inicio, "2026-01-01");
  assert.equal(fAno.fim, "2027-01-01");

  const vendas = vendasDoHistorico([osAprovada()]);
  const revendas = [
    {
      venda: { data: "2026-12-16", forma: "PIX", centavos: 90000, parcelas: 1 },
      lucroCentavos: 30000,
      eventosRecebimento: [
        { data: "2026-12-16", centavos: 90000, previsto: false },
      ],
    },
  ];
  // Mês selecionado: barras semanais (semana de 07/12 e de 14/12).
  const serie = serieGrafico(
    vendas,
    revendas,
    faixaPeriodo("mes", "2026-12"),
    "vendido",
    TAXAS,
  );
  assert.equal(serie.length, 2);
  assert.equal(serie[0].chave, "2026-12-07");
  assert.equal(serie[1].chave, "2026-12-14");
  const total = serie.reduce(
    (s, b) => ({
      custo: s.custo + b.custoRepassadoCentavos,
      lucro: s.lucro + b.lucroMaoDeObraCentavos,
      rev: s.rev + b.revendaCentavos,
    }),
    { custo: 0, lucro: 0, rev: 0 },
  );
  assert.deepEqual(total, { custo: 12000, lucro: 8000, rev: 90000 });

  const recebido = serieGrafico(
    vendas,
    revendas,
    faixaPeriodo("mes", "2026-12"),
    "recebido",
    TAXAS,
  );
  assert.ok(recebido.length >= 1);
  const resumo = resumoVendas(vendas, revendas, faixaPeriodo("mes", "2026-12"));
  assert.equal(resumo.totalVendidoCentavos, 20000 + 90000);
  assert.equal(resumo.revendaLucroCentavos, 30000);
});

test("período inválido é recusado", () => {
  assert.throws(() => faixaPeriodo("hora", "2026-12-10"), /Período inválido/);
  assert.throws(() => faixaPeriodo("dia", "nada"), /Período inválido/);
});

test("recebido inclui estorno Pix na data do estorno sem apagar o recebimento", () => {
  const os = osAprovada({
    workflow: {
      recebimentos: [
        {
          id: "r1",
          data: "2026-12-10T12:00:00Z",
          centavos: 20000,
          forma: "PIX",
        },
        {
          id: "r2",
          data: "2027-01-04T12:00:00Z",
          centavos: -20000,
          forma: "PIX",
          estornoDe: "r1",
        },
      ],
    },
  });
  const [venda] = vendasDoHistorico([os]);
  const eventos = eventosRecebidosVenda(os, venda, TAXAS);
  assert.deepEqual(
    eventos.map(({ data, centavos }) => ({ data, centavos })),
    [
      { data: "2026-12-10", centavos: 20000 },
      { data: "2027-01-04", centavos: -20000 },
    ],
  );
  assert.equal(
    serieGrafico(
      [venda],
      [],
      faixaPeriodo("mes", "2026-12"),
      "recebido",
      TAXAS,
    )[0].totalCentavos,
    20000,
  );
  assert.equal(
    serieGrafico(
      [venda],
      [],
      faixaPeriodo("mes", "2027-01"),
      "recebido",
      TAXAS,
    )[0].totalCentavos,
    -20000,
  );
});

test("estorno parcial não transforma saldo restante em recebimento integral", () => {
  const os = osAprovada({
    workflow: {
      recebimentos: [
        {
          id: "r1",
          data: "2026-12-10T12:00:00Z",
          centavos: 8000,
          forma: "Dinheiro",
        },
        {
          id: "r2",
          data: "2026-12-11T12:00:00Z",
          centavos: 12000,
          forma: "PIX",
        },
        {
          id: "r3",
          data: "2026-12-12T12:00:00Z",
          centavos: -8000,
          forma: "Dinheiro",
          estornoDe: "r1",
        },
      ],
    },
  });
  assert.equal(
    eventosRecebidosVenda(os, vendaDeOS(os), TAXAS).reduce(
      (s, e) => s + e.centavos,
      0,
    ),
    12000,
  );
});

test("série inclui recebimentos e estorno legados antes da quitação sem inventar venda extra", () => {
  const { validarRecebimentos } = require("../utils.mjs");
  const {
    registrarQuitacaoOS,
    calcularFinanceiro,
    saldoClienteOS,
  } = require("../modules/financeiro.mjs");
  const os = osAprovada({
    pagamento: { total: 200 },
    workflow: {
      recebimentos: [
        {
          id: "r80",
          centavos: 8000,
          forma: "PIX",
          data: "2026-12-02T12:00:00Z",
        },
        {
          id: "r20",
          centavos: 2000,
          forma: "PIX",
          data: "2026-12-03T12:00:00Z",
        },
        {
          id: "e20",
          centavos: -2000,
          forma: "PIX",
          data: "2026-12-04T12:00:00Z",
          estornoDe: "r20",
        },
      ],
    },
  });
  assert.equal(validarRecebimentos(os.workflow.recebimentos).length, 3);
  os.financeiro = registrarQuitacaoOS(os, {
    id: "q1",
    forma: "PIX",
    data: "2026-12-05",
  });
  assert.equal(os.financeiro.quitacao.centavos, 12000);
  assert.equal(saldoClienteOS(os).faltaCentavos, 0);
  const caixa = calcularFinanceiro([os], [], "2026-12");
  assert.equal(caixa.recebidoCentavos - caixa.despesasCentavos, 20000);
  const [venda] = vendasDoHistorico([os]);
  const eventos = eventosRecebidosVenda(os, venda, TAXAS);
  assert.deepEqual(
    eventos.map((e) => [e.data, e.centavos]),
    [
      ["2026-12-02", 8000],
      ["2026-12-03", 2000],
      ["2026-12-04", -2000],
      ["2026-12-05", 12000],
    ],
  );
  assert.equal(
    serieGrafico(
      [venda],
      [],
      faixaPeriodo("mes", "2026-12"),
      "recebido",
      TAXAS,
    ).reduce((s, p) => s + p.totalCentavos, 0),
    20000,
  );
});

test("conciliação legada de cartão e quitação posterior aparecem uma vez cada", () => {
  const os = osAprovada({
    workflow: {
      recebimentos: [
        {
          id: "cartao",
          centavos: 8000,
          forma: "Cartão de Crédito",
          data: "2026-12-02T12:00:00Z",
        },
      ],
    },
    financeiro: {
      versao: 1,
      conciliacoesLegadas: [
        { recebimentoId: "cartao", data: "2026-12-03", centavos: 7800 },
      ],
      quitacao: {
        id: "q1",
        forma: "PIX",
        centavos: 12000,
        data: "2026-12-05",
        parcelas: 1,
        taxaOperadoraCentavos: 0,
      },
    },
  });
  const eventos = eventosRecebidosVenda(os, vendaDeOS(os), TAXAS);
  assert.deepEqual(
    eventos.map((e) => [e.data, e.centavos]),
    [
      ["2026-12-03", 7800],
      ["2026-12-05", 12000],
    ],
  );
});

test("recebimento de cartão legado sem conciliação não vira valor previsto por fallback", () => {
  const os = osAprovada({
    workflow: {
      recebimentos: [
        {
          id: "r1",
          centavos: 20000,
          forma: "Cartão de Crédito",
          data: "2026-12-02T12:00:00Z",
        },
      ],
    },
  });
  assert.deepEqual(eventosRecebidosVenda(os, vendaDeOS(os), TAXAS), []);
});

test("quitação em cartão soma repasse efetivo aos movimentos anteriores sem duplicar previsão", () => {
  const {
    registrarQuitacaoOS,
    registrarRepasseOS,
    calcularFinanceiro,
  } = require("../modules/financeiro.mjs");
  const os = osAprovada({
    pagamento: { total: 200 },
    workflow: {
      recebimentos: [
        {
          id: "legado",
          centavos: 8000,
          forma: "Dinheiro",
          data: "2026-12-02T12:00:00Z",
        },
      ],
    },
  });
  os.financeiro = registrarQuitacaoOS(os, {
    id: "q1",
    forma: "Cartão de Crédito",
    data: "2026-12-04",
    parcelas: 1,
    taxaOperadoraCentavos: 300,
  });
  let eventos = eventosRecebidosVenda(os, vendaDeOS(os), TAXAS);
  assert.deepEqual(
    eventos.map((e) => e.centavos),
    [8000, 11700],
  );
  assert.equal(eventos[1].previsto, true);
  os.financeiro = registrarRepasseOS(os, {
    data: "2026-12-07",
    centavos: 11700,
  });
  eventos = eventosRecebidosVenda(os, vendaDeOS(os), TAXAS);
  assert.deepEqual(
    eventos.map((e) => [e.data, e.centavos]),
    [
      ["2026-12-02", 8000],
      ["2026-12-07", 11700],
    ],
  );
  const caixa = calcularFinanceiro([os], [], "2026-12");
  assert.equal(caixa.saldoCentavos, 19700);
});
