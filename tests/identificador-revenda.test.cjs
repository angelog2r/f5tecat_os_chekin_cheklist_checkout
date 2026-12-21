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
