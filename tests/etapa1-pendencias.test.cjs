const test = require("node:test"),
  assert = require("node:assert/strict");
const {
  avisoExpediente,
  dataMovel,
} = require("../modules/expediente-local.mjs");
const {
  interpretarData,
  apresentarData,
} = require("../modules/datas-ptbr.mjs");
const { erroValor } = require("../modules/validacao-valores.mjs");
const {
  gestaoVazia,
  validarGestaoLocal,
} = require("../modules/gestao-local.mjs");
const {
  calcularFinanceiro,
  registrarQuitacaoOS,
  registrarRepasseOS,
} = require("../modules/financeiro.mjs");
const {
  planilhaResumoFinanceiro,
  planilhaFinanceiro,
} = require("../modules/exportacao-planilha.mjs");
const { descricoesUnicas } = require("../modules/itens-orcamento.mjs");
const { app } = require("./helpers/app.cjs");
const abrir = (t) => {
  const a = app();
  t.after(() => a.dom.window.close());
  return a;
};
test("feriados móveis são civis em anos diferentes, sem presumir Carnaval ou Corpus nacionais", () => {
  assert.equal(dataMovel(2026, -2), "2026-04-03");
  assert.equal(dataMovel(2027, -2), "2027-03-26");
  assert.match(avisoExpediente("2026-04-03"), /Sexta-feira Santa/);
  assert.equal(avisoExpediente("2026-02-17"), "");
  const fs = [
    {
      id: "c",
      nome: "Carnaval local",
      data: "",
      regra: "carnaval-terca",
      anual: true,
    },
  ];
  assert.match(avisoExpediente("2026-02-17", fs), /Carnaval local/);
  assert.match(avisoExpediente("2027-02-09", fs), /Carnaval local/);
  assert.match(
    avisoExpediente("2026-06-04", [
      { ...fs[0], nome: "Corpus local", regra: "corpus-christi" },
    ]),
    /Corpus local/,
  );
});
test("fechamentos regionais específicos e anuais, domingos e datas inválidas", () => {
  const f = {
    id: "rs",
    nome: "Data estadual conferida",
    data: "2026-09-20",
    regra: "data",
    anual: true,
  };
  assert.match(avisoExpediente("2027-09-20", [f]), /estadual/);
  assert.equal(avisoExpediente("2027-09-20", [{ ...f, anual: false }]), "");
  assert.match(avisoExpediente("2026-12-13"), /Domingo/);
  assert.match(avisoExpediente("2026-02-30"), /inválida/);
  assert.match(avisoExpediente("2026-12-25"), /Natal/);
});
test("gestão/backup lê legado sem fechamentos, valida novos e rejeita nulo/campos desconhecidos", () => {
  const antiga = gestaoVazia();
  delete antiga.feriados;
  assert.deepEqual(validarGestaoLocal(antiga).feriados, []);
  assert.throws(
    () => validarGestaoLocal({ ...antiga, feriados: null }),
    /Lista/,
  );
  assert.throws(
    () =>
      validarGestaoLocal({
        ...antiga,
        feriados: [
          {
            id: "x",
            nome: "QA",
            data: "2026-02-30",
            regra: "data",
            anual: true,
          },
        ],
      }),
    /inválido/,
  );
});
for (const [tipo, br, iso] of [
  ["date", "29/02/2028", "2028-02-29"],
  ["month", "12/2026", "2026-12"],
  ["datetime-local", "18/12/2026 23:59", "2026-12-18T23:59"],
])
  test(`controle pt-BR ${tipo} preserva ISO e rejeita ambiguidades`, () => {
    assert.equal(interpretarData(br, tipo), iso);
    assert.equal(apresentarData(iso, tipo), br);
    assert.equal(interpretarData(iso, tipo), null);
    assert.equal(interpretarData("", tipo), "");
  });
