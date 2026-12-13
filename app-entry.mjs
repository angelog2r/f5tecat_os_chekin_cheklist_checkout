import { recuperarBackupNoInicio } from "./modules/aplicacao/backup-completo-interface.mjs?v=26";
import { iniciarAplicacao } from "./modules/aplicacao.mjs?v=26";

// Ambos ambientes compartilham o mesmo grafo ES; o HTML declara o ambiente.
try {
  await recuperarBackupNoInicio(window);
  const aplicacao = iniciarAplicacao(window);
  try {
    const { iniciarFluxoGuiado } =
      await import("./modules/fluxo-guiado.mjs?v=26");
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
