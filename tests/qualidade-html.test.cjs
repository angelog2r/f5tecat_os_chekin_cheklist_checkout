const test = require("node:test");
const assert = require("node:assert/strict");
const { Linter } = require("eslint");
const regras = require("../scripts/regras-html.cjs");

test("HTML dinâmico requer exceção auditada; nós de texto são permitidos", () => {
  const lint = (codigo) =>
    new Linter().verify(codigo, [
      {
        plugins: { html: regras },
        rules: { "html/sem-html-dinamico": "error" },
      },
    ]);
  for (const codigo of [
    "el.innerHTML = valor",
    "el['innerHTML'] = `<p>${valor}</p>`",
  ]) {
    assert.equal(lint(codigo)[0].ruleId, "html/sem-html-dinamico");
  }
  assert.deepEqual(
    lint('el.innerHTML = cond ? "<b>Sim</b>" : "<b>Não</b>"'),
    [],
  );
  assert.deepEqual(lint("el.textContent = valor"), []);
});
