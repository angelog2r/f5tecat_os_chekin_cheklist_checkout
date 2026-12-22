const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { readPublicFile } = require("../scripts/public-content.cjs");
const publicos = require("../scripts/public-files.cjs");
const { entrada } = require("./helpers/instrumentacao.cjs");

test("grafo completo ES importa sem DOM, armazenamento, rede ou instalação de globais", async () => {
  assert.equal(typeof window, "undefined");
  const antes = Object.getOwnPropertyNames(globalThis).sort();
  const app = await import("../modules/aplicacao.mjs");
  assert.equal(typeof app.iniciarAplicacao, "function");
  assert.deepEqual(Object.getOwnPropertyNames(globalThis).sort(), antes);
  const { configuracao, sessaoDocumento, fotosRascunho } =
    await import("../modules/ambiente.mjs?v=26");
  assert.equal(configuracao, undefined);
  assert.equal(sessaoDocumento, undefined);
  assert.equal(fotosRascunho, undefined);
});

test("produção publica imports diretos, sem núcleo clássico, ponte ou instrumentação dos testes", () => {
  for (const legado of [
    "script.js",
    "config.js",
    "utils.js",
    "modules/compatibilidade.mjs",
    "test-entry.mjs",
  ]) {
    assert.equal(publicos.includes(legado), false, legado);
    assert.throws(() => readPublicFile(legado), /fora da lista/);
  }
  for (const file of publicos.filter((f) => f.endsWith(".mjs"))) {
    const source = readPublicFile(file).toString();
    assert.doesNotMatch(
      source,
      /F5TECModulos|F5TECFotosRascunho|F5TECFluxo|F5TEC_CONFIG|F5TECUtils|__substituirTeste|instrumentado=1/,
      file,
    );
    assert.doesNotMatch(source, /\beval\s*\(|new Function\s*\(/, file);
  }
  for (const file of ["index.html", "dark-tech/index.html"]) {
    const html = readPublicFile(file).toString();
    assert.equal((html.match(/type="module"/g) || []).length, 1);
    assert.doesNotMatch(html, /(?:config|utils|script)\.js|test-entry\.mjs/);
  }
});

test("entrada de navegador para testes renderiza Termos canônicos como app-entry", () => {
  const source = entrada({ navegador: true });
  assert.match(source, /renderizarTermosCanonicos\(window\.document\)/);
  assert.match(source, /modules\/termos-canonicos\.mjs\?v=2/);
});

test("configuração ES é pura, explícita e mantém destinos/namespaces em subdiretório", () => {
  const { criarConfiguracao, default: prod } = require("../config.mjs");
  const lab = criarConfiguracao(true, "https://preview.example/projeto/");
  assert.ok(Object.isFrozen(prod));
  assert.ok(Object.isFrozen(lab));
  assert.equal(
    prod.urlBaseOficial,
    "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/",
  );
  assert.equal(
    lab.urlBaseOficial,
    "https://preview.example/projeto/dark-tech/",
  );
  for (const chave of ["storageKey", "rascunhoKey", "fotosRascunhoDB"])
    assert.notEqual(prod[chave], lab[chave]);
  assert.equal(prod.numeroWhatsapp, lab.numeroWhatsapp);
  assert.equal(prod.senhaAbasHash, lab.senhaAbasHash);
});

test("todos os módulos da aplicação estão na allowlist única e nenhum teste é publicável", () => {
  for (const f of fs.readdirSync("modules/aplicacao")) {
    assert.ok(publicos.includes(path.posix.join("modules/aplicacao", f)), f);
  }
  assert.equal(
    publicos.some((f) => /^(tests|node_modules)\//.test(f)),
    false,
  );
  assert.equal(publicos.includes("modules/aplicacao.mjs"), true);
});
