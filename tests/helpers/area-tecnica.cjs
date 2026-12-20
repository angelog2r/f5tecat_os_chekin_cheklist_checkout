/* global window, document, location */
const { irParaAba } = require("./menu-navegacao.cjs");
// Navegação real, idempotente: não remove hidden nem força abertura por JavaScript.
async function abrirFerramentaInterna(page, id) {
  const abas = {
    clientesLocal: "importacao",
    praticosImportacao: "importacao",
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
// Harness para regressões da área da equipe com rede totalmente simulada: o
// desbloqueio local libera a aba no endereço normal (sem parâmetro de URL) e os
// pedidos à nuvem são respondidos pelos próprios testes.
async function abrirNuvemLegadaSimulada(page) {
  await page.waitForFunction(() => {
    const versao = document.getElementById("versaoSistema")?.textContent.trim();
    return versao && versao !== "—";
  });
  await page.evaluate(async () => {
    const prefixo =
      document.documentElement.dataset.ambiente === "laboratorio"
        ? "../"
        : "./";
    const instrumentacao = new URLSearchParams(location.search).has(
      "sem-instrumentacao",
    )
      ? ""
      : "&instrumentado=1";
    if (typeof window.alternarModo === "function")
      window.alternarModo("historico", true);
    else {
      const { alternarModo } = await import(
        new URL(
          prefixo +
            `modules/aplicacao/acesso-navegacao.mjs?v=27${instrumentacao}`,
          location.href,
        ).href
      );
      alternarModo("historico", true);
    }
  });
  await abrirFerramentaInterna(page, "nuvemLocal");
}
module.exports = { abrirFerramentaInterna, abrirNuvemLegadaSimulada };
