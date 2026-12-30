const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const { execFileSync } = require("node:child_process");
const { readPublicFile, generated } = require("../scripts/public-content.cjs");
const { renderLaboratorio } = require("../scripts/laboratorio.cjs");
const {
  fingerprint,
  bustLocalReferences,
} = require("../scripts/cache-bust.cjs");
const files = require("../scripts/public-files.cjs");

test("endereço legado não mantém outra aplicação nem cópias de assets", () => {
  assert.equal(fs.existsSync("dark-tech"), false);
  assert.deepEqual(
    files.filter((file) => file.startsWith("dark-tech/")),
    [...generated],
  );
  for (const file of generated) assert.equal(fs.existsSync(file), false);
  const lab = new JSDOM(readPublicFile("dark-tech/index.html"));
  assert.doesNotMatch(
    readPublicFile("dark-tech/index.html").toString(),
    /app-entry\.mjs/,
  );
  assert.match(
    readPublicFile("dark-tech/index.html").toString(),
    /endereco-principal\.mjs/,
  );
  try {
    assert.equal(
      lab.window.document.documentElement.dataset.ambiente,
      undefined,
    );
    assert.equal(
      lab.window.document.querySelector('script[src*="config.js"]'),
      null,
    );
    assert.equal(lab.window.document.querySelector("base"), null);
    for (const el of lab.window.document.querySelectorAll(
      'script[src],link[rel="stylesheet"],img[src]',
    )) {
      const url = el.getAttribute("src") || el.getAttribute("href");
      const asset = path.posix.normalize("dark-tech/" + url.split("?")[0]);
      assert.ok(files.includes(asset), asset);
      assert.ok(!asset.startsWith("dark-tech/"), asset);
      assert.ok(readPublicFile(asset).length > 0, asset);
    }
  } finally {
    lab.window.close();
  }
  assert.throws(() => readPublicFile("../config.js"), /fora da lista/);
});

test("mudança incompatível nos marcadores da fonte falha explicitamente na geração", () => {
  assert.throws(
    () => renderLaboratorio("dark-tech/index.html", "<html></html>"),
    /ausente ou duplicado/,
  );
  assert.throws(() => renderLaboratorio("outro.html", ""), /desconhecida/);
});

test("build publica as mesmas páginas geradas do servidor, sem cópias de assets ou ferramentas", () => {
  execFileSync(process.execPath, ["scripts/build.cjs"]);
  const originais = files.map((file) => [file, readPublicFile(file)]);
  // Mesma derivação do build.cjs: SHA do HEAD quando há repositório;
  // sem git, a impressão de conteúdo.
  let buildId = fingerprint(originais);
  try {
    const sha = execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
    }).trim();
    if (/^[a-f0-9]{40}$/.test(sha)) buildId = sha.slice(0, 20);
  } catch {
    /* sem git: mantém a impressão de conteúdo */
  }
  for (const [file, original] of originais) {
    const esperado = /\.(?:m?js|css|html)$/.test(file)
      ? Buffer.from(bustLocalReferences(original.toString("utf8"), buildId))
      : original;
    assert.ok(fs.readFileSync("dist/" + file).equals(esperado), file);
  }
  assert.deepEqual(fs.readdirSync("dist/dark-tech").sort(), [
    "index.html",
    "politica-privacidade.html",
  ]);
  for (const file of [
    "scripts/laboratorio.cjs",
    "tests/helpers/public.cjs",
    ".nvmrc",
    "package.json",
  ])
    assert.equal(fs.existsSync("dist/" + file), false);
});
