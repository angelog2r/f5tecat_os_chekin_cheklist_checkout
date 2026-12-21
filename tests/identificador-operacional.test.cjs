const test = require("node:test");
const assert = require("node:assert/strict");
const { webcrypto } = require("node:crypto");
const {
  novoIdentificadorOperacional,
} = require("../modules/identificadores-operacionais.mjs");
const { validarRecebimentos } = require("../utils.mjs");

test("identificadores operacionais usam aleatoriedade do navegador sem alterar chaves de fotos", () => {
  const root = { crypto: webcrypto };
  const ids = Array.from({ length: 100 }, () =>
    novoIdentificadorOperacional(root),
  );
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-f0-9-]{32,36}$/);
  const fallback = {
    crypto: { getRandomValues: webcrypto.getRandomValues.bind(webcrypto) },
  };
  const id = novoIdentificadorOperacional(fallback);
  assert.match(id, /^[a-f0-9]{32}$/);
  assert.equal(
    validarRecebimentos([
      { id, centavos: 100, forma: "PIX", data: "2026-12-21T12:00:00Z" },
    ])[0].id,
    id,
  );
  assert.throws(
    () => novoIdentificadorOperacional({}),
    /Nenhum registro foi criado/,
  );
});
