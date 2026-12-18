import { recuperarBackupNoInicio } from "./modules/aplicacao/backup-completo-interface.mjs?v=26";
import { iniciarAplicacao } from "./modules/aplicacao.mjs?v=26";
import { iniciarTeczinho } from "./modules/teczinho.mjs?v=31.0";

// Ambos ambientes compartilham o mesmo grafo ES; o HTML declara o ambiente.
try {
  await recuperarBackupNoInicio(window);
  const aplicacao = iniciarAplicacao(window);
  // Teczinho acompanha só a área do cliente (a página do formulário).
  if (window.document.getElementById("formOS"))
    iniciarTeczinho(window.document, { momento: "chegada" });
  try {
    const { iniciarFluxoGuiado } =
      await import("./modules/fluxo-guiado.mjs?v=31.0");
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
