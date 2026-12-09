const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("./helpers/public.cjs");
const vm = require("node:vm");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const orig = require("../config.mjs").default;
const dark = require("../scripts/project-config.cjs").readLabConfig();
const files = require("../scripts/public-files.cjs");

test("Dark Tech: nomes de armazenamento e destino dos links separados da original", () => {
  assert.notEqual(dark.storageKey, orig.storageKey);
  assert.notEqual(dark.rascunhoKey, orig.rascunhoKey);
  assert.ok(dark.urlBaseOficial.endsWith("/dark-tech/"));
  assert.equal(dark.fotosRascunhoDB, "f5tec_darktech_fotos_rascunho_v1");
  assert.notEqual(dark.fotosRascunhoDB, orig.fotosRascunhoDB);
  for (const key of [
    "numeroWhatsapp",
    "pix",
    "senhaAbasHash",
    "taxaDiagnostico",
  ])
    assert.equal(dark[key], orig[key]);
});

test("Dark Tech: arquivos locais permitidos, scripts válidos e IDs/names funcionais preservados", () => {
  const original = new JSDOM(fs.readFileSync("index.html", "utf8"));
  const copy = new JSDOM(fs.readFileSync("dark-tech/index.html", "utf8"));
  try {
    for (const selector of ["[id]", "input[name]"]) {
      const attr = selector === "[id]" ? "id" : "name";
      const a = [...original.window.document.querySelectorAll(selector)]
        .map((el) => el.getAttribute(attr))
        .sort();
      const b = [...copy.window.document.querySelectorAll(selector)]
        .map((el) => el.getAttribute(attr))
        .sort();
      assert.deepEqual(b, a);
    }
    for (const file of files.filter((f) => f.startsWith("dark-tech/"))) {
      assert.ok(
        require("../scripts/public-content.cjs").readPublicFile(file).length >
          0,
        file,
      );
      if (file.endsWith(".js"))
        new vm.Script(fs.readFileSync(file, "utf8"), { filename: file });
    }
    for (const el of copy.window.document.querySelectorAll(
      'script[src], link[rel="stylesheet"], img[src]',
    )) {
      const rel = el.getAttribute("src") || el.getAttribute("href");
      assert.ok(rel.startsWith("../"));
      const file = path.posix.normalize("dark-tech/" + rel.split("?")[0]);
      assert.ok(files.includes(file), file);
    }
    assert.match(
      copy.window.document.querySelector(
        'meta[http-equiv="Content-Security-Policy"]',
      ).content,
      /script-src 'self'/,
    );
  } finally {
    original.window.close();
    copy.window.close();
  }
});
