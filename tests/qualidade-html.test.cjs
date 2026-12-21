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

test("laudo apresenta texto digitado sem criar elementos HTML", (t) => {
  const { app } = require("./helpers/app.cjs");
  const a = app();
  t.after(() => a.dom.window.close());
  a.w.alternarModo("tecnico", true);
  a.doc.getElementById("aparelhoRecebido").checked = true;
  a.w.atualizarBloqueioBancada();
  a.w.marcarTodosOK("hw");
  const malicioso = '<img src=x onerror="alert(1)">';
  a.doc.getElementById("marca").value = malicioso;
  a.doc.getElementById("defeito").value = malicioso;
  a.w.renderizarDiagnostico();
  const laudo = a.doc.getElementById("conteudoDiagnostico");
  assert.equal(laudo.querySelector("img"), null);
  assert.ok(laudo.textContent.includes(malicioso));
});
