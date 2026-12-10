/* #region [BLOCO 01: TESTES DE UTILITÁRIOS PUROS] - INÍCIO */
const test = require("node:test");
const assert = require("node:assert/strict");
const utils = require("../utils.mjs");
const config = require("../config.mjs").default;

test("escapeHTML bloqueia injeção", () => {
  assert.equal(
    utils.escapeHTML('<img src=x onerror="alert(1)">'),
    "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;",
  );
  assert.equal(utils.escapeHTML("João & Maria"), "João &amp; Maria");
});

test("validarCPF aceita CPFs válidos e rejeita inválidos", () => {
  assert.equal(utils.validarCPF("529.982.247-25"), true);
  assert.equal(utils.validarCPF("11144477735"), true);
  assert.equal(utils.validarCPF("123.456.789-00"), false);
  assert.equal(utils.validarCPF("11111111111"), false);
  assert.equal(utils.validarCPF("123"), false);
});

test("CPF admite somente zero ou onze zeros como marcador de não informado", () => {
  for (const valor of ["0", 0, "00000000000", "000.000.000-00"])
    assert.equal(utils.validarCPF(valor), true, String(valor));
  for (const valor of [
    "",
    null,
    undefined,
    "00",
    "0000000000",
    "000000000000",
    "11111111111",
    "123.456.789-00",
    "zero",
  ])
    assert.equal(utils.validarCPF(valor), false, String(valor));
});

test("máscaras de CPF e telefone", () => {
  assert.equal(utils.mascaraCPF("52998224725"), "529.982.247-25");
  assert.equal(utils.mascaraTelefone("51997371944"), "(51) 99737-1944");
  assert.equal(utils.mascaraTelefone("5133334444"), "(51) 3333-4444");
});

test("normaliza e valida WhatsApp do cliente", () => {
  assert.equal(utils.normalizarWhatsapp("(51) 99999-1234"), "5551999991234");
  assert.equal(utils.normalizarWhatsapp("+55 51 99999-1234"), "5551999991234");
  assert.equal(utils.normalizarWhatsapp("5133334444"), "555133334444");
  assert.equal(utils.whatsappValido("(51) 99999-1234"), true);
  assert.equal(utils.whatsappValido("5133334444"), true);
  assert.equal(utils.whatsappValido("123"), false);
  assert.equal(utils.whatsappValido(""), false);
});

test("normalizarWhatsapp preserva DDD 55 (Santa Maria)", () => {
  assert.equal(utils.normalizarWhatsapp("(55) 99999-1234"), "5555999991234");
});

test("horário comercial aceita somente 9h às 17h e datas válidas", () => {
  assert.equal(utils.horarioComercialValido("2026-11-30T09:00"), true);
  assert.equal(utils.horarioComercialValido("2026-11-30T17:00"), true);
  assert.equal(utils.horarioComercialValido("2026-11-30T08:59"), false);
  assert.equal(utils.horarioComercialValido("2026-11-30T17:01"), false);
  assert.equal(utils.horarioComercialValido("2026-11-30T10:99"), false);
  assert.equal(utils.horarioComercialValido("2026-02-31T10:00"), false);
  assert.equal(utils.horarioComercialValido(""), false);
  assert.equal(utils.horarioComercialValido("30/11/2026 10:00"), false);
});

test("parseNumeroDecimal converte formatos BR e EN", () => {
  assert.equal(utils.parseNumeroDecimal("1.234,56"), 1234.56);
  assert.equal(utils.parseNumeroDecimal("12,5"), 12.5);
  assert.equal(utils.parseNumeroDecimal("12.5"), 12.5);
  assert.equal(Number.isNaN(utils.parseNumeroDecimal("")), true);
});

test("calcularPagamento aplica taxa somente no cartão", () => {
  const cartao = utils.calcularPagamento({
    total: 1000,
    forma: "Cartão de Crédito",
    parcelas: 2,
    taxaTexto: "10,5",
  });
  assert.equal(cartao.taxaValida, true);
  assert.equal(cartao.totalFinal, 1105);
  assert.equal(cartao.acrescimo, 105);
  assert.equal(cartao.valorParcela, 552.5);

  const pix = utils.calcularPagamento({
    total: 1000,
    forma: "PIX",
    parcelas: 1,
    taxaTexto: "10",
  });
  assert.equal(pix.totalFinal, 1000);
  assert.equal(pix.acrescimo, 0);

  const semTaxa = utils.calcularPagamento({
    total: 1000,
    forma: "Cartão de Crédito",
    parcelas: 1,
    taxaTexto: "",
  });
  assert.equal(semTaxa.taxaValida, false);
  assert.equal(semTaxa.totalFinal, 1000);
});

test("proximoNumeroOS considera apenas o ano corrente", () => {
  const historico = [{ numero: "2025-9999" }, { numero: "2026-0007" }];
  assert.equal(utils.proximoNumeroOS(historico, 2026), "2026-0008");
  assert.equal(utils.proximoNumeroOS([], 2026), "2026-0001");
});

test("hash mantém compatibilidade com bloqueio visual legado (não é autenticação)", async () => {
  assert.equal(await utils.sha256("0101"), config.senhaAbasHash);
  assert.notEqual(config.senhaAbasHash, "0101");
});
/* #endregion [BLOCO 01: TESTES DE UTILITÁRIOS PUROS] - FIM */
