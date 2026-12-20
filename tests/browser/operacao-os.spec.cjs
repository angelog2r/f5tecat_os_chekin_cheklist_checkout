const { test, expect } = require("@playwright/test");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
const fs = require("node:fs");
async function abrir(page, ambiente) {
  await page.route("https://**/*", (route) => route.abort());
  await page.goto(ambiente);
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
}
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Operação: prazo, parada, retomada e backup real em ${ambiente}`, async ({
    page,
    browser,
  }) => {
    await abrir(page, ambiente);
    const os = fixture("Em Diagnóstico");
    await page.evaluate((os) => {
      setHistorico([os]);
      alternarModo("historico", true);
    }, os);
    const card = page.locator(".os-card");
    await expect(card.locator(".operacao-resumo")).toContainText(
      "Etapa: Em análise",
    );
    await card.locator(".os-operacao > details > summary").click();
    await card.locator('input[placeholder="DD/MM/AAAA"]').fill("01/01/2020");
    await card.locator(".btn-operacao-prazo").click();
    await expect(card.locator(".operacao-resumo")).toContainText("Atrasada");
    await card.locator(".os-operacao > details > summary").click();
    await card.locator(".btn-operacao-parar").click();
    await expect(page.locator("#dialogoMensagem")).toContainText(
      "Informe o motivo",
    );
    await page.locator('#dialogoBotoes button[value="ok"]').click();
    await card.locator("textarea").fill("Aguardando autorização QA");
    await card.locator(".btn-operacao-parar").click();
    await expect(card.locator(".operacao-resumo")).toContainText(
      "Parada há 0 dia(s)",
    );
    await expect(card.locator(".status-select")).toHaveValue("Em Diagnóstico");
    expect(
      await page.evaluate(() => getHistorico()[0].checkout.financeiroAprovado),
    ).toBe(true);
    await page.reload();
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    await page.evaluate(() => alternarModo("historico", true));
    await expect(card.locator(".operacao-resumo")).toContainText("Atrasada");
    await card.locator(".os-operacao > details > summary").click();
    await expect(card.locator(".operacao-parada")).toContainText(
      "Aguardando autorização QA",
    );
    await card.locator(".btn-operacao-retomar").click();
    await expect(card.locator(".operacao-resumo")).not.toContainText(
      "Parada há",
    );
    await card.locator(".status-select").selectOption("Aguardando Peça");
    await expect(card.locator(".operacao-resumo")).toContainText(
      "Etapa: Aguardando peça",
    );
    await card.locator(".os-operacao > details > summary").click();
    await expect(card.locator(".operacao-eventos")).toContainText(
      "Aguardando peça",
    );
    await expect(card.locator(".operacao-eventos")).toContainText("Retomada");
    const original = await page.evaluate(() => JSON.stringify(getHistorico()));
    const download = page.waitForEvent("download");
    await page.locator("#btnBackupHistorico").click();
    const arquivo = await (await download).path();
    expect(
      JSON.parse(fs.readFileSync(arquivo, "utf8"))[0].operacao.paradas,
    ).toHaveLength(1);
    const contexto = await browser.newContext();
    try {
      const outro = await contexto.newPage();
      await abrir(outro, ambiente);
      await outro.evaluate(() => alternarModo("historico", true));
      await outro.locator("#inputImportar").setInputFiles(arquivo);
      await outro.locator('#dialogoBotoes button[value="ok"]').click();
      await expect(outro.locator("#dialogoMensagem")).toContainText(
        "importadas com sucesso",
      );
      await outro.locator('#dialogoBotoes button[value="ok"]').click();
      expect(await outro.evaluate(() => JSON.stringify(getHistorico()))).toBe(
        original,
      );
      await expect(outro.locator(".operacao-resumo")).toContainText(
        "Aguardando peça",
      );
      expect(
        await outro.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    } finally {
      await contexto.close();
    }
  });

  test(`Operação: pré-check-in e guardas de aprovação/encerramento preservados em ${ambiente}`, async ({
    page,
  }) => {
    await abrir(page, ambiente);
    const os = fixture("Pré-Check-in Recebido");
    os.workflow.aparelhoRecebido = false;
    os.checkout.financeiroAprovado = false;
    await page.evaluate((os) => {
      setHistorico([os]);
      alternarModo("historico", true);
    }, os);
    const card = page.locator(".os-card");
    await expect(card.locator(".operacao-resumo")).toContainText(
      "Pré-check-in",
    );
    await card.locator(".os-operacao > details > summary").click();
    await card.locator("textarea").fill("Aguardando coleta QA");
    await card.locator(".btn-operacao-parar").click();
    expect(
      await page.evaluate(() => getHistorico()[0].workflow.aparelhoRecebido),
    ).toBe(false);
    await card.locator(".status-select").selectOption("Em Manutenção");
    await expect(page.locator("#dialogoMensagem")).toContainText("aprovação");
    await expect(card.locator(".status-select")).toHaveValue(
      "Pré-Check-in Recebido",
    );
    await page.locator('#dialogoBotoes button[value="ok"]').click();
    const concluida = fixture("Em Diagnóstico");
    await page.evaluate((os) => {
      setHistorico([os]);
      renderizarHistorico();
    }, concluida);
    await card.locator(".os-operacao > details > summary").click();
    await card.locator("textarea").fill("QA parada encerrada");
    await card.locator(".btn-operacao-parar").click();
    await card.locator(".status-select").selectOption("Concluído");
    await expect(card.locator(".operacao-resumo")).toContainText(
      "OS encerrada",
    );
    await card.locator(".os-operacao > details > summary").click();
    await expect(card.locator(".operacao-eventos")).toContainText(
      "Encerramento da OS",
    );
    await expect(card.locator(".btn-operacao-prazo")).toBeDisabled();
    const garantia = await page.evaluate(() =>
      calcularDataGarantia(getHistorico()[0]).toISOString(),
    );
    await card.locator(".status-select").selectOption("Entregue");
    await expect(card.locator(".operacao-resumo")).toContainText(
      "Etapa: Entregue",
    );
    expect(
      await page.evaluate(() =>
        calcularDataGarantia(getHistorico()[0]).toISOString(),
      ),
    ).toBe(garantia);
  });
}
