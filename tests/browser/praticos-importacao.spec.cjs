const { test, expect } = require("@playwright/test");
const { abrirFerramentaInterna } = require("../helpers/area-tecnica.cjs");

for (const ambiente of ["./", "./dark-tech/"]) {
  test(`PraticOS: prévia, backup completo obrigatório, duplicatas e relatório local em ${ambiente}`, async ({
    page,
  }) => {
    await page.route("https://**/*", (route) => route.abort());
    await page.goto(ambiente);
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    await page.evaluate(() => alternarModo("historico", true));
    await abrirFerramentaInterna(page, "praticosImportacao");
    await page.locator("#praticosArquivo").setInputFiles({
      name: "praticos.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "OS,Cliente,Modelo,Defeito,Valor,Status,Etapa,Data,Coluna extra\n2024-0001,Cliente QA,Modelo QA,Não liga,125.50,Em reparo,Bancada,12/03/2024,conferir\n2024-0001,Duplicada,Modelo QA,Tela,90.00,Aberta,Entrada,13/03/2024,extra",
      ),
    });
    for (const [campo, indice] of [
      ["numero", "0"],
      ["cliente", "1"],
      ["modelo", "2"],
      ["defeito", "3"],
      ["valor", "4"],
      ["status", "5"],
      ["etapa", "6"],
      ["criadoEm", "7"],
    ])
      await page.locator(`#praticosColuna_${campo}`).selectOption(indice);
    await page.locator("#praticosPrever").click();
    await expect(page.locator("#praticosPrevia")).toContainText("Cliente QA");
    await expect(page.locator("#praticosPrevia")).toContainText("Coluna extra");
    await expect(page.locator("#praticosPrevia")).toContainText(
      "número original duplicado no próprio arquivo",
    );
    await expect(page.locator("#praticosAplicar")).toBeDisabled();
    expect(
      await page.evaluate(() =>
        JSON.parse(localStorage.getItem(CFG.storageKey) || "[]"),
      ),
    ).toHaveLength(0);
    const downloadPromise = page.waitForEvent("download");
    await page.locator("#praticosBackup").click();
    const backup = await downloadPromise;
    expect(backup.suggestedFilename()).toContain(
      "f5tec_completo_antes_importacao_praticos_",
    );
    await expect(page.locator("#praticosConfirmacaoBackup")).toBeEnabled();
    await page.locator("#praticosConfirmacaoBackup").check();
    await page.evaluate(() => {
      window.__osSalvasNaFila = [];
      document.addEventListener("f5tec:os-salva", (evento) =>
        window.__osSalvasNaFila.push(evento.detail),
      );
    });
    await expect(page.locator("#praticosAplicar")).toBeEnabled();
    await page.locator("#praticosAplicar").click();
    await page.locator('#dialogoBotoes button[value="ok"]').click();
    await expect(page.locator("#praticosRelatorio")).toContainText(
      "1 OS importadas; 1 ignoradas",
    );
    await expect(page.locator("#praticosRelatorio")).toContainText(
      "fotos exportáveis",
    );
    const historico = await page.evaluate(() =>
      JSON.parse(localStorage.getItem(CFG.storageKey) || "[]"),
    );
    expect(historico).toHaveLength(1);
    expect(historico[0].cliente.nome).toBe("Cliente QA");
    expect(historico[0].fotos).toEqual({});
    expect(historico[0].registros[0].valor).toBe(125.5);
    expect(
      await page.evaluate(() =>
        window.__osSalvasNaFila.map((evento) => evento.numero),
      ),
    ).toEqual(["2024-0001"]);
  });
}
