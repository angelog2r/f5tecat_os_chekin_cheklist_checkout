/* global window, document, location */
// Navegação real, idempotente: não remove hidden nem força abertura por JavaScript.
async function abrirFerramentaInterna(page, id) {
  const area = page.locator("#acessoTecnico");
  if (!(await area.evaluate((el) => el.open)))
    await area.locator(":scope > summary").click();
  const ferramenta = area.locator("#" + id);
  if (!(await ferramenta.evaluate((el) => el.open)))
    await ferramenta.locator(":scope > summary").click();
}
// Harness explícito apenas para regressões de código legado de nuvem, com rede
// totalmente simulada. Não representa acesso disponível na aplicação publicada.
async function abrirNuvemLegadaSimulada(page) {
  await page.evaluate(async () => {
    const prefixo =
      document.documentElement.dataset.ambiente === "laboratorio"
        ? "../"
        : "./";
    if (typeof window.alternarModo === "function")
      window.alternarModo("historico", true);
    else {
      const { alternarModo } = await import(
        new URL(
          prefixo + "modules/aplicacao/acesso-navegacao.mjs?v=26",
          location.href,
        ).href
      );
      alternarModo("historico", true);
    }
    const area = document.getElementById("nuvemLocal");
    area.hidden = false;
    area.inert = false;
  });
  await abrirFerramentaInterna(page, "nuvemLocal");
}
module.exports = { abrirFerramentaInterna, abrirNuvemLegadaSimulada };
