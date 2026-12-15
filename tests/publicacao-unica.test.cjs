const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const antigo = require("../scripts/publicacao-local.cjs");
const {
  preparar,
  restaurar,
  RECUPERACAO,
} = require("../scripts/publicacao-unica.cjs");
function bases(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "f5tec-unico-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const base = path.join(dir, "base"),
    legado = path.join(dir, "legado"),
    origem = path.join(dir, "origem"),
    build = path.join(dir, "build"),
    destino = path.join(dir, "destino");
  // Este publicador é histórico e continua fixado na release 1.26.0.
  const config = fs
    .readFileSync("config.mjs", "utf8")
    .replace(/versao: "[0-9.]+"/, 'versao: "1.26.0"');
  function gravar(base, file, texto) {
    fs.mkdirSync(path.dirname(path.join(base, file)), { recursive: true });
    fs.writeFileSync(path.join(base, file), texto);
  }
  for (const [file, texto] of [
    ["index.html", "RAIZ"],
    ["dark-tech/index.html", "ANTERIOR"],
    ["config.mjs", config.replace('versao: "1.26.0"', 'versao: "1.18.4"')],
    ["homologacao/1.24.3/index.html", "HOMOLOGACAO-CONGELADA"],
  ])
    gravar(base, file, texto);
  for (const [file, texto] of [
    ["index.html", "1.25"],
    ["dark-tech/index.html", "DARK-1.25"],
    ["config.mjs", config.replace('versao: "1.26.0"', 'versao: "1.25.0"')],
  ])
    gravar(legado, file, texto);
  antigo.preparar(base, legado, origem);
  const { readPublicFile } = require("../scripts/public-content.cjs");
  for (const f of require("../scripts/public-files.cjs"))
    gravar(build, f, f === "config.mjs" ? config : readPublicFile(f));
  return { dir, origem, build, destino };
}
test("sistema único preserva artefato/homologações/recuperações e permite retorno byte a byte", (t) => {
  const { dir, origem, build, destino } = bases(t);
  assert.equal(preparar(origem, build, destino).versao, "1.26.0");
  const html = fs.readFileSync(
    path.join(destino, "dark-tech/index.html"),
    "utf8",
  );
  assert.match(html, /endereco-principal/);
  assert.doesNotMatch(html, /app-entry/);
  const retorno = path.join(dir, "retorno");
  restaurar(destino, retorno, "ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE");
  for (const f of antigo.arquivos(origem))
    assert.deepEqual(
      fs.readFileSync(path.join(retorno, f)),
      fs.readFileSync(path.join(origem, f)),
    );
});
test("publicação única recusa app antigo, build extra e destino destrutivo", (t) => {
  const { origem, build, destino } = bases(t);
  assert.throws(() => preparar(origem, build, origem), /destrutivo/);
  const html = path.join(build, "dark-tech/index.html");
  const original = fs.readFileSync(html);
  fs.writeFileSync(html, "app-entry.mjs");
  assert.throws(() => preparar(origem, build, destino), /Segundo aplicativo/);
  fs.writeFileSync(html, original);
  fs.writeFileSync(path.join(build, "privado.txt"), "NAO-PUBLICAR");
  assert.throws(() => preparar(origem, build, destino), /Lista pública/);
  assert.equal(fs.existsSync(destino), false);
});
test("publicação única não confia em homologação anterior corrompida", (t) => {
  const { origem, build, destino } = bases(t);
  fs.writeFileSync(
    path.join(origem, "homologacao/1.24.3/index.html"),
    "ALTERADO",
  );
  assert.throws(
    () => preparar(origem, build, destino),
    /preservada divergente/,
  );
  assert.equal(fs.existsSync(destino), false);
});
test("retorno único recusa confirmação ausente, corrupção e traversal antes de copiar", (t) => {
  const { dir, origem, build, destino } = bases(t);
  preparar(origem, build, destino);
  const retorno = path.join(dir, "retorno");
  assert.throws(() => restaurar(destino, retorno, ""), /backup separado/);
  const arquivo = path.join(destino, RECUPERACAO, "manifesto.json");
  const original = fs.readFileSync(arquivo),
    m = JSON.parse(original);
  m.anteriores[0].arquivo = "../fora";
  fs.writeFileSync(arquivo, JSON.stringify(m));
  assert.throws(
    () => restaurar(destino, retorno, "ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE"),
    /Caminho/,
  );
  fs.writeFileSync(arquivo, original);
  fs.writeFileSync(path.join(destino, "index.html"), "CORROMPIDO");
  assert.throws(
    () => restaurar(destino, retorno, "ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE"),
    /Integridade/,
  );
  assert.equal(fs.existsSync(retorno), false);
});
