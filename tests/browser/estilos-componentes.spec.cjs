const { test, expect } = require("@playwright/test");
for (const ambiente of ["./", "./dark-tech/"])
  test(`CSS de componentes preserva estados e laudo dinâmico em ${ambiente}`, async ({
    page,
  }) => {
    const falhas = [];
    page.on("response", (r) => {
      if (r.url().includes(".css") && !r.ok()) falhas.push(r.url());
    });
    await page.route("https://**/*", (r) => r.abort());
    await page.goto(ambiente);
    await page.waitForFunction(() => window.__f5guia);
    await page.keyboard.press("Escape");
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      const estilos = await page.evaluate(() => {
        alternarModo("tecnico", true);
        document.getElementById("aparelhoRecebido").checked = true;
        atualizarBloqueioBancada();
        marcarTodosOK("hw");
        document.querySelector('input[name="hw_3"][value="Defeito"]').checked =
          true;
        document.querySelector(
          'input[name="hw_4"][value="Não Testado"]',
        ).checked = true;
        renderizarDiagnostico();
        const css = (seletor) =>
          getComputedStyle(document.querySelector(seletor));
        return {
          inline: document.querySelectorAll(
            "[style],style:not([data-critical])",
          ).length,
          critico: document.querySelectorAll("style[data-critical]").length,
          pdfMargin: getComputedStyle(
            document.getElementById("pdfIncluirCheckin").closest("label"),
          ).marginBottom,
          hiddenFile: css("#inputImportar").display,
          laudo: css(".diagnostico-header").borderLeftWidth,
          danger: css(".diagnostico-danger-heading").color,
          warning: css(".diagnostico-warn-heading").color,
          success: css(".diagnostico-success-heading").color,
          erro: css("#avisoEnviarLaudoSaida").borderTopWidth,
          fora: document.documentElement.scrollWidth > innerWidth,
        };
      });
      expect(estilos).toEqual({
        inline: 0,
        critico: 1,
        pdfMargin: "6px",
        hiddenFile: "none",
        laudo: "4px",
        danger: "rgb(255, 194, 199)",
        warning: "rgb(239, 207, 134)",
        success: "rgb(167, 239, 196)",
        erro: "1px",
        fora: false,
      });
      await expect(page.locator("#blocoCheckout")).toBeHidden();
    }
    expect(falhas).toEqual([]);
  });
for (const ambiente of [
  "./politica-privacidade.html",
  "./dark-tech/politica-privacidade.html",
])
  test(`Política usa folha externa e mantém tipografia/tema em ${ambiente}`, async ({
    page,
  }) => {
    await page.goto(ambiente);
    expect(
      await page.evaluate(
        () => document.querySelectorAll("[style],style").length,
      ),
    ).toBe(0);
    const estilo = await page
      .locator(".politica-container h2")
      .first()
      .evaluate((el) => ({
        size: getComputedStyle(el).fontSize,
        color: getComputedStyle(el).color,
      }));
    expect(estilo).toEqual({ size: "16.8px", color: "rgb(127, 228, 238)" });
    await expect(page.locator(".voltar")).toBeVisible();
  });
