const { test, expect } = require("@playwright/test");

test("aplicação e política carregam no navegador sem erros de inicialização", async ({
  page,
}) => {
  const erros = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  await page.goto("./index.html?sem-instrumentacao=1");
  await expect(page.locator("#bootError")).toBeHidden();
  await expect(page.locator(".app-startup-error")).toHaveCount(0);
  await expect(page.locator("#teczinho")).toBeVisible();
  await expect(page.locator("#teczinhoFoto")).toHaveJSProperty(
    "complete",
    true,
  );
  expect(
    await page
      .locator("#teczinhoFoto")
      .evaluate((imagem) => imagem.naturalWidth),
  ).toBeGreaterThan(0);
  expect(erros).toEqual([]);
  await page.goto("./politica-privacidade.html");
  await expect(page.locator("h1").first()).toBeVisible();
  expect(erros).toEqual([]);
});
