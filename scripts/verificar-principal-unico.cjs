"use strict";
/* global window, document, location, indexedDB */
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  http = require("node:http"),
  assert = require("node:assert/strict");
const { chromium } = require("@playwright/test");
const { restaurar } = require("./publicacao-unica.cjs");
const { arquivos } = require("./publicacao-local.cjs");
const { fixture } = require("../tests/helpers/qaqc-fixture.cjs");
const raiz = path.resolve(process.argv[2] || "dist"),
  origem = process.argv[3] && path.resolve(process.argv[3]);
const mime = {
  ".html": "text/html",
  ".mjs": "text/javascript",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
};
const servidor = http.createServer((req, res) => {
  let f = path.resolve(
    raiz,
    "." + new URL(req.url, "http://teste.invalid").pathname,
  );
  if (f !== raiz && !f.startsWith(raiz + path.sep)) {
    res.writeHead(403);
    return res.end();
  }
  if (fs.existsSync(f) && fs.statSync(f).isDirectory())
    f = path.join(f, "index.html");
  if (!fs.existsSync(f)) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, {
    "Content-Type": mime[path.extname(f)] || "application/octet-stream",
  });
  res.end(fs.readFileSync(f));
});
const principal = "f5tec_os_history_v1",
  anterior = "f5tec_darktech_os_history_v1";
