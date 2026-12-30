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
// O balão aberto por padrão pode cobrir o rodapé: esconde antes de clicar
// no resumo da área técnica (um clique no avatar o recolhe).
async function esconderBalao(page) {
  const fala = page.locator("#teczinhoFala");
  if (await fala.isVisible().catch(() => false)) {
    // Clique via JS: specs com o fixture sem-ponteiro anulam o ponteiro do
    // Teczinho inteiro; o toggle do balão é exercitado com clique real nos
    // specs dedicados do mascote.
    await page.locator("#teczinhoAvatar").evaluate((e) => e.click());
    await expect(fala).toBeHidden();
  }
}
async function entrarAssistenciaSintetica(page, senhaUsada = senha) {
  const area = page.locator("#acessoTecnico");
  const conteudo = page.locator("#conteudoAssistencia");
  if (await conteudo.isVisible()) return;
  await esconderBalao(page);
  if (!(await area.evaluate((e) => e.open))) {
    await area.locator(":scope > summary").click();
    if (!(await area.evaluate((e) => e.open)))
      await area.evaluate((e) => {
        e.open = true;
      });
  }
  await expect(area).toHaveAttribute("open", "");
  if (await conteudo.isVisible()) return;
  const entrar = page.locator("#entrarAssistencia");
  if (!(await entrar.isVisible())) {
    await expect(conteudo).toBeVisible();
    return;
  }
  await entrar.evaluate((elemento) => elemento.click());
  await page.locator("#senhaAbas").fill(senhaUsada);
  await page.locator("#formAcessoProtegido button[type=submit]").click();
  await expect(page.locator("#conteudoAssistencia")).toBeVisible();
}
module.exports = {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
  esconderBalao,
};
