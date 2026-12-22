const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const {
  renderizarGraficoVendas,
} = require("../modules/aplicacao/grafico-financeiro.mjs");

test("gráfico mostra estorno negativo dentro da área, com valor acessível", () => {
  const dom = new JSDOM('<div id="grafico"></div>');
  const container = dom.window.document.querySelector("#grafico");
  renderizarGraficoVendas(
    container,
    [
      {
        chave: "2026-12-10",
        custoRepassadoCentavos: 6000,
        lucroMaoDeObraCentavos: 4000,
        revendaCentavos: 0,
        totalCentavos: 10000,
      },
      {
        chave: "2026-12-11",
        custoRepassadoCentavos: -6000,
        lucroMaoDeObraCentavos: -4000,
        revendaCentavos: 0,
        totalCentavos: -10000,
      },
    ],
    { selecionado: "2026-12-11" },
  );
  const barras = [...container.querySelectorAll("rect")];
  assert.equal(barras.length, 4);
  for (const barra of barras) {
    const y = Number(barra.getAttribute("y"));
    const h = Number(barra.getAttribute("height"));
    assert.ok(y >= 10 && y + h <= 136 && h > 0);
  }
  assert.match(
    container.querySelector('[role="status"]').textContent,
    /-R\$\s*100,00/,
  );
});

test("barras do gráfico aceitam teclado e identificam o valor e a categoria", () => {
  const dom = new JSDOM('<div id="grafico"></div>');
  const container = dom.window.document.querySelector("#grafico");
  let selecionada = null;
  renderizarGraficoVendas(
    container,
    [
      {
        chave: "2026-12-11",
        custoRepassadoCentavos: -6000,
        lucroMaoDeObraCentavos: 0,
        revendaCentavos: 0,
        totalCentavos: -6000,
      },
    ],
    {
      aoSelecionar: (chave) => {
        selecionada = chave;
      },
    },
  );
  const barra = container.querySelector(".grafico-barra");
  assert.equal(barra.getAttribute("role"), "button");
  assert.equal(barra.getAttribute("tabindex"), "0");
  assert.match(barra.getAttribute("aria-label"), /Custo repassado/);
  barra.dispatchEvent(
    new dom.window.KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
  );
  assert.equal(selecionada, "2026-12-11");
  assert.match(
    container.querySelector('[role="status"]').textContent,
    /-R\$\s*60,00/,
  );
});