test("datas em português não normalizam dia impossível, AM/PM ou mês inválido", () => {
  assert.equal(interpretarData("31/02/2026", "date"), null);
  assert.equal(interpretarData("02/2026", "month"), "2026-02");
  assert.equal(interpretarData("13/2026", "month"), null);
  assert.equal(interpretarData("18/12/2026 02:30 PM", "datetime-local"), null);
});
test("valores não arredondam silenciosamente expoentes, sinais, milhares, frações ou infinito", () => {
  for (const s of [
    "-1",
    "1e2",
    "Infinity",
    "0x10",
    "1,234",
    "1.234,56",
    "NaN",
  ]) {
    assert.ok(erroValor(s));
  }
  assert.equal(erroValor("1234,56"), "");
  assert.equal(erroValor("0"), "");
  assert.ok(erroValor("0", { positivo: true }));
  assert.ok(erroValor("101", { percentual: true }));
  assert.equal(erroValor("28,70", { percentual: true }), "");
  assert.ok(erroValor("1,5", { inteiro: true, positivo: true }));
});
test("sugestões normalizam caixa/acentos/espaços, sem mesclar registros", () => {
  assert.deepEqual(
    descricoesUnicas([
      " Troca de TÉLA ",
      "troca de tela.",
      "Limpeza",
      "Limpeza  ",
    ]),
    ["Troca de TÉLA", "Limpeza"],
  );
});
test("totais derivados desconhecidos aparecem A definir, taxa/troco inválidos bloqueiam", (t) => {
  const { w, doc } = abrir(t);
  w.eval(
    'registrosOS=[{id:"qa",categoria:"Serviço",descricao:"Revisão",quantidade:1,valor:0}]',
  );
  w.renderizarRegistrosOS();
  assert.equal(
    doc.getElementById("totalComPagamento").textContent,
    "A definir",
  );
  assert.match(
    doc.getElementById("conteudoPreOrcamento").textContent,
    /Total estimado: A definir/,
  );
  w.eval("registrosOS[0].valor=100");
  doc.getElementById("formaPagamento").value = "Cartão de Crédito";
  doc.getElementById("taxaCartao").value = "2,345";
  w.renderizarPagamento();
  assert.equal(w.obterDadosPagamento().taxaValida, false);
  assert.equal(
    doc.getElementById("totalComPagamento").textContent,
    "A definir",
  );
  doc.getElementById("formaPagamento").value = "Dinheiro";
  doc.getElementById("precisaTroco").value = "Sim";
  doc.getElementById("valorTroco").value = "100,001";
  assert.equal(w.validarTroco(100), false);
});
test("sugestões iguais de peça/serviço não repetem texto nem criam nova linha automática", (t) => {
  const { w, doc } = abrir(t);
  w.eval(
    'registrosOS=[{id:"manual",categoria:"Peça",descricao:"Tela",quantidade:1,valor:100},{id:"manual2",categoria:"Serviço",descricao:"troca de tela",quantidade:1,valor:20}]',
  );
  assert.equal(w.sugerirServicosAutorizados(), "Troca de Tela");
  const el = doc.querySelector('input[name="hw_3"][value="Defeito"]');
  el.checked = true;
  el.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.equal(
    w.registrosOS.filter(
      (r) => r.categoria === "Peça" && r.descricao === "Tela",
    ).length,
    1,
  );
});
test("relatório mensal separa quitação de novembro, repasse de dezembro, pendentes globais e CSV", () => {
  const pix = {
    numero: "2026-0001",
    status: "Em Manutenção",
    cliente: { nome: "Pix QA" },
    pagamento: { total: 100 },
    registros: [],
  };
  pix.financeiro = registrarQuitacaoOS(pix, {
    id: "q1",
    forma: "PIX",
    data: "2026-11-30",
    parcelas: 1,
    taxaOperadoraCentavos: 0,
  });
  const cartao = { ...pix, numero: "2026-0002", pagamento: { total: 200 } };
  delete cartao.financeiro;
  cartao.financeiro = registrarQuitacaoOS(cartao, {
    id: "q2",
    forma: "Cartão de Crédito",
    data: "2026-11-30",
    parcelas: 18,
    taxaOperadoraCentavos: 1000,
  });
  cartao.financeiro = registrarRepasseOS(cartao, {
    data: "2026-12-01",
    centavos: 19000,
  });
  const pendente = { ...pix, numero: "2026-0003", financeiro: undefined };
  const manuais = [
    {
      id: "m1",
      data: "2026-12-02",
      tipo: "despesa",
      centavos: 3000,
      forma: "Dinheiro",
      categoria: "Material",
      observacao: "",
      vinculo: "",
    },
  ];
  const novembro = calcularFinanceiro(
      [pix, cartao, pendente],
      manuais,
      "2026-11",
    ),
    dezembro = calcularFinanceiro([pix, cartao, pendente], manuais, "2026-12");
  assert.equal(novembro.recebidoCentavos, 10000);
  assert.equal(novembro.ticketQuitacoesCentavos, 15000);
  assert.equal(dezembro.recebidoCentavos, 19000);
  assert.equal(dezembro.despesasCentavos, 3000);
  assert.equal(dezembro.saldoCentavos, 16000);
  assert.equal(dezembro.ticketQuitacoesCentavos, null);
  assert.equal(dezembro.pendentes.length, 1);
  const csv = planilhaResumoFinanceiro(dezembro, "2026-12");
  assert.match(csv, /"190,00"/);
  assert.match(csv, /Pendências — toda a base/);
  const caixa = planilhaFinanceiro(dezembro);
  assert.doesNotMatch(caixa, /2026-11-30/);
  assert.match(caixa, /2026-12-01/);
});

test("total acima da precisão segura não pode reaparecer como zero nem autorizar orçamento", (t) => {
  const { w, doc } = abrir(t);
  w.eval(
    'registrosOS=[{id:"grande",categoria:"Serviço",descricao:"Legado grande",quantidade:99999999,valor:99999999.99}]',
  );
  doc.getElementById("formaPagamento").value = "PIX";
  assert.equal(w.obterDadosPagamento().definido, false);
  w.renderizarPagamento();
  assert.equal(
    doc.getElementById("totalComPagamento").textContent,
    "A definir",
  );
});
