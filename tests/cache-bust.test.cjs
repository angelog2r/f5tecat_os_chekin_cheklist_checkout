const test = require("node:test");
const assert = require("node:assert/strict");
const {
  fingerprint,
  bustLocalReferences,
} = require("../scripts/cache-bust.cjs");

test("fingerprint muda quando um arquivo público muda e é independente da ordem", () => {
  const a = fingerprint([
    ["app-entry.mjs", Buffer.from("import './core.mjs?v=26';")],
    ["core.mjs", Buffer.from("export const versao = 1;")],
  ]);
  const mesmaEntradaOutraOrdem = fingerprint([
    ["core.mjs", Buffer.from("export const versao = 1;")],
    ["app-entry.mjs", Buffer.from("import './core.mjs?v=26';")],
  ]);
  const atualizado = fingerprint([
    ["app-entry.mjs", Buffer.from("import './core.mjs?v=26';")],
    ["core.mjs", Buffer.from("export const versao = 2;")],
  ]);
  assert.match(a, /^[a-f0-9]{20}$/);
  assert.equal(a, mesmaEntradaOutraOrdem);
  assert.notEqual(a, atualizado);
});

test("cache-busting atualiza o grafo local sem mexer em URL externa ou fragmentos", () => {
  const build = "0123456789abcdefabcd";
  const html =
    '<script type="module" src="./app-entry.mjs?v=31.2"></script>' +
    '<link rel="stylesheet" href="../style.css">';
  const modulo =
    'import "./contexto.mjs?v=26"; await import("./guia.mjs?v=31.2");' +
    'const externo = "https://cdn.invalid/app.mjs?v=1";' +
    'const pagina = "./aviso.html?v=1#termos";';
  assert.equal(
    bustLocalReferences(html, build),
    '<script type="module" src="./app-entry.mjs?v=31.2&build=' +
      build +
      '"></script><link rel="stylesheet" href="../style.css?build=' +
      build +
      '">',
  );
  assert.equal(
    bustLocalReferences(modulo, build),
    'import "./contexto.mjs?v=26&build=' +
      build +
      '"; await import("./guia.mjs?v=31.2&build=' +
      build +
      '");const externo = "https://cdn.invalid/app.mjs?v=1";const pagina = "./aviso.html?v=1&build=' +
      build +
      '#termos";',
  );
  assert.throws(() => bustLocalReferences(html, "não-é-hash"), /inválido/);
});
