const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { Linter } = require("eslint");
const regras = require("../scripts/regras-estilos.cjs");
const { readPublicFile } = require("../scripts/public-content.cjs");
const { app } = require("./helpers/app.cjs");

test("páginas públicas só permitem CSS crítico verificado e compartilham as folhas de componente", () => {
  for (const pagina of [
    "index.html",
    "dark-tech/index.html",
    "politica-privacidade.html",
    "dark-tech/politica-privacidade.html",
  ]) {
    const dom = new JSDOM(readPublicFile(pagina));
    try {
      const doc = dom.window.document;
      assert.equal(
        doc.querySelectorAll("[style], style:not([data-critical])").length,
        0,
        pagina,
      );
      const criticos = doc.querySelectorAll("style[data-critical]");
      assert.equal(criticos.length, pagina === "index.html" ? 1 : 0, pagina);
      if (criticos.length) {
        const digest = require("node:crypto")
          .createHash("sha256")
          .update(criticos[0].textContent)
          .digest("base64");
        const politica = doc.querySelector(
          'meta[http-equiv="Content-Security-Policy"]',
        ).content;
        assert.match(politica, /style-src 'self' 'sha256-[A-Za-z0-9+/=]+';/);
        assert.ok(politica.includes(`'sha256-${digest}'`));
      }
      if (pagina.startsWith("dark-tech/")) {
        assert.ok(doc.getElementById("enderecoPrincipal"));
        assert.equal(
          doc.querySelectorAll('script[src*="app-entry"]').length,
          0,
        );
        continue;
      }
      assert.ok(
        doc.querySelector(
          pagina.endsWith("politica-privacidade.html")
            ? 'link[href*="privacidade.css"]'
            : 'link[href*="componentes.css"]',
        ),
      );
    } finally {
      dom.window.close();
    }
  }
});

test("regra local rejeita estilos estáticos/dinâmicos e permite classes e leitura de visibilidade", () => {
  const lint = (codigo) =>
    new Linter().verify(codigo, [
      {
        plugins: { estilos: regras },
        rules: { "estilos/sem-estilo-inline": "error" },
      },
    ]);
  for (const codigo of [
    'el.style.color = "red";',
    'el["style"].display = "none";',
    'el.style = "color:red";',
    'el.style.setProperty("color", "red");',
    'el.setAttribute("style", "color:red");',
    'el.setAttributeNS(null, "style", "color:red");',
    'el.innerHTML = `<div style="color:red">Teste</div>`;',
    'el.innerHTML = "<style>body{color:red}</style>";',
  ])
    assert.ok(
      lint(codigo).some((m) => m.ruleId === "estilos/sem-estilo-inline"),
      codigo,
    );
  assert.deepEqual(
    lint(
      'el.classList.add("hidden"); const oculto = el.style.display === "none";',
    ),
    [],
  );
});

test("mensagem de encerramento inclui prioridades sem depender de função global", (t) => {
  const a = app();
  t.after(() => a.dom.window.close());
  a.doc.querySelector('input[name="hw_3"][value="Defeito"]').checked = true;
  a.doc.getElementById("prioridade_hw_3").checked = true;
  const secao = a.w.secaoPrioridadesObservacoes();
  assert.match(secao, /PRIORIDADES E OBSERVAÇÕES/);
  assert.ok(secao.includes(a.w.itensHardware[3]));
  assert.ok(a.w.gerarMensagemCheckout("2026-0001").includes(secao));
});
