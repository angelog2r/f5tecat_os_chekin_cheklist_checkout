const test = require("node:test");
const assert = require("node:assert/strict");
const { webcrypto } = require("node:crypto");
const { idRevenda } = require("../modules/aplicacao/revenda-interface.mjs");

test("identificadores de revenda usam aleatoriedade do navegador", () => {
  const root = { crypto: webcrypto };
  const ids = new Set(
    Array.from({ length: 100 }, () => idRevenda(root, "rev")),
  );
  assert.equal(ids.size, 100);
  for (const id of ids) assert.match(id, /^rev-[a-f0-9-]+$/);
  const fallback = {
    crypto: { getRandomValues: webcrypto.getRandomValues.bind(webcrypto) },
  };
  assert.match(idRevenda(fallback, "c"), /^c-[a-f0-9]{32}$/);
  assert.throws(() => idRevenda({}, "c"), /identificadores seguros/);
});

test("valores de revenda são convertidos diretamente para centavos", () => {
  const {
    parseMoedaCentavos,
  } = require("../modules/aplicacao/revenda-interface.mjs");
  for (const [valor, esperado] of [
    ["1,01", 101],
    ["1.234,56", 123456],
    ["1.005", 101],
    ["0,009", 1],
    ["0", 0],
    ["12.9", 1290],
  ])
    assert.equal(parseMoedaCentavos(valor), esperado, valor);
  for (const valor of [
    "",
    "-1",
    "1e3",
    "1,2,3",
    "90071992547409,92",
    "Infinity",
  ])
    assert.ok(Number.isNaN(parseMoedaCentavos(valor)), valor);
});
