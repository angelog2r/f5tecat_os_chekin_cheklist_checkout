const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  preparar,
  restaurar,
  arquivos,
  RECUPERACAO,
} = require("../scripts/publicacao-local.cjs");
function bases(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "f5tec-producao-local-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const origem = path.join(dir, "origem"),
    build = path.join(dir, "build"),
    destino = path.join(dir, "destino");
  for (const [base, f, s] of [
    [origem, "index.html", "ANTERIOR"],
    [
      origem,
      "config.mjs",
      fs
        .readFileSync("config.mjs", "utf8")
        .replace(/versao: "[0-9.]+"/, 'versao: "1.18.4"'),
    ],
    [origem, "dark-tech/index.html", "DARK-ANTERIOR"],
    [origem, "script-legado.js", "LEGADO"],
    [origem, "homologacao/1.24.3/index.html", "HOMOLOGACAO-INTOCADA"],
    [build, "index.html", "NOVO"],
    [
      build,
      "config.mjs",
      fs
        .readFileSync("config.mjs", "utf8")
        .replace(/versao: "[0-9.]+"/, 'versao: "1.25.0"'),
    ],
    [build, "dark-tech/index.html", "DARK-NOVO"],
  ]) {
    fs.mkdirSync(path.dirname(path.join(base, f)), { recursive: true });
    fs.writeFileSync(path.join(base, f), s);
  }
  return { dir, origem, build, destino };
}
test("produção local preserva homologações, guarda todos os arquivos antigos e testa retorno byte a byte", (t) => {
  const { dir, origem, build, destino } = bases(t);
  const resultado = preparar(origem, build, destino);
  assert.equal(resultado.versao, "1.25.0");
  assert.equal(
    fs.readFileSync(path.join(destino, "index.html"), "utf8"),
    "NOVO",
  );
  assert.equal(fs.existsSync(path.join(destino, "script-legado.js")), false);
  const lista = arquivos(origem);
  for (const f of lista)
    assert.deepEqual(
      fs.readFileSync(path.join(origem, f)),
      fs.readFileSync(
        path.join(
          destino,
          f.startsWith("homologacao/")
            ? f
            : RECUPERACAO + "/site/" + f + ".snapshot",
        ),
      ),
    );
  assert.throws(
    () => restaurar(destino, path.join(dir, "sem-confirmacao"), ""),
    /backup separado/,
  );
  const retorno = path.join(dir, "retorno");
  restaurar(destino, retorno, "ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE");
  for (const f of lista)
    assert.deepEqual(
      fs.readFileSync(path.join(origem, f)),
      fs.readFileSync(path.join(retorno, f)),
    );
  assert.throws(
    () => preparar(destino, build, path.join(dir, "repetir")),
    /já preparada/,
  );
});
test("publicador recusa destino destrutivo, build indevido, sem origem válida e links", (t) => {
  const { dir, origem, build, destino } = bases(t);
  assert.throws(() => preparar(origem, build, origem), /Destino/);
  assert.throws(() => preparar(origem, build, dir), /Destino/);
  fs.writeFileSync(path.join(build, "segredo.txt"), "nao-publicar");
  assert.throws(() => preparar(origem, build, destino), /lista pública/);
  fs.unlinkSync(path.join(build, "segredo.txt"));
  fs.writeFileSync(path.join(build, "config.mjs"), 'versao: "1.24.3"');
  assert.throws(() => preparar(origem, build, destino), /1.25.0/);
  fs.writeFileSync(
    path.join(build, "config.mjs"),
    fs
      .readFileSync("config.mjs", "utf8")
      .replace(/versao: "[0-9.]+"/, 'versao: "1.25.0"'),
  );
  fs.symlinkSync(path.join(build, "index.html"), path.join(build, "link"));
  assert.throws(() => preparar(origem, build, destino), /simbólico/);
});
test("restauração recusa arquivo alterado e traversal sem criar destino", (t) => {
  const { dir, origem, build, destino } = bases(t);
  preparar(origem, build, destino);
  const manifesto = path.join(destino, RECUPERACAO, "manifesto.json"),
    original = fs.readFileSync(manifesto);
  const m = JSON.parse(original);
  m.anteriores[0].arquivo = "../fora";
  fs.writeFileSync(manifesto, JSON.stringify(m));
  const retorno = path.join(dir, "retorno");
  assert.throws(
    () => restaurar(destino, retorno, "ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE"),
    /Caminho/,
  );
  assert.equal(fs.existsSync(retorno), false);
  fs.writeFileSync(manifesto, original);
  fs.writeFileSync(path.join(destino, "index.html"), "ALTERADO");
  assert.throws(
    () => restaurar(destino, retorno, "ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE"),
    /Integridade/,
  );
  assert.equal(fs.existsSync(retorno), false);
});

test("produção recusa renomear as chaves do histórico/rascunhos/fotos existentes", (t) => {
  const { origem, build, destino } = bases(t);
  const config = path.join(build, "config.mjs");
  fs.writeFileSync(
    config,
    fs
      .readFileSync(config, "utf8")
      .replace('"f5tec_os_history_v1"', '"f5tec_historia_nova"'),
  );
  assert.throws(
    () => preparar(origem, build, destino),
    /Contrato de armazenamento alterado/,
  );
  assert.equal(fs.existsSync(destino), false);
});

test("atualização recusa CSS alterado com a mesma URL de cache", (t) => {
  const { origem, build, destino } = bases(t);
  fs.writeFileSync(
    path.join(origem, "index.html"),
    '<link href="./dark-tech.css?v=6">',
  );
  fs.writeFileSync(
    path.join(build, "index.html"),
    '<link href="./dark-tech.css?v=6">',
  );
  fs.writeFileSync(path.join(origem, "dark-tech.css"), "ANTIGO");
  fs.writeFileSync(path.join(build, "dark-tech.css"), "NOVO");
  assert.throws(() => preparar(origem, build, destino), /URL de cache/);
  fs.writeFileSync(
    path.join(build, "index.html"),
    '<link href="./dark-tech.css?v=7">',
  );
  assert.equal(preparar(origem, build, destino).versao, "1.25.0");
});
