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
  // Sobre / boas-vindas reaprouvado por decisão real: qualquer visitante
  // pode reexibir a abertura (botão no rodapé), sem depender de configuração.
  window.document
    .getElementById("btnSobreF5Tec")
    ?.addEventListener("click", () => window.F5TECBoot?.reapresentar());
  // Identificar a impressão do build no rodapé: o build público injeta
  // build=<id> em todas as referências locais do HTML (o entry pode ser
  // app-entry.mjs no repositório ou endereco-principal.mjs na publicação).
  const entryScript = window.document.querySelector(
    'script[type="module"][src*="[?&]build="]',
  );
  const buildId = entryScript
    ? new URL(
        entryScript.getAttribute("src"),
        window.location.href,
      ).searchParams.get("build")
    : null;
  if (buildId) {
    window.document
      .getElementById("buildSistema")
      ?.append(document.createTextNode(` · build ${buildId}`));
  }
  // Registrar a versão publicada para reposar a abertura aprovada em update.
  const versaoPublicada = window.document
    .getElementById("versaoSistema")
    ?.textContent?.trim();
  if (versaoPublicada) window.F5TECBoot?.registrarVersao(versaoPublicada);
  // A CSS crítica esconde a interface até a abertura ser encerrada; a
  // conclusão da aplicação também libera o conteúdo, mesmo sem o boot.
  window.document.body.classList.add("f5tec-pronto");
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
  // Nunca deixar a página em branco se a abertura não estiver disponível.
  window.document.body.classList.add("f5tec-pronto");
  window.F5TECBoot?.fail(
    "Não foi possível carregar o sistema. Os dados locais foram preservados; tente novamente em instantes.",
  );
}
