// fotos-interface: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=12";
import {
  fotosRascunhoEditadas,
  novaChaveFotosRascunho,
} from "./contexto.mjs?v=12";
import { atualizarEstadoEnvio } from "./envio-estado.mjs?v=12";
import { abrirWhatsApp, arquivoDeFotoSalva } from "./acesso-navegacao.mjs?v=12";
import { mostrarPreviaFoto } from "./links-atendimento.mjs?v=12";
import { processarFotoArquivo } from "./fotos-processamento.mjs?v=12";
import {
  coordenadorRascunho,
  repositorioRascunhos,
  salvarRascunho,
} from "./rascunho.mjs?v=12";
import { fotosRascunho } from "../ambiente.mjs?v=12";
import { validarLinkFotoPublica as validarLinkFoto } from "../fotos-links.mjs?v=12";
import { uploadFotoPublica as enviarFotoPublica } from "../fotos-upload.mjs?v=12";
import { montarMensagemComLinksFotos as mensagemComFotos } from "../fotos-links.mjs?v=12";

export function avisarFotosRascunho(texto, erro = false) {
  const aviso = document.getElementById("avisoFotosRascunho");
  aviso.textContent = texto;
  aviso.classList.toggle("text-danger", erro);
  aviso.classList.remove("hidden");
}

export async function salvarFotoRascunho(inp) {
  const chave = estado.chaveFotosRascunho,
    arquivo = inp.files?.[0] || null;
  fotosRascunhoEditadas.add(inp.id);
  avisarFotosRascunho(
    "Salvando foto neste navegador. Aguarde antes de fechar a página.",
  );
  if (!salvarRascunho()) {
    avisarFotosRascunho(
      "Rascunho não salvo. Não feche a página: verifique o espaço e as permissões do navegador.",
      true,
    );
    return;
  }
  try {
    if (!fotosRascunho) throw new Error("Armazenamento de fotos indisponível.");
    if (estado.clonarFotosAoRestaurar)
      throw new Error(
        "Recupere a cópia das fotos antes de alterar o rascunho.",
      );
    if (arquivo) await processarFotoArquivo(arquivo, "foto do rascunho");
    if (
      chave !== estado.chaveFotosRascunho ||
      (inp.files?.[0] || null) !== arquivo
    )
      return;
    await fotosRascunho.salvar(
      chave,
      inp.id,
      arquivo,
      () =>
        chave === estado.chaveFotosRascunho &&
        repositorioRascunhos.lerGeracao() ===
          coordenadorRascunho.obterEstado().geracaoRascunho &&
        (inp.files?.[0] || null) === arquivo,
    );
    if (chave === estado.chaveFotosRascunho)
      avisarFotosRascunho(
        "Foto do rascunho salva neste navegador; nenhum upload realizado.",
      );
  } catch {
    if (chave === estado.chaveFotosRascunho)
      avisarFotosRascunho(
        "A foto ainda não está salva. Não feche a página: verifique o espaço/permissões ou salve a OS antes de sair.",
        true,
      );
  }
}

export async function restaurarFotosRascunho() {
  if (!fotosRascunho) return;
  const chave = estado.chaveFotosRascunho;
  try {
    const fotos = await fotosRascunho.ler(chave);
    if (chave !== estado.chaveFotosRascunho) return;
    if (estado.clonarFotosAoRestaurar) {
      const novaChave = novaChaveFotosRascunho();
      for (const foto of fotos)
        await fotosRascunho.salvar(
          novaChave,
          foto.id,
          foto.arquivo,
          () =>
            chave === estado.chaveFotosRascunho &&
            repositorioRascunhos.lerGeracao() ===
              coordenadorRascunho.obterEstado().geracaoRascunho,
        );
      if (chave !== estado.chaveFotosRascunho) return;
      estado.chaveFotosRascunho = novaChave;
      estado.clonarFotosAoRestaurar = false;
      salvarRascunho(); // não reaponta para a cópia de fotos de outra aba
    }
    for (const foto of fotos) {
      const input = document.getElementById(foto.id);
      if (
        !input?.matches('input[type="file"][accept*="image"]') ||
        input.files.length ||
        fotosRascunhoEditadas.has(foto.id)
      )
        continue;
      const transferencia = new DataTransfer();
      transferencia.items.add(foto.arquivo);
      input.files = transferencia.files;
      if (!(await mostrarPreviaFoto(input)))
        throw new Error("Foto inválida no rascunho.");
    }
    if (fotos.length)
      avisarFotosRascunho("Fotos do rascunho recuperadas deste navegador.");
    atualizarEstadoEnvio();
  } catch {
    if (chave === estado.chaveFotosRascunho)
      avisarFotosRascunho(
        "Não foi possível recuperar as fotos do rascunho. Confira os anexos antes de continuar.",
        true,
      );
  }
}

