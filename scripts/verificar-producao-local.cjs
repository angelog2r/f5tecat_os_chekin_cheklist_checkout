"use strict";
/* global window, document, location */
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const http = require("node:http");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { chromium } = require("@playwright/test");
const {
  arquivos,
  restaurar,
  RECUPERACAO,
  VERSAO,
} = require("./publicacao-local.cjs");
const { fixture } = require("../tests/helpers/qaqc-fixture.cjs");
const raiz = path.resolve(process.argv[2] || "dist"),
  origem = process.argv[3] && path.resolve(process.argv[3]);
const mime = {
  ".html": "text/html",
  ".mjs": "text/javascript",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".json": "application/json",
};
const server = http.createServer((req, res) => {
  const file = path.resolve(
    raiz,
    "." + decodeURIComponent(new URL(req.url, "http://teste.invalid").pathname),
  );
  if (!file.startsWith(raiz + path.sep) && file !== raiz) {
    res.writeHead(403);
    return res.end();
  }
  const f =
    fs.existsSync(file) && fs.statSync(file).isDirectory()
      ? path.join(file, "index.html")
      : file;
  if (!fs.existsSync(f)) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, {
    "Content-Type": mime[path.extname(f)] || "application/octet-stream",
  });
  res.end(fs.readFileSync(f));
});
(async () => {
  assert.ok(
    origem,
    "Informe o artefato anterior para conferir o retorno real.",
  );
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "f5tec-retorno-ci-"));
  try {
    const retorno = path.join(tmp, "retorno");
    restaurar(raiz, retorno, "ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE");
    for (const f of arquivos(origem))
      assert.deepEqual(
        fs.readFileSync(path.join(origem, f)),
        fs.readFileSync(path.join(retorno, f)),
        "Retorno divergente: " + f,
      );
    const m = JSON.parse(
      fs.readFileSync(path.join(raiz, RECUPERACAO, "manifesto.json"), "utf8"),
    );
    for (const r of m.atuais)
      assert.equal(
        crypto
          .createHash("sha256")
          .update(fs.readFileSync(path.join(raiz, r.arquivo)))
          .digest("hex"),
        r.sha256,
      );
    console.log(
      "Recuperação real dos arquivos antigos e preservação das homologações: PASS.",
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  let browser;
  try {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    browser = await chromium.launch({
      executablePath:
        process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
      args: ["--no-sandbox"],
    });
    for (const dark of [false, true]) {
      const context = await browser.newContext({
          viewport: { width: 390, height: 844 },
        }),
        page = await context.newPage();
      const externos = [],
        erros = [];
      page.on("pageerror", (e) => erros.push(e.message));
      await page.route("https://**/*", (r) => {
        externos.push(r.request().url());
        return r.abort();
      });
      const key = dark ? "f5tec_darktech_os_history_v1" : "f5tec_os_history_v1",
        ordem = fixture("Concluído");
      ordem.cliente.nome = "Legado sintético na atualização de produção";
      const foto =
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==";
      ordem.fotos.checkin = [foto];
      ordem.fotos.checkout = [foto];
      await page.addInitScript(
        ({ key, ordem }) => {
          if (localStorage.getItem(key) === null)
            localStorage.setItem(key, JSON.stringify([ordem]));
        },
        { key, ordem },
      );
      await page.goto(
        `http://127.0.0.1:${server.address().port}/` +
          (dark ? "dark-tech/" : ""),
      );
      await page.waitForFunction(
        () => window.F5TECBoot && !document.getElementById("bootScreen").open,
      );
      assert.equal(
        await page.locator("#versaoSistema").textContent(),
        VERSAO + (dark ? " · Dark Tech" : ""),
      );
      assert.equal(await page.locator(".homologacao-aviso").count(), 0);
      assert.equal(
        await page.locator("#nuvemLocal > summary").isVisible(),
        false,
      );
      assert.equal(
        await page.locator("#clientesLocal > summary").isVisible(),
        false,
      );
      assert.equal(
        await page.evaluate((key) => localStorage.getItem(key), key),
        JSON.stringify([ordem]),
      );
      await page.evaluate(async () => {
        const base =
          document.documentElement.dataset.ambiente === "laboratorio"
            ? "../"
            : "./";
        const { alternarModo } = await import(
          new URL(
            base + "modules/aplicacao/acesso-navegacao.mjs?v=15",
            location.href,
          ).href
        );
        alternarModo("historico", true);
      });
      assert.ok(
        (await page.locator(".os-card").textContent()).includes(
          ordem.cliente.nome,
        ),
      );
      await page.locator("#backupCompletoLocal > summary").click();
      const download = page.waitForEvent("download");
      await page.locator("#backupCompletoExportar").click();
      const arquivo = await download,
        backup = JSON.parse(fs.readFileSync(await arquivo.path(), "utf8"));
      assert.equal(backup.payload.ordens[0].numero, ordem.numero);
      assert.deepEqual(backup.payload.ordens[0].fotos.checkout, [foto]);
      assert.equal(
        await page.evaluate((key) => localStorage.getItem(key), key),
        JSON.stringify([ordem]),
      );
      assert.deepEqual(externos, []);
      assert.deepEqual(erros, []);
      console.log(
        JSON.stringify({
          ambiente: dark ? "Dark Tech" : "principal",
          versao: VERSAO,
          legadoPreservado: true,
          backupReal: true,
          servicosExternos: 0,
        }),
      );
      await context.close();
    }
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
