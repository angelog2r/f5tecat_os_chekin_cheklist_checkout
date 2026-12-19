// Navegação central entre o menu em página própria e as abas da área técnica.
// "modo" é o valor exato de data-modo (ex.: "cliente", "os", "catalogo").
// O caminho reproduz o que o técnico faz: de uma aba, tocar em "↩ Menu" e
// escolher o cartão; do menu ou do modo cliente, basta escolher o cartão.
const { expect } = require("@playwright/test");

async function irParaAba(page, modo) {
  const cartao = page.locator(`.mode-btn[data-modo="${modo}"]`);
  if (await cartao.isVisible()) {
    await cartao.click({ timeout: 15000, force: true });
    return;
  }
  const botaoMenu = page.locator("#voltarMenuAssistencia");
  if (await botaoMenu.isVisible()) await botaoMenu.click();
  const summary = page.locator("#acessoTecnico > summary");
  if (await summary.isVisible()) await summary.click();
  await expect(cartao).toBeVisible({ timeout: 15000 });
  await cartao.click({ timeout: 15000, force: true });
}

module.exports = { irParaAba };
