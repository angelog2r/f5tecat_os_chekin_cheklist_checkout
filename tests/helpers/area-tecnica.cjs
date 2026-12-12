// Navegação real, idempotente: não remove hidden nem força abertura por JavaScript.
async function abrirFerramentaInterna(page, id) {
  const area = page.locator("#acessoTecnico");
  if (!(await area.evaluate((el) => el.open)))
    await area.locator(":scope > summary").click();
  const ferramenta = area.locator("#" + id);
  if (!(await ferramenta.evaluate((el) => el.open)))
    await ferramenta.locator(":scope > summary").click();
}
module.exports = { abrirFerramentaInterna };
