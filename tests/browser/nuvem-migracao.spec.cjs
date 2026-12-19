const { abrirNuvemLegadaSimulada } = require("../helpers/area-tecnica.cjs");
const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const { criarBancoNuvem } = require("../helpers/nuvem-banco.cjs");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
const chave = "sb_publishable_chave_ficticia_para_testes";
async function rede(context, banco) {
  await context.route("https://**/*", async (route) => {
    const req = route.request(),
      u = new URL(req.url());
    if (u.origin !== banco.api.projeto) return route.abort();
    const body = req.postDataJSON();
    if (u.pathname === "/auth/v1/token")
      return route.fulfill({
        json: {
          access_token: "acesso-ficticio-QA",
          refresh_token: "refresh-ficticio-QA",
          user: { id: banco.usuario, email: "qa@example.invalid" },
        },
      });
    if (u.pathname === "/auth/v1/logout") return route.fulfill({ status: 204 });
    if (!u.pathname.startsWith("/rest/v1/rpc/")) return route.abort();
    try {
      const r = await banco.api.rpc(u.pathname.split("/").at(-1), body);
      return route.fulfill({ json: r });
    } catch (e) {
      return route.fulfill({
        status: 400,
        json: { code: e.code || "400", message: e.message },
      });
    }
  });
}
async function abrir(page, ambiente) {
  await page.goto(ambiente);
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await abrirNuvemLegadaSimulada(page);
}
async function storageKeyAtual(page) {
  return page.evaluate(async () => {
    const prefixo =
      document.documentElement.dataset.ambiente === "laboratorio"
        ? "../"
        : "./";
    const { CFG } = await import(
      new URL(
        prefixo + "modules/aplicacao/contexto.mjs?v=26&instrumentado=1",
        location.href,
      ).href
    );
    return CFG.storageKey;
  });
}
async function login(page) {
  await page
    .locator("#nuvemConfiguracaoConexao")
    .evaluate((e) => (e.open = true));
  await page.locator("#nuvemChave").fill(chave);
  await page
    .locator("#nuvemURL")
    .fill("https://abcdefghijklmnopqrst.supabase.co");
  await page.locator("#nuvemEmail").fill("qa@example.invalid");
  await page.locator("#nuvemSenha").fill("SENHA-FICTICIA-QA");
  await page.locator("#nuvemEntrar").click();
  await expect(page.locator("#nuvemAviso")).toContainText(
    /Login feito|acesso à empresa foi confirmado/,
  );
}
async function ativar(page) {
  await page.locator("#nuvemAtivar").click();
  await page.locator('#dialogoBotoes button[value="ok"]').click();
  await page.waitForFunction(
    () =>
      window.F5TECBoot &&
      !document.getElementById("bootScreen").open &&
      document
        .getElementById("nuvemContexto")
        .textContent.includes("Cache isolado"),
  );
  await abrirNuvemLegadaSimulada(page);
  await login(page);
}

for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Migração legada simulada (fora do escopo local): backup com fotos, origem intacta, cache separado, envio explícito e retorno em ${ambiente}`, async ({
    browser,
  }) => {
    test.setTimeout(180000);
    const storageKey = ambiente.includes("dark-tech")
      ? "f5tec_darktech_os_history_v1"
      : "f5tec_os_history_v1";
    const banco = await criarBancoNuvem(),
      context = await browser.newContext();
    try {
      await rede(context, banco);
      const page = await context.newPage();
      await abrir(page, ambiente);
      const os = fixture("Em Diagnóstico");
      os.numero = "2026-8801";
      const imagem =
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==";
      os.fotos.checkout = [imagem];
      os.fotos.checkin = [imagem];
      await page.evaluate((os) => setHistorico([os]), os);
      const origem = await page.evaluate(
        (key) => ({
          key,
          raw: localStorage.getItem(key),
        }),
        storageKey,
      );
      await login(page);
      await ativar(page);
      const cache = await storageKeyAtual(page);
      expect(cache).not.toBe(origem.key);
      const antes = page.waitForEvent("download");
      await page.locator("#nuvemMigrar").click();
      await page.locator('#dialogoBotoes button[value="ok"]').click();
      const download = await antes;
      expect(download.suggestedFilename()).toBe(
        "f5tec_antes_migracao_nuvem.json",
      );
      const backup = JSON.parse(
        await fs.readFile(await download.path(), "utf8"),
      );
      expect(backup.payload.ordens[0].fotos.checkin).toEqual([imagem]);
      await expect(page.locator("#nuvemAviso")).toContainText(
        "sem apagar a origem",
      );
      expect(
        await page.evaluate((key) => localStorage.getItem(key), origem.key),
      ).toBe(origem.raw);
      expect(
        (await banco.api.rpc("f5_ler_ordens", { p_empresa: banco.empresa }))
          .length,
      ).toBe(0);
      await page.locator("#nuvemRecarregar").click();
      await page.waitForFunction(
        () => window.F5TECBoot && !document.getElementById("bootScreen").open,
      );
      await abrirNuvemLegadaSimulada(page);
      await login(page);
      expect(
        await page.evaluate(() => getHistorico()[0].fotos.checkout),
      ).toEqual([imagem]);
      await page.locator("#nuvemMigrar").click();
      await expect(page.locator("#nuvemAviso")).toContainText(
        "já contém dados",
      );
      await page.locator("#nuvemSincronizar").click();
      await expect(page.locator("#nuvemAviso")).toContainText(
        "1 OS conferidas",
      );
      expect(
        (await banco.api.rpc("f5_ler_ordens", { p_empresa: banco.empresa }))[0]
          .dados.fotos.checkin,
      ).toEqual([imagem]);
      await page.locator("#nuvemVoltarLocal").click();
      await page.locator('#dialogoBotoes button[value="ok"]').click();
      await expect.poll(() => storageKeyAtual(page)).toBe(origem.key);
      await page.waitForFunction(
        (key) =>
          window.F5TECBoot &&
          !document.getElementById("bootScreen").open &&
          localStorage.getItem(key) !== null,
        origem.key,
      );
      expect(
        await page.evaluate((key) => localStorage.getItem(key), origem.key),
      ).toBe(origem.raw);
      expect(
        await page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key))[0].numero,
          cache,
        ),
      ).toBe("2026-8801");
    } finally {
      await context.close();
      await banco.db.close();
    }
  });
}
