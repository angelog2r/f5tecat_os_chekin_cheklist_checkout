const test = require("node:test");
const assert = require("node:assert/strict");
const { calcularPainelOS } = require("../modules/painel-os.mjs");
const {
  clienteFaltaPagar,
  possuiMovimentacaoFinanceira,
  registrarQuitacaoOS,
} = require("../modules/financeiro.mjs");
const { app } = require("./helpers/app.cjs");
function ordem() {
  return {
    numero: "2026-9901",
    cliente: { nome: "Fictício QA" },
    status: "Em Manutenção",
    pagamento: { total: 100 },
  };
}
test("painel sem receber usa dívida do cliente, não repasse da operadora nem simples orçamento", () => {
  const devedor = ordem(),
    orcamento = { ...ordem(), numero: "2026-9902", status: "Em Orçamento" };
  const cartao = { ...ordem(), numero: "2026-9903" };
  cartao.financeiro = registrarQuitacaoOS(cartao, {
    id: "q1",
    forma: "Cartão de Crédito",
    parcelas: 18,
    data: "2026-12-03",
    taxaOperadoraCentavos: 1000,
  });
  const excesso = {
    ...ordem(),
    numero: "2026-9904",
    workflow: {
      recebimentos: [
        {
          id: "r1",
          centavos: 11000,
          forma: "PIX",
          data: "2026-12-03T12:00:00Z",
        },
      ],
    },
  };
  const desconhecido = { ...ordem(), numero: "2026-9905", pagamento: {} };
  assert.equal(clienteFaltaPagar(devedor), true);
  assert.equal(clienteFaltaPagar(cartao), false);
  const painel = calcularPainelOS(
    [devedor, orcamento, cartao, excesso, desconhecido],
    { situacao: "sem-receber" },
  );
  assert.equal(painel.situacoes["sem-receber"], 1);
  assert.deepEqual(
    painel.filtradas.map((o) => o.numero),
    [devedor.numero],
  );
});
test("exclusão individual não apaga quitação nem eventos legados, inclusive com saldo zerado", async (t) => {
  const a = app();
  t.after(() => a.dom.window.close());
  const w = a.w,
    os = ordem();
  os.financeiro = registrarQuitacaoOS(os, {
    id: "q1",
    forma: "PIX",
    data: "2026-12-03",
  });
  w.setHistorico([os]);
  const antes = w.localStorage.getItem(w.CFG.storageKey);
  await assert.rejects(w.excluirOS(os.numero), /histórico financeiro/);
  assert.equal(w.localStorage.getItem(w.CFG.storageKey), antes);
  assert.equal(
    possuiMovimentacaoFinanceira({
      workflow: { recebimentos: [{ centavos: 100 }, { centavos: -100 }] },
    }),
    true,
  );
  assert.equal(possuiMovimentacaoFinanceira(ordem()), false);
});
test("confirmação de exclusão de OS sem financeiro não pode apagar atualização concorrente", async (t) => {
  const a = app();
  t.after(() => a.dom.window.close());
  const w = a.w;
  w.setHistorico([ordem()]);
  w.confirmarAcao = async () => {
    const lista = w.getHistorico();
    lista[0].financeiro = registrarQuitacaoOS(lista[0], {
      id: "q2",
      forma: "Dinheiro",
      data: "2026-12-03",
    });
    w.setHistorico(lista);
    return true;
  };
  await assert.rejects(w.excluirOS("2026-9901"), /mudou durante/);
  assert.equal(w.getHistorico()[0].financeiro.quitacao.id, "q2");
});

