const test = require("node:test");
const assert = require("node:assert/strict");
const {
  calcularItemOS,
  totalItemOS,
  descricaoItemOS,
} = require("../modules/itens-orcamento.mjs");
const {
  saldoClienteOS,
  registrarQuitacaoOS,
  registrarRepasseOS,
  calcularFinanceiro,
  validarFinanceiroOS,
  proximoDiaUtil,
} = require("../modules/financeiro.mjs");
const {
  planilhaHistorico,
  planilhaItens,
  gerarCSV,
} = require("../modules/exportacao-planilha.mjs");
const { validarHistorico } = require("../utils.mjs");
const { app } = require("./helpers/app.cjs");
const os = (extra = {}) => ({
  numero: "2026-9901",
  status: "Em Manutenção",
  cliente: { nome: "Pessoa fictícia" },
  pagamento: { total: 200 },
  registros: [],
  ...extra,
});
const entrada = (extra = {}) => ({
  id: "quitacao-qa",
  forma: "Cartão de Crédito",
  data: "2026-12-04",
  parcelas: 18,
  taxaOperadoraCentavos: 1000,
  ...extra,
});

test("desconto é uma vez na linha, com zero, limite e rejeição de desconto superior/negativo/fracionário", () => {
  const r = { quantidade: 2, valor: 100, desconto: 10.1 };
  assert.equal(calcularItemOS(r).totalCentavos, 18990);
  assert.equal(totalItemOS(r), 189.9);
  assert.match(descricaoItemOS(r), /desconto na linha/);
  assert.equal(totalItemOS({ ...r, desconto: 200 }), 0);
  for (const desconto of [-1, 200.01, 0.001, NaN, Infinity, "1"])
    assert.throws(() => calcularItemOS({ ...r, desconto }));
  assert.equal(totalItemOS({ quantidade: 3, valor: 0.12345 }), 3 * 0.12345);
});
test("aprovação não quita; cartão aprovado quita total e não entra no caixa antes do repasse", () => {
  const original = os({ checkout: { financeiroAprovado: true } });
  assert.equal(saldoClienteOS(original).faltaCentavos, 20000);
  const financeiro = registrarQuitacaoOS(original, entrada());
  const paga = { ...original, financeiro };
  assert.equal(saldoClienteOS(paga).faltaCentavos, 0);
  const resumo = calcularFinanceiro([paga], [], "2026-12");
  assert.equal(resumo.recebidoCentavos, 0);
  assert.equal(resumo.pendentes.length, 0);
  assert.equal(resumo.repasses[0].centavos, 19000);
  assert.equal(financeiro.quitacao.parcelas, 18);
  assert.equal(financeiro.quitacao.repassePrevisto, "2026-12-07");
  assert.equal(original.financeiro, undefined);
});
test("repasse real entra uma vez, líquido, sem taxa duplicada e sem mudar dívida do cliente", () => {
  const base = os();
  base.financeiro = registrarQuitacaoOS(base, entrada());
  const repasse = { data: "2026-12-07", centavos: 18900 };
  base.financeiro = registrarRepasseOS(base, repasse);
  assert.deepEqual(registrarRepasseOS(base, repasse), base.financeiro);
  assert.throws(
    () => registrarRepasseOS(base, { ...repasse, centavos: 18000 }),
    /já registrado/,
  );
  const resumo = calcularFinanceiro([base], [], "2026-12");
  assert.equal(resumo.recebidoCentavos, 18900);
  assert.equal(resumo.despesasCentavos, 0);
  assert.equal(resumo.repasses.length, 0);
  assert.equal(saldoClienteOS(base).faltaCentavos, 0);
});
test("Pix/dinheiro quitam sem previsão; estornos/recebimentos legados são preservados no saldo e caixa", () => {
  const base = os({
    workflow: {
      recebimentos: [
        {
          id: "r1",
          centavos: 5000,
          forma: "Dinheiro",
          data: "2026-12-03T12:00:00Z",
        },
        {
          id: "e1",
          centavos: -5000,
          forma: "Dinheiro",
          data: "2026-12-03T13:00:00Z",
          estornoDe: "r1",
        },
      ],
    },
  });
  base.financeiro = registrarQuitacaoOS(
    base,
    entrada({ forma: "PIX", parcelas: 1 }),
  );
  const resumo = calcularFinanceiro([base], [], "2026-12");
  assert.equal(resumo.recebidoCentavos, 25000);
  assert.equal(resumo.despesasCentavos, 5000);
  assert.equal(resumo.saldoCentavos, 20000);
  assert.equal(base.financeiro.quitacao.repassePrevisto, undefined);
  assert.deepEqual(
    registrarQuitacaoOS(base, entrada({ forma: "PIX" })),
    base.financeiro,
  );
  assert.throws(
    () => registrarQuitacaoOS(base, entrada({ id: "outro" })),
    /duplicada/,
  );
});
test("saldo não fica negativo, quitação respeita legado e orçamento sem valor não vira zero", () => {
  const base = os({
    workflow: {
      recebimentos: [
        {
          id: "r1",
          centavos: 5000,
          forma: "PIX",
          data: "2026-12-03T12:00:00Z",
        },
      ],
    },
  });
  const financeiro = registrarQuitacaoOS(base, entrada({ forma: "Dinheiro" }));
  assert.equal(financeiro.quitacao.centavos, 15000);
  assert.equal(
    saldoClienteOS({ ...base, pagamento: { total: 10 } }).faltaCentavos,
    0,
  );
  assert.equal(saldoClienteOS(os({ pagamento: {} })).totalCentavos, null);
  assert.throws(
    () => registrarQuitacaoOS(os({ pagamento: {} }), entrada()),
    /saldo conhecido/,
  );
  assert.equal(proximoDiaUtil("2026-12-05"), "2026-12-07");
  assert.throws(() => proximoDiaUtil("2026-02-30"));
});
test("manual efetivo respeita período, categoria, vínculo e não multiplica cartão em 18 recebimentos", () => {
  const base = os();
  base.financeiro = registrarQuitacaoOS(base, entrada());
  const manuais = [
    {
      id: "manual-1",
      tipo: "despesa",
      centavos: 5000,
      forma: "PIX",
      categoria: "Aluguel",
      observacao: "Fictício",
      vinculo: "",
      data: "2026-12-03",
    },
  ];
  assert.equal(
    calcularFinanceiro([base], manuais, "2026-12").saldoCentavos,
    -5000,
  );
  assert.equal(calcularFinanceiro([base], manuais, "2026-11").saldoCentavos, 0);
  assert.throws(() =>
    calcularFinanceiro([], [...manuais, ...manuais], "2026-12"),
  );
});
test("backup preserva descontos e quitação, rejeita forjados e não reinicia garantia", () => {
  const base = os({
    garantiaAte: "2027-03-03",
    registros: [
      {
        categoria: "Serviço",
        descricao: "QA",
        quantidade: 2,
        valor: 100,
        desconto: 10,
      },
    ],
  });
  base.financeiro = registrarQuitacaoOS(base, entrada());
  const [restaurada] = validarHistorico(JSON.parse(JSON.stringify([base])));
  assert.equal(restaurada.registros[0].desconto, 10);
  assert.equal(restaurada.financeiro.quitacao.centavos, 20000);
  assert.equal(restaurada.garantiaAte, base.garantiaAte);
  assert.throws(() =>
    validarHistorico([
      { ...base, registros: [{ ...base.registros[0], desconto: 201 }] },
    ]),
  );
  assert.throws(() =>
    validarFinanceiroOS({
      ...base.financeiro,
      repasse: { data: "2026-12-01", centavos: 20000 },
    }),
  );
});
test("planilhas escapam fórmulas/aspas e não exportam senha ou credenciais do aparelho", () => {
  assert.match(gerarCSV([["=SUM(A1)", 'um;"dois', "@teste"]]), /'=/);
  const base = os({
    cliente: { nome: "=HYPERLINK(1)", senha: "NAO-EXPORTAR" },
    aparelho: { senha: "NAO-EXPORTAR" },
    registros: [
      {
        categoria: "Peça",
        descricao: "QA",
        quantidade: 2,
        valor: 100,
        desconto: 10,
      },
    ],
  });
  const csv = planilhaHistorico([base]);
  assert.equal(csv.includes("NAO-EXPORTAR"), false);
  assert.match(csv, /'=HYPERLINK/);
  assert.match(planilhaItens([base]), /190,00/);
});
test("interface de desconto muda líquido e aprovação, preserva seleção e aparece no WhatsApp", (t) => {
  const a = app();
  t.after(() => a.dom.window.close());
  const w = a.w;
  w.document.getElementById("descricaoRegistro").value = "Serviço fictício";
  w.document.getElementById("quantidadeRegistro").value = "2";
  w.document.getElementById("valorRegistro").value = "100";
  w.document.getElementById("descontoRegistro").value = "10";
  w.document.getElementById("btnAdicionarRegistro").click();
  assert.equal(w.registrosOS[0].desconto, 10);
  assert.match(
    w.document.querySelector(".registro-item").textContent,
    /190,00/,
  );
  assert.match(w.secaoPreOrcamento(), /desconto na linha/);
  const desconto = w.document.querySelector(
    'input[aria-label="Desconto na linha de Serviço fictício"]',
  );
  w.financeiroAprovado = true;
  desconto.value = "20";
  desconto.dispatchEvent(new w.Event("change"));
  assert.equal(w.financeiroAprovado, false);
  assert.equal(w.registrosOS[0].desconto, 20);
  assert.equal(w.registrosOS[0].selecionado, undefined);
});
for (const formato of ["A4", 58])
  test(`PDF ${formato} apresenta desconto e total líquido sem reescrever a OS (mock de texto, não impressão)`, async (t) => {
    const { w } = app();
    t.after(() => w.close());
    const textos = [];
    w.gerarQRCodeDataURL = async () => null;
    w.jspdf = {
      jsPDF: function () {
        return {
          internal: {
            pageSize: { getWidth: () => (formato === "A4" ? 210 : 58) },
          },
          setFontSize() {},
          setFont() {},
          setDrawColor() {},
          setFillColor() {},
          line() {},
          rect() {},
          text(texto) {
            textos.push(String(texto));
          },
          splitTextToSize: (s) => [String(s)],
          addPage() {},
          addImage() {},
          save() {},
        };
      },
    };
    const base = os({
      pagamento: {},
      registros: [
        {
          categoria: "Serviço",
          descricao: "QA desconto",
          quantidade: 2,
          valor: 100,
          desconto: 10,
        },
      ],
    });
    const antes = JSON.stringify(base);
    if (formato === "A4") await w.gerarPDFA4(base.numero, base);
    else await w.gerarPDFTermico(base.numero, formato, base);
    assert.match(textos.join(" "), /190,00/);
    assert.match(textos.join(" "), /desconto na linha/);
    assert.equal(JSON.stringify(base), antes);
  });

test("taxas de cartão arredondam em centavos com aritmética decimal", () => {
  const { calcularTaxaCentavos } = require("../modules/financeiro.mjs");
  for (const [total, taxa, resultado] of [
    [20000, 3.08, 616],
    [100, 1.005, 1],
    [1000, 1.005, 10],
    [500, 0.1, 1],
    [1, 50, 1],
    [100, 0, 0],
    [100, 1e-7, 0],
    [999999999999, 28.7, 287000000000],
  ])
    assert.equal(
      calcularTaxaCentavos(total, taxa),
      resultado,
      `${total}, ${taxa}`,
    );
  assert.throws(() => calcularTaxaCentavos(1.5, 5), /centavos/);
  assert.throws(
    () => calcularTaxaCentavos(Number.MAX_SAFE_INTEGER, 200),
    /limite/,
  );
});

test("previsões de OS e revenda aplicam a mesma taxa em centavos", () => {
  const { eventosRecebidosVenda } = require("../modules/financeiro-vendas.mjs");
  const { eventosRecebimentoRevenda } = require("../modules/revenda.mjs");
  const data = "2026-12-10";
  const os = { venda: { forma: "Cartão de Crédito" } };
  const venda = {
    forma: "Cartão de Crédito",
    dataVenda: `${data}T12:00:00Z`,
    totalCentavos: 500,
    parcelas: 1,
  };
  const revenda = {
    venda: { forma: "Cartão de Crédito", data, centavos: 500, parcelas: 1 },
  };
  const taxas = { 1: 0.1 };
  assert.equal(eventosRecebidosVenda(os, venda, taxas)[0].centavos, 499);
  assert.equal(eventosRecebimentoRevenda(revenda, taxas)[0].centavos, 499);
});

test("troca da tabela não altera recebimentos e taxas já registrados", () => {
  const { eventosRecebidosVenda } = require("../modules/financeiro-vendas.mjs");
  const { eventosRecebimentoRevenda } = require("../modules/revenda.mjs");
  const data = "2026-12-10";
  const venda = {
    forma: "Cartão de Crédito",
    dataVenda: `${data}T12:00:00Z`,
    totalCentavos: 20000,
    parcelas: 1,
  };
  const os = {
    financeiro: {
      quitacao: {
        forma: "Cartão de Crédito",
        data,
        centavos: 20000,
        taxaOperadoraCentavos: 616,
      },
    },
  };
  const revenda = {
    venda: {
      forma: "Cartão de Crédito",
      data,
      centavos: 20000,
      parcelas: 1,
      recebimento: { data, centavos: 19384 },
    },
  };
  for (const taxas of [{ 1: 3.08 }, { 1: 30 }, {}]) {
    assert.equal(eventosRecebidosVenda(os, venda, taxas)[0].centavos, 19384);
    assert.equal(eventosRecebimentoRevenda(revenda, taxas)[0].centavos, 19384);
  }
  // Sem recebimento registrado, o resultado é uma previsão com a tabela atual.
  const prevista = { venda: { ...revenda.venda, recebimento: undefined } };
  assert.notEqual(
    eventosRecebimentoRevenda(prevista, { 1: 3.08 })[0].centavos,
    eventosRecebimentoRevenda(prevista, { 1: 30 })[0].centavos,
  );
});

test("painel, saldo e resumo usam a mesma conversão para centavos", () => {
  const { reaisParaCentavos } = require("../modules/itens-orcamento.mjs");
  const { valorRegistradoOS } = require("../modules/painel-os.mjs");
  const { resumoItens } = require("../modules/financeiro-vendas.mjs");
  const valores = [
    [1.005, 101],
    [2.675, 268],
    [0.1 + 0.2, 30],
    [1e-7, 0],
  ];
  for (const [valor, esperado] of valores) {
    assert.equal(reaisParaCentavos(valor), esperado);
    assert.equal(valorRegistradoOS({ pagamento: { total: valor } }), esperado);
    assert.equal(
      saldoClienteOS({ pagamento: { total: valor } }).totalCentavos,
      esperado,
    );
    assert.equal(
      resumoItens([{ categoria: "Peça", quantidade: 1, valor }]).totalCentavos,
      esperado,
    );
  }
  for (const valor of [-1, Infinity, NaN, 1e30])
    assert.ok(Number.isNaN(reaisParaCentavos(valor)));
  // Valores históricos permanecem intactos; só a apresentação é convertida.
  const antigo = { pagamento: { total: 1.005 } };
  const antes = JSON.stringify(antigo);
  valorRegistradoOS(antigo);
  assert.equal(JSON.stringify(antigo), antes);
});

test("quantidade multiplica preço decimal antes de arredondar a linha", () => {
  const { centavosItemOS } = require("../modules/itens-orcamento.mjs");
  const { valorRegistradoOS } = require("../modules/painel-os.mjs");
  const { resumoItens } = require("../modules/financeiro-vendas.mjs");
  for (const [valor, quantidade, esperado] of [
    [1.005, 3, 302],
    [0.015, 3, 5],
    [0.1, 3, 30],
  ]) {
    const item = { categoria: "Peça", valor, quantidade };
    const antes = JSON.stringify(item);
    assert.equal(centavosItemOS(item), esperado);
    assert.equal(valorRegistradoOS({ registros: [item] }), esperado);
    assert.equal(resumoItens([item]).totalCentavos, esperado);
    assert.equal(JSON.stringify(item), antes);
  }
  assert.equal(
    centavosItemOS({ valor: 1.005, quantidade: 3, desconto: 0.02 }),
    300,
  );
});
