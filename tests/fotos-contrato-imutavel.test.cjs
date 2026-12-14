const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const crypto = require("node:crypto");
const acorn = require("acorn");
const esperado = require("./fixtures/fotos-preservadas-126.json");
const hash = (texto) => crypto.createHash("sha256").update(texto).digest("hex");
for (const [file, contratos] of Object.entries(esperado))
  test(`Fotos preservadas byte a byte desde 1.26.0: ${file}`, () => {
    const s = fs.readFileSync(file, "utf8");
    if (contratos.arquivo) return assert.equal(hash(s), contratos.arquivo);
    const ast = acorn.parse(s, { ecmaVersion: "latest", sourceType: "module" });
    for (const [nome, sha] of Object.entries(contratos)) {
      const n = ast.body.find(
        (n) => n.declaration?.id?.name === nome,
      )?.declaration;
      assert.ok(n, nome);
      assert.equal(hash(s.slice(n.start, n.end)), sha, nome);
    }
  });