test("correção de quitação preserva original/repasse, reabre saldo e não duplica uma nova quitação", () => {
  const {
    corrigirQuitacaoOS,
    calcularFinanceiro,
    validarFinanceiroOS,
  } = require("../modules/financeiro.mjs");
  const os = ordem();
  os.financeiro = registrarQuitacaoOS(os, {
    id: "q-errada",
    forma: "PIX",
    data: "2026-12-03",
  });
  const entrada = {
    id: "c1",
    motivo: "Data e forma registradas por engano",
    registradoEm: "2026-12-03T12:00:00Z",
  };
  os.financeiro = corrigirQuitacaoOS(os, entrada);
  assert.equal(os.financeiro.correcoes[0].anterior.quitacao.id, "q-errada");
  assert.equal(clienteFaltaPagar(os), true);
  assert.equal(calcularFinanceiro([os], [], "2026-12").recebidoCentavos, 0);
  assert.deepEqual(corrigirQuitacaoOS(os, entrada), os.financeiro);
  assert.throws(
    () =>
      registrarQuitacaoOS(os, {
        id: "q-errada",
        forma: "PIX",
        data: "2026-12-03",
      }),
    /já corrigido/,
  );
  os.financeiro = registrarQuitacaoOS(os, {
    id: "q-certa",
    forma: "Dinheiro",
    data: "2026-12-04",
  });
  assert.equal(os.financeiro.correcoes.length, 1);
  assert.equal(clienteFaltaPagar(os), false);
  assert.equal(calcularFinanceiro([os], [], "2026-12").recebidoCentavos, 10000);
  assert.deepEqual(
    validarFinanceiroOS(JSON.parse(JSON.stringify(os.financeiro))),
    os.financeiro,
  );
  assert.throws(
    () =>
      validarFinanceiroOS({
        versao: 1,
        correcoes: [{ ...entrada, anterior: { versao: 1 } }],
      }),
    /inválido/,
  );
});
test("correção manual mantém original em backup e fora do caixa sem gerar estorno fictício", () => {
  const {
    corrigirLancamentoManual,
    calcularFinanceiro,
    validarLancamentos,
  } = require("../modules/financeiro.mjs");
  const lista = [
    {
      id: "m1",
      tipo: "despesa",
      centavos: 5000,
      forma: "Dinheiro",
      data: "2026-12-03",
      categoria: "QA",
      observacao: "QA",
      vinculo: "",
    },
  ];
  const entrada = {
    id: "c1",
    motivo: "Despesa duplicada por erro",
    registradoEm: "2026-12-03T12:00:00Z",
  };
  const corrigidos = corrigirLancamentoManual(lista, "m1", entrada);
  assert.equal(lista[0].correcao, undefined);
  assert.equal(corrigidos[0].centavos, 5000);
  assert.equal(
    calcularFinanceiro([], corrigidos, "2026-12").despesasCentavos,
    0,
  );
  assert.deepEqual(
    validarLancamentos(JSON.parse(JSON.stringify(corrigidos))),
    corrigidos,
  );
  assert.deepEqual(
    corrigirLancamentoManual(corrigidos, "m1", entrada),
    corrigidos,
  );
  assert.throws(
    () =>
      corrigirLancamentoManual(corrigidos, "m1", { ...entrada, id: "outra" }),
    /já corrigido/,
  );
});
test("cartão legado exige conciliação explícita e não fabrica crédito nem segunda quitação", () => {
  const {
    registrarRepasseLegadoOS,
    calcularFinanceiro,
    saldoClienteOS,
  } = require("../modules/financeiro.mjs");
  const { validarHistorico } = require("../utils.mjs");
  const os = ordem();
  os.workflow = {
    recebimentos: [
      {
        id: "legado1",
        centavos: 10000,
        forma: "Cartão de Crédito",
        data: "2026-12-03T12:00:00Z",
      },
    ],
  };
  assert.equal(calcularFinanceiro([os], [], "2026-12").recebidoCentavos, 0);
  const entrada = {
    recebimentoId: "legado1",
    data: "2026-12-04",
    centavos: 9000,
  };
  os.financeiro = registrarRepasseLegadoOS(os, entrada);
  assert.equal(os.financeiro.quitacao, undefined);
  assert.equal(saldoClienteOS(os).faltaCentavos, 0);
  assert.equal(calcularFinanceiro([os], [], "2026-12").recebidoCentavos, 9000);
  assert.deepEqual(registrarRepasseLegadoOS(os, entrada), os.financeiro);
  assert.throws(
    () => registrarRepasseLegadoOS(os, { ...entrada, centavos: 8000 }),
    /já conciliado/,
  );
  assert.equal(
    validarHistorico(JSON.parse(JSON.stringify([os])))[0].financeiro
      .conciliacoesLegadas[0].centavos,
    9000,
  );
  const falso = ordem();
  falso.workflow = os.workflow;
  assert.throws(
    () =>
      registrarRepasseLegadoOS(falso, {
        ...entrada,
        recebimentoId: "inexistente",
      }),
    /não corresponde/,
  );
  assert.throws(
    () => registrarRepasseLegadoOS(falso, { ...entrada, centavos: 10001 }),
    /saldo remanescente/,
  );
  assert.throws(
    () => registrarRepasseLegadoOS(falso, { ...entrada, data: "2026-12-01" }),
    /não corresponde/,
  );
});
