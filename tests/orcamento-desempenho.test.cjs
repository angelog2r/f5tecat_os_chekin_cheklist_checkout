const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const publicos = new Set(require("../scripts/public-files.cjs"));

test("orçamento de bytes protege as imagens do mascote e o HTML principal", () => {
  const arquivos = [
    ["index.html", 128 * 1024],
    ...["acenando", "pensando", "comemorando"].map((pose) => [
      `assets/teczinho/teczinho-${pose}.png`,
      500 * 1024,
    ]),
  ];
  for (const [arquivo, limite] of arquivos) {
    assert.ok(publicos.has(arquivo), `${arquivo} precisa ser publicado`);
    const tamanho = fs.statSync(path.join(__dirname, "..", arquivo)).size;
    assert.ok(
      tamanho > 0 && tamanho <= limite,
      `${arquivo}: ${tamanho} bytes; limite ${limite}`,
    );
  }
});
