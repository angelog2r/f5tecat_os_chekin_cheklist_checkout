const { test, expect } = require("@playwright/test");

test("aplicação e política carregam no navegador sem erros de inicialização", async ({
  page,
}) => {
  const erros = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  await page.goto("./index.html?sem-instrumentacao=1");
  const temTrava = await page.evaluate(() => Boolean(navigator.locks?.request));
  await expect(page.locator("#avisoConcorrenciaAbas")).toContainText(
    "use apenas uma aba ou janela",
  );
  await expect(page.locator("#avisoConcorrenciaAbas")).not.toHaveAttribute(
    "hidden",
    "",
  );
  await expect
    .poll(() =>
      page
        .locator("#avisoConcorrenciaSemTrava")
        .evaluate((aviso) => aviso.hidden),
    )
    .toBe(temTrava);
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

test("recursos com latência permitem preencher e recuperar um rascunho", async ({
  page,
}) => {
  test.setTimeout(90000);
  const erros = [],
    atrasados = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  await page.route("https://**/*", (rota) => rota.abort());
  for (const recurso of ["style.css", "config.mjs", "app-entry.mjs"]) {
    await page.route(`**/${recurso}*`, async (rota) => {
      atrasados.push(recurso);
      await new Promise((resolve) => setTimeout(resolve, 600));
      await rota.continue();
    });
  }
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await expect(page.locator("#cliente")).toBeVisible();
  await page.locator("#cliente").fill("Pessoa fictícia sob latência");
  await expect
    .poll(() =>
      page.evaluate(() =>
        Object.entries(localStorage).some(
          ([chave, valor]) =>
            chave.includes("rascunho") &&
            valor.includes("Pessoa fictícia sob latência"),
        ),
      ),
    )
    .toBe(true);
  await page.reload();
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await expect(page.locator("#cliente")).toHaveValue(
    "Pessoa fictícia sob latência",
  );
  expect(new Set(atrasados)).toEqual(
    new Set(["style.css", "config.mjs", "app-entry.mjs"]),
  );
  expect(erros).toEqual([]);
});
