const { test, expect } = require("@playwright/test");

// Teczinho com barra de rolagem visível: o Playwright oculta a barra por
// padrão, o que escondia o avatar sob a barra no computador. Aqui ela aparece.
// Mantém o executável e os argumentos do config (ambiente com Chromium local).
const executavel = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
test.use({
  launchOptions: {
    ...(executavel
      ? { executablePath: executavel, args: ["--no-sandbox"] }
      : {}),
    ignoreDefaultArgs: ["--hide-scrollbars"],
  },
});

async function abrirCliente(page, viewport) {
  await page.setViewportSize(viewport);
  await page.route("https://**/*", (route) => route.abort());
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
  await expect(page.locator("#teczinhoAvatar")).toBeVisible();
}

// O avatar inicial não pode ficar sob a barra nem colado nela.
for (const viewport of [
  { width: 1280, height: 900 },
  { width: 390, height: 844 },
]) {
  test(`avatar inicial inteiro e fora da barra em ${viewport.width}px`, async ({
    page,
  }) => {
    await abrirCliente(page, viewport);
    const area = await page.evaluate(
      () => document.documentElement.clientWidth,
    );
    const avatar = await page.locator("#teczinhoAvatar").boundingBox();
    expect(avatar.x).toBeGreaterThanOrEqual(0);
    expect(avatar.x + avatar.width).toBeLessThanOrEqual(area - 4 + 0.5);
  });
}
