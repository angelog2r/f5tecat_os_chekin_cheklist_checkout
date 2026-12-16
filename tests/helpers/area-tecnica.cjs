/* global window, document, location, history */
const { irParaAba } = require("./menu-navegacao.cjs");
// Navegação real, idempotente: não remove hidden nem força abertura por JavaScript.
async function abrirFerramentaInterna(page, id) {
  const abas = {
    clientesLocal: "importacao",
    nuvemLocal: "equipe",
    financeiroLocal: "financeiro",
    catalogoLocal: "catalogo",
    backupCompletoLocal: "backup",
    assinaturaLocal: "assinatura",
    unificacaoLocal: "recuperacao",
    gestaoLocal: "quadro",
  };
  await irParaAba(page, abas[id]);
}
// Harness explícito apenas para regressões de código legado de nuvem, com rede
// totalmente simulada. Não representa acesso disponível na aplicação publicada.
async function abrirNuvemLegadaSimulada(page) {
  await page.evaluate(async () => {
    const url = new URL(location.href);
    url.searchParams.set("equipe", "homologacao");
    history.replaceState(null, "", url.href);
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
  });
  await abrirFerramentaInterna(page, "nuvemLocal");
}
module.exports = { abrirFerramentaInterna, abrirNuvemLegadaSimulada };
