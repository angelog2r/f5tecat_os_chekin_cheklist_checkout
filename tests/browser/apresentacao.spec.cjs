const { test, expect } = require("@playwright/test");
const axe = require("axe-core");
test("Boot de 5s, apresentação de 10s e logo exclusivo, acessíveis em celular e desktop", async ({
  page,
}) => {
  await page.route("https://**/*", (r) => r.abort());
  await page.clock.install();
  await page.goto("./");
  await page.waitForFunction(
    () => window.__f5guia && document.getElementById("bootProgress"),
  );
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
  await expect(page.locator("#bootLoadingPanel")).toBeVisible();
  await expect(page.locator("#presentationPanel")).toBeHidden();
  await page.clock.runFor(5000);
  await expect(page.locator("#presentationPanel")).toBeVisible();
  await expect(page.locator("#bootLoadingPanel")).toBeHidden();
  await expect(page.locator("#presentationTitle")).toBeFocused();
  // Primeira abertura: o botão Voltar existe só para o Sobre reaberto pelo
  // rodapé; na primeira abertura fica oculto e a apresentação avança sozinha.
  await expect(page.locator("#presentationPanel button")).toHaveCount(1);
  await expect(page.locator("#presentationVoltar")).toBeHidden();
  await expect(page.locator("#presentationPanel")).not.toHaveAttribute(
    "data-modo",
    "reaberto",
  );
  // A marca também está presente no cabeçalho da assistência.
  await expect(
    page.locator('img[src^="./logo-f5tec-transparente.png"]'),
  ).toHaveCount(3);
  await expect(
    page.locator("#retornoMenuAssistencia .technical-header-logo"),
  ).toHaveCount(1);
  await expect(
    page.locator(
      '#presentationPanel img[src^="./logo-f5tec-transparente.png"]',
    ),
  ).toHaveCount(1);
  await expect(page.locator("#presentationDescription")).toContainText(
    "emprestamos um celular enquanto o seu está em manutenção.",
  );
  await expect(page.locator(".presentation-tagline")).toHaveText(
    "F5 Tec: conforto, agilidade e tecnologia ao seu alcance!",
  );
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(
        () => document.getElementById("bootScreen").scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(page.locator(".presentation-logo")).toBeVisible();
    // Em retrato, todo o texto e slogan cabem sem rolagem; em paisagem, continuam acessíveis por rolagem.
    if (height > width)
      expect(
        await page.locator(".presentation-tagline").evaluate((el) => {
          const r = el.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight;
        }),
      ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(axe.source);
  await page.evaluate(() => {
    window.__introA11y = axe.run(document.getElementById("bootScreen"));
  });
  await page.clock.runFor(1500);
  const a11y = await page.evaluate(() => window.__introA11y);
  expect(a11y.violations).toEqual([]);
  // Relógio parado: testes de layout não consomem os dez segundos da apresentação.
  await page.clock.runFor(5000);
  await expect(page.locator("#presentationPanel")).toBeVisible();
  // Sobre não fecha sozinho: ainda aberto após o tempo; Esc encerra.
  await expect(page.locator("#bootScreen")).toHaveAttribute("open", "");
  await page.keyboard.press("Escape");
  await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
  await expect(page.locator("#cliente")).toBeVisible();
  // Identidade visual (1.31.0): a abertura do cliente mostra o logo do hero.
  await expect(page.locator(".tech-header img")).toHaveCount(1);
  await expect(page.locator(".tech-header img.abertura-neon-logo")).toHaveCount(
    1,
  );
  // Recarga repete o fluxo completo: boas-vindas → Sobre → atendimento,
  // mesmo já tendo visitado antes (sem pular por visita anterior).
  await page.reload();
  await page.waitForFunction(() => window.__f5guia);
  await expect(page.locator("#bootScreen")).toHaveAttribute("open", "");
  await expect(page.locator("#bootLoadingPanel")).toBeVisible();
  await page.clock.runFor(5000);
  await expect(page.locator("#presentationPanel")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
  await expect(page.locator("#cliente")).toBeVisible();
});
