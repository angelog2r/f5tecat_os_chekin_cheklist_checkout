// contexto: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import { textoEvidenciaAceite } from "./workflow.mjs?v=26";
import { getHistorico } from "./historico-repositorio.mjs?v=26";
import { configuracao } from "../ambiente.mjs?v=26";
import * as utilitarios from "../../utils.mjs?v=26";
import { sessaoDocumento } from "../ambiente.mjs?v=26";
import * as dadosAtendimento from "../atendimento-dados.mjs?v=26";

export let CFG;

export let BASE_RECURSOS;

export let esc,
  sha256,
  validarCPF,
  mascaraCPF,
  mascaraTelefone,
  normalizarWhatsapp,
  whatsappValido,
  normalizarTexto,
  parseNumeroDecimal,
  calcularPagamento,
  proximoNumeroOS,
  sanitizarDados,
  validarHistorico,
  LIMITE_BACKUP_BYTES,
  descomprimirLZLimitado,
  validarTamanhoFoto,
  validarCabecalhoFoto,
  LIMITE_FOTO_PIXELS;

export let NUMERO_CLIENTE;

export let STORAGE_KEY;

export let URL_BASE_OFICIAL;

export let STATUS_OS;

export const HORARIO_MIN = 9;

export const HORARIO_MAX = 17;

export const obterResumoTermos = () => {
  const tpl = document.getElementById("resumoTermosWhatsapp");
  if (!tpl) return "";
  return tpl.content.textContent
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n")
    .replace(
      "Termos completos: *Lidos e aceitos digitalmente*",
      textoEvidenciaAceite(),
    );
};

export function obterTermosCompletos() {
  const box = document.querySelector(".terms-box");
  if (!box) return "";
  // Independente de layout: a caixa está oculta nas abas técnicas. Preserve
  // parágrafos e quebras sem resumir, recortar ou depender de innerText.
  const copia = box.cloneNode(true);
  if (ehPCAtual())
    copia
      .querySelectorAll('[data-termos-perfil="movel"]')
      .forEach((el) => el.remove());
  copia.querySelectorAll("br").forEach((el) => el.replaceWith("\n"));
  copia.querySelectorAll("p").forEach((el) => {
    el.prepend("\n");
    el.append("\n");
  });
  return copia.textContent
    .replace(/\r/g, "")
    .split("\n")
    .map((linha) => linha.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function primeiroNomeCliente() {
  const nomeCompleto = nomeCompletoCliente();
  return nomeCompleto.split(/\s+/)[0] || "cliente";
}

export function nomeCompletoCliente() {
  const nomePreenchido = document.getElementById("cliente")?.value.trim();
  if (nomePreenchido) return nomePreenchido;
  if (!estado.osSessaoNumero) return "";
  return (
    getHistorico()
      .find((os) => os.numero === estado.osSessaoNumero)
      ?.cliente?.nome?.trim() || ""
  );
}

export function modeloAparelho() {
  const m = document.getElementById("marca").value.trim();
  const mo = document.getElementById("modelo").value.trim();
  return `${m} ${mo}`.trim() || "aparelho";
}

export let sessao;

export const ajustesChecklist = {};

export const saidaPorEscolha = new Set();

export function novaChaveFotosRascunho() {
  return (
    globalThis.crypto?.randomUUID?.() ||
    `rascunho-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );
}

export const fotosRascunhoEditadas = new Set();

export let TAXAS_PARCELAMENTO;

export let itensTriagem,
  itensHardware,
  fotosEntradaIds,
  fotosSaidaCapturaIds,
  fotosComodatoEntradaIds,
  fotosComodatoSaidaIds,
  CALENDARIOS;

export const cfgCalendario = (chave) =>
  CALENDARIOS[chave] || CALENDARIOS.retirada;

export function hardwareAtual() {
  return dadosAtendimento.obterItensHardware(
    estado.perfilChecklist ??
      dadosAtendimento.perfilDoTipo(document.getElementById("tipo")?.value),
  );
}
export function ehPCAtual() {
  return (
    (estado.perfilChecklist ??
      dadosAtendimento.perfilDoTipo(document.getElementById("tipo")?.value)) ===
    "pc"
  );
}
export function triagemAtual() {
  return itensTriagem.filter((item) => item.id !== "comodato" || !ehPCAtual());
}

export function prepararContexto() {
  window.F5TECBoot?.checkpoint(1);
  CFG = configuracao;
  BASE_RECURSOS = new URL("../../", import.meta.url);
  ({
    escapeHTML: esc,
    sha256,
    validarCPF,
    mascaraCPF,
    mascaraTelefone,
    normalizarWhatsapp,
    whatsappValido,
    normalizarTexto,
    parseNumeroDecimal,
    calcularPagamento,
    proximoNumeroOS,
    sanitizarDados,
    validarHistorico,
    LIMITE_BACKUP_BYTES,
    descomprimirLZLimitado,
    validarTamanhoFoto,
    validarCabecalhoFoto,
    LIMITE_FOTO_PIXELS,
  } = utilitarios);
  NUMERO_CLIENTE = CFG.numeroWhatsapp;
  STORAGE_KEY = CFG.storageKey;
  URL_BASE_OFICIAL = CFG.urlBaseOficial;
  STATUS_OS = CFG.statusOS;

  sessao = sessaoDocumento;
  estado.ultimoFocoAntesDialog = null;
  estado.ultimoFocoAntesCalendario = null;
  estado.ultimoFocoAntesPDF = null;
  estado.sequenciaPadrao = [];
  estado.validacaoIniciada = false;
  estado.financeiroAprovado = false;
  estado.osSessaoNumero = null;
  estado.filtroHistoricoAtual = "Todos";
  estado.preOrcamentoEnviado = false;
  estado.preOrcamentoSalvoLocal = false;
  estado.laudoSaidaEnviado = false;
  estado.laudoSaidaSalvoLocal = false;
  estado.resumoFinalEnviado = false;
  estado.referenciaLinkPendente = null;
  estado.statusOSAtual = "Pré-Check-in Recebido";
  estado.revisaoEdicaoPDF = null;
  estado.osEmEdicaoPDF = null;
  estado.debounceEnvioId = null;
  estado.registrosOS = [];
  estado.proximoRegistroId = 1;

  estado.perfilChecklist = null;
  estado.moDispensada = false;
  estado.registrosCancelados = [];

  estado.ultimoServicoAutomatico = "";
  estado.servicosManuais = false;
  estado.conflitoHistorico = false;
  estado.revisaoOSSessao = null;
  estado.chaveFotosRascunho = novaChaveFotosRascunho();

  estado.salvandoRascunhoId = null;
  estado.ocultarAvisoRascunhoId = null;
  estado.carregandoRascunho = false;
  estado.debounceBuscaId = null;
  TAXAS_PARCELAMENTO = CFG.taxasParcelamento;
  ({
    itensTriagem,
    itensHardware,
    fotosEntradaIds,
    fotosSaidaCapturaIds,
    fotosComodatoEntradaIds,
    fotosComodatoSaidaIds,
    CALENDARIOS,
  } = dadosAtendimento);
  estado.calendarioAtual = "retirada";
  estado.mesExibidoCalendario = new Date();
  estado.dataRascunhoCalendario = "";
}
