const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("./helpers/public.cjs");
const cfg = require("../config.mjs").default;
const copy = require("../scripts/project-config.cjs").readLabConfig();

test("promoção mantém namespaces, banco e destino dos links reais na principal", () => {
  assert.equal(cfg.storageKey, "f5tec_os_history_v1");
  assert.equal(cfg.rascunhoKey, "f5tec_os_rascunho_v1");
  assert.notEqual(cfg.storageKey, copy.storageKey);
  assert.notEqual(cfg.rascunhoKey, copy.rascunhoKey);
  assert.equal(
    cfg.urlBaseOficial,
    "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/",
  );
  assert.equal(cfg.fotosRascunhoDB, "f5tec_fotos_rascunho_v1");
  const html = fs.readFileSync("index.html", "utf8");
  assert.match(html, /type="module" src="\.\/app-entry.mjs\?v=/);
  assert.match(html, /href="\.\/dark-tech.css\?v=/);
  assert.doesNotMatch(
    html,
    /class="experiment-bar"|class="tech-isolation"|AMBIENTE EXPERIMENTAL|noindex/,
  );
});

test("tema e guia homologados são os mesmos na principal e no laboratório", () => {
  const lab = fs.readFileSync("dark-tech/index.html", "utf8");
  for (const file of ["app-entry.mjs", "dark-tech.css"])
    assert.ok(lab.includes("../" + file + "?"), file);
  const files = require("../scripts/public-files.cjs");
  assert.equal(new Set(files).size, files.length);
  for (const file of files)
    assert.ok(
      require("../scripts/public-content.cjs").readPublicFile(file).length > 0,
      file,
    );
});
