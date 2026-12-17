const test = require("node:test");
const assert = require("node:assert/strict");
const {
  validarRevenda,
  validarRevendas,
  custoTotalCentavos,
  lucroRevenda,
  eventosRecebimentoRevenda,
  revendasVendidas,
  revendasEmEstoque,
} = require("../modules/revenda.mjs");

function aparelho(extra = {}) {
  return {
    id: "rev-1",
    nome: "Moto G84 sucata",
    compra: { data: "2026-11-02", centavos: 35000 },
    custos: [
      {
        id: "c1",
        tipo: "peca",
        descricao: "Placa",
        centavos: 12000,
        data: "2026-11-05",
      },
      {
        id: "c2",
        tipo: "terceirizado",
        descricao: "BGA",
        centavos: 15000,
        data: "2026-11-06",
      },
      {
        id: "c3",
        tipo: "frete",
        descricao: "Frete de peça",
        centavos: 3000,
        data: "2026-11-06",
      },
    ],
    mercadoCentavos: 110000,
    pretendidoCentavos: 120000,
    ...extra,
  };
}

test("custo acumulado é compra + peças + terceirizado + frete", () => {
  const r = validarRevenda(aparelho());
  assert.equal(custoTotalCentavos(r), 35000 + 12000 + 15000 + 3000);
});

test("lucro da revenda segue a regra: venda − compra − peças − terceirizado − frete", () => {
  const r = validarRevenda(
    aparelho({
      venda: {
        data: "2026-12-01",
        forma: "PIX",
        centavos: 120000,
        parcelas: 1,
      },
    }),
  );
  assert.equal(lucroRevenda(r), 120000 - 65000);
});

test("não vendida entra como estoque com custo acumulado e não conta como venda", () => {
  const [estoque] = revendasEmEstoque([aparelho()]);
  assert.equal(estoque.custoAcumuladoCentavos, 65000);
  assert.equal(revendasVendidas([aparelho()]).length, 0);
});

test("recebimento da revenda: registrado prevalece; Pix/dinheiro no dia; cartão no repasse com taxa", () => {
  const vendida = aparelho({
    venda: { data: "2026-12-01", forma: "PIX", centavos: 120000, parcelas: 1 },
  });
  const [pix] = eventosRecebimentoRevenda(validarRevenda(vendida), { 1: 3.08 });
  assert.deepEqual(pix, {
    data: "2026-12-01",
    centavos: 120000,
    previsto: false,
  });

  const cartao = aparelho({
    id: "rev-2",
    venda: {
      data: "2026-12-01",
      forma: "Cartão de Crédito",
      centavos: 120000,
      parcelas: 1,
    },
  });
  const [rep] = eventosRecebimentoRevenda(validarRevenda(cartao), { 1: 3.08 });
  assert.equal(rep.previsto, true);
  assert.equal(rep.centavos, 120000 - Math.round((120000 * 3.08) / 100));

  const comRegistro = aparelho({
    id: "rev-3",
    venda: {
      data: "2026-12-01",
      forma: "Cartão de Crédito",
      centavos: 120000,
      parcelas: 1,
      recebimento: { data: "2026-12-05", centavos: 115000 },
    },
  });
  const [efetivo] = eventosRecebimentoRevenda(validarRevenda(comRegistro), {
    1: 3.08,
  });
  assert.deepEqual(efetivo, {
    data: "2026-12-05",
    centavos: 115000,
    previsto: false,
  });
});

test("validação recusa dados inválidos", () => {
  assert.throws(() => validarRevenda({ ...aparelho(), nome: "" }), /inválida/i);
  assert.throws(
    () =>
      validarRevenda(
        aparelho({ compra: { data: "2026-13-40", centavos: 10 } }),
      ),
    /inválida/i,
  );
  assert.throws(() => validarRevendas([aparelho(), aparelho()]), /duplicada/i);
  assert.throws(
    () =>
      validarRevenda(
        aparelho({
          venda: { data: "2026-12-01", forma: "Cheque", centavos: 1000 },
        }),
      ),
    /inválida/i,
  );
});
