const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const { test, expect } = require("@playwright/test");
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Assinatura opcional: desenho real, vínculo do PDF, backup e conteúdo alterado em ${ambiente}`, async ({
    page,
  }) => {
    await page.route("https://**/*", (r) => r.abort());
    await page.goto(ambiente);
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    await page.evaluate(() => {
      setHistorico([
        {
          numero: "2026-9901",
          status: "Concluído",
          cliente: { nome: "Pessoa fictícia" },
          aparelho: { tipo: "Smartphone", modelo: "QA" },
          pagamento: { total: 100 },
          registros: [],
        },
      ]);
      alternarModo("historico", true);
    });
    await irParaAba(page, "assinatura");
    await page.locator("#assinaturaOS").selectOption("2026-9901");
    await page.locator("#assinaturaNome").fill("Signatário fictício QA");
    await page.locator("#assinaturaTela").scrollIntoViewIfNeeded();
    const box = await page.locator("#assinaturaTela").boundingBox();
    await page.mouse.move(box.x + 15, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.6, {
      steps: 10,
    });
    await page.mouse.up();
    await page.locator("#assinaturaSalvar").click();
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: "Guardar assinatura", exact: true })
      .click();
    await expect(page.locator("#assinaturaAviso")).toContainText(
      "Evidência preservada",
    );
    const assinatura = await page.evaluate(() => getHistorico()[0].assinatura);
    expect(assinatura.contextoSHA256).toMatch(/^[a-f0-9]{64}$/);
    expect(assinatura.imagem).toMatch(/^data:image\/png;base64,/);
    const resultado = await page.evaluate(async () => {
      gerarQRCodeDataURL = async () => null;
      const os = getHistorico()[0];
      const original = await gerarPDFA4(os.numero, os, {
        baixar: false,
        somenteSnapshot: true,
      });
      const alterado = await gerarPDFA4(
        os.numero,
        { ...os, pagamento: { total: 101 } },
        { baixar: false, somenteSnapshot: true },
      );
      const imagens = (doc) =>
        Object.keys(doc.internal.collections.addImage_images || {}).length;
      return {
        original: imagens(original.doc),
        alterado: imagens(alterado.doc),
        totalOriginal: os.pagamento.total,
      };
    });
    expect(resultado.original).toBeGreaterThan(0);
    expect(resultado.alterado).toBe(0);
    expect(resultado.totalOriginal).toBe(100);
    const antes = await page.evaluate(() =>
      localStorage.getItem(CFG.storageKey),
    );
    await page.locator("#assinaturaNome").fill("Tentativa de sobrescrita");
    await page.locator("#assinaturaSalvar").click();
    expect(
      await page.evaluate(() => localStorage.getItem(CFG.storageKey)),
    ).toBe(antes);
    await page.evaluate(require("axe-core").source);
    expect(
      await page.evaluate(async () =>
        (
          await window.axe.run(document.getElementById("assinaturaLocal"))
        ).violations.map((v) => v.id),
      ),
    ).toEqual([]);
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
    }
    await page.reload();
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    expect(
      await page.evaluate(() => getHistorico()[0].assinatura.contextoSHA256),
    ).toBe(assinatura.contextoSHA256);
  });
}
