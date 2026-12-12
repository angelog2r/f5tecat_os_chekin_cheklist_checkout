// Comprovante solicitado: PDF local, consentimento explícito e entrega assistida.
// Nenhum arquivo é hospedado/enviado automaticamente; estado transitório por documento.
import { estado } from "./estado.mjs?v=12";
import { normalizarWhatsapp, whatsappValido } from "./contexto.mjs?v=12";
import {
  assinaturaRevisaoOS,
  getHistorico,
} from "./historico-repositorio.mjs?v=12";
import { gerarPDFA4, gerarPDFTermico } from "./pdf.mjs?v=12";
import { abrirWhatsApp } from "./acesso-navegacao.mjs?v=12";

let preparado = null;
let numeroAlvo = null;
let geracao = 0;
let compartilhando = false;
const campo = (id) => document.getElementById(id);
const respondeuSim = () =>
  document.querySelector('input[name="solicitacaoPDF"]:checked')?.value ===
  "Sim";
const formatoValido = (v) => ["a4", "58mm"].includes(v);
const botoesArquivo = [
  "btnCompartilharComprovantePDF",
  "btnBaixarComprovantePDF",
  "btnAbrirWhatsAppComprovantePDF",
];
const status = (texto) => {
  campo("comprovantePDFResultado").classList.remove("hidden");
  campo("statusComprovantePDF").textContent = texto;
};

export function atualizarSolicitacaoComprovantePDF() {
  const sim = respondeuSim();
  campo("campoFormatoComprovantePDF").classList.toggle("hidden", !sim);
  const formato = campo("formatoComprovantePDF");
  formato.disabled = !sim;
  formato.required = sim;
  if (!sim) formato.value = "";
}

export function pendenciaFormatoComprovantePDF() {
  return respondeuSim() && !formatoValido(campo("formatoComprovantePDF").value);
}

export function limparComprovantePDF() {
  geracao++;
  preparado = null;
  numeroAlvo = null;
  campo("comprovantePDFResultado").classList.add("hidden");
  campo("statusComprovantePDF").textContent = "";
  [...botoesArquivo, "btnTentarComprovantePDF"].forEach((id) =>
    campo(id).classList.add("hidden"),
  );
}

export async function prepararComprovanteSolicitado(numero) {
  limparComprovantePDF();
  let os;
  try {
    os = getHistorico().find((o) => o.numero === numero);
  } catch {
    status(
      "Não foi possível consultar a OS para preparar o comprovante. Reabra o histórico e tente novamente. Nenhum PDF foi enviado.",
    );
    return false;
  }
  // Dados antigos/sem resposta nunca equivalem a uma solicitação.
  if (
    os?.checkout?.solicitacaoPDF !== "Sim" ||
    !formatoValido(os.checkout.formatoComprovantePDF) ||
    !os.checkout.resumoFinalEnviado ||
    !["Concluído", "Cancelado", "Entregue"].includes(os.status)
  )
    return false;
  numeroAlvo = numero;
  const token = geracao,
    sessao = estado.osSessaoNumero,
    revisao = assinaturaRevisaoOS(os),
    formato = os.checkout.formatoComprovantePDF;
  status("Preparando o comprovante solicitado em PDF. Nenhum envio foi feito.");
  try {
    const opcoes = {
      baixar: false,
      somenteSnapshot: true,
      conteudo: {
        pdfIncluirCheckin: true,
        pdfIncluirLaudo: true,
        pdfIncluirCheckout: true,
        pdfIncluirFotosCheckin: true,
        pdfIncluirFotosCheckout: true,
      },
    };
    const resultado =
      formato === "58mm"
        ? await gerarPDFTermico(numero, 58, os, opcoes)
        : await gerarPDFA4(numero, os, opcoes);
    // Uma resposta tardia não pode repor PDF de outro atendimento ou revogado.
    if (token !== geracao || estado.osSessaoNumero !== sessao) return false;
    if (
      revisao !==
      assinaturaRevisaoOS(getHistorico().find((o) => o.numero === numero))
    )
      throw new Error("Revisão alterada");
    if (!resultado) throw new Error("PDF indisponível");
    const arquivo = new File([resultado.doc.output("blob")], resultado.nome, {
      type: "application/pdf",
    });
    if (!arquivo.size) throw new Error("PDF vazio");
    preparado = {
      arquivo,
      numero,
      revisao,
      cliente: os.cliente || {},
      formato,
    };
    botoesArquivo.forEach((id) => campo(id).classList.remove("hidden"));
    campo("btnAbrirWhatsAppComprovantePDF").disabled = !whatsappValido(
      preparado.cliente.telefone || "",
    );
    status(
      `PDF ${formato === "a4" ? "A4" : "58 mm"} pronto — OS ${numero}, ${os.cliente?.nome || "cliente"}${os.cliente?.telefone ? ` (${os.cliente.telefone})` : ""}. Escolha WhatsApp no compartilhamento e confira o destinatário. Se não houver suporte, baixe o arquivo e anexe-o na conversa. Nenhum envio foi confirmado.`,
    );
    return true;
  } catch {
    if (token === geracao) {
      preparado = null;
      status(
        "O histórico foi concluído, mas o PDF solicitado não pôde ser preparado. Tente novamente; não é necessário reenviar o histórico.",
      );
      campo("btnTentarComprovantePDF").classList.remove("hidden");
    }
    return false;
  }
}

