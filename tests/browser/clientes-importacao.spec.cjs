const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const { abrirFerramentaInterna } = require("../helpers/area-tecnica.cjs");
const { test, expect } = require("@playwright/test");
const { fecharSobre } = require("../helpers/sobre.cjs");
const fs = require("node:fs/promises");
const { zipSync, strToU8 } = require("fflate");
function xlsx() {
  const celula = (r, v) => `<c r="${r}" t="inlineStr"><is><t>${v}</t></is></c>`;
  return Buffer.from(
    zipSync({
      "xl/workbook.xml": strToU8(
        '<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Clientes QA" r:id="rId1"/></sheets></workbook>',
      ),
      "xl/_rels/workbook.xml.rels": strToU8(
        '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
      ),
      "xl/worksheets/sheet1.xml": strToU8(
        `<worksheet><sheetData><row>${celula("A1", "Nome")}${celula("B1", "CPF")}${celula("C1", "Telefone")}</row><row>${celula("A2", "Pessoa XLSX QA")}${celula("B2", "0")}${celula("C2", "51999990001")}</row></sheetData></worksheet>`,
      ),
    }),
  );
}
async function abrir(page, ambiente) {
  await page.route("https://**/*", (r) => r.abort());
  await page.goto(ambiente);
  await fecharSobre(page);
  // Este cenário instrumentado valida importação/backup, não a senha.
  // O gate e a comparação SHA-256 são exercitados nos cenários nativos.
  await page.evaluate(() => alternarModo("historico", true));
}
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Clientes: CSV/XLSX com mapeamento, prévia, sem alterar OS e backup restaurável em ${ambiente}`, async ({
    page,
    browser,
  }) => {
    test.setTimeout(120000);
    await abrir(page, ambiente);
    await abrirFerramentaInterna(page, "clientesLocal");
    await page.locator("#clientesArquivo").setInputFiles({
      name: "clientes.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        "Nome;CPF;Telefone\nPessoa CSV QA;0;51999990000\nPessoa CSV QA;0;51999990000\nNome inválido;999;51999990002",
      ),
    });
    await expect(page.locator("#clientesAviso")).toContainText(
      "3 linhas lidas",
    );
    await page.locator("#clientesColuna_nome").selectOption("0");
    await page.locator("#clientesColuna_cpf").selectOption("1");
    await page.locator("#clientesColuna_telefone").selectOption("2");
    await page.locator("#clientesPrever").click();
    await expect(page.locator("#clientesAviso")).toContainText(
      "1 novos, 2 ignorados",
    );
    expect(
      await page.evaluate(() =>
        localStorage.getItem(CFG.storageKey + "_clientes_v1"),
      ),
    ).toBeNull();
    const baixar = page.waitForEvent("download");
    await page.locator("#clientesAplicar").click();
    await page.locator('#dialogoBotoes button[value="ok"]').click();
    expect((await baixar).suggestedFilename()).toBe(
      "f5tec_clientes_antes_importacao.json",
    );
    await expect(page.locator("#clientesLista")).toContainText("Pessoa CSV QA");
    expect(await page.evaluate(() => getHistorico().length)).toBe(0);
    await page
      .getByRole("button", { name: /Usar cadastro: Pessoa CSV QA/ })
      .click();
    await page.locator('#dialogoBotoes button[value="ok"]').click();
    await expect(page.locator("#cliente")).toHaveValue("Pessoa CSV QA");
    await expect(page.locator("#cpf")).toHaveValue("0");
    await page.locator("#clientesArquivo").setInputFiles({
      name: "clientes.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: xlsx(),
    });
    await expect(page.locator("#clientesAviso")).toContainText(
      "primeira planilha: Clientes QA",
    );
    for (const [k, i] of [
      ["nome", "0"],
      ["cpf", "1"],
      ["telefone", "2"],
    ])
      await page.locator("#clientesColuna_" + k).selectOption(i);
    await page.locator("#clientesPrever").click();
    await expect(page.locator("#clientesAviso")).toContainText(
      "1 novos, 0 ignorados",
    );
    const copiaAntes = page.waitForEvent("download");
    await page.locator("#clientesAplicar").click();
    await page.locator('#dialogoBotoes button[value="ok"]').click();
    await copiaAntes;
    await expect(page.locator("#clientesContagem")).toContainText("2 clientes");
    await page.evaluate(() => alternarModo("historico", true));
    await irParaAba(page, "backup");
    const download = page.waitForEvent("download");
    await page.locator("#backupCompletoExportar").click();
    const arquivo = await download,
      conteudo = await fs.readFile(await arquivo.path());
    const backup = JSON.parse(conteudo);
    expect(backup.versao).toBe(4);
    expect(backup.payload.clientes).toHaveLength(2);
    const context = await browser.newContext();
    try {
      const destino = await context.newPage();
      await abrir(destino, ambiente);
      await destino.evaluate(() => alternarModo("historico", true));
      await irParaAba(destino, "backup");
      const anterior = destino.waitForEvent("download");
      await destino.locator("#backupCompletoArquivo").setInputFiles({
        name: "completo.json",
        mimeType: "application/json",
        buffer: conteudo,
      });
      await destino.locator('#dialogoBotoes button[value="ok"]').click();
      await anterior;
      await expect(destino.locator("#backupCompletoAviso")).toContainText(
        "Conjunto restaurado",
      );
      const recarregou = destino.waitForEvent("load");
      await destino.locator("#backupCompletoRecarregar").click();
      await recarregou;
      await fecharSobre(destino);
      // Recarregar exige a senha de novo; este cenário valida a restauração, não o bloqueio.
      await destino.evaluate(() => alternarModo("historico", true));
      await abrirFerramentaInterna(destino, "clientesLocal");
      await expect(destino.locator("#clientesLista")).toContainText(
        "Pessoa XLSX QA",
      );
      expect(await destino.evaluate(() => getHistorico().length)).toBe(0);
    } finally {
      await context.close();
    }
  });
}
