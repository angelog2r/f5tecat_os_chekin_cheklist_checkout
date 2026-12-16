const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const { validarArtefato } = require("../scripts/obter-producao-abas-24.cjs");
const {
  preparar,
  restaurar,
  MANIFESTO_ANTERIOR,
} = require("../scripts/publicacao-abas-24.cjs");
function area(t) {
  const dir = fs.mkdtempSync(
    path.join(os.tmpdir(), "f5tec-publicacao-nuvem-test-"),
  );
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
test("origem Pages exige artefato, run e digest fixos; não aceita bytes substituídos", () => {
  const meta = {
    id: 16950461202,
    name: "github-pages",
    expired: false,
    workflow_run: { id: 49686781233 },
    digest:
      "sha256:9c21011544e1ce8b828e693112efbeaea866ec1f10af756660c16e1d7dd50829",
  };
  for (const alteracao of [
    {},
    { expired: true },
    { id: 1 },
    { workflow_run: { id: 1 } },
    { digest: "sha256:" + "0".repeat(64) },
  ])
    assert.throws(
      () =>
        validarArtefato(
          { ...meta, ...alteracao },
          Buffer.from("ARTEFATO-FALSO"),
        ),
      /divergente/,
    );
});
test("nova publicação recusa baseline de raiz alterado antes de criar destino", (t) => {
  const dir = area(t),
    origem = path.join(dir, "origem"),
    destino = path.join(dir, "destino");
  fs.mkdirSync(path.dirname(path.join(origem, MANIFESTO_ANTERIOR)), {
    recursive: true,
  });
  fs.writeFileSync(
    path.join(origem, MANIFESTO_ANTERIOR),
    JSON.stringify({ atuais: [] }),
  );
  assert.throws(
    () => preparar(origem, path.join(dir, "build"), destino),
    /Raiz da produção anterior divergente/,
  );
  assert.equal(fs.existsSync(destino), false);
});
test("retorno da navegação exige backup separado e recusa destino destrutivo", (t) => {
  const dir = area(t);
  assert.throws(
    () => restaurar(dir, dir, "ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE"),
    /destrutivo/,
  );
  assert.throws(
    () => restaurar(dir, path.join(os.tmpdir(), "retorno-nao-criado"), ""),
    /backup separado/,
  );
});