export function descartarFotosRascunho() {
  const anterior = estado.chaveFotosRascunho;
  estado.chaveFotosRascunho = novaChaveFotosRascunho();
  fotosRascunhoEditadas.clear();
  document.getElementById("avisoFotosRascunho").classList.add("hidden");
  document.getElementById("avisoConflitoHistorico").classList.add("hidden");
  return fotosRascunho?.excluir(anterior).catch(() => {
    avisarFotosRascunho(
      "Não foi possível apagar as fotos locais do rascunho. Remova os dados do site nas configurações do navegador.",
      true,
    );
  });
}

export function configurarPreviewsFotos() {
  document
    .querySelectorAll('input[type="file"][accept*="image"]')
    .forEach((inp) => {
      if (inp.dataset.previewReady) return;
      inp.dataset.previewReady = "1";
      inp.addEventListener("change", async () => {
        if (await mostrarPreviaFoto(inp)) await salvarFotoRascunho(inp);
        atualizarEstadoEnvio();
      });
    });
}

export const cacheLinksFotos = new Map();

export const linksFotosEmAndamento = new Map();

export function validarLinkFotoPublica(...args) {
  return validarLinkFoto(...args);
}

export async function uploadFotoPublica(arquivo) {
  return enviarFotoPublica(arquivo, {
    fetch: (...args) => fetch(...args),
    FormData,
    AbortController,
    setTimeout: (...args) => setTimeout(...args),
    clearTimeout: (...args) => clearTimeout(...args),
  });
}

export async function obterLinkFotoPublica(arquivo) {
  // Reutiliza o mesmo pipeline de normalização do salvamento, sem EXIF do original.
  const base64 = await processarFotoArquivo(arquivo, "foto para compartilhar");
  const existente = cacheLinksFotos.get(base64);
  if (existente && Date.now() < existente.expiraEm) return existente.url;
  if (linksFotosEmAndamento.has(base64))
    return linksFotosEmAndamento.get(base64);
  const normalizado = arquivoDeFotoSalva(base64, "foto");
  if (!normalizado)
    throw new Error("A imagem não pôde ser preparada para gerar o link.");
  // Os hosts públicos recebem somente um arquivo por vez: evita rajadas de
  // uploads do mesmo navegador. Processamento local/deduplicação seguem em paralelo.
  const pendente = estado.filaUploadsFotos
    .then(() => uploadFotoPublica(normalizado))
    .then((url) => {
      // Cache somente em memória e curto: links externos podem expirar ou ser removidos.
      if (cacheLinksFotos.size >= 100)
        cacheLinksFotos.delete(cacheLinksFotos.keys().next().value);
      cacheLinksFotos.set(base64, {
        url,
        expiraEm: Date.now() + 15 * 60 * 1000,
      });
      return url;
    })
    .finally(() => linksFotosEmAndamento.delete(base64));
  estado.filaUploadsFotos = pendente.catch(() => {}); // Uma falha não bloqueia a próxima tentativa.
  linksFotosEmAndamento.set(base64, pendente);
  return pendente;
}

export function montarMensagemComLinksFotos(...args) {
  return mensagemComFotos(...args);
}

export async function enviarMensagemComFotos(
  numero,
  textoBase,
  arquivos,
  janelaWhatsApp = null,
  categorias = null,
) {
  const fecharJanela = () => {
    if (janelaWhatsApp && !janelaWhatsApp.closed) janelaWhatsApp.close();
  };
  if (!arquivos.length)
    return abrirWhatsApp(
      `https://wa.me/${numero}?text=${encodeURIComponent(textoBase)}`,
      janelaWhatsApp,
      true,
    );
  try {
    if (categorias && categorias.length !== arquivos.length)
      throw new Error("Categorias de fotos inconsistentes.");
    const urls = new Array(arquivos.length);
    let proximo = 0,
      concluidas = 0,
      falha = null;
    const gerarLinks = async () => {
      while (!falha && proximo < arquivos.length) {
        const indice = proximo++;
        try {
          urls[indice] = await obterLinkFotoPublica(arquivos[indice]);
          concluidas++;
          document.getElementById("textoBotaoEnvio").textContent =
            `Gerando links: ${concluidas} de ${arquivos.length} foto(s)...`;
        } catch (erro) {
          if (!falha) falha = new Error(`Foto ${indice + 1}: ${erro.message}`);
        }
      }
    };
    // Como no fluxo antigo, processa mais de uma foto por vez, mas limita a
    // concorrência e aguarda as requisições ativas antes de liberar novo envio.
    await Promise.all(
      Array.from({ length: Math.min(3, arquivos.length) }, gerarLinks),
    );
    if (falha) throw falha;
    // Só abre o WhatsApp se TODAS as fotos tiverem link válido. Nunca omite falhas.
    const texto = montarMensagemComLinksFotos(textoBase, urls, categorias);
    return abrirWhatsApp(
      `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`,
      janelaWhatsApp,
      true,
    );
  } catch (erro) {
    fecharJanela();
    throw erro;
  }
}

export function prepararFotosInterface() {
  estado.filaUploadsFotos = Promise.resolve();
}
