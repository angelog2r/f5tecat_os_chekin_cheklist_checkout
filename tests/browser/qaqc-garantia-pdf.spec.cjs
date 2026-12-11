const { test, expect } = require("@playwright/test");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
async function abrir(page, ambiente) {
  await page.route("https://**/*", (route) => route.abort());
  await page.goto(ambiente);
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
}
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`QA F01/F02/F04: PDF real A4/58mm, validação e garantia imutável em ${ambiente}`, async ({
    page,
  }) => {
    await abrir(page, ambiente);
    await page.evaluate((os) => {
      setHistorico([os]);
      alternarModo("historico", true);
    }, fixture("Concluído"));
    const antes = await page.evaluate(() => JSON.stringify(getHistorico()));
    await page.locator(".btn-os-pdf").click();
    await page.locator("#editTelefone").fill("123");
    await page.locator("#btnSalvarPDF").click();
    await expect(page.locator("#dialogoMensagem")).toContainText(
      "Confira nome, CPF e telefones",
    );
    expect(await page.evaluate(() => JSON.stringify(getHistorico()))).toBe(
      antes,
    );
    await page.locator("#dialogoBotoes button[value=ok]").click();
    await page.locator("#editTelefone").fill("(51) 99999-0000");
    await page.locator("#pdfIncluirFotosCheckin").uncheck();
    await page.locator("#pdfIncluirFotosCheckout").uncheck();
    for (const formato of ["a4", "58mm"]) {
      if (formato === "58mm") await page.locator(".btn-os-pdf").click();
      await page
        .locator(`input[name="formatoPDF"][value="${formato}"]`)
        .check();
      const download = page.waitForEvent("download");
      await page.locator("#btnSalvarPDF").click();
      const arquivo = await download;
      expect(arquivo.suggestedFilename()).toMatch(/\.pdf$/);
      expect(await arquivo.failure()).toBeNull();
      await expect(page.locator("#dialogoEditarPDF")).not.toBeVisible();
      expect(await page.evaluate(() => JSON.stringify(getHistorico()))).toBe(
        antes,
      );
    }
    const garantiaAntes = await page.evaluate(() =>
      calcularDataGarantia(getHistorico()[0]).toISOString(),
    );
    await page.locator(".status-select").selectOption("Entregue");
    expect(await page.evaluate(() => getHistorico()[0].encerradoEm)).toBe(
      "2026-11-03T10:00:00Z",
    );
    await page.reload();
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    expect(
      await page.evaluate(() =>
        calcularDataGarantia(getHistorico()[0]).toISOString(),
      ),
    ).toBe(garantiaAntes);
    expect(await page.evaluate(() => getHistorico()[0].status)).toBe(
      "Entregue",
    );
  });
  test(`QA F03: transição negada restaura status visual antes de fechar alerta em ${ambiente}`, async ({
    page,
  }) => {
    await abrir(page, ambiente);
    await page.evaluate(() => {
      setHistorico([
        {
          numero: "2026-0001",
          status: "Em Diagnóstico",
          criadoEm: "2026-11-01T10:00:00Z",
        },
      ]);
      alternarModo("historico", true);
    });
    await page.locator(".status-select").selectOption("Concluído");
    await expect(page.locator("#dialogoMensagem")).toContainText("pendente");
    await expect(page.locator(".status-select")).toHaveValue("Em Diagnóstico");
    expect(await page.evaluate(() => getHistorico()[0].status)).toBe(
      "Em Diagnóstico",
    );
    await page.locator("#dialogoBotoes button[value=ok]").click();
    await expect(page.locator(".status-select")).toHaveValue("Em Diagnóstico");
  });
}
