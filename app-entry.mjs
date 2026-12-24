import { recuperarBackupNoInicio } from "./modules/aplicacao/backup-completo-interface.mjs?v=26";
import { iniciarAplicacao } from "./modules/aplicacao.mjs?v=27";
import { iniciarTeczinho } from "./modules/teczinho.mjs?v=32";
import { renderizarTermosCanonicos } from "./modules/termos-canonicos.mjs?v=2";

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
  // Sinaliza ao boot que o formulário já é o final (não o estático do HTML):
  // só então a abertura pode revelar o conteúdo sem flash antigo/novo.
  window.document.body.dataset.aplicacaoPronta = "1";
  // Sobre / boas-vindas reaprouvado por decisão real: qualquer visitante
  // pode reexibir a abertura (botão no rodapé), sem depender de configuração.
  window.document
    .getElementById("btnSobreF5Tec")
    ?.addEventListener("click", () => window.F5TECBoot?.reapresentar());
  // Termos integrais em diálogo, com botão de fechamento próprio. O gatilho
  // fica no bloco de Termos do fluxo (onde o texto é aceito), não no rodapé.
  const dialogoTermos = window.document.getElementById("dialogoTermos");
  window.document
    .getElementById("btnLerTermosDialogo")
    ?.addEventListener("click", () => {
      if (!dialogoTermos || dialogoTermos.open) return;
      renderizarTermosCanonicos(window.document);
      // Os termos abrem do começo: focar o botão de fechar (no fim do diálogo)
      // rolava tudo para o final. O foco vai ao próprio texto, sem rolagem.
      const caixa = dialogoTermos.querySelector(".terms-box");
      dialogoTermos.showModal();
      dialogoTermos.scrollTop = 0;
      if (caixa) {
        caixa.scrollTop = 0;
        caixa.focus({ preventScroll: true });
      }
    });
  window.document
    .getElementById("fecharDialogoTermos")
    ?.addEventListener("click", () => dialogoTermos?.close());
  // Identificar a impressão do build no rodapé: o build público injeta
  // build=<id> em todas as referências locais do HTML (o entry pode ser
  // app-entry.mjs no repositório ou endereco-principal.mjs na publicação).
  // Sem build injetado (servidor local/testes), o rodapé diz isso explicitamente
  // em vez de deixar o campo vazio.
  // (Seletor CSS não compara parte de query; por isso o atributo é lido e o
  // parâmetro build é extraído com URL. Só identificadores de 20 hex contam.)
  const referencias = [
    ...window.document.querySelectorAll("script[src], link[href]"),
  ].map((el) => el.getAttribute("src") || el.getAttribute("href") || "");
  const buildId =
    referencias
      .map((ref) => {
        try {
          return new URL(ref, window.location.href).searchParams.get("build");
        } catch {
          return null;
        }
      })
      .find((valor) => /^[a-f0-9]{20}$/.test(valor || "")) || null;
  window.document
    .getElementById("buildSistema")
    ?.append(
      document.createTextNode(
        buildId ? ` · build ${buildId}` : " · build local",
      ),
    );
  // Registrar a versão publicada para reposar a abertura aprovada em update.
  const versaoPublicada = window.document
    .getElementById("versaoSistema")
    ?.textContent?.trim();
  if (versaoPublicada) window.F5TECBoot?.registrarVersao(versaoPublicada);
  // A CSS crítica esconde a interface até a abertura ser encerrada. O conteúdo
  // NÃO é liberado aqui: quem libera é o fim da abertura (boas-vindas → Sobre),
  // para nunca aparecer atrás do diálogo nem em outra ordem.
  // Teczinho acompanha só a área do cliente (a página do formulário).
  if (window.document.getElementById("formOS"))
    iniciarTeczinho(window.document, { momento: "chegada" });
  try {
    const { iniciarFluxoGuiado } =
      await import("./modules/fluxo-guiado.mjs?v=32");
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
