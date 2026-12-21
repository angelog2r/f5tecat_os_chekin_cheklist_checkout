const { test, expect } = require("@playwright/test");
const {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
} = require("../helpers/acesso-sintetico.cjs");

test("área técnica orienta uso de uma única aba mesmo com Web Locks", async ({
  page,
}) => {
  await page.route("https://**/*", (rota) => rota.abort());
  await configurarAcessoSintetico(page);
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  test.skip(
    !(await page.evaluate(() => Boolean(navigator.locks?.request))),
    "Cenário requer Web Locks.",
  );
  await entrarAssistenciaSintetica(page);
  const aviso = page.locator("#avisoConcorrenciaAbas");
  await expect(aviso).toBeVisible();
  await expect(aviso).toContainText("use apenas uma aba ou janela");
  await expect(aviso).toContainText("Isso não elimina todos os riscos");
  await expect(page.locator("#avisoConcorrenciaSemTrava")).toBeHidden();
});
