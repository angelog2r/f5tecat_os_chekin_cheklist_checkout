// Navegação entre abas da área técnica. O clique DOM dispara o mesmo listener
// da UI sem esperar por animações/transições que podem deixar o botão instável
// em jornadas longas; os testes dedicados ao menu validam o clique visual.
const { expect } = require("@playwright/test");

async function irParaAba(page, modo) {
  const cartao = page.locator(`.mode-btn[data-modo="${modo}"]`);
  if (!(await cartao.isVisible())) {
    const botaoMenu = page.locator("#voltarMenuAssistencia");
    if (await botaoMenu.isVisible()) await botaoMenu.click();
    const summary = page.locator("#acessoTecnico > summary");
    if (await summary.isVisible()) await summary.click();
    await expect(cartao).toBeVisible({ timeout: 15000 });
  }
  await cartao.dispatchEvent("click");
  await expect(cartao).toHaveAttribute("aria-selected", "true");
}

module.exports = { irParaAba };
