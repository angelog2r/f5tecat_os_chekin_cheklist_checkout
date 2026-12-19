const crypto = require("node:crypto");
const { expect } = require("@playwright/test");
const senha = "regressao-acesso-sintetico";
async function configurarAcessoSintetico(page) {
  const hash = crypto.createHash("sha256").update(senha).digest("hex");
  await page.route("**/config.mjs*", async (r) => {
    const response = await r.fetch();
    await r.fulfill({
      response,
      body: (await response.text()).replace(
        /07334386287751ba02a4588c1a0875dbd074a61bd9e6ab7c48d244eacd0c99e0/g,
        hash,
      ),
    });
  });
}
async function entrarAssistenciaSintetica(page) {
  const area = page.locator("#acessoTecnico");
  if (await page.locator("#conteudoAssistencia").isVisible()) return;
  await expect(page.locator("#conteudoAssistencia")).toBeHidden();
  if (!(await area.evaluate((e) => e.open)))
    await area.locator(":scope > summary").click();
  await expect(area).toHaveAttribute("open", "");
  await expect(page.locator("#entrarAssistencia")).toBeVisible();
  await page.locator("#entrarAssistencia").click();
  await page.locator("#senhaAbas").fill(senha);
  await page.locator("#formAcessoProtegido button[type=submit]").click();
  await expect(page.locator("#conteudoAssistencia")).toBeVisible();
}
module.exports = { configurarAcessoSintetico, entrarAssistenciaSintetica };
