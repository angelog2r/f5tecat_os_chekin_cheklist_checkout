"use strict";
/* global window, document, indexedDB, innerWidth */
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const assert = require("node:assert/strict");
const { chromium } = require("@playwright/test");
const raiz = path.resolve(process.argv[2] || "dist");
const base = "/f5tecat_os_chekin_cheklist_checkout/";
const versao = process.argv[3] || "1.20.0";
if (!["1.20.0", "1.24.0", "1.24.1", "1.24.2", "1.24.3"].includes(versao))
  throw new Error("Versão de homologação não autorizada no smoke.");
const mime = {
  ".html": "text/html",
  ".mjs": "text/javascript",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};
const servidor = http.createServer((req, res) => {
  let file = decodeURIComponent(new URL(req.url, "http://local").pathname);
  if (!file.startsWith(base)) {
    res.writeHead(404);
    return res.end();
  }
  file = path.resolve(raiz, file.slice(base.length) || "index.html");
  if (!file.startsWith(raiz + path.sep)) {
    res.writeHead(403);
    return res.end();
  }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory())
    file = path.join(file, "index.html");
  if (!fs.existsSync(file)) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, {
    "Content-Type": mime[path.extname(file)] || "application/octet-stream",
  });
  res.end(fs.readFileSync(file));
});
(async () => {
  let browser;
  try {
    await new Promise((resolve) => servidor.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch({
      executablePath:
        process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
      args: ["--no-sandbox"],
    });
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
    });
    const erros = [];
    page.on("pageerror", (e) => erros.push(e.message));
    await page.route("https://**/*", (r) => r.abort());
    const url = `http://127.0.0.1:${servidor.address().port}${base}`;
    await page.goto(url);
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    assert.equal(await page.locator(".homologacao-aviso").count(), 0);
    await page.evaluate(() =>
      localStorage.setItem("f5tec_os_history_v1", "sentinela-producao"),
    );
    for (const ambiente of ["", "dark-tech/"]) {
      await page.goto(url + "homologacao/" + versao + "/" + ambiente);
      await page.waitForFunction(
        () => window.F5TECBoot && !document.getElementById("bootScreen").open,
      );
      assert.equal(await page.locator(".homologacao-aviso").count(), 1);
      assert.equal(await page.locator("#painelHistorico").count(), 1);
      if (versao === "1.24.3") {
        for (const id of ["nuvemLocal", "clientesLocal"]) {
          assert.equal(
            await page.locator("footer #acessoTecnico > #" + id).count(),
            1,
          );
          assert.equal(
            await page.locator("#" + id + " > summary").isVisible(),
            false,
          );
        }
        assert.equal(await page.locator("#cliente").isVisible(), true);
        await page.locator("#acessoTecnico > summary").click();
        assert.equal(
          await page.locator("#nuvemLocal > summary").isVisible(),
          true,
        );
        assert.equal(
          await page.locator("#clientesLocal > summary").isVisible(),
          true,
        );
        await page.locator("#acessoTecnico > summary").click();
      }
      const resultado = await page.evaluate(async (dark) => {
        const relativo = dark ? "../" : "./";
        const { criarConfiguracao } = await import(relativo + "config.mjs");
        const cfg = criarConfiguracao(dark);
        const { criarRepositorioFotos } = await import(
          relativo + "modules/rascunho-fotos.mjs"
        );
        const repo = criarRepositorioFotos({
          obterIndexedDB: () => indexedDB,
          obterBanco: () => cfg.fotosRascunhoDB,
        });
        await repo.salvar(
          "smoke-homologacao",
          "foto",
          new Blob(["teste ficticio"], { type: "text/plain" }),
        );
        const fotosLidas = await repo.ler("smoke-homologacao");
        await repo.excluir("smoke-homologacao");
        return {
          fotosGravadasELidas: fotosLidas.length,
          producao: localStorage.getItem("f5tec_os_history_v1"),
          storage: cfg.storageKey,
          testeVazio: localStorage.getItem(cfg.storageKey) === null,
          fotos: Object.keys(repo),
          banco: cfg.fotosRascunhoDB,
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      }, Boolean(ambiente));
      assert.equal(resultado.fotosGravadasELidas, 1);
      assert.equal(resultado.producao, "sentinela-producao");
      assert.equal(resultado.testeVazio, true);
      assert.match(resultado.storage, /^f5tec_homologacao_/);
      assert.match(resultado.banco, /^f5tec_homologacao_/);
      assert.equal(resultado.overflow, false);
      console.log(
        JSON.stringify({ ambiente: ambiente || "principal", ...resultado }),
      );
    }
    assert.deepEqual(erros, []);
    console.log(
      "Smoke nativo da publicação combinada aprovado; produção preservada e armazenamento de homologação separado (não é barreira de segurança de origem).",
    );
  } finally {
    if (browser) await browser.close();
    servidor.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
