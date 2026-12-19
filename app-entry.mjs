import { recuperarBackupNoInicio } from "./modules/aplicacao/backup-completo-interface.mjs?v=26";
import { iniciarAplicacao } from "./modules/aplicacao.mjs?v=27";
import { iniciarTeczinho } from "./modules/teczinho.mjs?v=31.0";
import { renderizarTermosCanonicos } from "./modules/termos-canonicos.mjs?v=1";

// Ambos ambientes compartilham o mesmo grafo ES; o HTML declara o ambiente.
// Repetir a recuperação transacional evita recarga manual em falha transitória
// de armazenamento na primeira abertura; os journals e Web Locks tornam isso seguro.
const aguardar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function recuperarComRetry() {
  try {
    await recuperarBackupNoInicio(window);
  } catch (primeiraFalha) {
    await aguardar(180);
    try {
      await recuperarBackupNoInicio(window);
    } catch (segundaFalha) {
      throw new AggregateError(
        [primeiraFalha, segundaFalha],
        "Não foi possível concluir a recuperação local na primeira abertura.",
        { cause: segundaFalha },
      );
    }
  }
}

try {
  await recuperarComRetry();
  renderizarTermosCanonicos(window.document);
  const aplicacao = iniciarAplicacao(window);
  // A restauração e a montagem do formulário devem terminar antes que o guia
  // altere a apresentação dos campos, evitando a corrida da abertura sem cache.
  await aplicacao.pronto;
  // Teczinho acompanha só a área do cliente (a página do formulário).
  if (window.document.getElementById("formOS"))
    iniciarTeczinho(window.document, { momento: "chegada" });
  try {
    const { iniciarFluxoGuiado } =
      await import("./modules/fluxo-guiado.mjs?v=31.2");
    aplicacao.iniciarGuia(iniciarFluxoGuiado);
  } catch (error) {
    console.warn("Guia indisponível; formulário completo mantido.", error);
  }
} catch (error) {
  console.error("Falha ao iniciar o sistema.", error);
  window.F5TECBoot?.fail(
    "Não foi possível carregar o sistema. Os dados locais foram preservados; tente novamente em instantes.",
  );
}