function ordem(numero, nome) {
  const o = fixture("Concluído");
  o.numero = numero;
  o.cliente.nome = nome;
  o.fotos = {};
  return o;
}
(async () => {
  if (origem) {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), "f5tec-retorno-unico-"));
    try {
      const retorno = path.join(temp, "retorno");
      restaurar(raiz, retorno, "ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE");
      for (const f of arquivos(origem))
        assert.deepEqual(
          fs.readFileSync(path.join(origem, f)),
          fs.readFileSync(path.join(retorno, f)),
          f,
        );
      console.log(
        "Artefato anterior, homologações e recuperação conferidos byte a byte: PASS.",
      );
    } finally {
      fs.rmSync(temp, { recursive: true, force: true });
    }
  }
  let browser;
  await new Promise((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const url = "http://127.0.0.1:" + servidor.address().port + "/";
  const erros = [],
    externos = [];
  async function abrir(context, endereco = url) {
    const page = await context.newPage();
    page.on("pageerror", (e) => erros.push(e.message));
    await page.route("https://**/*", (r) => {
      externos.push(r.request().url());
      return r.abort();
    });
    await page.goto(endereco);
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    assert.equal(await page.locator("#versaoSistema").textContent(), "1.26.0");
    assert.equal(
      await page.evaluate(
        () => "setHistorico" in window || "__f5guia" in window,
      ),
      false,
    );
    await page.evaluate(async () => {
      const { alternarModo } = await import(
        new URL("modules/aplicacao/acesso-navegacao.mjs?v=26", location.href)
          .href
      );
      alternarModo("historico", true);
    });
    await page.locator("#unificacaoLocal > summary").click();
    return page;
  }
  async function base(page, key) {
    return page.evaluate((k) => localStorage.getItem(k), key);
  }
  async function confirmar(page, nome) {
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: nome, exact: true })
      .click();
  }
  try {
    browser = await chromium.launch({
      executablePath:
        process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
      args: ["--no-sandbox"],
    });
    for (const conflito of [false, true]) {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        reducedMotion: "reduce",
      });
      try {
        const a = ordem("2026-9401", "Principal sintética"),
          b = ordem(conflito ? "2026-9401" : "2026-9402", "Anterior sintética");
        await context.addInitScript(
          ({ principal, anterior, a, b }) => {
            if (localStorage.getItem(principal) === null)
              localStorage.setItem(principal, JSON.stringify([a]));
            if (localStorage.getItem(anterior) === null)
              localStorage.setItem(anterior, JSON.stringify([b]));
            if (localStorage.getItem("f5tec_darktech_os_rascunho_v1") === null)
              localStorage.setItem(
                "f5tec_darktech_os_rascunho_v1",
                "RASCUNHO-ANTIGO-PRESERVADO",
              );
          },
          { principal, anterior, a, b },
        );
        const page = await abrir(
          context,
          url + "dark-tech/?origem=antiga#formOS",
        );
        assert.equal(page.url(), url + "?origem=antiga#formOS");
        assert.equal(await base(page, principal), JSON.stringify([a]));
        assert.equal(await base(page, anterior), JSON.stringify([b]));
        assert.equal(
          await page
            .locator(
              "[data-ambiente=laboratorio], .experiment-bar, .tech-isolation",
            )
            .count(),
          0,
        );
        await page.evaluate(
          () =>
            new Promise((resolve, reject) => {
              const r = indexedDB.open("f5tec_darktech_fotos_rascunho_v1", 1);
              r.onupgradeneeded = () =>
                r.result.createObjectStore("fotos", {
                  keyPath: ["chave", "id"],
                });
              r.onerror = () => reject(r.error);
              r.onsuccess = () => {
                const db = r.result,
                  tx = db.transaction("fotos", "readwrite");
                tx.objectStore("fotos").put({
                  chave: "rascunho-antigo",
                  id: "fotoEntrada1",
                  arquivo: new File(
                    ["foto-sintetica-preservada"],
                    "rascunho.png",
                    { type: "image/png" },
                  ),
                });
                tx.oncomplete = () => {
                  db.close();
                  resolve();
                };
                tx.onerror = () => {
                  db.close();
                  reject(tx.error);
                };
              };
            }),
        );
        await page.locator("#unificarConferir").click();
        await page.waitForFunction(() =>
          document
            .getElementById("unificarResumo")
            .textContent.includes("Base anterior: 1 OS"),
        );
        assert.equal(await page.locator("#unificarAplicar").isDisabled(), true);
        assert.match(
          await page.locator("#unificarAviso").textContent(),
          /rascunho antigo preservado/,
        );
        const backups = [];
        for (const id of ["Principal", "Anterior"]) {
          const download = page.waitForEvent("download");
          await page.locator("#unificarBackup" + id).click();
          backups.push(
            JSON.parse(fs.readFileSync(await (await download).path(), "utf8")),
          );
        }
        assert.equal(backups[0].payload.ordens[0].numero, a.numero);
        assert.equal(backups[1].payload.ordens[0].cliente.nome, b.cliente.nome);
        await page.locator("#unificarConfirmo").check();
        if (conflito) {
          assert.match(
            await page.locator("#unificarConflitos").textContent(),
            /OS: 2026-9401/,
          );
          assert.equal(
            await page.locator("#unificarAplicar").isDisabled(),
            true,
          );
          assert.equal(await base(page, principal), JSON.stringify([a]));
          assert.equal(await base(page, anterior), JSON.stringify([b]));
          console.log(
            "Conflito real na UI: integração bloqueada, ambos backups baixados, bases intactas: PASS.",
          );
        } else {
          await page.locator("#unificarAplicar").click();
          await confirmar(page, "Cancelar");
          assert.equal(await base(page, principal), JSON.stringify([a]));
          await page.locator("#unificarAplicar").click();
          await confirmar(page, "Integrar no principal");
          await page.waitForFunction(() =>
            document
              .getElementById("unificarAviso")
              .textContent.includes("Dados salvos integrados"),
          );
          assert.equal(JSON.parse(await base(page, principal)).length, 2);
          assert.equal(await base(page, anterior), JSON.stringify([b]));
          assert.equal(
            await base(page, "f5tec_darktech_os_rascunho_v1"),
            "RASCUNHO-ANTIGO-PRESERVADO",
          );
          await page.locator("#unificarRecarregar").click();
          await page.waitForFunction(
            () =>
              window.F5TECBoot && !document.getElementById("bootScreen").open,
          );
          assert.equal(JSON.parse(await base(page, principal)).length, 2);
          console.log(
            "Redirecionamento, prévia, backups, cancelamento, integração e recarga no único principal: PASS.",
          );
        }
        const fotoAntiga = await page.evaluate(
          () =>
            new Promise((resolve, reject) => {
              const r = indexedDB.open("f5tec_darktech_fotos_rascunho_v1", 1);
              r.onerror = () => reject(r.error);
              r.onsuccess = () => {
                const db = r.result,
                  tx = db.transaction("fotos", "readonly"),
                  pedido = tx.objectStore("fotos").getAll();
                pedido.onsuccess = async () => {
                  const registros = pedido.result;
                  resolve([
                    registros.length,
                    await registros[0].arquivo.text(),
                  ]);
                };
                tx.oncomplete = () => db.close();
                tx.onerror = () => {
                  db.close();
                  reject(tx.error);
                };
              };
            }),
        );
        assert.deepEqual(fotoAntiga, [1, "foto-sintetica-preservada"]);
      } finally {
        await context.close();
      }
    }
    assert.deepEqual(erros, []);
    assert.deepEqual(externos, []);
    console.log(
      "1.26.0: um único principal; sem instrumentação, erros JS ou serviços externos: PASS.",
    );
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => servidor.close(resolve));
  }
})().catch((e) => {
  console.error(e);
  servidor.close();
  process.exitCode = 1;
});