function obterComprovanteValido() {
  if (!preparado) return null;
  let os;
  try {
    os = getHistorico().find((o) => o.numero === preparado.numero);
  } catch {
    status(
      "Não foi possível conferir a OS. Reabra o histórico antes de compartilhar o PDF.",
    );
    return null;
  }
  if (
    os?.checkout?.solicitacaoPDF !== "Sim" ||
    assinaturaRevisaoOS(os) !== preparado.revisao
  ) {
    preparado = null;
    botoesArquivo.forEach((id) => campo(id).classList.add("hidden"));
    campo("btnTentarComprovantePDF").classList.remove("hidden");
    status(
      "Esta OS mudou. Prepare novamente o PDF solicitado antes de compartilhar.",
    );
    return null;
  }
  return preparado;
}

function mensagemComprovante(pdf) {
  return `Olá${pdf.cliente.nome ? `, ${pdf.cliente.nome}` : ""}! Conforme solicitado, segue o comprovante do atendimento da OS ${pdf.numero} em PDF (${pdf.formato === "a4" ? "A4" : "58 mm"}). Equipe F5Tec`;
}

export async function compartilharComprovantePDF() {
  if (compartilhando) return false;
  const pdf = obterComprovanteValido();
  if (!pdf) return false;
  const dados = {
    files: [pdf.arquivo],
    title: `F5Tec — OS ${pdf.numero}`,
    text: mensagemComprovante(pdf),
  };
  compartilhando = true;
  campo("btnCompartilharComprovantePDF").disabled = true;
  try {
    if (!navigator.share || !navigator.canShare?.({ files: dados.files })) {
      status(
        "Este navegador não compartilha arquivos PDF. Baixe o PDF e abra a conversa do cliente para anexá-lo manualmente; abrir a conversa não anexa o arquivo.",
      );
      return false;
    }
    // Chamada no clique real, antes de qualquer await, preservando ativação do usuário.
    await navigator.share(dados);
    if (preparado === pdf)
      status(
        "PDF encaminhado ao compartilhamento do aparelho. Confira o destinatário e a confirmação do envio no WhatsApp; o site não confirma a entrega.",
      );
    return true;
  } catch (erro) {
    if (preparado === pdf)
      status(
        erro?.name === "AbortError"
          ? "Compartilhamento cancelado. Nenhum envio foi confirmado; você pode tentar novamente."
          : "Não foi possível compartilhar o PDF. Tente novamente ou baixe e anexe o arquivo na conversa do cliente.",
      );
    return false;
  } finally {
    compartilhando = false;
    campo("btnCompartilharComprovantePDF").disabled = false;
  }
}

export function baixarComprovantePDF() {
  const pdf = obterComprovanteValido();
  if (!pdf) return false;
  const url = URL.createObjectURL(pdf.arquivo);
  const link = document.createElement("a");
  link.href = url;
  link.download = pdf.arquivo.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  status(
    "Download do PDF solicitado iniciado. Anexe o arquivo à conversa correta antes de confirmar o envio; nenhum envio automático foi feito.",
  );
  return true;
}

export function abrirConversaComprovantePDF() {
  const pdf = obterComprovanteValido();
  if (!pdf) return false;
  if (!whatsappValido(pdf.cliente.telefone || "")) {
    status(
      "Telefone inválido. Corrija o cadastro desta OS e prepare novamente o PDF.",
    );
    return false;
  }
  status(
    "Conversa preparada. Anexe o PDF baixado e confira o destinatário antes de enviar. Abrir o WhatsApp não anexa nem envia o arquivo.",
  );
  return abrirWhatsApp(
    `https://wa.me/${normalizarWhatsapp(pdf.cliente.telefone)}?text=${encodeURIComponent(mensagemComprovante(pdf))}`,
  );
}

export function conectarComprovantePDF() {
  document
    .querySelectorAll('input[name="solicitacaoPDF"], #formatoComprovantePDF')
    .forEach((el) =>
      el.addEventListener("change", () => {
        limparComprovantePDF();
        atualizarSolicitacaoComprovantePDF();
      }),
    );
  campo("formOS").addEventListener("reset", limparComprovantePDF);
  campo("btnCompartilharComprovantePDF").addEventListener(
    "click",
    compartilharComprovantePDF,
  );
  campo("btnBaixarComprovantePDF").addEventListener(
    "click",
    baixarComprovantePDF,
  );
  campo("btnAbrirWhatsAppComprovantePDF").addEventListener(
    "click",
    abrirConversaComprovantePDF,
  );
  campo("btnTentarComprovantePDF").addEventListener("click", () => {
    if (numeroAlvo) void prepararComprovanteSolicitado(numeroAlvo);
  });
  atualizarSolicitacaoComprovantePDF();
}
