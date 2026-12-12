import { iniciarAplicacao } from "./modules/aplicacao.mjs?v=12";

// Ambos ambientes compartilham o mesmo grafo ES; o HTML declara o ambiente.
try {
  const aplicacao = iniciarAplicacao(window);
  try {
    const { iniciarFluxoGuiado } =
      await import("./modules/fluxo-guiado.mjs?v=13");
    aplicacao.iniciarGuia(iniciarFluxoGuiado);
  } catch {
    console.warn("Guia indisponível; formulário completo mantido.");
  }
  await aplicacao.pronto;
} catch {
  window.F5TECBoot?.fail(
    "Não foi possível carregar os módulos do sistema. Recarregue a página.",
  );
}
