/* #region [BLOCO 01: GUARD DE CARREGAMENTO, ESTADO GLOBAL E CONSTANTES] - INÍCIO */
"use strict";
if (!window.F5TEC_CONFIG || !window.F5TECUtils) {
  const errEl = document.createElement("p");
  errEl.setAttribute("role", "alert");
  errEl.style.cssText = "padding:24px;color:#fca5a5;font-family:sans-serif;";
  errEl.textContent = "Erro de carregamento: config.js ou utils.js não foram encontrados. Recarregue a página.";
  document.body.replaceChildren(errEl);
  throw new Error("Config/utils não carregados");
}

window.F5TECBoot?.checkpoint(1);

const CFG = window.F5TEC_CONFIG;
// Resolve bibliotecas pela localização deste script compartilhado, não pela página.
const BASE_RECURSOS = new URL("./", document.currentScript?.src || document.baseURI);
const {
  escapeHTML: esc, sha256, validarCPF, mascaraCPF, mascaraTelefone,
  normalizarWhatsapp, whatsappValido, normalizarTexto, parseNumeroDecimal,
  calcularPagamento, proximoNumeroOS, sanitizarDados, validarHistorico, LIMITE_BACKUP_BYTES,
  descomprimirLZLimitado, validarTamanhoFoto, validarCabecalhoFoto, LIMITE_FOTO_PIXELS
} = window.F5TECUtils;

const NUMERO_CLIENTE = CFG.numeroWhatsapp;
const STORAGE_KEY = CFG.storageKey;
const URL_BASE_OFICIAL = CFG.urlBaseOficial;
const STATUS_OS = CFG.statusOS;

const HORARIO_MIN = 9;
const HORARIO_MAX = 17;

const obterResumoTermos = () => {
  const tpl = document.getElementById("resumoTermosWhatsapp");
  if (!tpl) return "";
  return tpl.content.textContent.split("\n").map(l => l.trim()).filter(Boolean).join("\n").replace("Termos completos: *Lidos e aceitos digitalmente*", textoEvidenciaAceite());
};
function obterTermosCompletos() {
  const box = document.querySelector(".terms-box");
  if (!box) return "";
  // Independente de layout: a caixa está oculta nas abas técnicas. Preserve
  // parágrafos e quebras sem resumir, recortar ou depender de innerText.
  const copia = box.cloneNode(true);
  copia.querySelectorAll('br').forEach(el => el.replaceWith('\n'));
  copia.querySelectorAll('p').forEach(el => { el.prepend('\n'); el.append('\n'); });
  return copia.textContent.replace(/\r/g, '').split('\n').map(linha => linha.trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
function primeiroNomeCliente() {
  const nomeCompleto = nomeCompletoCliente();
  return nomeCompleto.split(/\s+/)[0] || "cliente";
}
function nomeCompletoCliente() {
  const nomePreenchido = document.getElementById("cliente")?.value.trim();
  if (nomePreenchido) return nomePreenchido;
  if (!osSessaoNumero) return "";
  return getHistorico().find(os => os.numero === osSessaoNumero)?.cliente?.nome?.trim() || "";
}
function modeloAparelho() {
  const m = document.getElementById("marca").value.trim();
  const mo = document.getElementById("modelo").value.trim();
  return `${m} ${mo}`.trim() || "aparelho";
}

let modoAtual = "cliente", abasProtegidasDesbloqueadas = false, modoProtegidoPendente = null;
let ultimoFocoAntesDialog = null, ultimoFocoAntesCalendario = null, ultimoFocoAntesPDF = null, sequenciaPadrao = [], validacaoIniciada = false;
let financeiroAprovado = false, osSessaoNumero = null, filtroHistoricoAtual = "Todos";
let preOrcamentoEnviado = false;
let laudoSaidaEnviado = false, resumoFinalEnviado = false, referenciaLinkPendente = null;
let statusOSAtual = "Pré-Check-in Recebido";
let revisaoEdicaoPDF = null;
let osEmEdicaoPDF = null, debounceEnvioId = null, registrosOS = [], proximoRegistroId = 1;
const ajustesChecklist = {};
let moDispensada = false, registrosCancelados = [];
const saidaPorEscolha = new Set();
let ultimoServicoAutomatico = "", servicosManuais = false;
let enviando = false;
let conflitoHistorico = false, revisaoOSSessao = null;
function novaChaveFotosRascunho() {
  return globalThis.crypto?.randomUUID?.() || `rascunho-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
let chaveFotosRascunho = novaChaveFotosRascunho();
const fotosRascunhoEditadas = new Set();
let salvandoRascunhoId = null, ocultarAvisoRascunhoId = null, carregandoRascunho = false, debounceBuscaId = null;

const TAXAS_PARCELAMENTO = CFG.taxasParcelamento;
const itensTriagem = [
  { id:"caiu", label:"Caiu?", opcoes:["Sim","Não","Não sei"] },
  { id:"molhou", label:"Molhou?", opcoes:["Sim","Não","Não sei"] },
  { id:"liga", label:"Liga?", opcoes:["Sim","Não","Reiniciando"] },
  { id:"travado", label:"Travado?", opcoes:["Sim","Não"] },
  { id:"carrega", label:"Carrega?", opcoes:["Sim","Não"] },
  { id:"assistencia", label:"Já foi à assistência?", opcoes:["Sim","Não"] },
  { id:"comodato", label:"Precisa de Aparelho Reserva?", opcoes:["Sim (Sujeito a disponibilidade)","Não"] }
];
const itensHardware = ["Aro","Tampa","Lentes da câmera","Tela","Bateria","Carregamento","Auricular","Campainha Viva-voz","Microfone 1","Microfone 2","Conector Fone","Conector USB","Câmera frontal","Câmera traseira","Flash","Wi-Fi, Bluetooth e GPS","Rede móvel","Chip e cartão de memória","Botão +","Botão -","Botão Power","Botão Biometria","Botão Assistente","Vibracall","Aproximação"];
const fotosEntradaIds = ["fotoEntrada1","fotoEntrada2","fotoEntrada3","fotoEntrada4","fotoEntrada5","fotoEntrada6"];
const fotosSaidaCapturaIds = ["fotoSaida1","fotoSaida2","fotoSaida7","fotoSaida3","fotoSaida4","fotoSaida5","fotoSaida6"];
const fotosComodatoEntradaIds = ["comodatoFotoFrente","comodatoFotoVerso","comodatoFotoIMEI"];
const fotosComodatoSaidaIds = ["comodatoDevFrente","comodatoDevVerso","comodatoDevIMEI"];
const CALENDARIOS = {
  retirada:    { titulo:"Selecionar data e horário de coleta do aparelho",   input:"dataHoraRetirada",       botao:"abrirCalendarioRetirada",       valor:"valorDataHoraRetirada",       confirmacao:"confirmacaoDataHoraRetirada" },
  coleta:      { titulo:"Selecionar nova data e horário de coleta",          input:"dataHoraColetaTecnico",  botao:"abrirCalendarioColetaTecnico",  valor:"valorDataHoraColetaTecnico",  confirmacao:"confirmacaoDataHoraColetaTecnico" },
  agendamento: { titulo:"Selecionar data e horário de entrega/retirada",     input:"dataHoraAgendamento",    botao:"abrirCalendarioAgendamento",    valor:"valorDataHoraAgendamento",    confirmacao:"confirmacaoDataHoraAgendamento" }
};
let calendarioAtual = "retirada";
let mesExibidoCalendario = new Date(), dataRascunhoCalendario = "";
const cfgCalendario = chave => CALENDARIOS[chave] || CALENDARIOS.retirada;
/* #endregion */

/* #region [BLOCO 02: HELPERS, DIÁLOGOS E WHATSAPP DO CLIENTE] - INÍCIO */
const fmtMoeda = v => Number(v || 0).toLocaleString("pt-BR", { style:"currency", currency:"BRL" });
const fmtPct = v => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits:2 });
const fmtData = iso => { try { return new Date(iso).toLocaleString("pt-BR"); } catch { return iso || ""; } };
const registrosSelecionados = () => registrosOS.filter(r => r.selecionado !== false);
const totalCat = cat => registrosSelecionados().filter(r => r.categoria === cat).reduce((t,r) => t + (r.quantidade * r.valor), 0);
const radioValor = n => { const el = document.querySelector(`input[name="${n}"]:checked, select[name="${n}"]`); return el?.value || "Não informado"; };
// WhatsApp usa um asterisco por lado, sem espaços junto aos delimitadores.
function respostaEmNegritoWhatsApp(valor) {
  const texto = String(valor || "").replace(/\*/g, "").replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\s+/g, " ").trim();
  return `*${texto || "—"}*`;
}
const formatarMensagemWhatsApp = texto => String(texto).replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\uFE0E\uFE0F\u200D\u20E3\u{E0020}-\u{E007F}]/gu, (c, i, original) => c === "⭐" || (c === "\uFE0F" && original[i - 1] === "⭐") ? c : "").replace(/[ \t]+\n/g, "\n");

function obterDiaSemanaLocal(valor) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}$/.exec(valor);
  if (!m) return "";
  const ano = Number(m[1]), mes = Number(m[2]), dia = Number(m[3]);
  const data = new Date(ano, mes - 1, dia);
  if (data.getFullYear() !== ano || data.getMonth() !== mes - 1 || data.getDate() !== dia) return "";
  return data.toLocaleDateString("pt-BR", { weekday: "long" });
}

function formatarDataHoraLocal(valor) {
  if (!valor) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(valor);
  if (m) {
    const diaSemana = obterDiaSemanaLocal(valor);
    if (diaSemana) return `${diaSemana}, ${m[3]}/${m[2]}/${m[1]} às ${m[4]}:${m[5]}`;
  }
  return valor;
}

function horarioComercial(horario) {
  if (!horario || !/^\d{2}:\d{2}$/.test(horario)) return false;
  const h = Number(horario.slice(0, 2)), m = Number(horario.slice(3, 5));
  if (h > 23 || m > 59) return false;
  const minutos = h * 60 + m;
  return minutos >= HORARIO_MIN * 60 && minutos <= HORARIO_MAX * 60;
}

function mostrarOpcoesDialogo(mensagem, titulo, opcoes) {
  return new Promise(resolve => {
    const dlg = document.getElementById("dialogoModal");
    const focoAnterior = document.activeElement;
    document.getElementById("dialogoTitulo").textContent = titulo;
    document.getElementById("dialogoMensagem").textContent = mensagem;
    const container = document.getElementById("dialogoBotoes"); container.replaceChildren();
    opcoes.forEach(op => {
      const btn = document.createElement("button");
      btn.type = "submit"; btn.value = op.valor; btn.textContent = op.label;
      if (op.primario) btn.classList.add("btn-primary");
      container.appendChild(btn);
    });
    dlg.returnValue = "";
    const h = () => {
      dlg.removeEventListener("close", h);
      if (focoAnterior?.focus && document.contains(focoAnterior)) {
        try { focoAnterior.focus(); } catch {}
      }
      resolve(dlg.returnValue);
    };
    dlg.addEventListener("close", h); dlg.showModal();
  });
}
const mostrarAlerta = (msg, titulo) => mostrarOpcoesDialogo(msg, titulo || "Aviso", [{ valor:"ok", label:"OK", primario:true }]);
async function confirmarAcao(msg, titulo, ok, cancel) {
  const r = await mostrarOpcoesDialogo(msg, titulo || "Confirmar", [{ valor:"cancel", label:cancel||"Cancelar" }, { valor:"ok", label:ok||"Confirmar", primario:true }]);
  return r === "ok";
}

function getWhatsappCliente() {
  const raw = document.getElementById("telefone")?.value || "";
  return whatsappValido(raw) ? normalizarWhatsapp(raw) : null;
}
/* #endregion */

/* #region [BLOCO 03: LÓGICA DE NEGÓCIO, COMODATO, STATUS E AGENDAMENTO] - INÍCIO */
function atualizarCamposComodato() {
  const simCliente = radioValor("comodato").startsWith("Sim");
  const temDisp = radioValor("disponibilidadeComodato") === "Sim";
  const requerDadosComodato = simCliente && modoAtual === "tecnico" && temDisp;
  document.querySelectorAll('input[name="disponibilidadeComodato"]').forEach(el => { el.required = simCliente && modoAtual === "tecnico"; });
  document.getElementById("areaComodato").classList.toggle("hidden", !simCliente || modoAtual !== "tecnico");
  document.getElementById("avisoComodatoIndisponivel").classList.toggle("hidden", !simCliente || modoAtual !== "tecnico" || radioValor("disponibilidadeComodato") !== "Não");
  atualizarVisibilidadeAgendamentoColeta();
  document.getElementById("avisoComodatoCliente").classList.toggle("hidden", !simCliente || modoAtual === "tecnico");
  ["comodatoMarca","comodatoModelo","comodatoCor","comodatoObservacao","comodatoFotoFrente","comodatoFotoVerso"].forEach(id => { const el = document.getElementById(id); if (el) el.required = requerDadosComodato; });
  if (simCliente && modoAtual === "tecnico") {
    document.getElementById("camposComodato").classList.toggle("hidden", !temDisp);
  } else {
    document.getElementById("camposComodato").classList.add("hidden");
  }
}

function atualizarVisibilidadeAgendamentoColeta() {
  const coleta = document.getElementById("servicoEntrega").value === "Sim";
  const comodatoSolicitado = radioValor("comodato").startsWith("Sim");
  document.getElementById("areaAgendamentoColeta").classList.toggle("hidden", modoAtual !== "tecnico" || (!coleta && !comodatoSolicitado));
  document.getElementById("informacoesAgendamentoColeta").classList.toggle("hidden", !coleta);
  document.getElementById("areaBotaoPropostaAgendamento").classList.toggle("hidden", modoAtual !== "tecnico" || (!coleta && !comodatoSolicitado));
}

function pendenciasComodatoTecnico() {
  const pendencias = [];
  if (!radioValor("comodato").startsWith("Sim")) return pendencias;
  const disponibilidade = radioValor("disponibilidadeComodato");
  if (disponibilidade === "Não") return pendencias;
  if (disponibilidade !== "Sim") return [{ texto: "Confirme se há aparelho em comodato disponível (aba 2).", modo: "tecnico", seletor: 'input[name="disponibilidadeComodato"]' }];
  const campos = { comodatoMarca: "marca", comodatoModelo: "modelo", comodatoCor: "cor", comodatoObservacao: "estado / observação" };
  Object.entries(campos).forEach(([id, nome]) => {
    if (!document.getElementById(id).value.trim()) pendencias.push({ texto: `Comodato: preencha ${nome} (aba 2).`, modo: "tecnico", seletor: `#${id}` });
  });
  [["comodatoFotoFrente", "frente"], ["comodatoFotoVerso", "verso"]].forEach(([id, nome]) => {
    if (!document.getElementById(id).files.length && !obterFotoSalva("checkin", id)) pendencias.push({ texto: `Comodato: anexe a foto de ${nome} (aba 2).`, modo: "tecnico", seletor: `#${id}` });
  });
  return pendencias;
}

function atualizarAreaComodatoDevolucao() {
  const area = document.getElementById("areaComodatoDevolucao");
  if (!area) return;
  const mostrar = temComodatoDisponibilizado() && modoAtual === "checkout";
  document.getElementById("controleOcorrenciaComodato").classList.toggle("hidden", !mostrar);
  area.classList.toggle("hidden", modoAtual !== "checkout");
  document.getElementById("camposRecolhimentoComodato").classList.toggle("hidden", !mostrar);
  const recolhido = document.getElementById("chkComodatoRecolhido").checked;
  const solicitado = radioValor("comodato").startsWith("Sim");
  document.getElementById("statusRecolhimentoComodato").textContent = mostrar
    ? (recolhido ? "Recolhimento registrado. Confira o estado e as fotos abaixo." : "Recolhimento pendente. Registre o estado e as fotos quando receber o aparelho.")
    : (solicitado && radioValor("disponibilidadeComodato") !== "Não" ? "Disponibilidade do comodato ainda não confirmada na aba 2." : "Nenhum aparelho em comodato disponibilizado neste atendimento.");
  const linhaRecolhimento = document.getElementById("linhaChkComodato");
  const checkboxRecolhimento = document.getElementById("chkComodatoRecolhido");
  if (linhaRecolhimento) linhaRecolhimento.classList.toggle("hidden", !mostrar);
  if (checkboxRecolhimento) checkboxRecolhimento.required = mostrar;
  document.querySelectorAll('input[name="comodatoEstadoDevolucao"]').forEach((el, idx) => { el.required = mostrar && idx === 0; });
  const observacao = document.getElementById("comodatoObsDevolucao");
  if (observacao) observacao.required = false;
  ["comodatoDevFrente","comodatoDevVerso","comodatoDevIMEI"].forEach(id => {
    const el = document.getElementById(id); if (el) el.required = mostrar;
  });
  if (!mostrar) return;
  const info = document.getElementById("infoComodatoDevolucao");
  const marca = document.getElementById("comodatoMarca").value.trim() || "—";
  const modelo = document.getElementById("comodatoModelo").value.trim() || "—";
  const cor = document.getElementById("comodatoCor").value.trim();
  const obs = document.getElementById("comodatoObservacao").value.trim();
  info.innerHTML = `<div><strong>Aparelho emprestado:</strong> ${esc(marca)} ${esc(modelo)}${cor ? ` (${esc(cor)})` : ""}</div><div><strong>Estado na entrega do comodato:</strong> ${esc(obs || "—")}</div>`;
}

function atualizarStatusReparo() {
  const s = radioValor("statusReparo");
  const cancelamento = s === "Cancelamento";
  document.getElementById("avisoCheckoutReprovado").classList.toggle("hidden", !cancelamento);
  document.querySelector("#btnEnviarLaudoSaida span").textContent = cancelamento ? "Enviar relatório de saída sem reparo e taxas" : "Enviar relatório de reparo e testes e pagamento";
  document.getElementById("laudoCheckoutNormal").innerHTML = cancelamento
    ? "<strong>Relatório de Saída sem Reparo:</strong> Aparelho devolvido sem reparo. Confira o estado de saída e o checklist antes de fechar a OS."
    : "<strong>Relatório de Reparo e Testes:</strong> Aparelho testado e pronto. Confira o checklist de finalização abaixo antes de fechar a OS.";
  document.getElementById("avisoReprovadoModo").classList.toggle("hidden", s !== "Reprovado");
  document.getElementById("areaComprovanteReprovado").classList.toggle("hidden", !cancelamento);
  if (cancelamento && !document.getElementById("servicosRealizados").value.trim()) {
    document.getElementById("servicosRealizados").value = "Nenhum serviço realizado (cancelamento).";
  } else if (!cancelamento && document.getElementById("servicosRealizados").value.trim() === "Nenhum serviço realizado (cancelamento).") {
    document.getElementById("servicosRealizados").value = "";
  }
  const blocoTaxas = document.getElementById("blocoTaxasReprovado");
  const usaDeslocamento = document.getElementById("chkTaxaDeslocamento").checked;
  document.getElementById("inputDistancia").required = cancelamento && usaDeslocamento;
  document.getElementById("campoDistanciaDeslocamento").classList.toggle("hidden", !usaDeslocamento);
  if (cancelamento) {
    const reparos = registrosOS.filter(r => !String(r.id).startsWith("taxa_"));
    if (reparos.length) {
      registrosCancelados = [...new Map([...registrosCancelados, ...reparos].map(r => [r.id, { ...r }])).values()];
      registrosOS = registrosOS.filter(r => ["taxa_Taxa de Diagnóstico", "taxa_Taxa de Deslocamento"].includes(r.id));
      itensHardware.forEach((_, i) => { if (radioValor(`hw_${i}`) === "Defeito") ajustesChecklist[`hw_${i}`] = { ...(ajustesChecklist[`hw_${i}`] || {}), removido: true }; });
      moDispensada = true;
      renderizarRegistrosOS();
    }
    document.getElementById("avisoReprovado").classList.remove("hidden");
    blocoTaxas.classList.remove("hidden");
    const chk = document.getElementById("chkTaxaDiagnostico");
    const decisao = campoWorkflow("decisaoTaxaDiagnostico");
    if (!decisao.value) decisao.value = "cobrar";
    if (chk.checked !== (decisao.value === "cobrar")) { chk.checked = decisao.value === "cobrar"; adicionarTaxaDiagnostico(); }
  } else {
    if (registrosCancelados.length) {
      const restaurados = registrosCancelados; registrosCancelados = [];
      registrosOS.push(...restaurados.filter(r => !registrosOS.some(atual => atual.id === r.id)));
      reconstruirAjustesChecklist(); renderizarRegistrosOS();
    }
    document.getElementById("avisoReprovado").classList.add("hidden");
    blocoTaxas.classList.add("hidden");
    const chk = document.getElementById("chkTaxaDiagnostico");
    if (chk.checked) { chk.checked = false; adicionarTaxaDiagnostico(); }
    const chkD = document.getElementById("chkTaxaDeslocamento");
    if (chkD.checked) { chkD.checked = false; toggleTaxaDeslocamento(); }
  }
  if (modoAtual === "os" && cancelamento && !["Concluído", "Entregue"].includes(statusOSAtual)) atualizarStatusOS("Reprovado");
  if (modoAtual === "os" && !["Aprovado", "Aguardando Peça", "Em Manutenção", "Check-out Concluído", "Agendamento de Entrega", "Entregue", "Concluído", "Sem Reparo", "Cancelado", "Orçamento Final Enviado"].includes(statusOSAtual)) {
    if (s === "Cancelamento") atualizarStatusOS("Reprovado");
    else if ((s === "Reprovado" || s === "Pendente") && preOrcamentoEnviado) atualizarStatusOS("Em Orçamento");
  }
  atualizarEstadoEnvio();
}

function atualizarCamposEntregaFinal() {
  const tipo = document.getElementById("tipoEntregaFinal").value;
  const isTeleBusca = tipo === "Tele-busca e Entrega";
  const isRetirada = tipo === "Retirada na loja";
  const mostra = isTeleBusca || isRetirada;
  document.getElementById("camposEntregaFinal").classList.toggle("hidden", !mostra);
  const chkMesmo = document.getElementById("chkMesmoEndereco");
  const enderecoFinal = document.getElementById("enderecoEntregaFinal");
  const linhaMesmo = chkMesmo ? chkMesmo.closest("label") : null;
  const campoEndereco = enderecoFinal ? enderecoFinal.closest(".field") : null;
  if (linhaMesmo) linhaMesmo.classList.toggle("hidden", !isTeleBusca);
  if (campoEndereco) campoEndereco.classList.toggle("hidden", !isTeleBusca);
  if (enderecoFinal) {
    enderecoFinal.required = isTeleBusca && !chkMesmo.checked;
    if (!isTeleBusca || !chkMesmo.checked) enderecoFinal.disabled = false;
  }
  const dataHoraAg = document.getElementById("dataHoraAgendamento");
  if (dataHoraAg) dataHoraAg.required = mostra;
  atualizarDiaSemanaAgendamento();
  atualizarVisibilidadeChecklistFinalizacao();
  atualizarEstadoEnvio();
}

function copiarEnderecoColeta() {
  const chk = document.getElementById("chkMesmoEndereco"), campo = document.getElementById("enderecoEntregaFinal");
  const origem = document.getElementById("enderecoEntrega").value.trim();
  if (chk.checked) {
    if (!origem) { mostrarAlerta("Preencha o endereço na aba 1 (Triagem e Check-in) primeiro.", "Endereço vazio"); chk.checked = false; return; }
    campo.value = origem; campo.disabled = true; campo.required = false;
  } else { campo.disabled = false; campo.required = true; }
}

function isAgendamentoColetaConfirmado() {
  const servico = document.getElementById("servicoEntrega").value;
  if (servico !== "Sim") return true;
  const conf = radioValor("confirmacaoAgendamento");
  if (conf === "Sim") return true;
  if (conf === "Não") {
    const novaData = document.getElementById("dataHoraColetaTecnico").value.trim();
    const clienteConf = radioValor("clienteConfirmouAgendamento");
    return Boolean(novaData) && clienteConf === "Sim";
  }
  return false;
}

function isBancadaLiberada() {
  return isAgendamentoColetaConfirmado() && document.getElementById('aparelhoRecebido').checked;
}
function statusAtualDaColeta() {
  if (document.getElementById("servicoEntrega").value !== "Sim") return "Pré-Check-in Recebido";
  if (isAgendamentoColetaConfirmado()) return "Agendamento";
  return radioValor("confirmacaoAgendamento") === "Não" ? "Agendamento Pendente" : "Pré-Check-in Recebido";
}
function atualizarConfirmacaoCliente() {
  const doCliente = document.getElementById("origemDataColeta").value === "Cliente";
  document.getElementById("rotuloRespostaNovaData").textContent = doCliente ? "A assistência aceitou a nova data proposta pelo cliente? *" : "O cliente aceitou a nova data proposta pela assistência? *";
  document.getElementById("textoAceiteNovaData").textContent = doCliente ? "Aceito pela assistência" : "Aceito pelo cliente";
  document.getElementById("textoRecusaNovaData").textContent = doCliente ? "Recusado pela assistência" : "Recusado pelo cliente";
  document.getElementById("textoAguardandoNovaData").textContent = doCliente ? "Aguardando resposta da assistência" : "Aguardando resposta do cliente";
  document.getElementById("resumoStatusColeta").textContent = resumoAgendamentoColeta().replace(/\*/g, "");
  const campo = document.getElementById("campoConfirmacaoCliente");
  const prop = document.getElementById("servicoEntrega").value === "Sim" && radioValor("confirmacaoAgendamento") === "Não";
  campo.classList.toggle("hidden", !prop);
  if (["Pré-Check-in Recebido", "Agendamento Pendente", "Agendamento"].includes(statusOSAtual)) {
    atualizarStatusOS(statusAtualDaColeta());
  }
  atualizarVisibilidadeAgendamentoColeta();
  atualizarBloqueioBancada();
  atualizarEstadoEnvio();
}

function atualizarBloqueioBancada() {
  const aviso = document.getElementById("avisoAgendamentoPendente");
  const bloco = document.getElementById("blocoBancada");
  if (!aviso || !bloco) return;
  const agendado = isAgendamentoColetaConfirmado();
  const recebido = document.getElementById('aparelhoRecebido');
  recebido.disabled = !agendado;
  document.getElementById('ajudaRecebimentoBancada').textContent = !agendado ? 'Confirme primeiro o agendamento da coleta.' : 'Escolha Sim somente após receber o aparelho para liberar fotos, checklist e diagnóstico.';
  const liberada = isBancadaLiberada();
  aviso.querySelector("strong").textContent = agendado ? "Aguardando recebimento do aparelho" : "Aguardando confirmação do agendamento";
  aviso.classList.toggle("hidden", liberada);
  bloco.classList.toggle("bloqueado", !liberada);
  bloco.inert = !liberada;
  if (!liberada) {
    let txt = agendado ? "Ao receber o aparelho, marque a confirmação acima para liberar a bancada." : "Confirme o horário com o cliente antes de iniciar o check-in de bancada.";
    const conf = radioValor("confirmacaoAgendamento");
    if (conf === "Não" && document.getElementById("dataHoraColetaTecnico").value) {
      const clienteConf = radioValor("clienteConfirmouAgendamento");
      if (clienteConf === "Propor") txt = "Escolha a nova data no calendário e reenvie a proposta ao cliente.";
      else if (clienteConf !== "Sim") txt = "Envie a nova proposta de data via WhatsApp e aguarde a confirmação do cliente.";
    } else if (conf === "Não") txt = "Selecione a nova data proposta para o cliente.";
    document.getElementById("avisoAgendamentoPendenteTexto").textContent = txt;
  }
}

function temComodatoDisponibilizado() {
  return radioValor("comodato").startsWith("Sim") && radioValor("disponibilidadeComodato") === "Sim";
}
function resumoDisponibilidadeComodato() {
  if (!radioValor("comodato").startsWith("Sim")) return "O cliente informou que não precisa de aparelho em comodato.";
  const disponibilidade = radioValor("disponibilidadeComodato");
  if (disponibilidade === "Não") return "No momento, não há aparelho de comodato disponível. O atendimento seguirá sem aparelho reserva.";
  if (disponibilidade !== "Sim") return "A disponibilidade do aparelho de comodato ainda será confirmada.";
  const marca = document.getElementById("comodatoMarca").value.trim();
  const modelo = document.getElementById("comodatoModelo").value.trim();
  const cor = document.getElementById("comodatoCor").value.trim();
  const obs = document.getElementById("comodatoObservacao").value.trim();
  let texto = `Há aparelho de comodato disponível${marca || modelo ? `: *${`${marca} ${modelo}`.trim()}${cor ? ` (${cor})` : ""}*` : ""}.`;
  if (obs) texto += `\nEstado / Obs.: *${obs}*`;
  return texto;
}

function resumoAgendamentoColeta() {
  const conf = radioValor("confirmacaoAgendamento"), preferida = formatarDataHoraLocal(document.getElementById("dataHoraRetirada").value.trim()) || "a combinar";
  let texto = `Proposta inicial do cliente: *${preferida}*.\nResposta da assistência: *${conf === "Sim" ? "Aceita" : conf === "Não" ? "Recusada" : "Aguardando análise"}*.`;
  if (conf === "Sim") return texto + "\nHorário solicitado confirmado entre cliente e assistência.";
  const nova = document.getElementById("dataHoraColetaTecnico").value.trim();
  if (conf !== "Não" || !nova) return texto + "\nAgendamento pendente: a assistência ainda precisa combinar o horário.";
  const origem = document.getElementById("origemDataColeta").value, resposta = radioValor("clienteConfirmouAgendamento"), destinatario = origem === "Cliente" ? "assistência" : "cliente";
  texto += `\nNova proposta ${origem === "Cliente" ? "do cliente" : "da assistência"}: *${formatarDataHoraLocal(nova)}*.\nResposta ${destinatario === "cliente" ? "do cliente" : "da assistência"}: *${resposta === "Sim" ? "Aceita" : resposta === "Não" || resposta === "Propor" ? "Recusada" : "Aguardando resposta"}*.`;
  if (resposta === "Sim") texto += "\nNovo horário confirmado entre cliente e assistência.";
  else if (["Não", "Propor"].includes(resposta)) texto += resposta === "Propor" ? "\nProposta recusada; registre a nova data sugerida pelo cliente antes de confirmar." : "\nProposta recusada; precisamos combinar outra data. Agendamento não confirmado.";
  else if (origem === "Cliente") texto += "\nRegistramos a data sugerida por você; ela não está confirmada enquanto não houver aceite da assistência.";
  else texto += "\nAgendamento não confirmado. Aguardamos sua resposta à proposta da assistência.";
  return texto;
}
async function enviarConfirmacaoColeta() {
  if (enviando) return false;
  const coleta = document.getElementById("servicoEntrega").value === "Sim";
  if (!coleta && !radioValor("comodato").startsWith("Sim")) { await mostrarAlerta("Selecione coleta ou solicitação de comodato na aba 1.", "Agendamento e comodato"); return false; }
  const wpp = getWhatsappCliente();
  if (!wpp) { await mostrarAlerta("Telefone do cliente inválido ou ausente.", "Sem WhatsApp"); return false; }
  if (temComodatoDisponibilizado()) {
    const pendencias = pendenciasComodatoTecnico();
    if (pendencias.length) { await mostrarPendenciasDiagnostico(pendencias); return false; }
  }
  return executarEnvioWhatsApp(async waWin => {
    const statusColeta = coleta ? statusAtualDaColeta() : statusOSAtual;
    const status = coleta && ["Pré-Check-in Recebido", "Agendamento Pendente", "Em Diagnóstico", "Agendamento"].includes(statusOSAtual) ? statusColeta : statusOSAtual;
    await salvarOS(status);
    const msg = `Oi, ${primeiroNomeCliente()}! Tudo bem?\n\nAtualização ${coleta ? "da coleta e do comodato" : "do comodato"} do seu *${modeloAparelho()}*.\n\n${secaoStatusAtendimento(status)}${coleta ? `\n\n*Agendamento de coleta*\n${resumoAgendamentoColeta()}` : ""}\n\n*Comodato*\n${resumoDisponibilidadeComodato()}${temComodatoDisponibilizado() ? "\nFotos do aparelho em comodato nos links ao final (frente, verso e IMEI, quando anexado)." : ""}${coleta ? "\n\nPara concluir o agendamento, envie por esta conversa sua *localização fixa/atual* pelo WhatsApp. Não é necessário compartilhar a localização em tempo real." : ""}\n\nEquipe F5Tec`;
    const enviado = await enviarMensagemComFotos(wpp, formatarMensagemWhatsApp(msg), obterFotosComodatoEntrada(), waWin);
    if (enviado) salvarRascunho();
    return enviado;
  });
}

function resumoRespostaEntrega() {
  const origem = document.getElementById("origemAgendamentoEntrega").value;
  const resposta = document.getElementById("respostaAgendamentoEntrega").value;
  return `Proposta ${origem === "Cliente" ? "do cliente" : "da assistência"}. Resposta ${origem === "Cliente" ? "da assistência" : "do cliente"}: *${resposta === "Sim" ? "Aceita — horário confirmado" : resposta === "Não" ? "Recusada — combinar outra data" : "Aguardando resposta — não confirmado"}*.`;
}
function atualizarRotuloRespostaEntrega() {
  document.getElementById("rotuloRespostaEntrega").textContent = document.getElementById("origemAgendamentoEntrega").value === "Cliente" ? "A assistência aceitou o horário proposto pelo cliente? *" : "O cliente aceitou o horário de entrega / retirada? *";
}
function rotuloModalidadeEntrega(tipo) { return String(tipo || "").replace(/tele-busca/gi, "Tele-Busca"); }

async function enviarConfirmacaoAgendamento() {
  const tipo = document.getElementById("tipoEntregaFinal").value;
  if (!tipo) { notificarCheckout("Selecione primeiro como o cliente vai receber.", "Tipo pendente"); return; }
  const dataHora = document.getElementById("dataHoraAgendamento").value.trim();
  if (!dataHora) { notificarCheckout("Selecione a data/horário do agendamento no calendário.", "Data pendente"); return; }
  const wpp = getWhatsappCliente();
  if (!wpp) { notificarCheckout("Telefone do cliente inválido. Corrija na aba 1.", "Sem WhatsApp"); return; }
  if (document.getElementById("respostaAgendamentoEntrega").value === "Sim") atualizarStatusOS(tipo === "Tele-busca e Entrega" ? "Agendamento de Entrega" : "Check-out Concluído");
  else if (statusOSAtual === "Agendamento de Entrega") atualizarStatusOS("Check-out Concluído");
  const dataFmt = formatarDataHoraLocal(dataHora);
  let msg = `Oi, ${primeiroNomeCliente()}! Tudo bem? 👋\n\nAtualização do agendamento de entrega do seu *${modeloAparelho()}*.\n\n`;
  msg += `${secaoStatusAtendimento()}\n\n*Modalidade:* ${rotuloModalidadeEntrega(tipo)}\n*Data e horário:* ${dataFmt}\n${resumoRespostaEntrega()}\n`;
  if (tipo === "Tele-busca e Entrega") msg += `Endereço: ${respostaEmNegritoWhatsApp(document.getElementById("enderecoEntregaFinal").value)}\n`;
  if (temComodatoDisponibilizado()) msg += "\n*DEVOLUÇÃO DO COMODATO:* O aparelho reserva está com você. Devolva-o à assistência no momento de receber seu aparelho reparado.\n";
  if (tipo === "Tele-busca e Entrega") msg += "\nPara concluir o agendamento, envie por esta conversa sua *localização fixa/atual* pelo WhatsApp. Não é necessário compartilhar a localização em tempo real.\n";
  if (document.getElementById("respostaAgendamentoEntrega").value === "Aguardando") msg += document.getElementById("origemAgendamentoEntrega").value === "Cliente" ? "\nA assistência ainda precisa confirmar sua proposta." : "\nPode confirmar para a gente? Responda *SIM* se estiver tudo certo.";
  msg += "\n\n_Equipe F5TEC_";
  await salvarOS(statusOSAtual);
  salvarRascunho();
  abrirWhatsApp(`https://wa.me/${wpp}?text=${encodeURIComponent(formatarMensagemWhatsApp(msg))}`);
}

function invalidarLaudoSaida() {
  if (!laudoSaidaEnviado) return;
  laudoSaidaEnviado = false;
  if (osSessaoNumero && !conflitoHistorico) {
    const historico = getHistorico(), os = historico.find(item => item.numero === osSessaoNumero);
    if (os?.checkout) { os.checkout.laudoSaidaEnviado = false; setHistorico(historico); }
  }
}
function invalidarAprovacaoFinanceira() {
  if (!financeiroAprovado) return;
  financeiroAprovado = false;
  invalidarLaudoSaida();
  document.getElementById("btnModoCheckout").disabled = true;
  if (osSessaoNumero && !conflitoHistorico) {
    const h = getHistorico(), os = h.find(item => item.numero === osSessaoNumero);
    if (os) { os.checkout = { ...os.checkout, financeiroAprovado: false }; setHistorico(h); }
  }
  if (["Em Manutenção","Concluído","Entregue","Check-out Concluído","Agendamento de Entrega"].includes(statusOSAtual)) atualizarStatusOS("Em Orçamento");
}
function primeiroPreOrcamento() {
  return !preOrcamentoEnviado && ['Pendente', 'Não informado', ''].includes(radioValor('statusReparo'));
}
function rotuloAcaoOrcamento() {
  if (primeiroPreOrcamento()) return 'Enviar pré-orçamento para análise do cliente';
  if (financeiroAprovado) return "Continuar para o checkout";
  const resposta = radioValor("statusReparo");
  if (resposta === "Reprovado") return "Voltar para editar o pré-orçamento";
  if (resposta === "Aprovado") return "Confirmar aprovação do cliente e liberar checkout";
  if (resposta === "Cancelamento") return "Enviar cancelamento e liberar devolução";
  return "Confirmar escolhas e enviar orçamento final ao cliente";
}
function statusTecnicoAtualizado() {
  return desistenciaAdministrativa() || isBancadaLiberada() && (!radioValor("comodato").startsWith("Sim") || ["Sim", "Não"].includes(radioValor("disponibilidadeComodato")));
}
function orcamentoProntoParaEnvio() {
  const d = obterDadosPagamento();
  const distancia = document.getElementById("inputDistancia");
  const distanciaValida = !document.getElementById("chkTaxaDeslocamento").checked || ["km", "local"].includes(campoWorkflow("localidadeDeslocamento").value) && (campoWorkflow("localidadeDeslocamento").value === "local" || (Number(distancia.value) > 0 && distancia.checkValidity()));
  return Boolean(statusTecnicoAtualizado() && document.getElementById("statusReparo").value && distanciaValida && d.forma && (d.total > 0 || (radioValor("statusReparo") === "Cancelamento" && d.total === 0)) &&
    (d.forma !== "Cartão de Crédito" || d.taxaValida) && validarTroco(d.totalFinal) && Number.isFinite(d.totalFinal));
}
function voltarEdicaoOrcamento() {
  invalidarAprovacaoFinanceira();
  if (modoAtual !== 'os') alternarModo('os', true);
  window.F5TECFluxo?.atualizar();
  const campo = document.querySelector('#listaPecas .registro-valor-input, #listaServicos .registro-valor-input') || document.getElementById('descricaoRegistro');
  window.F5TECFluxo?.revelar(campo);
  campo?.scrollIntoView({ block: 'center', behavior: 'auto' }); campo?.focus({ preventScroll: true });
}
async function processarOrcamentoCliente(waWin) {
  if (radioValor('statusReparo') === 'Reprovado') {
    if (waWin && !waWin.closed) waWin.close();
    voltarEdicaoOrcamento(); return false;
  }
  if (!statusTecnicoAtualizado() || !document.getElementById("statusReparo").value) {
    if (waWin && !waWin.closed) waWin.close();
    await mostrarAlerta("Confirme o agendamento, o recebimento físico do aparelho e a disponibilidade do comodato na aba 2. Selecione também a resposta do cliente ao orçamento na aba 3 antes de enviar/liberar a manutenção.", "Status pendente");
    return false;
  }
  if (financeiroAprovado) { alternarModo("checkout", true); return true; }
  if (primeiroPreOrcamento()) {
    const pendencias = obterPendenciasDiagnostico();
    if (pendencias.length) { if (waWin && !waWin.closed) waWin.close(); await mostrarPendenciasDiagnostico(pendencias); return false; }
    return enviarDiagnosticoCliente(getWhatsappCliente(), waWin);
  }
  const resposta = radioValor("statusReparo"), cancelado = resposta === "Cancelamento", aprovado = resposta === "Aprovado";
  if (aprovado) {
    const statusAnterior = statusOSAtual;
    financeiroAprovado = true;
    try {
      // A numeração da mensagem é a efetivamente gravada sob a trava, nunca
      // uma previsão que outra aba possa consumir durante a captura de fotos.
      const numero = await salvarOS('Em Manutenção');
      if (!abrirWhatsApp(`https://wa.me/${getWhatsappCliente()}?text=${encodeURIComponent(gerarMensagemAprovacao(numero))}`)) {
        financeiroAprovado = false; await salvarOS(statusAnterior); return false;
      }
      document.getElementById('btnModoCheckout').disabled = false;
      salvarRascunho(); alternarModo('checkout', true);
      return true;
    } catch (erro) {
      financeiroAprovado = false; document.getElementById('btnModoCheckout').disabled = true;
      throw erro;
    }
  }
  if (cancelado) {
    if (desistenciaAdministrativa()) {
      const erro = pendenciaDesistencia(); if (erro) throw new Error(erro);
      financeiroAprovado = true;
      try {
        const numero = await salvarOS('Reprovado');
        if (!abrirWhatsApp(`https://wa.me/${getWhatsappCliente()}?text=${encodeURIComponent(mensagemDesistencia(numero))}`, waWin, true)) { financeiroAprovado = false; await salvarOS('Reprovado'); return false; }
        document.getElementById('btnModoCheckout').disabled = false;
        alternarModo('checkout', true); salvarRascunho(); return true;
      } catch(e) { financeiroAprovado = false; throw e; }
    }
    financeiroAprovado = true;
    try {
      const numero = await salvarOS("Reprovado");
      if (!abrirWhatsApp(`https://wa.me/${getWhatsappCliente()}?text=${encodeURIComponent(gerarMensagemCancelamento(numero))}`, waWin, true)) {
        financeiroAprovado = false; await salvarOS("Reprovado"); return false;
      }
      document.getElementById("btnModoCheckout").disabled = false;
      salvarRascunho(); alternarModo("checkout", true);
      return true;
    } catch (erro) { financeiroAprovado = false; document.getElementById("btnModoCheckout").disabled = true; throw erro; }
  }
  const statusAnterior = statusOSAtual;
  const numero = await salvarOS("Orçamento Final Enviado");
  const aberto = abrirWhatsApp(`https://wa.me/${getWhatsappCliente()}?text=${encodeURIComponent(gerarMensagemOrcamento(numero))}`, waWin, true);
  if (!aberto) await salvarOS(statusAnterior);
  return aberto;
}
/* #endregion */

/* #region [BLOCO 04: PAGAMENTO E REGISTROS] - INÍCIO */
function popularParcelas() {
  const s = document.getElementById("parcelasCartao"); s.replaceChildren();
  for (let i = 1; i <= 18; i++) { const o = document.createElement("option"); o.value = String(i); o.textContent = i === 1 ? "1x (à vista)" : `${i}x`; s.appendChild(o); }
}
function atualizarTaxaCartao() {
  const p = document.getElementById("parcelasCartao").value;
  const taxa = TAXAS_PARCELAMENTO[p] != null ? TAXAS_PARCELAMENTO[p] : CFG.taxaCartaoPadrao;
  document.getElementById("taxaCartao").value = Number(taxa).toFixed(2).replace(".",",");
}
function validarTroco(total = obterDadosPagamento().totalFinal) {
  const campo = document.getElementById("valorTroco");
  const exigido = document.getElementById("formaPagamento").value === "Dinheiro" && document.getElementById("precisaTroco").value === "Sim";
  const valor = parseNumeroDecimal(campo.value);
  const valido = !exigido || (Number.isFinite(valor) && valor >= total && valor > 0);
  campo.setCustomValidity(valido ? "" : "Informe um valor de troco válido, igual ou maior que o total.");
  return valido;
}
function revalidarCamposCliente() {
  const cpf = document.getElementById("cpf");
  cpf.setCustomValidity(!cpf.value.trim() || validarCPF(cpf.value) ? "" : "CPF inválido");
  ["telefone", "telefoneAdicional"].forEach(id => {
    const campo = document.getElementById(id);
    campo.setCustomValidity(!campo.value.trim() || whatsappValido(campo.value) ? "" : "Informe DDD + número válido");
  });
}
function obterDadosPagamento() {
  const calculo = calcularPagamento({
    total: totalCat("Peça") + totalCat("Serviço"),
    forma: document.getElementById("formaPagamento").value,
    parcelas: document.getElementById("parcelasCartao").value,
    taxaTexto: document.getElementById("taxaCartao").value
  });
  return { ...calculo, precisaTroco: document.getElementById("precisaTroco").value === "Sim", valorTroco: document.getElementById("valorTroco").value };
}
function renderizarPagamento() {
  const d = obterDadosPagamento();
  validarTroco(d.totalFinal);
  document.getElementById("resumoFormaPagamento").textContent = d.forma || "Não informada";
  const cartao = d.forma === "Cartão de Crédito", dinheiro = d.forma === "Dinheiro";
  document.getElementById("linhaParcelas").classList.toggle("hidden", !cartao);
  document.getElementById("linhaAcrescimo").classList.toggle("hidden", !cartao);
  document.getElementById("linhaTroco").classList.toggle("hidden", !dinheiro || !d.precisaTroco);
  if (cartao) {
    document.getElementById("resumoParcelas").textContent = `${d.parcelas}x de ${fmtMoeda(d.valorParcela)}`;
    document.getElementById("resumoAcrescimo").textContent = d.taxaValida ? `${fmtPct(d.taxa)}% (${fmtMoeda(d.acrescimo)})` : "Informe a taxa";
  }
  if (dinheiro && d.precisaTroco) document.getElementById("resumoTroco").textContent = d.valorTroco ? `R$ ${d.valorTroco}` : "Informe";
  document.getElementById("totalComPagamento").textContent = fmtMoeda(d.totalFinal);
  atualizarResumoEscolhasCliente();
}
function toggleTroco() {
  const p = document.getElementById("precisaTroco").value === "Sim";
  document.getElementById("campoValorTroco").classList.toggle("hidden", !p);
  document.getElementById("valorTroco").required = p; renderizarPagamento();
}
function atualizarCamposPagamento() {
  const ativo = modoAtual === "os", forma = document.getElementById("formaPagamento").value;
  const cartao = ativo && forma === "Cartão de Crédito", pix = ativo && forma === "PIX", dinheiro = ativo && forma === "Dinheiro";
  document.getElementById("formaPagamento").disabled = !ativo;
  document.getElementById("campoParcelas").classList.toggle("hidden", !cartao);
  document.getElementById("campoTaxaCartao").classList.toggle("hidden", !cartao);
  document.getElementById("avisoPix").classList.toggle("hidden", !pix);
  document.getElementById("campoDinheiro").classList.toggle("hidden", !dinheiro);
  document.getElementById("parcelasCartao").disabled = !cartao;
  document.getElementById("taxaCartao").disabled = !cartao;
  document.getElementById("parcelasCartao").required = cartao;
  document.getElementById("taxaCartao").required = cartao;
  if (cartao && !document.getElementById("taxaCartao").value.trim()) atualizarTaxaCartao();
  renderizarPagamento();
}
function gerarResumoPagamento() {
  const d = obterDadosPagamento();
  let r = "*FORMA DE PAGAMENTO*\n";
  if (!d.forma) return r + "- Não informada";
  r += `- Forma: *${d.forma}*\n`;
  if (d.forma === "Cartão de Crédito") { r += `- Parcelas: *${d.parcelas}x de ${fmtMoeda(d.valorParcela)}*\n`; r += `- Taxa: *${fmtPct(d.taxa)}%* (acréscimo ${respostaEmNegritoWhatsApp(fmtMoeda(d.acrescimo))})\n- As taxas são de responsabilidade da operadora/administradora da maquininha e podem mudar a qualquer momento, sem aviso prévio.\n`; }
  else if (d.forma === "PIX") r += `- PIX: *${CFG.pix}*\n`;
  else if (d.forma === "Dinheiro") r += `- Troco: *${d.precisaTroco ? (validarTroco(d.totalFinal) ? `Sim, para ${fmtMoeda(parseNumeroDecimal(d.valorTroco))}` : "Valor inválido — revise antes de enviar") : "Não (exato)"}*\n`;
  r += `- Total a pagar: ${respostaEmNegritoWhatsApp(fmtMoeda(d.totalFinal))}`;
  return r;
}

function registrarAjusteChecklist(r, campo, valor) {
  invalidarAprovacaoFinanceira();
  if (r.origem !== "checklist" || !r.chave) return;
  ajustesChecklist[r.chave] = { ...(ajustesChecklist[r.chave] || {}), [campo]: valor };
}
function recuperarChecklistDeAjustesLegados(ajustes) {
  // Versões antigas apagavam o rádio ao remover a peça. Um ajuste salvo de
  // uma peça automática é evidência do Defeito anterior; nunca sobrescreve resposta.
  if (!ajustes || typeof ajustes !== "object" || Array.isArray(ajustes)) return;
  itensHardware.forEach((_, i) => {
    const chave = `hw_${i}`, ajuste = ajustes[chave];
    if (!ajuste || typeof ajuste !== "object" || Array.isArray(ajuste) || document.querySelector(`input[name="${chave}"]:checked`)) return;
    if ((Number.isFinite(ajuste.valor) && ajuste.valor >= 0) || (Number.isInteger(ajuste.quantidade) && ajuste.quantidade > 0)) {
      document.querySelector(`input[name="${chave}"][value="Defeito"]`).checked = true;
    }
  });
}
function reconstruirAjustesChecklist() {
  Object.keys(ajustesChecklist).forEach(k => delete ajustesChecklist[k]);
  registrosOS.filter(r => r.origem === "checklist" && r.chave).forEach(r => { ajustesChecklist[r.chave] = { quantidade: r.quantidade, valor: r.valor }; });
  itensHardware.forEach((_, i) => {
    const chave = `hw_${i}`;
    if (radioValor(chave) === "Defeito" && !registrosOS.some(r => r.id === `checklist_${chave}`)) ajustesChecklist[chave] = { removido: true };
  });
  moDispensada = itensHardware.some((_, i) => radioValor(`hw_${i}`) === "Defeito") && !registrosOS.some(r => r.id === "checklist_mao_de_obra");
}
function criarItemRegistro(r) {
  const item = document.createElement("div"); item.className = "registro-item"; item.dataset.registroId = String(r.id);
  const det = document.createElement("div");
  const desc = document.createElement("strong"); desc.textContent = r.descricao;
  if (r.origem === "checklist") { const origem = document.createElement("small"); origem.className = "registro-origem"; origem.textContent = " sugerido pelo checklist"; desc.appendChild(origem); }
  const edicao = document.createElement("div"); edicao.className = "registro-edicao";
  const qtd = document.createElement("input"); qtd.type = "number"; qtd.min = "1"; qtd.step = "1"; qtd.value = String(r.quantidade); qtd.placeholder = "1"; qtd.title = "Quantidade"; qtd.setAttribute("aria-label", `Quantidade de ${r.descricao}`);
  qtd.addEventListener("change", () => {
    const v = Number(qtd.value); if (!Number.isInteger(v) || v < 1) { qtd.value = String(r.quantidade); return; }
    r.quantidade = v; registrarAjusteChecklist(r, "quantidade", v); renderizarRegistrosOS(); agendarSalvamentoRascunho();
  });
  const val = document.createElement("input"); val.type = "text"; val.inputMode = "decimal"; val.className = "registro-valor-input";
  val.value = r.valor > 0 ? Number(r.valor).toFixed(2).replace(".", ",") : ""; val.placeholder = "0,00";
  val.title = "Valor unitário"; val.setAttribute("aria-label", `Valor unitário de ${r.descricao}`);
  val.addEventListener("change", () => {
    const texto = val.value.trim(); const v = texto === "" ? 0 : parseNumeroDecimal(texto);
    if (!Number.isFinite(v) || v < 0) { val.value = r.valor > 0 ? Number(r.valor).toFixed(2).replace(".", ",") : ""; return; }
    r.valor = v; registrarAjusteChecklist(r, "valor", v); renderizarRegistrosOS(); agendarSalvamentoRascunho();
  });
  const escolha = document.createElement("label"); escolha.className = "checkbox-row registro-escolha";
  const incluir = document.createElement("input"); incluir.type = "checkbox"; incluir.className = "registro-selecionado";
  incluir.checked = r.selecionado !== false; incluir.disabled = String(r.id).startsWith("taxa_");
  const texto = document.createElement("span"); texto.textContent = "Incluir no orçamento final";
  incluir.addEventListener("change", () => {
    invalidarAprovacaoFinanceira(); r.selecionado = incluir.checked;
    renderizarRegistrosOS(); atualizarEstadoEnvio(); agendarSalvamentoRascunho();
  });
  escolha.append(incluir, texto);
  edicao.append(qtd, val); det.append(desc, edicao, escolha);
  const dir = document.createElement("div"); dir.style.textAlign = "right";
  const tot = document.createElement("div"); tot.className = "registro-valor"; tot.textContent = r.valor > 0 ? fmtMoeda(r.quantidade * r.valor) : "A definir";
  const rem = document.createElement("button"); rem.type = "button"; rem.className = "btn-remover"; rem.textContent = "Remover"; rem.onclick = () => removerRegistroOS(r.id);
  dir.append(tot, rem); item.append(det, dir);
  return item;
}
function renderizarRegistrosOS() {
  ["Peça","Serviço"].forEach(cat => {
    const cont = document.getElementById(cat === "Peça" ? "listaPecas" : "listaServicos"); cont.replaceChildren();
    const regs = registrosOS.filter(r => r.categoria === cat);
    if (!regs.length) { const v = document.createElement("small"); v.className = "text-muted"; v.textContent = cat === "Peça" ? "Nenhuma peça." : "Nenhum serviço."; cont.appendChild(v); return; }
    regs.forEach(r => cont.appendChild(criarItemRegistro(r)));
  });
  document.getElementById("totalPecas").textContent = fmtMoeda(totalCat("Peça"));
  document.getElementById("totalServicos").textContent = fmtMoeda(totalCat("Serviço"));
  document.getElementById("totalGeral").textContent = fmtMoeda(totalCat("Peça") + totalCat("Serviço"));
  renderizarPreOrcamento(); renderizarPagamento();
}
function fmtItemValor(valor) { return valor > 0 ? fmtMoeda(valor) : "A definir"; }
const itensSemPreco = () => registrosSelecionados().filter(r => !(Number(r.valor) > 0));
function renderizarPreOrcamento() {
  const area = document.getElementById("areaPreOrcamento"), cont = document.getElementById("conteudoPreOrcamento");
  if (!area || !cont) return;
  if (!registrosOS.length) { area.classList.add("hidden"); cont.replaceChildren(); return; }
  area.classList.remove("hidden"); cont.replaceChildren();
  ["Peça","Serviço"].forEach(cat => {
    const regs = registrosOS.filter(r => r.categoria === cat); if (!regs.length) return;
    const titulo = document.createElement("div"); titulo.className = "pre-titulo"; titulo.textContent = cat === "Peça" ? "Peças" : "Serviços"; cont.appendChild(titulo);
    regs.forEach(r => {
      const linha = document.createElement("div"); linha.className = "pre-linha";
      linha.textContent = `${r.descricao} — ${r.quantidade}× ${fmtItemValor(r.valor)} = ${r.valor > 0 ? fmtMoeda(r.quantidade * r.valor) : "A definir"}`;
      cont.appendChild(linha);
    });
  });
  const total = document.createElement("div"); total.className = "pre-total"; total.textContent = `Total estimado: ${fmtMoeda(totalCat("Peça") + totalCat("Serviço"))}`;
  const nota = document.createElement("small"); nota.className = "field-note"; nota.textContent = "Valores estimados informados pelo técnico."; cont.append(total, nota); atualizarStatusReparo();
}
function adicionarRegistroOS() {
  const cat = document.getElementById("categoriaRegistro").value, desc = document.getElementById("descricaoRegistro").value.trim();
  const qtd = Number(document.getElementById("quantidadeRegistro").value.trim()), valRaw = document.getElementById("valorRegistro").value.trim(), val = valRaw === "" ? 0 : parseNumeroDecimal(valRaw);
  if (!desc) { document.getElementById("descricaoRegistro").focus(); mostrarAlerta("Informe a descrição."); return; }
  if (!Number.isInteger(qtd) || qtd < 1) { document.getElementById("quantidadeRegistro").focus(); mostrarAlerta("Quantidade inválida."); return; }
  if (!Number.isFinite(val) || val < 0) { document.getElementById("valorRegistro").focus(); mostrarAlerta("Valor inválido."); return; }
  invalidarAprovacaoFinanceira();
  registrosOS.push({ id: proximoRegistroId++, categoria: cat, descricao: desc, quantidade: qtd, valor: val });
  document.getElementById("descricaoRegistro").value = ""; document.getElementById("quantidadeRegistro").value = "1"; document.getElementById("valorRegistro").value = "";
  document.getElementById("descricaoRegistro").focus(); renderizarRegistrosOS(); agendarSalvamentoRascunho();
}
function removerRegistroOS(id) {
  invalidarAprovacaoFinanceira();
  const removido = registrosOS.find(r => r.id === id); registrosOS = registrosOS.filter(r => r.id !== id);
  if (id === "taxa_Taxa de Deslocamento") { document.getElementById("chkTaxaDeslocamento").checked = false; document.getElementById("campoDistanciaDeslocamento")?.classList.add("hidden"); }
  if (id === "taxa_Taxa de Diagnóstico") document.getElementById("chkTaxaDiagnostico").checked = false;
  if (id === "checklist_mao_de_obra") moDispensada = true;
  if (removido?.origem === "checklist" && removido.chave) {
    // Retirar uma peça do orçamento não desfaz o teste já registrado na bancada.
    ajustesChecklist[removido.chave] = { ...(ajustesChecklist[removido.chave] || {}), removido: true };
  }
  renderizarRegistrosOS(); agendarSalvamentoRascunho();
}
function toggleTaxaDeslocamento() { const chk = document.getElementById("chkTaxaDeslocamento"); document.getElementById("inputDistancia").required = chk.checked; document.getElementById("campoDistanciaDeslocamento").classList.toggle("hidden", !chk.checked); atualizarTaxaDeslocamento(); }
function atualizarTaxaDeslocamento() {
  const chk = document.getElementById("chkTaxaDeslocamento"), raw = document.getElementById("inputDistancia").value;
  const dist = Number(raw), id = "taxa_Taxa de Deslocamento";
  const local = campoWorkflow("localidadeDeslocamento").value === "local";
  if (!chk.checked || (!local && (raw === "" || !Number.isFinite(dist) || dist <= 0))) { registrosOS = registrosOS.filter(r => r.id !== id); renderizarRegistrosOS(); return; }
  const valor = local ? CFG.taxaDeslocamentoArroioDoSal : dist * 2 * CFG.valorKm; const exist = registrosOS.find(r => r.id === id);
  if (exist) { exist.valor = valor; exist.descricao = `Taxa de Deslocamento (${dist} km de ida × 2 = ${dist * 2} km)`; }
  else registrosOS.push({ id, categoria: "Serviço", descricao: `Taxa de Deslocamento (${dist} km de ida × 2 = ${dist * 2} km)`, quantidade: 1, valor });
  if (local) { const r = registrosOS.find(r => r.id === id); r.descricao = 'Taxa de Deslocamento (Arroio do Sal — fixo)'; }
  renderizarRegistrosOS();
}
function adicionarTaxaDiagnostico() {
  const id = "taxa_Taxa de Diagnóstico";
  if (document.getElementById("chkTaxaDiagnostico").checked) { if (!registrosOS.some(r => r.id === id)) registrosOS.push({ id, categoria:"Serviço", descricao:"Taxa de Diagnóstico", quantidade:1, valor:CFG.taxaDiagnostico }); }
  else registrosOS = registrosOS.filter(r => r.id !== id);
  renderizarRegistrosOS();
}
function sincronizarPecasChecklist() {
  atualizarPrioridadesChecklist();
  if (radioValor("statusReparo") === "Cancelamento") return;
  const antes = JSON.stringify(registrosOS);
  itensHardware.forEach((item, i) => {
    const chave = `hw_${i}`, id = `checklist_${chave}`, comDefeito = radioValor(chave) === "Defeito", existente = registrosOS.find(r => r.id === id);
    const ajuste = ajustesChecklist[chave] || {};
    if (!comDefeito) delete ajuste.removido;
    if (comDefeito && !existente && !ajuste.removido) {
      registrosOS.push({ id, origem: "checklist", chave, categoria: "Peça", descricao: item, quantidade: Number.isInteger(ajuste.quantidade) && ajuste.quantidade > 0 ? ajuste.quantidade : 1, valor: Number.isFinite(ajuste.valor) ? ajuste.valor : 0 });
    } else if (!comDefeito && existente) registrosOS = registrosOS.filter(r => r.id !== id);
  });
  const idMO = "checklist_mao_de_obra", temDefeito = itensHardware.some((_, i) => radioValor(`hw_${i}`) === "Defeito");
  if (!temDefeito) { registrosOS = registrosOS.filter(r => r.id !== idMO); moDispensada = false; }
  else if (!moDispensada && !registrosOS.some(r => r.id === idMO)) {
    const ajusteMO = ajustesChecklist.mao_de_obra || {};
    registrosOS.push({ id: idMO, origem: "checklist", chave: "mao_de_obra", categoria: "Serviço", descricao: "Mão de obra (MO)", quantidade: 1, valor: Number.isFinite(ajusteMO.valor) ? ajusteMO.valor : 0 });
  }
  if (JSON.stringify(registrosOS) !== antes) invalidarAprovacaoFinanceira();
  renderizarRegistrosOS(); agendarSalvamentoRascunho();
}
function gerarResumoRegistrosOS() {
  if (!registrosOS.length) return "*PEÇAS E SERVIÇOS*\n- Nenhum registro.";
  let r = "*PEÇAS E SERVIÇOS*\n";
  ["Peça","Serviço"].forEach(cat => {
    const regs = registrosSelecionados().filter(x => x.categoria === cat);
    r += `\n*${cat === "Peça" ? "Peças" : "Serviços"}*\n`;
    if (!regs.length) r += "- Nenhum\n";
    else regs.forEach(x => r += `- ${x.descricao}: ${respostaEmNegritoWhatsApp(`${x.quantidade} × ${fmtMoeda(x.valor)} = ${fmtMoeda(x.quantidade * x.valor)}`)}\n`);
  });
  r += `\n- Total peças: ${respostaEmNegritoWhatsApp(fmtMoeda(totalCat("Peça")))}\n- Total serviços: ${respostaEmNegritoWhatsApp(fmtMoeda(totalCat("Serviço")))}\n- Total: ${respostaEmNegritoWhatsApp(fmtMoeda(totalCat("Peça") + totalCat("Serviço")))}`;
  return r;
}
/* #endregion *//* #region [BLOCO 05: FORMULÁRIO E CHECKLISTS] - INÍCIO */
function criarGrupoOpcoes(contId, lista, opcoesPadrao, prefixo) {
  const cont = document.getElementById(contId); if (!cont) return; cont.replaceChildren();
  lista.forEach((item, idx) => {
    const nome = typeof item === "string" ? item : item.label, chave = typeof item === "string" ? prefixo + idx : item.id, ops = typeof item === "string" ? opcoesPadrao : item.opcoes;
    const fs = document.createElement("fieldset"); fs.className = "field"; const lg = document.createElement("legend"); lg.textContent = nome; fs.appendChild(lg);
    const grp = document.createElement("div"); grp.className = "radio-group"; grp.id = "grp_" + chave; fs.appendChild(grp); cont.appendChild(fs);
    ops.forEach(op => {
      const pill = document.createElement("label"); pill.className = "radio-pill";
      if (op === "Sim" || op.startsWith("Sim ") || op === "OK") pill.classList.add("option-positive");
      else if (op === "Não" || op === "Defeito") pill.classList.add("option-negative");
      else if (["Não sei","Não precisa","Não Testado","Reiniciando"].includes(op)) pill.classList.add("option-indecisive");
      const inp = document.createElement("input"); inp.type = "radio"; inp.name = chave; inp.value = op;
      if (chave === "comodato") inp.addEventListener("change", atualizarCamposComodato);
      if (chave.startsWith("hw_")) inp.addEventListener("change", sincronizarPecasChecklist);
      pill.appendChild(inp); pill.appendChild(document.createTextNode(op)); grp.appendChild(pill);
    });
    if (chave.startsWith("hw_")) {
      const label = document.createElement("label"); label.className = "checkbox-row hidden"; label.id = `linhaPrioridade_${chave}`;
      const prioridade = document.createElement("input"); prioridade.type = "checkbox"; prioridade.id = `prioridade_${chave}`;
      prioridade.addEventListener("change", () => { renderizarDiagnostico(); });
      label.append(prioridade, document.createTextNode("Prioridade no reparo")); fs.appendChild(label);
    }
  });
}
criarGrupoOpcoes("perguntasTriagem", itensTriagem, [], "");
criarGrupoOpcoes("listaHardware", itensHardware, ["OK","Defeito","Não Testado"], "hw_");
criarGrupoOpcoes("listaHardwareSaida", itensHardware, ["OK","Defeito","Não Testado"], "out_");
atualizarPrioridadesChecklist();

// Compatibilidade de dados antigos: acessórios não têm mais campos ativos ou validação.
function atualizarCampoAcessorios() {
  ["campoListaAcessorios", "campoAcessoriosSaida"].forEach(id => document.getElementById(id).hidden = true);
  ["possuiAcessorios", "acessorios", "situacaoAcessorios", "observacaoAcessorios", "situacaoAcessoriosSaida", "observacaoAcessoriosSaida"].forEach(id => {
    const campo = document.getElementById(id); campo.disabled = true; campo.required = false;
  });
}

function atualizarCamposEntrega() {
  const sim = document.getElementById("servicoEntrega").value === "Sim";
  document.getElementById("camposEntrega").classList.toggle("hidden", !sim);
  document.getElementById("enderecoEntrega").required = sim;
  document.getElementById("dataHoraRetirada").required = sim;
  if (!sim) {
    ["enderecoEntrega","pontoReferencia","dataHoraRetirada","dataHoraColetaTecnico"].forEach(id => document.getElementById(id).value = "");
    document.querySelectorAll('input[name="confirmacaoAgendamento"]').forEach(r => r.checked = false);
    document.querySelectorAll('input[name="clienteConfirmouAgendamento"]').forEach(r => r.checked = false);
  }
  if (!osSessaoNumero && ["Pré-Check-in Recebido", "Agendamento Pendente", "Em Diagnóstico", "Agendamento"].includes(statusOSAtual)) {
    atualizarStatusOS("Pré-Check-in Recebido");
  }
  atualizarDiaSemanaRetirada(); atualizarDiaSemanaColeta(); atualizarResumoAgendamento(); atualizarCamposAgendamento(); atualizarVisibilidadeAgendamentoColeta();
}
function atualizarDiaSemanaCalendario(chave) {
  const cfg = cfgCalendario(chave), campo = document.getElementById(cfg.input); if (!campo) return;
  const diaSemana = obterDiaSemanaLocal(campo.value), valor = document.getElementById(cfg.valor), confirmacao = document.getElementById(cfg.confirmacao);
  if (valor) valor.textContent = campo.value ? formatarDataHoraLocal(campo.value) : "Selecione data e horário";
  if (confirmacao) { confirmacao.textContent = diaSemana ? "Data e horário registrados. O aceite da proposta é informado separadamente." : ""; confirmacao.classList.toggle("hidden", !diaSemana); }
}
function normalizarDataCalendario(valor) { const texto = String(valor || "").trim(); return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(texto) ? texto : ""; }
const atualizarDiaSemanaRetirada = () => atualizarDiaSemanaCalendario("retirada");
const atualizarDiaSemanaColeta = () => atualizarDiaSemanaCalendario("coleta");
const atualizarDiaSemanaAgendamento = () => atualizarDiaSemanaCalendario("agendamento");

function atualizarPreviewCalendario() {
  const cfg = cfgCalendario(calendarioAtual), horario = document.getElementById("horarioRetiradaRascunho").value;
  const diaSemana = dataRascunhoCalendario ? obterDiaSemanaLocal(`${dataRascunhoCalendario}T00:00`) : "";
  const preview = document.getElementById("diaSemanaRetiradaRascunho"), minimo = document.getElementById(cfg.input).min;
  const inputHorario = document.getElementById("horarioRetiradaRascunho");
  inputHorario.min = minimo && dataRascunhoCalendario === minimo.slice(0, 10) ? minimo.slice(11, 16) : "09:00";
  preview.textContent = diaSemana ? `Dia selecionado: ${diaSemana}${horario ? ` às ${horario}` : ""}` : "Selecione um dia";
  atualizarConfirmacaoCalendario();
}
function atualizarConfirmacaoCalendario() {
  const cfg = cfgCalendario(calendarioAtual), horario = document.getElementById("horarioRetiradaRascunho").value;
  const minimo = document.getElementById(cfg.input).min, valor = dataRascunhoCalendario && horario ? `${dataRascunhoCalendario}T${horario}` : "";
  const erro = document.getElementById("erroCalendarioRetirada"), botao = document.getElementById("confirmarDataHoraRetirada");
  const invalido = Boolean(valor && minimo && valor < minimo), foraComercial = Boolean(horario && !horarioComercial(horario));
  let msg = ""; if (foraComercial) msg = `Atendimento apenas das ${HORARIO_MIN}h às ${HORARIO_MAX}h.`; else if (invalido) msg = "Escolha um horário futuro.";
  erro.textContent = msg; erro.classList.toggle("hidden", !msg);
  botao.disabled = !valor || invalido || foraComercial;
}
/* #endregion */

/* #region [BLOCO 06: CALENDÁRIO E AGENDAMENTO] - INÍCIO */
function renderizarCalendario() {
  const cfg = cfgCalendario(calendarioAtual), ano = mesExibidoCalendario.getFullYear(), mes = mesExibidoCalendario.getMonth();
  const inicioMes = new Date(ano, mes, 1), diasNoMes = new Date(ano, mes + 1, 0).getDate(), offset = (inicioMes.getDay() + 6) % 7;
  const grade = document.getElementById("calendarioRetirada"), minimo = document.getElementById(cfg.input).min, menorData = minimo ? minimo.slice(0, 10) : "";
  document.getElementById("mesAnoCalendarioRetirada").textContent = inicioMes.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  grade.replaceChildren();
  for (let i = 0; i < offset; i++) { const vazio = document.createElement("span"); vazio.className = "calendar-empty"; vazio.setAttribute("aria-hidden", "true"); grade.appendChild(vazio); }
  for (let dia = 1; dia <= diasNoMes; dia++) {
    const data = `${ano}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
    const botao = document.createElement("button"); botao.type = "button"; botao.className = "calendar-day"; botao.textContent = String(dia);
    botao.setAttribute("aria-label", new Date(ano, mes, dia).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
    botao.setAttribute("aria-pressed", String(data === dataRascunhoCalendario));
    if (data === dataRascunhoCalendario) botao.classList.add("selected");
    botao.disabled = Boolean(menorData && data < menorData);
    botao.dataset.data = data;
    botao.addEventListener("click", () => { dataRascunhoCalendario = data; renderizarCalendario(); grade.querySelector(`[data-data="${data}"]`)?.focus(); atualizarPreviewCalendario(); });
    grade.appendChild(botao);
  }
  atualizarPreviewCalendario();
}
function atualizarMinimoDataCalendario() {
  const agora = new Date();
  const minimo = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}T${String(agora.getHours()).padStart(2, "0")}:${String(agora.getMinutes()).padStart(2, "0")}`;
  Object.values(CALENDARIOS).forEach(cfg => { const campo = document.getElementById(cfg.input); if (campo) campo.min = minimo; });
}
function abrirCalendario(chave) {
  ultimoFocoAntesCalendario = document.activeElement;
  calendarioAtual = chave; atualizarMinimoDataCalendario();
  const cfg = cfgCalendario(chave), valor = document.getElementById(cfg.input).value;
  dataRascunhoCalendario = normalizarDataCalendario(valor) ? valor.slice(0, 10) : "";
  let horarioInicial = dataRascunhoCalendario ? valor.slice(11, 16) : ""; if (horarioInicial && !horarioComercial(horarioInicial)) horarioInicial = "";
  document.getElementById("horarioRetiradaRascunho").value = horarioInicial; document.getElementById("tituloCalendarioRetirada").textContent = cfg.titulo;
  const base = dataRascunhoCalendario ? new Date(Number(dataRascunhoCalendario.slice(0, 4)), Number(dataRascunhoCalendario.slice(5, 7)) - 1, Number(dataRascunhoCalendario.slice(8, 10))) : new Date();
  mesExibidoCalendario = new Date(base.getFullYear(), base.getMonth(), 1);
  const erro = document.getElementById("erroCalendarioRetirada"); erro.textContent = ""; erro.classList.add("hidden");
  Object.values(CALENDARIOS).forEach(c => document.getElementById(c.botao)?.setAttribute("aria-expanded", "false"));
  renderizarCalendario(); document.getElementById(cfg.botao).setAttribute("aria-expanded", "true"); document.getElementById("dialogoDataHoraRetirada").showModal();
}
const abrirCalendarioRetirada = () => abrirCalendario("retirada");
function confirmarDataHoraCalendario() {
  const cfg = cfgCalendario(calendarioAtual), horario = document.getElementById("horarioRetiradaRascunho").value;
  if (!dataRascunhoCalendario || !horario) { atualizarConfirmacaoCalendario(); document.getElementById("horarioRetiradaRascunho").focus(); return; }
  if (!horarioComercial(horario)) { atualizarConfirmacaoCalendario(); document.getElementById("horarioRetiradaRascunho").focus(); return; }
  const valor = `${dataRascunhoCalendario}T${horario}`, minimo = document.getElementById(cfg.input).min;
  if (minimo && valor < minimo) { atualizarConfirmacaoCalendario(); document.getElementById("horarioRetiradaRascunho").focus(); return; }
  if (calendarioAtual === "coleta") {
    if (radioValor("clienteConfirmouAgendamento") === "Propor") document.getElementById("origemDataColeta").value = "Cliente";
    document.querySelector('input[name="clienteConfirmouAgendamento"][value="Aguardando"]').checked = true;
  }
  const campo = document.getElementById(cfg.input); campo.value = valor;
  campo.dispatchEvent(new Event("input", { bubbles: true })); campo.dispatchEvent(new Event("change", { bubbles: true }));
  document.getElementById("dialogoDataHoraRetirada").close();

}
const confirmarDataHoraRetirada = () => confirmarDataHoraCalendario();
function limparDataHoraCalendario() {
  const cfg = cfgCalendario(calendarioAtual), campo = document.getElementById(cfg.input);
  campo.value = ""; campo.dispatchEvent(new Event("input", { bubbles: true })); campo.dispatchEvent(new Event("change", { bubbles: true }));
  document.getElementById("dialogoDataHoraRetirada").close();
}
const limparDataHoraRetirada = () => limparDataHoraCalendario();
function atualizarResumoAgendamento() {
  document.getElementById("clienteAgendamento").textContent = document.getElementById("cliente").value.trim() || "—";
  document.getElementById("telefoneAgendamento").textContent = document.getElementById("telefone").value.trim() || "—";
  document.getElementById("enderecoAgendamento").textContent = document.getElementById("enderecoEntrega").value.trim() || "—";
  document.getElementById("referenciaAgendamento").textContent = document.getElementById("pontoReferencia").value.trim() || "—";
  document.getElementById("preferenciaAgendamento").textContent = formatarDataHoraLocal(document.getElementById("dataHoraRetirada").value.trim()) || "—";
}
function atualizarCamposAgendamento() {
  const sol = document.getElementById("servicoEntrega").value === "Sim", res = radioValor("confirmacaoAgendamento"), prop = sol && res === "Não";
  document.getElementById("campoNovoAgendamento").classList.toggle("hidden", !prop); document.getElementById("campoConfirmacaoCliente").classList.toggle("hidden", !prop);
  const campo = document.getElementById("dataHoraColetaTecnico"); campo.required = prop;
  if (res === "Sim" && campo.value) { campo.value = ""; document.querySelectorAll('input[name="clienteConfirmouAgendamento"]').forEach(r => r.checked = false); atualizarDiaSemanaColeta(); }
  atualizarConfirmacaoCliente(); atualizarBloqueioBancada(); atualizarEstadoEnvio();
}
/* #endregion */

/* #region [BLOCO 07: VISIBILIDADE, PENDÊNCIAS E DIAGNÓSTICO] - INÍCIO */
function indicesNaoReparadosPorEscolha(os = null) {
  const registros = os ? (os.registros || []) : registrosOS;
  const cancelado = os ? os.diagnostico?.statusReparo === "Cancelamento" : radioValor("statusReparo") === "Cancelamento";
  return itensHardware.map((item, i) => ({ item, i })).filter(({ item, i }) => {
    const entrada = os ? os.checklist?.hw?.[`hw_${i}`] : radioValor(`hw_${i}`);
    return entrada === "Defeito" && (cancelado || registros.some(r => r.categoria === "Peça" && r.selecionado === false &&
      (r.chave === `hw_${i}` || r.id === `checklist_hw_${i}` || r.descricao === item)));
  }).map(({ i }) => i);
}
function defeitosMantidosPorEscolha(os = null) {
  return indicesNaoReparadosPorEscolha(os).filter(i => (os ? os.checklist?.out?.[`out_${i}`] : radioValor(`out_${i}`)) === "Defeito").map(i => itensHardware[i]);
}
function atualizarAvisoDefeitosPorEscolha() {
  const aviso = document.getElementById("avisoDefeitosPorEscolha");
  const itens = indicesNaoReparadosPorEscolha().map(i => itensHardware[i]);
  aviso.classList.toggle("hidden", !itens.length);
  aviso.textContent = itens.length ? `Não reparados por escolha do cliente: ${itens.join(", ")}. Os resultados de saída ainda vazios foram preenchidos como Defeito. Confira os testes reais; respostas já registradas não são sobrescritas.` : "";
}
function restaurarSaidaPorEscolha(nomes) {
  saidaPorEscolha.clear();
  if (Array.isArray(nomes)) nomes.forEach(nome => { if (typeof nome === "string" && /^out_\d+$/.test(nome) && Number(nome.slice(4)) < itensHardware.length) saidaPorEscolha.add(nome); });
}
function prepararCheckoutPorEscolha() {
  const indices = new Set(indicesNaoReparadosPorEscolha());
  let alterou = false;
  for (const nome of saidaPorEscolha) {
    if (!indices.has(Number(nome.slice(4)))) {
      const automatico = document.querySelector(`input[name="${nome}"][value="Defeito"]`);
      if (automatico?.checked) { automatico.checked = false; alterou = true; }
      saidaPorEscolha.delete(nome);
    }
  }
  indices.forEach(i => {
    const nome = `out_${i}`;
    if (!document.querySelector(`input[name="${nome}"]:checked`)) {
      document.querySelector(`input[name="${nome}"][value="Defeito"]`).checked = true;
      saidaPorEscolha.add(nome); alterou = true;
    }
  });
  if (alterou) invalidarLaudoSaida();
  atualizarAvisoDefeitosPorEscolha();
}
function checklistSaidaCompleto() {
  const fotosOk = ["fotoSaida1", "fotoSaida2", "fotoSaida7"].every(id => document.getElementById(id)?.files.length > 0 || obterFotoSalva("checkout", id) != null);
  const bancadaOk = itensHardware.every((_, i) => document.querySelector(`input[name="out_${i}"]:checked`));
  return fotosOk && bancadaOk;
}
function atualizarAndamentoTecnico() {
  if (modoAtual !== "tecnico" || !isBancadaLiberada() || !["Pré-Check-in Recebido", "Agendamento Pendente", "Agendamento", "Recebido na Bancada", "Em Diagnóstico", "Laudo Preliminar Concluído"].includes(statusOSAtual)) return;
  const marcou = itensHardware.some((_, i) => document.querySelector(`input[name="hw_${i}"]:checked`));
  const temFoto = fotosEntradaIds.some(id => document.getElementById(id)?.files.length || obterFotoSalva("checkin", id));
  if (!marcou && !temFoto) return;
  const checklistCompleto = itensHardware.every((_, i) => document.querySelector(`input[name="hw_${i}"]:checked`));
  const fotosCompletas = ["fotoEntrada1", "fotoEntrada2"].every(id => document.getElementById(id).files.length || obterFotoSalva("checkin", id));
  atualizarStatusOS(checklistCompleto && fotosCompletas ? "Laudo Preliminar Concluído" : "Em Diagnóstico");
}
function atualizarVisibilidadeEnviarLaudo() {
  const bloco = document.getElementById("avisoEnviarLaudoSaida"); if (!bloco) return;
  if (desistenciaAdministrativa()) { bloco.classList.add("hidden"); return; }
  // O envio é a etapa anterior à escolha/agendamento da entrega: nunca escondê-lo
  // por faltar uma foto, resposta de teste, pagamento ou dados da próxima etapa.
  bloco.classList.remove("hidden");
  const btn = document.getElementById("btnEnviarLaudoSaida");
  btn.disabled = enviando;
  btn.querySelector("span").textContent = laudoSaidaEnviado ? "Reenviar checklist de saída e combinar entrega" : radioValor("statusReparo") === "Cancelamento" ? "Enviar checklist de saída sem reparo e taxas" : "Enviar checklist de saída, pagamento e combinar entrega";
  const pendencias = [];
  if (!financeiroAprovado) pendencias.push("aprovação financeira na aba 3");
  [["fotoSaida1", "foto de frente"], ["fotoSaida2", "foto de verso"], ["fotoSaida7", "foto do IMEI"]].forEach(([id, nome]) => {
    if (!document.getElementById(id).files.length && !obterFotoSalva("checkout", id)) pendencias.push(nome);
  });
  const testesPendentes = itensHardware.filter((_, i) => !document.querySelector(`input[name="out_${i}"]:checked`)).length;
  if (testesPendentes) pendencias.push(`${testesPendentes} resultado(s) do checklist`);
  if (!obterServicosRealizados()) pendencias.push("serviços realizados");
  if (!getWhatsappCliente()) pendencias.push("telefone do cliente");
  document.getElementById("pendenciasEnvioLaudoSaida").textContent = laudoSaidaEnviado
    ? "Mensagem já preparada. Você pode reenviá-la aqui sem escolher entrega ou retirada. Após a resposta do cliente, registre a opção abaixo e confirme o agendamento."
    : pendencias.length ? `Antes de enviar, confira: ${pendencias.join("; ")}. O agendamento da entrega será combinado depois deste envio.`
    : "Checklist pronto. Envie o laudo, os valores combinados e pergunte como o cliente prefere receber o aparelho. Não é necessário preencher a entrega antes deste envio.";
}

function atualizarVisibilidadeChecklistFinalizacao() {
  const bloco = document.getElementById("campoChecklistFinalizacao"); if (!bloco) return;
  if (desistenciaAdministrativa()) { bloco.classList.add("hidden"); return; }
  const tipo = document.getElementById("tipoEntregaFinal").value, tipoOk = tipo === "Retirada na loja" || tipo === "Tele-busca e Entrega";
  const agendado = Boolean(document.getElementById("dataHoraAgendamento").value) && document.getElementById("respostaAgendamentoEntrega").value === "Sim", completo = checklistSaidaCompleto(), valido = laudoSaidaEnviado && completo && tipoOk && agendado;
  bloco.classList.toggle("hidden", !valido);
  const chkAp = document.getElementById("chkAparelhoTestado"), chkPg = document.getElementById("chkPagamentoRecebido"), chkCom = document.getElementById("chkComodatoRecolhido");
  if (chkAp) chkAp.required = valido; if (chkPg) { chkPg.required = false; chkPg.disabled = true; }
  if (chkCom) { const precisaCom = temComodatoDisponibilizado(); chkCom.required = valido && precisaCom; }
}
function atualizarIndicadoresPendencia(mostrar) {
  const pend = []; const sel = modoAtual === "os" ? "#blocoDadosOS .field, #blocoOS .field" : modoAtual === "checkout" ? "#blocoCheckout .field, #blocoCheckout .checkbox-row" : "#formOS .field, #formOS .checkbox-row";
  const nomeDe = alvo => (alvo?.textContent || alvo?.getAttribute("aria-label") || "Campo").trim().replace(/\s+/g, " ");
  const rotuloDe = (container, ctrl, padrao) => Array.from(container.querySelectorAll("label")).find(l => l.htmlFor === ctrl.id) || ctrl.closest("label") || ctrl.closest(".checkbox-row") || padrao;
  const marcar = (ctrl, alvo) => { if (mostrar) ctrl.setAttribute("aria-invalid", "true"); else ctrl.removeAttribute("aria-invalid"); alvo.classList.toggle("controle-pendente", mostrar); pend.push({ campo: alvo, nome: nomeDe(alvo) }); };
  const limpar = (ctrl, alvo) => { ctrl.removeAttribute("aria-invalid"); alvo?.classList.remove("controle-pendente"); };
  const calendarios = [["dataHoraRetirada", "abrirCalendarioRetirada"], ["dataHoraColetaTecnico", "abrirCalendarioColetaTecnico"], ["dataHoraAgendamento", "abrirCalendarioAgendamento"]];
  document.querySelectorAll(sel).forEach(c => {
    const visivel = window.F5TECFluxo ? window.F5TECFluxo.visivelNoNegocio(c) : c.getClientRects().length > 0, direto = el => el.closest(".field, .checkbox-row") === c;
    const limparFilhos = () => {
      c.querySelector("legend, .radio-group")?.classList.remove("controle-pendente");
      c.querySelectorAll("input, select, textarea, button").forEach(el => { if (!direto(el)) return; const alvo = el.type === "radio" ? (el.closest(".radio-pill") || el) : rotuloDe(c, el, el); el.removeAttribute("aria-invalid"); alvo?.classList.remove("controle-pendente"); });
    };
    if (!visivel) { limparFilhos(); return; }
    const radios = Array.from(c.querySelectorAll('input[type="radio"]')).filter(direto);
    if (radios.length) {
      const sem = !radios.some(r => r.checked), obrigatorio = c.id !== "disponibilidadeComodato", alvoGrupo = c.querySelector("legend") || c.querySelector(".radio-group") || radios[0];
      if (sem && obrigatorio) { alvoGrupo.classList.toggle("controle-pendente", mostrar); radios.forEach(r => { if (mostrar) r.setAttribute("aria-invalid", "true"); else r.removeAttribute("aria-invalid"); (r.closest(".radio-pill") || r).classList.toggle("controle-pendente", mostrar); }); pend.push({ campo: alvoGrupo, nome: nomeDe(alvoGrupo) }); }
      else { alvoGrupo.classList.remove("controle-pendente"); radios.forEach(r => limpar(r, r.closest(".radio-pill") || r)); }
    }
    c.querySelectorAll('input:not([type="radio"]), select, textarea').forEach(ctrl => {
      if (!direto(ctrl) || !ctrl.willValidate || ctrl.closest("[hidden]")) return;
      if (ctrl.id === "dataHoraRetirada" || ctrl.id === "dataHoraColetaTecnico" || ctrl.id === "dataHoraAgendamento") return;
      if (ctrl.type === "file" && obterFotoSalva(modoAtual === "checkout" ? "checkout" : "checkin", ctrl.id)) { limpar(ctrl, rotuloDe(c, ctrl, ctrl)); return; }
      const alvo = rotuloDe(c, ctrl, ctrl); if (!ctrl.checkValidity()) marcar(ctrl, alvo); else limpar(ctrl, alvo);
    });
    calendarios.forEach(([inputId, btnId]) => {
      const campo = document.getElementById(inputId), botao = document.getElementById(btnId); if (!botao || !direto(botao)) return;
      const obrigatorio = (campo?.required || false) && !campo?.value, alvo = rotuloDe(c, botao, botao);
      if (obrigatorio) marcar(botao, alvo); else limpar(botao, alvo);
    });
  });
  if (modoAtual === 'checkout' && laudoSaidaEnviado && !desistenciaAdministrativa() && document.getElementById('respostaAgendamentoEntrega').value !== 'Sim') {
    const grupo = document.querySelector('[data-confirmacao="respostaAgendamentoEntrega"]');
    const alvo = document.getElementById('rotuloRespostaEntrega');
    alvo.classList.toggle('controle-pendente', mostrar);
    grupo.querySelectorAll('input').forEach(el => { if (mostrar) el.setAttribute('aria-invalid','true'); else el.removeAttribute('aria-invalid'); });
    if (!pend.some(p => p.campo === alvo)) pend.push({campo: alvo, nome: 'Registre o aceite da entrega / retirada.'});
  }
  const res = document.getElementById("validationSummary"); res.classList.toggle("hidden", !mostrar || pend.length === 0);
  if (mostrar && pend.length > 0) document.getElementById("validationMessage").textContent = `⚠ Faltam ${pend.length} item(ns). Próximo: ${pend[0].nome}`;
  return pend;
}
const formularioValidoVisivel = () => Array.from(document.getElementById("formOS").elements).every(c => {
  if (c.id === "dataHoraRetirada" || c.id === "dataHoraColetaTecnico" || c.id === "dataHoraAgendamento") return true;
  if (c.type === "file" && obterFotoSalva(modoAtual === "checkout" ? "checkout" : "checkin", c.id)) return true;
  return !c.willValidate || !(window.F5TECFluxo ? window.F5TECFluxo.visivelNoNegocio(c) : c.getClientRects().length > 0) || c.checkValidity();
}) && (document.getElementById("servicoEntrega").value !== "Sim" || Boolean(document.getElementById("dataHoraRetirada").value)) && (!document.getElementById("dataHoraColetaTecnico").required || Boolean(document.getElementById("dataHoraColetaTecnico").value));
function irParaPrimeiraPendencia() {
  const p = Array.from(document.querySelectorAll('#formOS [aria-invalid="true"], #formOS .controle-pendente')).find(c => window.F5TECFluxo ? window.F5TECFluxo.visivelNoNegocio(c) : c.getClientRects().length > 0); if (!p) return;
  window.F5TECFluxo?.revelar(p);
  p.scrollIntoView({ behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }); let foco = null;
  if (p.matches("input, select, textarea, button")) foco = p; else if (p.htmlFor) foco = document.getElementById(p.htmlFor);
  if (!foco && p.tagName === "LEGEND") { const fs = p.closest("fieldset"); foco = fs?.querySelector('input:not([type="hidden"]):not(:disabled), select, textarea, button'); }
  if (!foco) foco = p.querySelector("input:not([type='hidden']), select, textarea, button"); foco?.focus();
}
function gerarRelatorioDiagnostico(prefixo) {
  const def = [], nt = [], ok = [];
  itensHardware.forEach((n, i) => { const v = radioValor(prefixo + i); if (v === "Defeito") def.push(n); else if (v === "Não Testado") nt.push(n); else if (v === "OK") ok.push(n); });
  return { defeitos: def, naoTestados: nt, ok };
}
function renderizarDiagnostico() {
  const area = document.getElementById("areaDiagnostico"), cont = document.getElementById("conteudoDiagnostico"); if (!area || !cont) return;
  if (modoAtual !== "tecnico") { area.classList.add("hidden"); return; } area.classList.remove("hidden");
  const d = gerarRelatorioDiagnostico("hw_");
  if (!d.defeitos.length && !d.naoTestados.length && !d.ok.length) { cont.innerHTML = `<div style="background:#1f2937;border:1px dashed #374151;border-radius:6px;padding:16px;font-size:0.85rem;color:#9ca3af;text-align:center;">Marque os itens do checklist acima para visualizar o Laudo Técnico.</div>`; return; }
  const marca = esc(document.getElementById("marca").value.trim() || "—"), modelo = esc(document.getElementById("modelo").value.trim() || "—"), cor = esc(document.getElementById("cor").value.trim()), defeito = esc(document.getElementById("defeito").value.trim() || "—"), numOS = esc(osSessaoNumero || "(gerado no envio)"), total = d.ok.length + d.defeitos.length + d.naoTestados.length, arrumar = esc(obterSolucaoRecomendada());
  let html = `<div style="background:#1f2937;border-left:4px solid #3b82f6;border-radius:4px;padding:14px;margin-bottom:10px;"><div style="font-size:0.95rem;font-weight:700;color:#fff;margin-bottom:10px;">Laudo Técnico de Diagnóstico — F5Tec</div><div style="font-size:0.85rem;color:#d1d5db;line-height:1.7;"><div><strong style="color:#93c5fd;">Aparelho:</strong> ${marca} ${modelo}${cor ? ` (${cor})` : ""}</div><div><strong style="color:#93c5fd;">OS / Protocolo:</strong> ${numOS}</div><div><strong style="color:#93c5fd;">Reclamação:</strong> ${defeito}</div></div><div style="font-size:0.82rem;color:#9ca3af;margin-top:10px;padding-top:10px;border-top:1px solid #374151;font-style:italic;">Após abertura técnica e testes de bancada, identificamos o seguinte quadro:</div></div>`;
  html += `<div style="background:#450a0a;border:1px solid #7f1d1d;border-radius:8px;padding:12px;margin-bottom:10px;"><strong style="color:#fca5a5;font-size:0.9rem;">DIAGNÓSTICO CONSTATADO:</strong><ul style="margin:6px 0 0;padding-left:20px;color:#f87171;font-size:0.85rem;line-height:1.6;">${d.defeitos.length ? d.defeitos.map(x => `<li>${esc(x)}</li>`).join("") : '<li>Nenhum defeito funcional identificado nos itens testados.</li>'}</ul></div>`;
  if (d.naoTestados.length) html += `<div style="background:#451a03;border:1px solid #78350f;border-radius:8px;padding:12px;margin-bottom:10px;"><strong style="color:#fcd34d;font-size:0.9rem;">ITENS NÃO TESTADOS:</strong><ul style="margin:6px 0 0;padding-left:20px;color:#fbbf24;font-size:0.85rem;line-height:1.6;">${d.naoTestados.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>`;
  html += `<div style="background:#064e3b;border:1px solid #047857;border-radius:8px;padding:12px;margin-bottom:10px;"><strong style="color:#6ee7b7;font-size:0.9rem;">SOLUÇÃO RECOMENDADA:</strong><div style="margin-top:6px;color:#a7f3d0;font-size:0.85rem;line-height:1.6;">${arrumar || "A definir conforme aprovação do orçamento."}</div></div>`;
  html += `<div style="background:#1f2937;border-radius:6px;padding:12px;font-size:0.85rem;color:#d1d5db;line-height:1.7;"><strong style="color:#fff;">RESUMO DO CHECKLIST</strong><br>Itens avaliados: <strong>${total}</strong> · Aprovados: <strong style="color:#6ee7b7;">${d.ok.length}</strong> · Defeitos: <strong style="color:#f87171;">${d.defeitos.length}</strong> · Não testados: <strong style="color:#fbbf24;">${d.naoTestados.length}</strong></div>`;
  cont.innerHTML = html;
}
/* #endregion */

/* #region [BLOCO 08: ATUALIZAÇÃO DO ESTADO DE ENVIO] - INÍCIO */
function obterPendenciasDiagnostico() {
  const pendencias = [];
  if (!isBancadaLiberada()) {
    if (isAgendamentoColetaConfirmado()) pendencias.push({ texto: 'Confirme o recebimento físico do aparelho na bancada (aba 2).', modo: 'tecnico', seletor: '#aparelhoRecebido' });
    const novaData = radioValor("confirmacaoAgendamento") === "Não";
    if (!isAgendamentoColetaConfirmado()) pendencias.push({ texto: novaData ? "Confirme a nova data de coleta e a resposta do cliente (aba 2)." : "Confirme o agendamento de coleta (aba 2).", modo: "tecnico", seletor: novaData ? (document.getElementById("dataHoraColetaTecnico").value ? 'input[name="clienteConfirmouAgendamento"]' : '#abrirCalendarioColetaTecnico') : 'input[name="confirmacaoAgendamento"]' });
  }
  [["fotoEntrada1", "frente"], ["fotoEntrada2", "verso"]].forEach(([id, nome]) => {
    if (!document.getElementById(id).files.length && !obterFotoSalva("checkin", id)) pendencias.push({ texto: `Aparelho do cliente: anexe a foto de ${nome} (aba 2).`, modo: "tecnico", seletor: `#${id}` });
  });
  itensHardware.forEach((item, i) => {
    if (!document.querySelector(`input[name="hw_${i}"]:checked`)) pendencias.push({ texto: `Checklist: informe o resultado de “${item}” (aba 2).`, modo: "tecnico", seletor: `input[name="hw_${i}"]` });
  });
  itensSemPreco().forEach(item => pendencias.push({ texto: `Informe o valor de “${item.descricao}” (aba 3).`, modo: "os", seletor: `[data-registro-id="${CSS.escape(String(item.id))}"] .registro-valor-input` }));
  return pendencias;
}
async function mostrarPendenciasDiagnostico(pendencias) {
  await mostrarAlerta("Revise os itens abaixo:\n\n" + pendencias.map(p => "• " + p.texto).join("\n"), "Pendências do diagnóstico");
  const primeira = pendencias[0];
  alternarModo(primeira.modo);
  const campo = document.querySelector(primeira.seletor);
  if (campo) {
    campo.setAttribute("aria-invalid", "true");
    campo.scrollIntoView({ block: "center", behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    campo.focus({ preventScroll: true });
  }
}

function atualizarEstadoEnvio() {
  sincronizarMenuEtapas();
  sincronizarConfirmacoesSimNao();
  atualizarOutrosRascunhos();
  revalidarCamposCliente(); validarTroco(); atualizarControlesWorkflow(); atualizarEnvioTermos();
  const btn = document.querySelector(".btn-submit"), txt = document.getElementById("textoBotaoEnvio"); if (enviando) { btn.disabled = true; return false; }
  btn.disabled = false;
  if (modoAtual === "cliente") {
    const triagemOk = itensTriagem.every(i => document.querySelector(`input[name="${i.id}"]:checked`)), pronto = Boolean(document.getElementById("senha").value.trim()) && formularioValidoVisivel() && triagemOk;
    atualizarIndicadoresPendencia(validacaoIniciada); btn.classList.toggle("awaiting-completion", !pronto); btn.setAttribute("aria-disabled", String(!pronto));
    txt.textContent = pronto ? "Enviar para F5Tec Assistência Técnica" : "Verificar Preenchimento"; return pronto;
  }
  if (modoAtual === "tecnico") {
    atualizarIndicadoresPendencia(false); renderizarDiagnostico();
    btn.classList.remove("awaiting-completion"); btn.setAttribute("aria-disabled", "false");
    const liberada = isBancadaLiberada();
    btn.setAttribute('aria-disabled', String(!liberada)); btn.classList.toggle('awaiting-completion', !liberada);
    txt.textContent = liberada ? "Preencher ou revisar valores do pré-orçamento" : "Confirme o recebimento do aparelho na bancada";
    return liberada; // Ação principal navega; o botão dedicado da aba 2 envia o diagnóstico.
  }
  if (modoAtual === "os") {
    if (primeiroPreOrcamento()) {
      const pronto = Boolean(getWhatsappCliente()) && obterPendenciasDiagnostico().length === 0;
      btn.classList.toggle('awaiting-completion', !pronto); btn.setAttribute('aria-disabled', String(!pronto));
      txt.textContent = pronto ? rotuloAcaoOrcamento() : 'Confira fotos, testes e valores para enviar o pré-orçamento'; return pronto;
    }
    if (radioValor('statusReparo') === 'Reprovado') {
      btn.classList.remove('awaiting-completion'); btn.setAttribute('aria-disabled', 'false'); txt.textContent = rotuloAcaoOrcamento(); return true;
    }
    if (!getWhatsappCliente()) { btn.classList.add("awaiting-completion"); btn.setAttribute("aria-disabled", "true"); txt.textContent = "Corrija o telefone do cliente (aba 1)"; return false; }
    const pend = atualizarIndicadoresPendencia(validacaoIniciada), pronto = pend.length === 0 && (financeiroAprovado || orcamentoProntoParaEnvio());
    btn.classList.toggle("awaiting-completion", !pronto); btn.setAttribute("aria-disabled", String(!pronto));
    txt.textContent = !statusTecnicoAtualizado() ? "Confirme recebimento / agendamento / comodato na aba 2" : !document.getElementById("statusReparo").value ? "Selecione a resposta do cliente ao orçamento" : pronto ? rotuloAcaoOrcamento() : "Verificar dados do orçamento"; return pronto;
  }
  if (modoAtual === "checkout") {
    if (resumoFinalJaEnviado()) {
      btn.disabled = true; btn.setAttribute('aria-disabled', 'true'); btn.classList.remove('awaiting-completion');
      txt.textContent = 'Resumo final já preparado no WhatsApp'; return false;
    }
    if (desistenciaAdministrativa()) {
      const erro = pendenciaDesistencia();
      const pronto = !erro && financeiroAprovado && Boolean(getWhatsappCliente());
      btn.setAttribute('aria-disabled', String(!pronto)); btn.classList.toggle('awaiting-completion', !pronto);
      txt.textContent = erro || (pronto ? 'Encerrar desistência e enviar comprovante' : 'Revise a autorização e o telefone do cliente');
      return pronto;
    }
    atualizarServicosAutomaticos();
    atualizarAvisoDefeitosPorEscolha();
    atualizarAreaComodatoDevolucao();
    if (!getWhatsappCliente()) { btn.classList.add("awaiting-completion"); btn.setAttribute("aria-disabled", "true"); txt.textContent = "Corrija o telefone do cliente (aba 1)"; return false; }
    atualizarVisibilidadeEnviarLaudo(); atualizarVisibilidadeChecklistFinalizacao();
    if (!laudoSaidaEnviado) {
      const pronto = checklistSaidaCompleto() && financeiroAprovado && Boolean(obterServicosRealizados());
      atualizarIndicadoresPendencia(false);
      btn.classList.toggle("awaiting-completion", !pronto); btn.setAttribute("aria-disabled", String(!pronto));
      txt.textContent = pronto ? "Enviar laudo do checklist de saída ao cliente" : "Verificar checklist para enviar laudo de saída";
      return pronto;
    }
    const chkAp = document.getElementById("chkAparelhoTestado")?.checked, chkCom = document.getElementById("chkComodatoRecolhido"), precisaComodato = temComodatoDisponibilizado(), chkComOk = !precisaComodato || chkCom?.checked;
    const pend = atualizarIndicadoresPendencia(validacaoIniciada), pronto = Boolean(document.getElementById("tipoEntregaFinal").value && document.getElementById("dataHoraAgendamento").value) && document.getElementById("respostaAgendamentoEntrega").value === "Sim" && checklistSaidaCompleto() && chkAp && avariaResolvida(dadosWorkflow(), radioValor("comodatoEstadoDevolucao")) && chkComOk && pend.length === 0 && financeiroAprovado && Boolean(obterServicosRealizados());
    btn.classList.toggle("awaiting-completion", !pronto);
    // A pendência é uma ação de navegação utilizável, não um botão desativado.
    btn.setAttribute("aria-disabled", document.getElementById('respostaAgendamentoEntrega').value !== 'Sim' ? 'false' : String(!pronto));
    txt.textContent = !avariaResolvida(dadosWorkflow(), radioValor("comodatoEstadoDevolucao")) ? "Resolva a ocorrência do comodato antes de encerrar" : document.getElementById("respostaAgendamentoEntrega").value !== "Sim" ? "Registre o aceite da entrega / retirada" : pronto ? "Finalizar OS e enviar resumo final" : "Verificar Checklist de Saída"; return pronto;
  }
  if (modoAtual === "historico") { btn.classList.add("awaiting-completion"); btn.disabled = true; btn.setAttribute("aria-disabled", "true"); txt.textContent = "Histórico de Ordens"; return false; }
  return false;
}
/* #endregion */

/* #region [BLOCO 17: INTEGRIDADE DO WORKFLOW, RECEBIMENTOS E COMODATO LOCAL] */
function campoWorkflow(id) { return document.getElementById(id); }
function dadosWorkflow() {
  const campos = ['decisaoTaxaDiagnostico','referenciaAceite','localidadeDeslocamento','resolucaoAvaria','motivoResolucaoAvaria'];
  return { ...Object.fromEntries(campos.map(id => [id, campoWorkflow(id)?.value ?? ''])),
    confirmacaoRecebimentoExplicita: true, aparelhoRecebido: campoWorkflow('aparelhoRecebido')?.checked ?? false,
    recebimentos: lerRecebimentos() };
}
function restaurarWorkflow(dados = {}) {
  for (const id of ['decisaoTaxaDiagnostico','referenciaAceite','localidadeDeslocamento','resolucaoAvaria','motivoResolucaoAvaria']) {
    const el = campoWorkflow(id); if (el) el.value = dados[id] || '';
  }
  document.querySelectorAll('[data-confirmacao="aparelhoRecebido"] input').forEach(el => el.checked = false);
  for (const id of ['aparelhoRecebido']) { const el = campoWorkflow(id); if (el) el.checked = dados[id] === true; }
  campoWorkflow('recebimentosJSON').value = JSON.stringify(dados.recebimentos || []);
}
function lerRecebimentos() {
  return window.F5TECUtils.validarRecebimentos(JSON.parse(campoWorkflow('recebimentosJSON').value || '[]'));
}
function centavos(valor) { return Math.round((Number(valor) + Number.EPSILON) * 100); }
function recebidoCentavos(itens) { return itens.reduce((s, r) => s + r.centavos, 0); }
function saldoQuitado() { return recebidoCentavos(lerRecebimentos()) >= centavos(obterDadosPagamento().totalFinal); }
function registrarRecebimento(estornoId = null) {
  const btn = campoWorkflow('btnRegistrarRecebimento');
  if (btn.dataset.salvando === 'true') return;
  const entrada = { valor: campoWorkflow('valorRecebimento').value, forma: campoWorkflow('formaRecebimento').value };
  if (!navigator.locks?.request) return registrarRecebimentoLocal(estornoId, entrada);
  btn.dataset.salvando = 'true'; btn.disabled = true;
  return comTravaHistorico(() => registrarRecebimentoLocal(estornoId, entrada)).finally(() => { delete btn.dataset.salvando; btn.disabled = false; });
}
function registrarRecebimentoLocal(estornoId, entrada) {
  const itens = lerRecebimentos(), original = estornoId && itens.find(r => r.id === estornoId && r.centavos > 0);
  if (estornoId && (!original || itens.some(r => r.estornoDe === estornoId))) return;
  const valor = original ? -original.centavos : centavos(parseNumeroDecimal(entrada.valor));
  if (!Number.isSafeInteger(valor) || valor === 0 || (!original && valor < 0)) { mostrarAlerta('Informe um valor positivo com até duas casas decimais.', 'Recebimento'); return; }
  if (!original && Math.abs(parseNumeroDecimal(entrada.valor) * 100 - valor) > 0.00001) { mostrarAlerta('Use no máximo duas casas decimais.', 'Recebimento'); return; }
  if (!original && valor > Math.max(0, centavos(obterDadosPagamento().totalFinal) - recebidoCentavos(itens))) { mostrarAlerta('O recebimento excede o saldo. Confira o valor antes de registrar.', 'Recebimento'); return; }
  itens.push({ id: novaChaveFotosRascunho(), centavos: valor, forma: original?.forma || entrada.forma, data: new Date().toISOString(), ...(original ? { estornoDe: original.id } : {}) });
  const validados = window.F5TECUtils.validarRecebimentos(itens);
  const h = getHistorico(), os = h.find(o => o.numero === osSessaoNumero);
  if (os) {
    if (['Concluído','Entregue','Cancelado','Sem Reparo'].includes(os.status)) throw new Error('Reabra a OS no histórico antes de registrar ou estornar recebimentos.');
    os.workflow = { ...os.workflow, recebimentos: validados };
    os.checkout = { ...os.checkout, pagamentoRecebido: recebidoCentavos(validados) >= centavos(obterDadosPagamento().totalFinal) };
    os.atualizadoEm = new Date().toISOString(); setHistorico(h);
  }
  campoWorkflow('recebimentosJSON').value = JSON.stringify(validados);
  campoWorkflow('valorRecebimento').value = '';
  campoWorkflow('chkPagamentoRecebido').checked = saldoQuitado();
  atualizarEstadoEnvio(); salvarRascunho();
}
function desistenciaAdministrativa() {
  // Rota removida em 2026-12-04 (item 3): sem desistência sem recebimento para OS novas.
  // mensagemDesistencia()/pendenciaDesistencia() ficam só para leitura de OS antigas.
  return false;
}
function pendenciaDesistencia(os = null) {
  const wf = os?.workflow || dadosWorkflow();
  if (!wf.desistenciaSemRecebimento) return '';
  const hw = os ? os.checklist?.hw || {} : Object.fromEntries(itensHardware.map((_, i) => [`hw_${i}`, radioValor(`hw_${i}`)]));
  const fotoEntrada = os ? fotosEntradaIds.some(id => fotoDaOS(os, 'checkin', id)) : fotosEntradaIds.some(id => campoWorkflow(id).files.length || obterFotoSalva('checkin', id));
  const disponibilizado = wf.comodatoEntregue;
  if (wf.aparelhoRecebido || Object.values(hw).some(v => ['OK','Defeito','Não Testado'].includes(v)) || fotoEntrada || disponibilizado) return 'Há vistoria, fotos de entrada ou comodato disponibilizado. Use a devolução física, não a desistência sem recebimento.';
  const registros = os ? os.registros || [] : registrosOS;
  if (registros.some(r => r.id !== 'taxa_Taxa de Deslocamento')) return 'Na desistência sem recebimento, mantenha somente deslocamento efetivamente realizado ou isente as taxas.';
  return '';
}
function fotoDaOS(os, etapa, id) {
  const ids = etapa === 'checkin' ? [...fotosEntradaIds, ...fotosComodatoEntradaIds] : [...fotosSaidaCapturaIds, ...fotosComodatoSaidaIds];
  const mapa = os.fotos?.indices?.[etapa];
  const indice = mapa ? mapa[id] : ids.indexOf(id);
  return indice >= 0 && Boolean(os.fotos?.[etapa]?.[indice]);
}
function avariaResolvida(wf, estado) {
  const ocorrencia = ['Defeito','Não Liga','Não Testado'].includes(estado) || ['pendente','resolvida'].includes(wf.resolucaoAvaria);
  return !ocorrencia || (wf.resolucaoAvaria === 'resolvida' && Boolean(wf.motivoResolucaoAvaria?.trim()));
}
function pendenciasEncerramento(os) {
  const p = [], wf = os.workflow || {}, c = os.checkout || {};
  if (!c.financeiroAprovado) p.push('Aprovação financeira pendente.');
  // Recebimentos/parcelamento são administrados na maquininha, banco ou caixa, não neste encerramento.
  if (wf.desistenciaSemRecebimento) {
    if (os.diagnostico?.statusReparo !== 'Cancelamento') p.push('Selecione Cancelado para desistência sem recebimento.');
    const erro = pendenciaDesistencia(os); if (erro) p.push(erro);
    return p;
  }
  if (wf.confirmacaoRecebimentoExplicita && !wf.aparelhoRecebido) p.push('Confirme o recebimento físico na bancada.');
  if (!c.laudoSaidaEnviado || !c.aparelhoTestado || !c.servicosRealizados?.trim()) p.push('Conclua laudo e conferência de saída.');
  if (!['Retirada na loja','Tele-busca e Entrega'].includes(c.tipoEntregaFinal) || !c.dataHoraAgendamento || c.respostaAgendamentoEntrega !== 'Sim') p.push('Confirme o agendamento de entrega / retirada.');
  if (c.tipoEntregaFinal === 'Tele-busca e Entrega' && !c.enderecoEntregaFinal?.trim()) p.push('Informe o endereço de entrega.');
  if (!itensHardware.every((_, i) => ['OK','Defeito','Não Testado'].includes(os.checklist?.out?.[`out_${i}`]))) p.push('Complete o checklist de saída.');
  if (!['fotoSaida1','fotoSaida2','fotoSaida7'].every(id => fotoDaOS(os, 'checkout', id))) p.push('Anexe frente, verso e IMEI de saída.');
  if (os.comodato?.disponivel || os.comodato?.disponibilidade === 'Sim') {
    if (!os.comodato.recolhido || !['comodatoDevFrente','comodatoDevVerso','comodatoDevIMEI'].every(id => fotoDaOS(os, 'checkout', id))) p.push('Conclua recolhimento e fotos do comodato.');
    if (!['OK','Liga','Defeito','Não Liga','Não Testado'].includes(os.comodato.devolucao?.estado) || !avariaResolvida(wf, os.comodato.devolucao?.estado)) p.push('Resolva e documente a ocorrência do comodato.');
  }
  return p;
}
function validarTransicaoOS(os, destino, origem = "historico") {
  if (['Concluído','Entregue','Sem Reparo','Cancelado'].includes(destino)) {
    const p = pendenciasEncerramento(os); if (p.length) throw new Error(p.join('\n'));
  }
  if (origem === 'historico' && ['Aprovado','Em Manutenção','Aguardando Peça','Check-out Concluído','Agendamento de Entrega'].includes(destino) && !os.checkout?.financeiroAprovado) throw new Error('Registre a aprovação na aba 3 antes de avançar a OS.');
}
function comodatoLiberado(os) {
  if (os.status === 'Cancelado' && os.workflow?.desistenciaSemRecebimento && !pendenciaDesistencia(os)) return true;
  return ['Concluído','Entregue'].includes(os.status) && os.comodato?.recolhido && ['OK','Liga','Defeito','Não Liga','Não Testado'].includes(os.comodato?.devolucao?.estado) && avariaResolvida(os.workflow || {}, os.comodato?.devolucao?.estado);
}
function validarAceiteReferencia(valor) {
  try {
    const r = JSON.parse(valor);
    if (!r || !/^[a-zA-Z0-9-]{1,80}$/.test(r.id) || typeof r.versao !== 'string' || r.versao.length > 30 || typeof r.data !== 'string' || !Number.isFinite(Date.parse(r.data))) return null;
    return { id: r.id, versao: r.versao, data: r.data, origem: r.origem === 'cliente-neste-navegador' ? r.origem : 'declaracao-via-link' };
  } catch { return null; }
}
function registrarAceiteLocal() {
  if (!campoWorkflow('aceiteTermos').checked) return;
  if (!validarAceiteReferencia(campoWorkflow('referenciaAceite').value)) campoWorkflow('referenciaAceite').value = JSON.stringify({ id: novaChaveFotosRascunho(), versao: CFG.versaoTermos || '2026-12-03', data: new Date().toISOString(), origem: 'cliente-neste-navegador' });
}
function textoEvidenciaAceite(os = null) {
  const r = validarAceiteReferencia(os ? os.workflow?.referenciaAceite : campoWorkflow('referenciaAceite').value);
  if (r?.origem === 'declaracao-via-link') return `Termos: declaração de aceite recebida pelo link (${r.versao}, ${r.data}; referência ${r.id}). Não é assinatura autenticada.`;
  if (os ? os.termosAceitos : campoWorkflow('aceiteTermos').checked) return r ? `Termos: aceite registrado neste navegador (${r.versao}, ${r.data}; referência ${r.id}).` : 'Termos: aceite informado no cadastro (registro legado sem versão/data).';
  return 'Termos: aceite ainda não registrado; solicite confirmação ao cliente.';
}
function mensagemDesistencia(numero) {
  return formatarMensagemWhatsApp(`Oi, ${primeiroNomeCliente()}!\n\n*DESISTÊNCIA ANTES DO RECEBIMENTO — OS ${numero}*\n${secaoCliente()}\n\n${secaoAparelho()}\n\nO agendamento foi cancelado. Não recebemos o aparelho, não houve vistoria física, diagnóstico ou reparo, nem entrega de comodato.\n\n${gerarResumoRegistrosOS()}\n\n${gerarResumoPagamento()}\n\nNão há aparelho a devolver. ${textoEvidenciaAceite()}`);
}
function atualizarControlesWorkflow() {
  const admin = desistenciaAdministrativa();
  for (const id of ['campoServicosRealizados','fotosSaida','areaChecklistSaida','modalidadeEntregaFinal']) campoWorkflow(id)?.classList.toggle('hidden', admin);
  for (const id of ['avisoEnviarLaudoSaida','campoChecklistFinalizacao','camposEntregaFinal','laudoCheckoutNormal','avisoCheckoutReprovado']) { if (admin) campoWorkflow(id)?.classList.add('hidden'); }
  const distanciaLocal = campoWorkflow('localidadeDeslocamento').value === 'local';
  campoWorkflow('localidadeDeslocamento').required = campoWorkflow('chkTaxaDeslocamento').checked;
  campoWorkflow('inputDistancia').required = campoWorkflow('chkTaxaDeslocamento').checked && !distanciaLocal;
  campoWorkflow('inputDistancia').disabled = distanciaLocal;
  const lista = campoWorkflow('listaRecebimentos'); lista.replaceChildren();
  const itens = lerRecebimentos();
  for (const r of itens) {
    const linha = document.createElement('p'); linha.textContent = `${r.data}: ${fmtMoeda(r.centavos / 100)} — ${r.forma}${r.estornoDe ? ' (estorno)' : ''} `;
    if (r.centavos > 0 && !itens.some(e => e.estornoDe === r.id)) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Estornar'; b.onclick = () => executarAcao(() => registrarRecebimento(r.id)); linha.appendChild(b); }
    lista.appendChild(linha);
  }
  const saldo = centavos(obterDadosPagamento().totalFinal) - recebidoCentavos(itens);
  campoWorkflow('evidenciaAceite').textContent = textoEvidenciaAceite();
  campoWorkflow('saldoAtendimento').textContent = `Recebido: ${fmtMoeda(recebidoCentavos(itens) / 100)} • ${saldo < 0 ? 'Crédito a devolver' : 'Saldo pendente'}: ${fmtMoeda(Math.abs(saldo) / 100)}`;
}
/* #endregion */

/* #region [BLOCO 09: EVENT LISTENERS GLOBAIS] - INÍCIO */
const formularioOS = document.getElementById("formOS");
if (formularioOS) {
  const aoEditarFormulario = event => {
    if (event.target.id === 'aparelhoRecebido') {
      atualizarBloqueioBancada();
      if (isBancadaLiberada() && ['Pré-Check-in Recebido','Agendamento','Agendamento Pendente'].includes(statusOSAtual)) atualizarStatusOS('Recebido na Bancada');
    }
    if (event.target.id === 'chkTaxaDiagnostico') campoWorkflow('decisaoTaxaDiagnostico').value = event.target.checked ? 'cobrar' : 'isentar';
    if (event.target.id === 'aceiteTermos') { campoWorkflow('referenciaAceite').value = ''; if (event.target.checked) registrarAceiteLocal(); }
    if (event.target.name === 'comodatoEstadoDevolucao') { campoWorkflow('resolucaoAvaria').value = ''; campoWorkflow('motivoResolucaoAvaria').value = ''; }
    if (event.target.id === 'comodatoObsDevolucao' && campoWorkflow('resolucaoAvaria').value === 'resolvida') { campoWorkflow('resolucaoAvaria').value = 'pendente'; campoWorkflow('motivoResolucaoAvaria').value = ''; }
    if (event.target.id === 'localidadeDeslocamento') atualizarTaxaDeslocamento();

    if (["dataHoraColetaTecnico", "origemDataColeta"].includes(event.target.id)) {
      document.querySelector('input[name="clienteConfirmouAgendamento"][value="Aguardando"]').checked = true;
      atualizarConfirmacaoCliente();
    }
    if (["dataHoraRetirada", "servicoEntrega"].includes(event.target.id) && document.getElementById("servicoEntrega").value === "Sim") {
      document.querySelectorAll('input[name="confirmacaoAgendamento"],input[name="clienteConfirmouAgendamento"]').forEach(e => e.checked = false);
      atualizarCamposAgendamento();
    }
    if (["dataHoraAgendamento", "origemAgendamentoEntrega", "tipoEntregaFinal"].includes(event.target.id)) document.getElementById("respostaAgendamentoEntrega").value = "Aguardando";
    if (["dataHoraAgendamento", "origemAgendamentoEntrega", "tipoEntregaFinal", "respostaAgendamentoEntrega"].includes(event.target.id) && document.getElementById("respostaAgendamentoEntrega").value !== "Sim" && statusOSAtual === "Agendamento de Entrega") atualizarStatusOS("Check-out Concluído");
    if (event.target.id === "servicosRealizados") servicosManuais = true;
    if (event.target.name?.startsWith("hw_")) atualizarPrioridadesChecklist();
    if (event.target.name?.startsWith("out_")) saidaPorEscolha.delete(event.target.name);
    if (event.target.closest("#blocoOS")) {
      invalidarAprovacaoFinanceira();
      if (statusOSAtual === "Orçamento Final Enviado") atualizarStatusOS("Em Orçamento");
    }
    if (laudoSaidaEnviado && event.target.closest("#fotosSaida, #areaChecklistSaida, #campoServicosRealizados")) {
      invalidarLaudoSaida();
    }
    atualizarRotuloRespostaEntrega();
    atualizarAndamentoTecnico();
    clearTimeout(debounceEnvioId);
    if (event.type === "change") atualizarEstadoEnvio();
    else debounceEnvioId = setTimeout(atualizarEstadoEnvio, 150);
    agendarSalvamentoRascunho();
  };
  formularioOS.addEventListener("input", aoEditarFormulario);
  formularioOS.addEventListener("change", aoEditarFormulario);
  formularioOS.addEventListener("submit", enviarWhatsApp);
}
["dataHoraRetirada", "dataHoraColetaTecnico", "dataHoraAgendamento"].forEach(id => {
  const campo = document.getElementById(id); if (!campo) return;
  const atualizar = () => {
    if (id === "dataHoraRetirada") { atualizarDiaSemanaRetirada(); atualizarResumoAgendamento(); }
    else if (id === "dataHoraColetaTecnico") { atualizarDiaSemanaColeta(); atualizarConfirmacaoCliente(); }
    else if (id === "dataHoraAgendamento") { atualizarDiaSemanaAgendamento(); atualizarVisibilidadeChecklistFinalizacao(); }
  };
  campo.addEventListener("input", atualizar); campo.addEventListener("change", atualizar);
});
const btnRetirada = document.getElementById("abrirCalendarioRetirada"); if (btnRetirada) btnRetirada.addEventListener("click", abrirCalendarioRetirada);
const btnColeta = document.getElementById("abrirCalendarioColetaTecnico"); if (btnColeta) btnColeta.addEventListener("click", () => abrirCalendario("coleta"));
const btnAgendamento = document.getElementById("abrirCalendarioAgendamento"); if (btnAgendamento) btnAgendamento.addEventListener("click", () => abrirCalendario("agendamento"));
const mesAnterior = document.getElementById("mesAnteriorRetirada"); if (mesAnterior) mesAnterior.addEventListener("click", () => { mesExibidoCalendario = new Date(mesExibidoCalendario.getFullYear(), mesExibidoCalendario.getMonth() - 1, 1); renderizarCalendario(); });
const mesSeguinte = document.getElementById("mesSeguinteRetirada"); if (mesSeguinte) mesSeguinte.addEventListener("click", () => { mesExibidoCalendario = new Date(mesExibidoCalendario.getFullYear(), mesExibidoCalendario.getMonth() + 1, 1); renderizarCalendario(); });
const horarioRascunho = document.getElementById("horarioRetiradaRascunho"); if (horarioRascunho) horarioRascunho.addEventListener("input", atualizarPreviewCalendario);
const dialogCalendario = document.getElementById("dialogoDataHoraRetirada"); if (dialogCalendario) dialogCalendario.addEventListener("close", () => {
  Object.values(CALENDARIOS).forEach(c => document.getElementById(c.botao)?.setAttribute("aria-expanded", "false"));
  if (ultimoFocoAntesCalendario?.focus && document.contains(ultimoFocoAntesCalendario)) { try { ultimoFocoAntesCalendario.focus(); } catch {} }
  ultimoFocoAntesCalendario = null;
});
const limparData = document.getElementById("limparDataHoraRetirada"); if (limparData) limparData.addEventListener("click", limparDataHoraRetirada);
const cancelarData = document.getElementById("cancelarDataHoraRetirada"); if (cancelarData) cancelarData.addEventListener("click", () => { document.getElementById("dialogoDataHoraRetirada").close(); });
const confirmarData = document.getElementById("confirmarDataHoraRetirada"); if (confirmarData) confirmarData.addEventListener("click", confirmarDataHoraRetirada);
const irPendencia = document.getElementById("irParaPendencia"); if (irPendencia) irPendencia.addEventListener("click", irParaPrimeiraPendencia);
document.getElementById("btnUsarServicosAutorizados").addEventListener("click", () => {
  atualizarServicosAutomaticos(true); atualizarEstadoEnvio(); agendarSalvamentoRascunho();
});
document.getElementById("btnPDFEncerramento").addEventListener("click", () => {
  const numero = document.getElementById("resumoEncerramentoPDF").dataset.numero;
  if (getHistorico().some(os => os.numero === numero && os.status === "Concluído")) abrirMenuPDF(numero);
});
const buscaHist = document.getElementById("buscaHistorico"); if (buscaHist) buscaHist.addEventListener("input", () => { clearTimeout(debounceBuscaId); debounceBuscaId = setTimeout(renderizarHistorico, 150); });
const modeSwitch = document.querySelector(".mode-switch"); if (modeSwitch) modeSwitch.addEventListener("keydown", e => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
  const botoes = Array.from(document.querySelectorAll(".mode-btn")).filter(b => !b.disabled), atual = botoes.indexOf(document.activeElement); if (atual < 0) return;
  e.preventDefault(); let proximo = atual;
  if (e.key === "ArrowRight") proximo = (atual + 1) % botoes.length; else if (e.key === "ArrowLeft") proximo = (atual - 1 + botoes.length) % botoes.length; else if (e.key === "Home") proximo = 0; else proximo = botoes.length - 1;
  botoes.forEach(b => { b.tabIndex = -1; }); botoes[proximo].tabIndex = 0; botoes[proximo].focus();
});
const possuiAcessorios = document.getElementById("possuiAcessorios"); if (possuiAcessorios) possuiAcessorios.addEventListener("change", atualizarCampoAcessorios);
const servicoEntrega = document.getElementById("servicoEntrega"); if (servicoEntrega) servicoEntrega.addEventListener("change", atualizarCamposEntrega);
const formaPagamento = document.getElementById("formaPagamento"); if (formaPagamento) formaPagamento.addEventListener("change", () => {
  if (formaPagamento.value === "Cartão de Crédito") atualizarTaxaCartao();
  atualizarCamposPagamento();
});
const parcelasCartao = document.getElementById("parcelasCartao"); if (parcelasCartao) parcelasCartao.addEventListener("change", () => { atualizarTaxaCartao(); renderizarPagamento(); });
const taxaCartao = document.getElementById("taxaCartao"); if (taxaCartao) taxaCartao.addEventListener("input", renderizarPagamento);
const chkMesmoEndereco = document.getElementById("chkMesmoEndereco"); if (chkMesmoEndereco) chkMesmoEndereco.addEventListener("change", () => { copiarEnderecoColeta(); atualizarVisibilidadeChecklistFinalizacao(); });
document.querySelectorAll(".mode-btn[data-modo]").forEach(btn => {
  btn.addEventListener("click", () => alternarModo(btn.getAttribute("data-modo")));
});
document.getElementById("btnCancelarPDF")?.addEventListener("click", fecharEditorPDF);
document.getElementById("btnSalvarPDF")?.addEventListener("click", () => executarAcao(aplicarEdicaoPDF));
document.querySelectorAll('input[name="confirmacaoAgendamento"]').forEach(el => el.addEventListener("change", () => {
  if (el.checked && el.value === "Não") document.querySelector('input[name="clienteConfirmouAgendamento"][value="Aguardando"]').checked = true;
  atualizarCamposAgendamento();
}));
document.querySelectorAll('input[name="clienteConfirmouAgendamento"]').forEach(el => el.addEventListener("change", atualizarConfirmacaoCliente));
document.querySelectorAll('input[name="disponibilidadeComodato"]').forEach(el => el.addEventListener("change", atualizarCamposComodato));
document.getElementById("btnEnviarConfirmacaoColeta")?.addEventListener("click", () => executarAcao(enviarConfirmacaoColeta));
document.getElementById("btnMarcarTodosOKHw")?.addEventListener("click", () => marcarTodosOK("hw"));
document.getElementById("btnAparelhoNaoLiga")?.addEventListener("click", () => marcarTodosNaoTestados("hw"));
document.getElementById("btnRegistrarRecebimento")?.addEventListener("click", () => executarAcao(() => registrarRecebimento()));
document.getElementById("btnAdicionarRegistro")?.addEventListener("click", adicionarRegistroOS);
document.getElementById("chkTaxaDeslocamento")?.addEventListener("change", toggleTaxaDeslocamento);
document.getElementById("inputDistancia")?.addEventListener("input", atualizarTaxaDeslocamento);
document.getElementById("chkTaxaDiagnostico")?.addEventListener("change", event => { campoWorkflow("decisaoTaxaDiagnostico").value = event.target.checked ? "cobrar" : "isentar"; adicionarTaxaDiagnostico(); });
document.getElementById("precisaTroco")?.addEventListener("change", toggleTroco);
document.getElementById("btnReenviarPreOrcamento")?.addEventListener("click", () => executarAcao(reenviarPreOrcamento));
document.getElementById("btnMarcarTodosOKOut")?.addEventListener("click", () => marcarTodosOK("out"));
document.getElementById("btnEnviarTermosCompletos")?.addEventListener("click", () => executarAcao(enviarTermosCompletosWhatsApp));
document.getElementById("btnEnviarLaudoSaida")?.addEventListener("click", () => executarAcao(enviarLaudoSaidaAntecipado));
document.getElementById("tipoEntregaFinal")?.addEventListener("change", atualizarCamposEntregaFinal);
document.getElementById("btnEnviarConfirmacaoAgendamento")?.addEventListener("click", () => executarAcao(enviarConfirmacaoAgendamento));
document.getElementById("btnCarregarMaisHistorico")?.addEventListener("click", carregarMaisHistorico);
document.getElementById("btnBackupHistorico")?.addEventListener("click", () => executarAcao(exportarBackup));
document.getElementById("btnImportarHistorico")?.addEventListener("click", () => document.getElementById("inputImportar")?.click());
document.getElementById("inputImportar")?.addEventListener("change", function () { importarBackup(this.files[0]); this.value = ""; });
document.getElementById("btnLimparHistorico")?.addEventListener("click", () => executarAcao(limparHistorico));
document.getElementById('btnRecuperarRascunho')?.addEventListener('click', () => executarAcao(recuperarOutroRascunho));
document.getElementById("btnNovoAtendimento")?.addEventListener("click", () => executarAcao(resetarAtendimento));
document.querySelectorAll(".dot-btn").forEach(btn => {
  btn.addEventListener("click", function(e) { e.preventDefault(); const num = Number(this.getAttribute("data-ponto")); if (num) addPonto(num, this); });
});
const btnLimparPadrao = document.getElementById("btnLimparPadrao"); if (btnLimparPadrao) btnLimparPadrao.addEventListener("click", (e) => { e.preventDefault(); limparPadrao(); });
const senhaInput = document.getElementById("senha");
if (senhaInput) senhaInput.addEventListener("input", () => {
  const esperado = sequenciaPadrao.length ? "Padrão: " + sequenciaPadrao.join(" -> ") : "";
  if (sequenciaPadrao.length && senhaInput.value !== esperado) {
    sequenciaPadrao = [];
    document.querySelectorAll(".dot-btn").forEach(b => { b.classList.remove("selected"); b.setAttribute("aria-pressed", "false"); });
  }
});
const cpfInput = document.getElementById("cpf");
if (cpfInput) {
  cpfInput.addEventListener("input", () => { cpfInput.value = mascaraCPF(cpfInput.value); revalidarCamposCliente(); });
  cpfInput.addEventListener("blur", revalidarCamposCliente);
}
["telefone", "telefoneAdicional"].forEach(id => {
  const campo = document.getElementById(id); if (!campo) return;
  campo.addEventListener("input", () => { campo.value = mascaraTelefone(campo.value); revalidarCamposCliente(); });
  campo.addEventListener("blur", revalidarCamposCliente);
});
document.querySelectorAll('[name="statusReparo"]').forEach(r => {
  r.addEventListener("change", () => {
    atualizarStatusReparo();
    if (r.value === 'Reprovado' && modoAtual === 'os') queueMicrotask(voltarEdicaoOrcamento);
  });
});
document.querySelectorAll('input[name="clienteConfirmouAgendamento"][value="Propor"]').forEach(el => { el.addEventListener("click", () => { if (radioValor("confirmacaoAgendamento") === "Não") abrirCalendario("coleta"); }); });
/* #endregion */

/* #region [BLOCO 10: ACESSO PROTEGIDO E PADRÃO] - INÍCIO */
const formAcesso = document.getElementById("formAcessoProtegido");
if (formAcesso) formAcesso.addEventListener("submit", async e => {
  e.preventDefault();
  const senha = document.getElementById("senhaAbas"), erro = document.getElementById("erroSenhaAbas"); let hash = "";
  try { hash = await sha256(senha.value); } catch (_) { await mostrarAlerta("Este navegador não suporta validação segura. Use HTTPS.", "Erro"); return; }
  if (!hash || hash !== CFG.senhaAbasHash) { erro.classList.remove("hidden"); senha.setAttribute("aria-invalid", "true"); senha.select(); return; }
  const m = modoProtegidoPendente; modoProtegidoPendente = null; formAcesso.reset();
  document.getElementById("dialogAcessoProtegido").close(); erro.classList.add("hidden");
  if (m) alternarModo(m, true);
  if (ultimoFocoAntesDialog?.focus) try { ultimoFocoAntesDialog.focus(); } catch {}
  ultimoFocoAntesDialog = null;
});
const cancelarSenha = document.getElementById("cancelarSenha"); if (cancelarSenha) cancelarSenha.addEventListener("click", () => {
  modoProtegidoPendente = null; document.getElementById("formAcessoProtegido").reset();
  document.getElementById("dialogAcessoProtegido").close(); document.getElementById("erroSenhaAbas").classList.add("hidden");
  if (ultimoFocoAntesDialog?.focus) try { ultimoFocoAntesDialog.focus(); } catch {}
  ultimoFocoAntesDialog = null;
});
document.getElementById("dialogAcessoProtegido").addEventListener("close", () => {
  modoProtegidoPendente = null;
  formAcesso.reset();
  document.getElementById("erroSenhaAbas").classList.add("hidden");
  document.getElementById("senhaAbas").removeAttribute("aria-invalid");
  if (ultimoFocoAntesDialog?.isConnected) ultimoFocoAntesDialog.focus();
  ultimoFocoAntesDialog = null;
});
document.getElementById("dialogoEditarPDF").addEventListener("close", () => {
  osEmEdicaoPDF = null; revisaoEdicaoPDF = null;
  if (ultimoFocoAntesPDF?.isConnected) ultimoFocoAntesPDF.focus();
  ultimoFocoAntesPDF = null;
});
function sincronizarConfirmacoesSimNao() {
  for (const [seletor, legado] of [['confirmacaoComodatoRecolhido','chkComodatoRecolhido'],['confirmacaoAparelhoTestado','chkAparelhoTestado']]) {
    const select = document.getElementById(seletor), check = document.getElementById(legado);
    if (check.checked) select.value = 'Sim';
    else if (select.value === 'Sim') select.value = '';
  }
  document.querySelectorAll('[data-confirmacao]').forEach(group => {
    const alvo = document.getElementById(group.dataset.confirmacao);
    const valor = alvo.type === 'checkbox' ? (alvo.checked ? 'Sim' : group.querySelector('input:checked')?.value === 'Não' ? 'Não' : '') : alvo.value;
    group.querySelectorAll('input').forEach(radio => {
      radio.checked = radio.value === valor;
      if (radio.disabled !== alvo.disabled) radio.disabled = alvo.disabled;
    });
  });
}
for (const [seletor, legado] of [['confirmacaoComodatoRecolhido','chkComodatoRecolhido'],['confirmacaoAparelhoTestado','chkAparelhoTestado']]) {
  document.getElementById(seletor)?.addEventListener('change', event => {
    const check = document.getElementById(legado); check.checked = event.target.value === 'Sim';
    check.dispatchEvent(new Event('change', { bubbles: true }));
  });
}
document.querySelectorAll('[data-confirmacao]').forEach(group => {
  group.addEventListener('change', event => {
    if (!event.target.matches('input[type="radio"]')) return;
    const alvo = document.getElementById(group.dataset.confirmacao);
    if (alvo.disabled) return;
    if (alvo.type === 'checkbox') alvo.checked = event.target.value === 'Sim';
    else alvo.value = event.target.value;
    alvo.dispatchEvent(new Event('change', { bubbles: true }));
  });
});
function resumoFinalJaEnviado() {
  return resumoFinalEnviado || Boolean(osSessaoNumero && getHistorico().find(o => o.numero === osSessaoNumero)?.checkout?.resumoFinalEnviado);
}
function sincronizarMenuEtapas() {
  const menu = document.getElementById('menuEtapas'); if (!menu) return;
  menu.value = modoAtual;
  for (const option of menu.options) option.disabled = Boolean(document.querySelector(`.mode-btn[data-modo="${option.value}"]`)?.disabled);
}
document.getElementById('menuEtapas')?.addEventListener('change', event => {
  // Seleção por teclado, toque ou tecnologia assistiva tem o mesmo retorno de foco.
  event.target.focus({ preventScroll: true });
  const destino = event.target.value;
  const botao = document.querySelector(`.mode-btn[data-modo="${destino}"]`);
  if (botao && !botao.disabled) alternarModo(destino);
  sincronizarMenuEtapas();
});
function alternarModo(modo, senhaOk) {
  if (["tecnico","os","checkout","historico"].includes(modo) && !abasProtegidasDesbloqueadas && !senhaOk) {
    ultimoFocoAntesDialog = document.activeElement; modoProtegidoPendente = modo;
    document.getElementById("senhaAbas").value = ""; document.getElementById("erroSenhaAbas").classList.add("hidden");
    document.getElementById("dialogAcessoProtegido").showModal(); document.getElementById("senhaAbas").focus(); sincronizarMenuEtapas(); return;
  }
  if (referenciaLinkPendente && modo !== 'cliente' && !retomarOSDoLink()) return;
  if (senhaOk) abasProtegidasDesbloqueadas = true; if (modo === "cliente") abasProtegidasDesbloqueadas = false;
  if (!["cliente", "tecnico", "os", "checkout", "historico"].includes(modo)) return;
  modoAtual = modo;
  if (modo === 'os' && !preOrcamentoEnviado && !document.getElementById('statusReparo').value) document.getElementById('statusReparo').value = 'Pendente';
  const acessoTecnico = document.getElementById('acessoTecnico');
  if (acessoTecnico) acessoTecnico.open = modo !== 'cliente';
  validacaoIniciada = false;
  const botoes = { cliente:document.getElementById("btnModoCliente"), tecnico:document.getElementById("btnModoTecnico"), os:document.getElementById("btnModoOS"), checkout:document.getElementById("btnModoCheckout"), historico:document.getElementById("btnModoHistorico") };
  Object.values(botoes).forEach(b => { b.classList.remove("active"); b.setAttribute("aria-selected","false"); b.tabIndex = -1; });
  if (botoes[modo]) { botoes[modo].classList.add("active"); botoes[modo].setAttribute("aria-selected","true"); botoes[modo].tabIndex = 0; }
  document.getElementById("painelCliente").classList.toggle("hidden", modo !== "cliente");
  document.getElementById("avisoPrivacidadeCliente").classList.toggle("hidden", modo !== "cliente");
  ["blocoDadosOS","blocoTriagem","blocoTermos"].forEach(id => document.getElementById(id).classList.toggle("hidden", modo !== "cliente"));
  document.getElementById("btnNovoAtendimento")?.classList.toggle("hidden", modo !== "cliente");
  document.getElementById("blocoTecnico").classList.toggle("hidden", modo !== "tecnico"); document.getElementById("blocoOS").classList.toggle("hidden", modo !== "os"); document.getElementById("blocoCheckout").classList.toggle("hidden", modo !== "checkout"); document.getElementById("blocoHistorico").classList.toggle("hidden", modo !== "historico");
  atualizarVisibilidadeAgendamentoColeta();
  atualizarResumoAgendamento(); atualizarCamposAgendamento();
  if (modo === "tecnico") {
    const m = document.getElementById("marca").value.trim() || "—", mo = document.getElementById("modelo").value.trim() || "—", cor = document.getElementById("cor").value.trim(), def = document.getElementById("defeito").value.trim() || "—", cont = document.getElementById("tituloAparelhoConteudo"); cont.replaceChildren();
    const l1 = document.createElement("div"); l1.style.cssText = "margin-top:4px;color:#fff;font-weight:700;"; l1.textContent = `${m} ${mo}${cor ? ` (${cor})` : ""}`;
    const l2 = document.createElement("div"); l2.style.cssText = "margin-top:6px;font-size:0.82rem;color:#d1d5db;"; const s = document.createElement("strong"); s.textContent = "Defeito: "; l2.appendChild(s); l2.appendChild(document.createTextNode(def)); cont.append(l1, l2);
  }
  if (modo === "checkout") prepararCheckoutPorEscolha();
  if (modo === "historico") renderizarHistorico();
  atualizarRotuloRespostaEntrega();
  atualizarCamposPagamento(); atualizarStatusReparo(); atualizarCamposComodato(); atualizarBloqueioBancada(); atualizarEstadoEnvio();
  if (modo === "checkout") { atualizarCamposEntregaFinal(); atualizarVisibilidadeEnviarLaudo(); atualizarVisibilidadeChecklistFinalizacao(); atualizarAreaComodatoDevolucao(); }
  const painelAtivo = document.getElementById({ cliente: 'painelCliente', tecnico: 'blocoTecnico', os: 'blocoOS', checkout: 'blocoCheckout', historico: 'blocoHistorico' }[modo]);
  painelAtivo?.focus({ preventScroll: true });
  sincronizarMenuEtapas();
  document.dispatchEvent(new Event('darktech:modo'));
  // Toda troca de aba começa no topo, inclusive sem o guia e no histórico.
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
}
function addPonto(num, btn) { if (!sequenciaPadrao.includes(num)) { sequenciaPadrao.push(num); btn.classList.add("selected"); btn.setAttribute("aria-pressed", "true"); document.getElementById("senha").value = "Padrão: " + sequenciaPadrao.join(" -> "); document.getElementById("senha").dispatchEvent(new Event("input", { bubbles: true })); } }
function limparPadrao() { sequenciaPadrao = []; document.querySelectorAll(".dot-btn").forEach(b => { b.classList.remove("selected"); b.setAttribute("aria-pressed", "false"); }); document.getElementById("senha").value = ""; document.getElementById("senha").dispatchEvent(new Event("input", { bubbles: true })); }
function marcarChecklistEmLote(prefixo, escolherValor) {
  let alterou = false;
  itensHardware.forEach((item, i) => {
    const nome = `${prefixo}_${i}`, valor = escolherValor(item, i, radioValor(nome));
    if (!valor) return;
    const alvo = document.querySelector(`input[name="${nome}"][value="${valor}"]`);
    if (alvo && !alvo.checked) { alvo.checked = true; alterou = true; }
  });
  if (!alterou) return;
  if (prefixo === "hw") sincronizarPecasChecklist();
  else invalidarLaudoSaida();
  renderizarDiagnostico(); atualizarAndamentoTecnico(); atualizarEstadoEnvio(); agendarSalvamentoRascunho();
}
function marcarTodosOK(prefixo) {
  const adiados = prefixo === "out" ? indicesNaoReparadosPorEscolha() : [];
  marcarChecklistEmLote(prefixo, (item, i, atual) => adiados.includes(i) && atual !== "Não informado" ? atual : adiados.includes(i) ? "Defeito" : item === "Botão Assistente" ? "Não Testado" : "OK");
}
function marcarTodosNaoTestados(prefixo) {
  marcarChecklistEmLote(prefixo, item => ["Aro", "Tampa", "Lentes da câmera"].includes(item) ? null : "Não Testado");
}
function reservarJanelaWhatsApp() { const janela = window.open("about:blank", "_blank"); if (janela) janela.opener = null; return janela; }
// O terceiro argumento legado é aceito, mas nunca substitui a aba da OS.
function abrirWhatsApp(url, janela = null, navegarNaJanelaAtual = false) {
  const destino = new URL(url);
  if (destino.protocol !== "https:" || destino.hostname !== "wa.me") throw new Error("Destino de compartilhamento inválido.");
  if (modoAtual === "checkout") {
    const link = document.getElementById("linkWhatsAppCheckout"); link.href = url; link.classList.remove("hidden");
  }
  if (janela && !janela.closed) { janela.location.href = url; return true; }
  const a = document.createElement("a"); a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.style.display = "none"; document.body.appendChild(a); a.click(); document.body.removeChild(a);
  return true;
}
function idsFotosOS(etapa, incluirComodato = true) {
  const ids = etapa === "checkin" ? [...fotosEntradaIds] : [...fotosSaidaCapturaIds];
  if (incluirComodato && temComodatoDisponibilizado()) {
    ids.push(...(etapa === "checkin" ? fotosComodatoEntradaIds : fotosComodatoSaidaIds));
  }
  return ids;
}
function obterFotoSalva(etapa, inputId) {
  if (!osSessaoNumero) return null;
  const os = getHistorico().find(item => item.numero === osSessaoNumero);
  const fotos = os?.fotos?.[etapa] || [], indiceSalvo = os?.fotos?.indices?.[etapa]?.[inputId];
  if (Number.isInteger(indiceSalvo)) return fotos[indiceSalvo] || null;
  if (os?.fotos?.indices?.[etapa] && Object.keys(os.fotos.indices[etapa]).length) return null;
  if (inputId.startsWith("comodato")) return null;
  const idsBase = etapa === "checkin" ? fotosEntradaIds : fotosSaidaCapturaIds;
  const indiceBase = idsBase.indexOf(inputId);
  return indiceBase < 0 ? null : fotos[indiceBase] || null;
}
function arquivoDeFotoSalva(dataUrl, inputId) {
  const partes = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/.exec(dataUrl || "");
  if (!partes) return null;
  const binario = atob(partes[2]), bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return new File([bytes], `${inputId}.jpg`, { type: partes[1] });
}
function obterFotosComodatoEntrada() {
  if (!temComodatoDisponibilizado()) return [];
  return fotosComodatoEntradaIds.map(id => {
    const atual = document.getElementById(id)?.files?.[0];
    return atual ? arquivoDeFotoSalva(cacheFotosBase64.get(atual), id) || atual : arquivoDeFotoSalva(obterFotoSalva("checkin", id), id);
  }).filter(Boolean);
}
function obterFotosAtendimentoPorCategoria() {
  const os = osSessaoNumero ? getHistorico().find(item => item.numero === osSessaoNumero) : null;
  const definicoes = [
    { titulo: 'APARELHO DO CLIENTE — ENTRADA', etapa: 'checkin', ids: fotosEntradaIds },
    { titulo: 'COMODATO — ENTREGA AO CLIENTE', etapa: 'checkin', ids: fotosComodatoEntradaIds },
    { titulo: 'APARELHO DO CLIENTE — SAÍDA', etapa: 'checkout', ids: fotosSaidaCapturaIds },
    { titulo: 'COMODATO — DEVOLUÇÃO À ASSISTÊNCIA', etapa: 'checkout', ids: fotosComodatoSaidaIds }
  ];
  const usados = { checkin: new Set(), checkout: new Set() };
  const grupos = definicoes.map(({ titulo, etapa, ids }) => {
    const arquivos = [];
    const mapa = os?.fotos?.indices?.[etapa];
    for (const id of ids) {
      const indice = mapa && Object.keys(mapa).length ? mapa[id] : id.startsWith('comodato') ? undefined : (etapa === 'checkin' ? fotosEntradaIds : fotosSaidaCapturaIds).indexOf(id);
      const salvo = Number.isInteger(indice) && indice >= 0 ? os?.fotos?.[etapa]?.[indice] : null;
      if (salvo) usados[etapa].add(indice);
      const atual = document.getElementById(id)?.files?.[0];
      const arquivo = atual ? arquivoDeFotoSalva(cacheFotosBase64.get(atual), id) || atual : arquivoDeFotoSalva(salvo, id);
      if (salvo && !arquivo) throw new Error('Uma foto salva não pôde ser preparada. Revise as fotos antes de encerrar.');
      if (arquivo) arquivos.push(arquivo);
    }
    return { titulo, arquivos };
  });
  // Backups antigos podem ter fotos sem mapa de campo. Não omitir nem atribuir
  // uma categoria de aparelho/comodato que não é possível comprovar.
  for (const etapa of ['checkin','checkout']) {
    const arquivos = [];
    (os?.fotos?.[etapa] || []).forEach((base64, indice) => {
      if (!usados[etapa].has(indice)) {
        const arquivo = arquivoDeFotoSalva(base64, `${etapa}-adicional-${indice + 1}`);
        if (!arquivo) throw new Error('Uma foto salva não pôde ser preparada. Revise as fotos antes de encerrar.');
        arquivos.push(arquivo);
      }
    });
    if (arquivos.length) grupos.push({ titulo: `${etapa === 'checkin' ? 'ENTRADA' : 'SAÍDA'} — FOTOS ADICIONAIS SEM IDENTIFICAÇÃO`, arquivos });
  }
  return grupos.filter(grupo => grupo.arquivos.length);
}

function obterFotosEtapaAtual(etapa = modoAtual === "tecnico" ? "checkin" : "checkout", incluirComodato = true) {
  // Um anexo novo substitui apenas sua posição, não todas as fotos salvas.
  return idsFotosOS(etapa, incluirComodato).map(id => {
    const atual = document.getElementById(id)?.files?.[0];
    if (atual) return arquivoDeFotoSalva(cacheFotosBase64.get(atual), id) || atual;
    return arquivoDeFotoSalva(obterFotoSalva(etapa, id), id);
  }).filter(Boolean);
}
/* #endregion */

/* #region [BLOCO 11: COMPRESSÃO DE URL E FOTOS] - INÍCIO */
const ACESSORIOS_LEGADOS = new Set(["possuiAcessorios", "acessorios", "situacaoAcessorios", "observacaoAcessorios"]);
const LINK_CAMPOS = ["cliente","cpf","telefone","telefoneAdicional","marca","modelo","cor","tipo","possuiAcessorios","acessorios","servicoEntrega","enderecoEntrega","pontoReferencia",null,"dataHoraRetirada","defeito","observacao","senha"];
const SEP_CAMPO = "\u001f", SEP_TRIAGEM = "\u001e", VALORES_CURTOS = { "Sim": "S", "Não": "N", "Não sei": "I", "Reiniciando": "R", "Sim (Sujeito a disponibilidade)": "C" };
const VALORES_LONGOS = Object.fromEntries(Object.entries(VALORES_CURTOS).map(([k, v]) => [v, k]));
const valorCurto = v => VALORES_CURTOS[v] || v, valorLongo = v => VALORES_LONGOS[v] || v, modoCurto = m => m === "os" ? "O" : m === "tecnico" ? "T" : (m || ""), modoLongo = m => m === "O" ? "os" : m === "T" ? "tecnico" : (m || "");
const lzParaUri = s => s.replace(/\+/g, "_").replace(/\$/g, "~"), lzDeUri = s => s.replace(/_/g, "+").replace(/~/g, "$");
const utf8ToB64Url = str => { const b = new TextEncoder().encode(str); let bin = ""; for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]); return btoa(bin).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,""); };
const b64UrlToUtf8 = b => { let s = b.replace(/-/g,"+").replace(/_/g,"/"); while (s.length % 4) s += "="; const bin = atob(s), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i); return new TextDecoder().decode(arr); };
function comprimirPayload(texto) { if (typeof LZString !== "undefined" && LZString.compressToEncodedURIComponent) { try { return "C" + lzParaUri(LZString.compressToEncodedURIComponent(texto)); } catch (e) { console.warn("Falha ao compactar o link; usando formato compatível alternativo."); } } return "B" + utf8ToB64Url(texto); }
function descomprimirPayload(enc) {
  if (!enc || enc.length > 24000) throw new Error('Link vazio ou muito longo.');
  const flag = enc[0], corpo = enc.slice(1);
  if (flag === 'C' || flag === 'L') return descomprimirLZLimitado(lzDeUri(corpo));
  if (flag === 'B') return b64UrlToUtf8(corpo);
  throw new Error('Formato de link desconhecido.');
}
function gerarPayloadCompacto(modo) {
  const valores = LINK_CAMPOS.map(id => { const v = id && id !== "senha" && !ACESSORIOS_LEGADOS.has(id) ? (document.getElementById(id)?.value || "").replace(/[\u001e\u001f]/g, " ") : ""; return id === "possuiAcessorios" || id === "servicoEntrega" ? valorCurto(v) : v; });
  const triagem = itensTriagem.map(i => { const v = radioValor(i.id); return v === "Não informado" ? "" : valorCurto(v); });
  return ["C1", modoCurto(modo), ...valores, triagem.join(SEP_TRIAGEM)].join(SEP_CAMPO);
}
// C2 removes reserved/password slots and packs each triage answer as one option index.
// No remote storage or third-party shortener: all triage data remains in the fragment.
const CAMPOS_ACESSORIOS_LINK = ["situacaoAcessorios", "observacaoAcessorios"];
const LINK_CAMPOS_C2 = LINK_CAMPOS.filter(id => id && id !== "senha").concat(CAMPOS_ACESSORIOS_LINK, "referenciaAceite");
function gerarPayloadCompactoV2(modo) {
  const valores = LINK_CAMPOS_C2.map(id => ACESSORIOS_LEGADOS.has(id) ? "" : (document.getElementById(id)?.value || "").replace(/[\u001e\u001f]/g, " "));
  const triagem = itensTriagem.map(item => {
    const indice = item.opcoes.indexOf(radioValor(item.id)); return indice < 0 ? "-" : String(indice);
  }).join("").replace(/-+$/, "");
  while (valores.length && !valores.at(-1)) valores.pop();
  return ["C2", modo === "tecnico" ? "" : modoCurto(modo), triagem, ...valores].join(SEP_CAMPO);
}
function parsearPayload(raw, modoUrl) {
  if (typeof raw !== "string" || raw.length > 64000) throw new Error("Conteúdo do link inválido.");
  if (raw.startsWith("C2" + SEP_CAMPO)) {
    const p = raw.split(SEP_CAMPO), dados = {};
    if (p.length > LINK_CAMPOS_C2.length + 3 || p[2].length > itensTriagem.length || !/^[0-9-]*$/.test(p[2])) throw new Error("Triagem compacta inválida.");
    LINK_CAMPOS_C2.forEach((id, i) => { if (p[i + 3]) dados[id] = p[i + 3]; });
    dados.triagem = {};
    [...p[2]].forEach((codigo, i) => {
      if (codigo === "-") return;
      const resposta = itensTriagem[i].opcoes[Number(codigo)];
      if (!resposta) throw new Error("Resposta de triagem inválida.");
      dados.triagem[itensTriagem[i].id] = resposta;
    });
    return { dados, modo: modoLongo(p[1]) || modoUrl || "tecnico" };
  }
  if (raw.startsWith("C1" + SEP_CAMPO)) {
    const p = raw.split(SEP_CAMPO), dados = {};
    LINK_CAMPOS.forEach((id, i) => { if (!id) return; let v = p[i + 2]; if (v && (id === "possuiAcessorios" || id === "servicoEntrega")) v = valorLongo(v); if (v) dados[id] = v; });
    const triagem = p[LINK_CAMPOS.length + 2];
    if (triagem) { const valores = triagem.split(SEP_TRIAGEM); dados.triagem = {}; itensTriagem.forEach((item, i) => { if (valores[i]) dados.triagem[item.id] = valorLongo(valores[i]); }); }
    return { dados, modo: modoLongo(p[1]) || modoUrl || "" };
  }
  return { dados: JSON.parse(raw), modo: modoUrl || "" };
}
function ordensDaReferencia(referencia) {
  if (!referencia) return [];
  return getHistorico().filter(os => {
    const r = validarAceiteReferencia(os.workflow?.referenciaAceite);
    return r && r.id === referencia.id && r.data === referencia.data && r.versao === referencia.versao;
  });
}
function retomarOSDoLink() {
  const referencia = referenciaLinkPendente; referenciaLinkPendente = null;
  const ordens = ordensDaReferencia(referencia);
  if (ordens.length > 1) {
    mostrarAlerta('Há mais de uma OS com esta referência de check-in. Abra o atendimento correto pelo histórico. Nenhum registro foi apagado ou mesclado.', 'Confira o histórico');
    return false;
  }
  if (ordens.length === 1) carregarOSNoFormulario(ordens[0].numero);
  return true;
}
function gerarLinkCheckin(modo) {
  const alternativas = (campoWorkflow("referenciaAceite").value ? [gerarPayloadCompactoV2(modo)] : [gerarPayloadCompacto(modo), gerarPayloadCompactoV2(modo)]).map(comprimirPayload);
  alternativas.sort((a, b) => a.length - b.length);
  return `${URL_BASE_OFICIAL}#d=${alternativas[0]}`;
}
function carregarDadosDaURL() {
  const p = new URLSearchParams(window.location.hash.slice(1));
  const legado = new URLSearchParams(window.location.search);
  const d = p.get("d") || legado.get("d"), m = p.get("m") || legado.get("m"); if (!d) return false;
  // Remove dados da barra/histórico da página, inclusive links legados por query.
  const limpa = new URL(window.location.href); limpa.searchParams.delete("d"); limpa.searchParams.delete("m"); limpa.hash = "";
  window.history.replaceState(null, "", limpa.pathname + limpa.search);
  try {
    const { dados, modo } = parsearPayload(descomprimirPayload(d), m);
    if (!dados || typeof dados !== "object" || Array.isArray(dados)) throw new Error("Objeto esperado.");
    for (const id of LINK_CAMPOS_C2) {
      if (dados[id] != null && (typeof dados[id] !== "string" || dados[id].length > 20000)) throw new Error("Campo de link inválido.");
    }
    if (dados.triagem != null && (typeof dados.triagem !== "object" || Array.isArray(dados.triagem) || !Object.values(dados.triagem).every(v => typeof v === "string"))) throw new Error("Triagem inválida.");
    ["cliente","cpf","telefone","telefoneAdicional","marca","modelo","cor","tipo","defeito","observacao","enderecoEntrega","pontoReferencia","dataHoraRetirada"].forEach(id => { if (dados[id] != null) { const el = document.getElementById(id); if (!el) return; el.value = id === "cpf" ? mascaraCPF(dados[id]) : id === "telefone" || id === "telefoneAdicional" ? mascaraTelefone(dados[id]) : dados[id]; } });
    if (dados.possuiAcessorios) { document.getElementById("possuiAcessorios").value = dados.possuiAcessorios; atualizarCampoAcessorios(); if (dados.acessorios) document.getElementById("acessorios").value = dados.acessorios; }
    CAMPOS_ACESSORIOS_LINK.forEach(id => { if (dados[id] && dados.possuiAcessorios === "Sim") document.getElementById(id).value = dados[id]; });
    if (dados.servicoEntrega) { document.getElementById("servicoEntrega").value = dados.servicoEntrega; atualizarCamposEntrega(); }
    if (dados.triagem) itensTriagem.forEach(item => { const v = dados.triagem[item.id]; if (!v || v === "Não informado") return; const inp = document.querySelector(`input[name="${item.id}"][value="${CSS.escape(v)}"]`); if (inp) inp.checked = true; });
    const aceite = validarAceiteReferencia(dados.referenciaAceite);
    campoWorkflow('referenciaAceite').value = aceite ? JSON.stringify({ ...aceite, origem: 'declaracao-via-link' }) : '';
    campoWorkflow('aceiteTermos').checked = false;
    referenciaLinkPendente = aceite;
    // Um link externo nunca concede acesso nem prova identidade.
    setTimeout(() => alternarModo(modo === "os" ? "os" : "tecnico"), 80); return true;
  } catch { setTimeout(() => mostrarAlerta("Link inválido.", "Erro"), 200); return false; }
}
async function mostrarPreviaFoto(inp) {
  const cont = inp.parentElement;
  let prev = cont.querySelector('.foto-preview');
  if (!prev) { prev = document.createElement('div'); prev.className = 'foto-preview'; cont.appendChild(prev); }
  prev.replaceChildren(); inp.setCustomValidity('');
  const arquivo = inp.files?.[0];
  if (!arquivo) return true;
  try {
    // A prévia também usa o JPEG normalizado. Não decodifica o original via
    // blob: antes da checagem de tamanho/cabeçalho feita pelo pipeline único.
    const base64 = await processarFotoArquivo(arquivo, inp.labels?.[0]?.textContent.trim() || 'foto');
    if (inp.files?.[0] !== arquivo) return false;
    const img = document.createElement('img');
    img.alt = `Prévia: ${inp.labels?.[0]?.textContent.trim() || 'foto selecionada'}`;
    img.src = base64; prev.appendChild(img); return true;
  } catch (erro) {
    if (inp.files?.[0] === arquivo) {
      inp.setCustomValidity(erro.message);
      avisarFotosRascunho(erro.message, true); atualizarEstadoEnvio();
    }
    return false;
  }
}
function avisarFotosRascunho(texto, erro = false) {
  const aviso = document.getElementById("avisoFotosRascunho");
  aviso.textContent = texto; aviso.classList.toggle("text-danger", erro); aviso.classList.remove("hidden");
}
async function salvarFotoRascunho(inp) {
  const chave = chaveFotosRascunho, arquivo = inp.files?.[0] || null;
  fotosRascunhoEditadas.add(inp.id);
  avisarFotosRascunho("Salvando foto neste navegador. Aguarde antes de fechar a página.");
  if (!salvarRascunho()) {
    avisarFotosRascunho("Rascunho não salvo. Não feche a página: verifique o espaço e as permissões do navegador.", true); return;
  }
  try {
    if (!window.F5TECFotosRascunho) throw new Error("Armazenamento de fotos indisponível.");
    if (clonarFotosAoRestaurar) throw new Error('Recupere a cópia das fotos antes de alterar o rascunho.');
    if (arquivo) await processarFotoArquivo(arquivo, 'foto do rascunho');
    if (chave !== chaveFotosRascunho || (inp.files?.[0] || null) !== arquivo) return;
    await window.F5TECFotosRascunho.salvar(chave, inp.id, arquivo, () => chave === chaveFotosRascunho && localStorage.getItem(CHAVE_GERACAO_RASCUNHO) === geracaoRascunho && (inp.files?.[0] || null) === arquivo);
    if (chave === chaveFotosRascunho) avisarFotosRascunho("Foto do rascunho salva neste navegador; nenhum upload realizado.");
  } catch {
    if (chave === chaveFotosRascunho) avisarFotosRascunho("A foto ainda não está salva. Não feche a página: verifique o espaço/permissões ou salve a OS antes de sair.", true);
  }
}
async function restaurarFotosRascunho() {
  if (!window.F5TECFotosRascunho) return;
  const chave = chaveFotosRascunho;
  try {
    const fotos = await window.F5TECFotosRascunho.ler(chave);
    if (chave !== chaveFotosRascunho) return;
    if (clonarFotosAoRestaurar) {
      const novaChave = novaChaveFotosRascunho();
      for (const foto of fotos) await window.F5TECFotosRascunho.salvar(novaChave, foto.id, foto.arquivo, () => chave === chaveFotosRascunho && localStorage.getItem(CHAVE_GERACAO_RASCUNHO) === geracaoRascunho);
      if (chave !== chaveFotosRascunho) return;
      chaveFotosRascunho = novaChave; clonarFotosAoRestaurar = false;
      salvarRascunho(); // não reaponta para a cópia de fotos de outra aba
    }
    for (const foto of fotos) {
      const input = document.getElementById(foto.id);
      if (!input?.matches('input[type="file"][accept*="image"]') || input.files.length || fotosRascunhoEditadas.has(foto.id)) continue;
      const transferencia = new DataTransfer(); transferencia.items.add(foto.arquivo); input.files = transferencia.files;
      if (!await mostrarPreviaFoto(input)) throw new Error('Foto inválida no rascunho.');
    }
    if (fotos.length) avisarFotosRascunho("Fotos do rascunho recuperadas deste navegador.");
    atualizarEstadoEnvio();
  } catch { if (chave === chaveFotosRascunho) avisarFotosRascunho("Não foi possível recuperar as fotos do rascunho. Confira os anexos antes de continuar.", true); }
}
function descartarFotosRascunho() {
  const anterior = chaveFotosRascunho;
  chaveFotosRascunho = novaChaveFotosRascunho(); fotosRascunhoEditadas.clear();
  document.getElementById("avisoFotosRascunho").classList.add("hidden");
  document.getElementById("avisoConflitoHistorico").classList.add("hidden");
  return window.F5TECFotosRascunho?.excluir(anterior).catch(() => {
    avisarFotosRascunho("Não foi possível apagar as fotos locais do rascunho. Remova os dados do site nas configurações do navegador.", true);
  });
}
function configurarPreviewsFotos() {
  document.querySelectorAll('input[type="file"][accept*="image"]').forEach(inp => {
    if (inp.dataset.previewReady) return; inp.dataset.previewReady = "1";
    inp.addEventListener("change", async () => { if (await mostrarPreviaFoto(inp)) await salvarFotoRascunho(inp); });
  });
}
// O clique em enviar inicia o upload; não há confirmação extra nem upload ao selecionar fotos.
// Não há upload para o GitHub e não há promessa de privacidade/expiração dos links.
const cacheLinksFotos = new Map(), linksFotosEmAndamento = new Map();
let filaUploadsFotos = Promise.resolve();
function validarLinkFotoPublica(valor, provedor) {
  try {
    const url = new URL(String(valor).trim());
    if (url.username || url.password || url.port || url.hash) return null;
    if (provedor === "onlyfiles") {
      if (url.hostname !== "onlyfiles.com" || url.protocol !== "https:" || url.search) return null;
      const caminho = /^\/([a-zA-Z0-9_-]{8,64})(?:\/([^/]+))?$/.exec(url.pathname);
      if (!caminho) return null;
      const nome = caminho[2] ? decodeURIComponent(caminho[2]) : "";
      if (nome && !/^[\p{L}\p{N}_. ()-]+$/u.test(nome)) return null;
      return `https://onlyfiles.com/${caminho[1]}${nome ? `/${encodeURIComponent(nome)}` : ""}`;
    }
    if (provedor === "tmpfiles") {
      if (!["tmpfiles.org", "www.tmpfiles.org"].includes(url.hostname) || !["http:", "https:"].includes(url.protocol)) return null;
      // Aceita www, nomes escapados e o parâmetro de download conhecido.
      // Mantém a validação de host/caminho; nunca aceita URLs arbitrárias.
      if (url.search && url.search !== "?download=1" && url.search !== "?download") return null;
      const caminho = /^\/(?:dl\/)?([a-zA-Z0-9_-]+)\/([^/]+)$/.exec(url.pathname);
      if (!caminho) return null;
      const nome = decodeURIComponent(caminho[2]);
      if (!/^[\p{L}\p{N}_. ()-]+$/u.test(nome) || nome === "." || nome === "..") return null;
      // IDs novos alfanuméricos apontam para a página que exibe a foto.
      // O download direto atual exige token do servidor; não invente /dl/id.
      const prefixo = /^\d+$/.test(caminho[1]) ? "dl/" : "";
      return `https://tmpfiles.org/${prefixo}${caminho[1]}/${encodeURIComponent(nome)}`;
    }
    if (url.search || url.protocol !== "https:") return null;
    if (provedor === "litterbox" && url.hostname === "litter.catbox.moe" && /^\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(url.pathname)) return url.href;
    if (provedor === "0x0" && url.hostname === "0x0.st" && /^\/[a-zA-Z0-9_-]+(?:\.(jpg|jpeg|png|webp))?$/.test(url.pathname)) return url.href;
    if (provedor === "catbox" && url.hostname === "files.catbox.moe" && /^\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/.test(url.pathname)) return url.href;
  } catch {}
  return null;
}
async function uploadFotoPublica(arquivo) {
  // OnlyFiles solicita retenção "Forever" (best-effort); os demais provedores são alternativas.
  // POST multipart simples, sem headers customizados, para evitar preflight desnecessário.
  // 0x0.st desativou uploads; links legados ainda são reconhecidos, mas não há novos envios.
  const provedores = [
    { id: "onlyfiles", nome: "OnlyFiles", endpoint: "https://api.onlyfiles.com/v1/upload", campo: "file", origem: "https://api.onlyfiles.com", timeout: 45000 },
    { id: "tmpfiles", nome: "Tmpfiles", endpoint: "https://tmpfiles.org/api/v1/upload", campo: "file", origem: "https://tmpfiles.org", timeout: 45000 },
    { id: "litterbox", nome: "Litterbox", endpoint: "https://litterbox.catbox.moe/resources/internals/api.php", campo: "fileToUpload", origem: "https://litterbox.catbox.moe", timeout: 45000 },
    { id: "catbox", nome: "Catbox", endpoint: "https://catbox.moe/user/api.php", campo: "fileToUpload", origem: "https://catbox.moe" }
  ];
  const falhas = [];
  for (const provedor of provedores) {
    for (let tentativa = 0; tentativa < (provedor.id === "litterbox" ? 2 : 1); tentativa++) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), provedor.timeout || 15000);
      try {
        const dados = new FormData();
        if (["litterbox", "catbox"].includes(provedor.id)) dados.append("reqtype", "fileupload");
        if (provedor.id === "litterbox") dados.append("time", "72h");
        if (provedor.id === "onlyfiles") dados.append("expire", "0");
        dados.append(provedor.campo, arquivo, "foto.jpg");
        // Restaura redirecionamentos normais do fetch antigo. A CSP limita os
        // destinos de rede; a resposta final ainda precisa ser do mesmo provedor.
        const resposta = await fetch(provedor.endpoint, {
          method: "POST", body: dados, signal: controller.signal,
          mode: "cors", credentials: "omit", referrerPolicy: "no-referrer", redirect: "follow"
        });
        if (!resposta.ok) {
          if (provedor.id === "litterbox" && resposta.status >= 500 && tentativa === 0) {
            await new Promise(resolve => setTimeout(resolve, 600));
            continue; // Falha transitória: uma repetição, com novo FormData/AbortController.
          }
          falhas.push(`${provedor.nome}: HTTP ${resposta.status}`); break;
        }
        if (resposta.url && new URL(resposta.url).origin !== provedor.origem) { falhas.push(`${provedor.nome}: redirecionamento inesperado`); break; }
        let valor;
        if (provedor.id === "onlyfiles") {
          const dadosResposta = await resposta.json();
          if (dadosResposta?.status !== true) {
            const detalhe = String(dadosResposta?.error?.message || "resposta sem confirmação de sucesso").replace(/[\r\n<>]/g, " ").slice(0, 160);
            falhas.push(`${provedor.nome}: ${detalhe}`); break;
          }
          valor = dadosResposta?.data?.file?.url?.full;
        } else if (provedor.id === "tmpfiles") {
          const dadosResposta = await resposta.json();
          valor = dadosResposta?.data?.url;
          if (!valor && (dadosResposta?.message || dadosResposta?.error)) {
            const detalhe = String(dadosResposta.message || dadosResposta.error).replace(/[\r\n<>]/g, " ").slice(0, 160);
            falhas.push(`${provedor.nome}: ${detalhe}`); break;
          }
        } else valor = await resposta.text();
        const url = validarLinkFotoPublica(valor, provedor.id);
        if (url) return url;
        falhas.push(`${provedor.nome}: resposta sem link válido`);
      } catch {
        falhas.push(`${provedor.nome}: ${controller.signal.aborted ? "tempo limite" : "rede/CORS ou resposta inválida"}`);
      } finally { clearTimeout(timeout); }
      break;
    }
  }
  throw new Error(`Não foi possível gerar o link da foto. ${falhas.join("; ")}. Nenhum laudo foi marcado como enviado. Alguns arquivos podem já ter sido hospedados. Confira sua conexão e tente enviar novamente. As fotos continuam selecionadas para uma nova tentativa.`);
}
async function obterLinkFotoPublica(arquivo) {
  // Reutiliza o mesmo pipeline de normalização do salvamento, sem EXIF do original.
  const base64 = await processarFotoArquivo(arquivo, "foto para compartilhar");
  const existente = cacheLinksFotos.get(base64);
  if (existente && Date.now() < existente.expiraEm) return existente.url;
  if (linksFotosEmAndamento.has(base64)) return linksFotosEmAndamento.get(base64);
  const normalizado = arquivoDeFotoSalva(base64, "foto");
  if (!normalizado) throw new Error("A imagem não pôde ser preparada para gerar o link.");
  // Os hosts públicos recebem somente um arquivo por vez: evita rajadas de
  // uploads do mesmo navegador. Processamento local/deduplicação seguem em paralelo.
  const pendente = filaUploadsFotos.then(() => uploadFotoPublica(normalizado)).then(url => {
    // Cache somente em memória e curto: links externos podem expirar ou ser removidos.
    if (cacheLinksFotos.size >= 100) cacheLinksFotos.delete(cacheLinksFotos.keys().next().value);
    cacheLinksFotos.set(base64, { url, expiraEm: Date.now() + 15 * 60 * 1000 });
    return url;
  }).finally(() => linksFotosEmAndamento.delete(base64));
  filaUploadsFotos = pendente.catch(() => {}); // Uma falha não bloqueia a próxima tentativa.
  linksFotosEmAndamento.set(base64, pendente);
  return pendente;
}
function montarMensagemComLinksFotos(textoBase, urls, categorias = null) {
  let ultimaCategoria = null, fotoCategoria = 0;
  const linhas = [];
  urls.forEach((valor, i) => {
    const destino = new URL(String(valor).trim());
    if (destino.protocol !== 'https:') throw new Error('Link de foto inválido. Nenhuma mensagem incompleta foi preparada.');
    if (categorias && categorias[i] !== ultimaCategoria) { ultimaCategoria = categorias[i]; fotoCategoria = 0; linhas.push(`\n*${ultimaCategoria}*`); }
    linhas.push(`Foto ${categorias ? ++fotoCategoria : i + 1}:\n${destino.href}\n`);
  });
  return `${textoBase}\n\n*FOTOS DO ATENDIMENTO*\n${linhas.join('\n')}`;
}
async function enviarMensagemComFotos(numero, textoBase, arquivos, janelaWhatsApp = null, categorias = null) {
  const fecharJanela = () => { if (janelaWhatsApp && !janelaWhatsApp.closed) janelaWhatsApp.close(); };
  if (!arquivos.length) return abrirWhatsApp(`https://wa.me/${numero}?text=${encodeURIComponent(textoBase)}`, janelaWhatsApp, true);
  try {
    if (categorias && categorias.length !== arquivos.length) throw new Error('Categorias de fotos inconsistentes.');
    const urls = new Array(arquivos.length);
    let proximo = 0, concluidas = 0, falha = null;
    const gerarLinks = async () => {
      while (!falha && proximo < arquivos.length) {
        const indice = proximo++;
        try {
          urls[indice] = await obterLinkFotoPublica(arquivos[indice]);
          concluidas++;
          document.getElementById("textoBotaoEnvio").textContent = `Gerando links: ${concluidas} de ${arquivos.length} foto(s)...`;
        } catch (erro) { if (!falha) falha = new Error(`Foto ${indice + 1}: ${erro.message}`); }
      }
    };
    // Como no fluxo antigo, processa mais de uma foto por vez, mas limita a
    // concorrência e aguarda as requisições ativas antes de liberar novo envio.
    await Promise.all(Array.from({ length: Math.min(3, arquivos.length) }, gerarLinks));
    if (falha) throw falha;
    // Só abre o WhatsApp se TODAS as fotos tiverem link válido. Nunca omite falhas.
    const texto = montarMensagemComLinksFotos(textoBase, urls, categorias);
    return abrirWhatsApp(`https://wa.me/${numero}?text=${encodeURIComponent(texto)}`, janelaWhatsApp, true);
  } catch (erro) { fecharJanela(); throw erro; }
}

/* #endregion */

/* #region [BLOCO 12: HISTÓRICO E SAUDAÇÕES] - INÍCIO */
let erroHistoricoAvisado = false;
let cacheHistorico = { raw: undefined, parsed: [] };
// Alternativa congelar+clonar: o validador produz somente árvores JSON seguras.
// Reutiliza strings imutáveis (inclusive fotos) sem serializar todo o histórico.
function copiarHistorico(dados) {
  if (dados === null || typeof dados !== 'object') return dados;
  if (Array.isArray(dados)) {
    const copia = new Array(dados.length);
    for (let i = 0; i < dados.length; i++) copia[i] = copiarHistorico(dados[i]);
    return copia;
  }
  const copia = {};
  for (const chave of Object.keys(dados)) copia[chave] = copiarHistorico(dados[chave]);
  return copia;
}
function congelarHistorico(dados) {
  if (dados && typeof dados === 'object' && !Object.isFrozen(dados)) {
    Object.values(dados).forEach(congelarHistorico); Object.freeze(dados);
  }
  return dados;
}
// Compara o raw inclusive para escritas externas; o snapshot privado nunca sai sem cópia.
function lerCacheHistorico() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw !== cacheHistorico.raw) cacheHistorico = { raw, parsed: congelarHistorico(raw ? validarHistorico(JSON.parse(raw)) : []) };
  return cacheHistorico;
}
function falhaLeituraHistorico() {
  if (!erroHistoricoAvisado) {
    erroHistoricoAvisado = true;
    setTimeout(() => mostrarAlerta("O histórico está indisponível ou inválido. Os dados originais não foram alterados. Recupere um backup antes de continuar.", "Falha no histórico"), 0);
  }
  return { raw: undefined, parsed: [] };
}
function fonteHistorico() {
  try { return lerCacheHistorico(); } catch { return falhaLeituraHistorico(); }
}
const getHistorico = () => {
  try { return copiarHistorico(lerCacheHistorico().parsed); } catch { return falhaLeituraHistorico().parsed; }
};
// Assinatura de revisão local, não criptografia nem autenticação.
function assinaturaRevisaoOS(os) {
  if (!os) return null;
  const texto = JSON.stringify(os); let a = 2166136261, b = 5381;
  for (let i = 0; i < texto.length; i++) { const c = texto.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) ^ c; }
  return `${texto.length}:${a >>> 0}:${b >>> 0}`;
}
const setHistorico = (h, recuperar = false) => {
  if (conflitoHistorico && !recuperar) throw new Error("Esta OS foi alterada em outra aba. Preserve seu rascunho e reabra a OS pelo histórico antes de salvar.");
  if (erroHistoricoAvisado && !recuperar) throw new Error("Histórico indisponível: recarregue após recuperar os dados.");
  if (osSessaoNumero && revisaoOSSessao !== null && !recuperar) {
    const atual = getHistorico().find(o => o.numero === osSessaoNumero);
    if (assinaturaRevisaoOS(atual) !== revisaoOSSessao) {
      conflitoHistorico = true; mostrarConflitoHistorico();
      throw new Error("Esta OS mudou em outra aba. Reabra-a pelo histórico antes de salvar.");
    }
  }
  let validado;
  try { validado = validarHistorico(h); }
  catch { throw new Error('Não foi possível salvar: o histórico contém dados inválidos. Revise os campos ou recupere um backup; o original foi preservado.'); }
  try {
    const raw = JSON.stringify(validado);
    // Reserva primeiro: uma falha posterior pode deixar lacuna, nunca reutilizar
    // um número já emitido. Inclui o histórico anterior para cobrir exclusões/migração.
    let anterior = [];
    try { anterior = lerCacheHistorico().parsed; } catch { if (!recuperar) throw new Error('Histórico anterior inválido.'); }
    preservarSequenciasOS(anterior, validado);
    localStorage.setItem(STORAGE_KEY, raw); erroHistoricoAvisado = false;
    cacheHistorico = { raw, parsed: congelarHistorico(JSON.parse(raw)) }; // Atualiza somente após gravar com sucesso.
    revisaoOSSessao = assinaturaRevisaoOS(validado.find(o => o.numero === osSessaoNumero));
  } catch (erro) {
    if (erro.name === 'QuotaExceededError' || erro.name === 'NS_ERROR_DOM_QUOTA_REACHED') throw new Error('Não foi possível salvar o histórico: espaço do navegador esgotado. Exporte um backup e libere espaço.');
    if (erro.name === 'SecurityError' || erro.name === 'NotAllowedError') throw new Error('Não foi possível salvar o histórico: acesso ao armazenamento negado. Confira as permissões do navegador.');
    if (erro.codigo === 'CONTADOR_OS_INVALIDO') throw new Error('Não foi possível salvar o histórico: contador de OS inválido. Preserve os dados e recupere uma cópia antes de continuar.');
    throw new Error('Não foi possível salvar o histórico. Verifique o espaço e as permissões do navegador; exporte um backup.');
  }
};
function atualizarVisibilidadeReenvioPreOrcamento() {
  const area = document.getElementById("areaReenviarPreOrcamento");
  if (area) area.classList.remove("hidden");
  const botao = document.getElementById("btnReenviarPreOrcamento");
  if (!botao) return;
  botao.disabled = enviando;
  botao.setAttribute("aria-disabled", String(botao.disabled));
  botao.querySelector("span").textContent = preOrcamentoEnviado ? "Reenviar diagnóstico e pré-orçamento" : "Enviar diagnóstico e pré-orçamento";
  botao.title = "Pode reenviar após revisar os dados. Este envio não aprova valores nem libera o checkout.";
}
function marcarPreOrcamentoEnviado(numero) {
  const h = getHistorico(), idx = h.findIndex(o => o.numero === numero);
  if (idx >= 0) {
    const preOrcamento = h[idx].preOrcamento || {};
    h[idx].preOrcamento = {
      ...preOrcamento,
      enviado: true,
      registrosOriginais: preOrcamento.registrosOriginais || (h[idx].registros || []).map(r => ({ ...r }))
    };
    setHistorico(h);
  }
  const primeiro = !preOrcamentoEnviado;
  preOrcamentoEnviado = true;
  if (primeiro && ['', 'Pendente'].includes(document.getElementById('statusReparo').value)) {
    document.getElementById('statusReparo').value = 'Pendente';
    if (idx >= 0) { h[idx].diagnostico = { ...h[idx].diagnostico, statusReparo: 'Pendente' }; setHistorico(h); }
  }
  salvarRascunho(); atualizarVisibilidadeReenvioPreOrcamento();
}
const CHAVE_SEQUENCIAS_OS = `${STORAGE_KEY}:sequencias`;
function lerSequenciasOS() {
  try {
    const valor = JSON.parse(localStorage.getItem(CHAVE_SEQUENCIAS_OS) || '{}');
    if (!valor || typeof valor !== 'object' || Array.isArray(valor) || Object.entries(valor).some(([ano, n]) => !/^\d{4}$/.test(ano) || !Number.isSafeInteger(n) || n < 0 || n > 9999999999)) throw new Error();
    return valor;
  } catch (erro) {
    if (erro.name === 'SecurityError' || erro.name === 'NotAllowedError') throw erro;
    const falha = new Error('Contador de OS inválido. Preserve o armazenamento e recupere uma cópia antes de continuar.');
    falha.codigo = 'CONTADOR_OS_INVALIDO'; throw falha;
  }
}
function preservarSequenciasOS(...historicos) {
  const sequencias = lerSequenciasOS();
  for (const h of historicos) for (const os of h) {
    const [ano, numero] = os.numero.split('-');
    sequencias[ano] = Math.max(sequencias[ano] || 0, Number(numero));
  }
  localStorage.setItem(CHAVE_SEQUENCIAS_OS, JSON.stringify(sequencias));
}
function gerarNumeroOS(h = getHistorico()) {
  const ano = new Date().getFullYear();
  return proximoNumeroOS(h, ano, lerSequenciasOS()[ano] || 0);
}
const cacheFotosProcessadas = new WeakMap(), cacheFotosBase64 = new WeakMap();
async function converterFotoBase64(inputId) {
  const input = document.getElementById(inputId); if (!input || !input.files || !input.files[0]) return null;
  return processarFotoArquivo(input.files[0], input.labels?.[0]?.textContent.trim() || inputId);
}
async function processarFotoArquivo(file, nome = "foto") {
  validarTamanhoFoto(file);
  if (cacheFotosProcessadas.has(file)) return cacheFotosProcessadas.get(file);
  const orientacao = `Selecione novamente "${nome}" em JPEG, PNG ou WebP (exporte HEIC/HEIF para JPEG se necessário).`;
  const processamento = new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const dados = e.target.result;
        if (typeof dados !== 'string' || !/^data:[^,]*;base64,/i.test(dados)) throw new Error(orientacao);
        const inicio = dados.indexOf(',') + 1;
        const cabecalho = atob(dados.slice(inicio, inicio + 349528)); // no máximo ~256 KiB
        validarCabecalhoFoto(Uint8Array.from(cabecalho, c => c.charCodeAt(0)));
      } catch (erro) { reject(erro); return; }
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas"); let w = img.naturalWidth || img.width, h = img.naturalHeight || img.height; const max = 800;
          if (!Number.isInteger(w) || !Number.isInteger(h) || w <= 0 || h <= 0 || w > 16384 || h > 16384 || w * h > LIMITE_FOTO_PIXELS) throw new Error('A foto excede os limites de resolução. Reduza a imagem antes de selecionar.');
          if (w > max || h > max) { const ratio = Math.min(max / w, max / h); w *= ratio; h *= ratio; }
          canvas.width = w; canvas.height = h; canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", 0.6));
        } catch (error) { reject(error); }
      };
      img.onerror = () => reject(new Error(`Não foi possível decodificar a imagem. ${orientacao}`));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error(`Não foi possível ler o arquivo. ${orientacao}`));
    reader.onabort = () => reject(new Error(`A leitura da foto foi interrompida. ${orientacao}`));
    reader.readAsDataURL(file);
  });
  cacheFotosProcessadas.set(file, processamento);
  try { const base64 = await processamento; cacheFotosBase64.set(file, base64); return base64; }
  catch (erro) { cacheFotosProcessadas.delete(file); throw erro; }
}
async function capturarFotosEtapa(ids, anteriores = [], indicesAnteriores = {}) {
  const fotos = [...anteriores], indices = { ...indicesAnteriores };
  // Históricos legados não têm mapa; estabeleça as posições antes de substituir
  // uma foto, para que as demais continuem disponíveis após o salvamento.
  if (!Object.keys(indices).length && anteriores.length) {
    ids.filter(id => !id.startsWith("comodato")).forEach((id, i) => { if (i < anteriores.length) indices[id] = i; });
  }
  for (const id of ids) {
    const base64 = await converterFotoBase64(id);
    if (base64) {
      const idxAnt = indices[id];
      const compartilhado = Object.entries(indices).some(([k, v]) => k !== id && v === idxAnt);
      if (Number.isInteger(idxAnt) && idxAnt >= 0 && idxAnt < fotos.length && !compartilhado) {
        fotos[idxAnt] = base64;
      } else {
        let indice = fotos.indexOf(base64);
        if (indice < 0) { indice = fotos.length; fotos.push(base64); }
        indices[id] = indice;
      }
    }
  }
  return { fotos, indices };
}
async function capturarFotosOS(anteriores = {}) {
  const comComodato = temComodatoDisponibilizado();
  const idsCheckin = [...fotosEntradaIds, ...(comComodato ? fotosComodatoEntradaIds : [])];
  const idsCheckout = [...fotosSaidaCapturaIds, ...(comComodato ? fotosComodatoSaidaIds : [])];
  // Na saída, fotos de entrada já persistidas não dependem mais dos arquivos
  // temporários selecionados na câmera durante a etapa anterior.
  const checkin = modoAtual === "checkout" && anteriores.checkin?.length
    ? { fotos: anteriores.checkin, indices: anteriores.indices?.checkin || {} }
    : await capturarFotosEtapa(idsCheckin, anteriores.checkin || [], anteriores.indices?.checkin || {});
  const checkout = await capturarFotosEtapa(idsCheckout, anteriores.checkout || [], anteriores.indices?.checkout || {});
  return {
    checkin: checkin.fotos,
    checkout: checkout.fotos,
    indices: { checkin: checkin.indices, checkout: checkout.indices }
  };
}
function coletarDadosOS() {
  const d = obterDadosPagamento(), diag = gerarRelatorioDiagnostico("hw_"), diagOut = gerarRelatorioDiagnostico("out_");
  return {
    cliente: { nome: document.getElementById("cliente").value.trim(), cpf: document.getElementById("cpf").value.trim(), telefone: document.getElementById("telefone").value.trim(), telefoneAdicional: document.getElementById("telefoneAdicional").value.trim() },
    aparelho: { marca: document.getElementById("marca").value.trim(), modelo: document.getElementById("modelo").value.trim(), cor: document.getElementById("cor").value.trim(), tipo: document.getElementById("tipo").value, defeito: document.getElementById("defeito").value.trim(), observacao: document.getElementById("observacao").value.trim(), possuiAcessorios: document.getElementById("possuiAcessorios").value, acessorios: document.getElementById("acessorios").value.trim(), situacaoAcessorios: document.getElementById("situacaoAcessorios").value, observacaoAcessorios: document.getElementById("observacaoAcessorios").value.trim() },
    entrega: { servico: document.getElementById("servicoEntrega").value, endereco: document.getElementById("enderecoEntrega").value.trim(), referencia: document.getElementById("pontoReferencia").value.trim(), dataHora: document.getElementById("dataHoraRetirada").value.trim(), agendamentoConfirmado: radioValor("confirmacaoAgendamento"), dataHoraColetaTecnico: document.getElementById("dataHoraColetaTecnico").value.trim(), origemNovaData: document.getElementById("origemDataColeta").value, clienteConfirmouAgendamento: radioValor("clienteConfirmouAgendamento") },
    triagem: itensTriagem.reduce((a, i) => { a[i.id] = radioValor(i.id); return a; }, {}),
    preOrcamento: { prioridades: coletarPrioridadesChecklist(), registrosCancelados: registrosCancelados.map(r => ({ ...r })), escolhasCliente: coletarEscolhasCliente(), observacao: document.getElementById("preOrcamentoObs")?.value?.trim() || "", enviado: preOrcamentoEnviado, registrosOriginais: (registrosCancelados.length ? registrosCancelados : registrosOS).map(r => ({ ...r })) },
    termosAceitos: document.getElementById("aceiteTermos").checked,
    workflow: dadosWorkflow(),
    checklist: { hw: Object.fromEntries(itensHardware.map((_, i) => [`hw_${i}`, radioValor(`hw_${i}`)])), out: Object.fromEntries(itensHardware.map((_, i) => [`out_${i}`, radioValor(`out_${i}`)])) },
    diagnostico: { statusReparo: radioValor("statusReparo"), defeitos: diag.defeitos, naoTestados: diag.naoTestados, ok: diag.ok.length, solucaoRecomendada: obterSolucaoRecomendada() },
    diagnosticoSaida: { defeitos: diagOut.defeitos, naoTestados: diagOut.naoTestados, ok: diagOut.ok.length },
    comodato: { solicitado: radioValor("comodato").startsWith("Sim"), disponibilidade: radioValor("disponibilidadeComodato"), disponivel: radioValor("disponibilidadeComodato") === "Sim", marca: document.getElementById("comodatoMarca").value.trim(), modelo: document.getElementById("comodatoModelo").value.trim(), cor: document.getElementById("comodatoCor").value.trim(), observacao: document.getElementById("comodatoObservacao").value.trim(), recolhido: document.getElementById("chkComodatoRecolhido").checked, devolucao: { estado: radioValor("comodatoEstadoDevolucao"), observacao: document.getElementById("comodatoObsDevolucao")?.value.trim() || "" } },
    checkout: { confirmacaoAparelhoTestado: document.getElementById("confirmacaoAparelhoTestado").value, confirmacaoComodatoRecolhido: document.getElementById("confirmacaoComodatoRecolhido").value, situacaoAcessoriosSaida: document.getElementById("situacaoAcessoriosSaida").value, observacaoAcessoriosSaida: document.getElementById("observacaoAcessoriosSaida").value.trim(), origemAgendamentoEntrega: document.getElementById("origemAgendamentoEntrega").value, respostaAgendamentoEntrega: document.getElementById("respostaAgendamentoEntrega").value, servicosAutomaticos: !servicosManuais && document.getElementById("servicosRealizados").value === ultimoServicoAutomatico, saidaPorEscolha: [...saidaPorEscolha], tipoEntregaFinal: document.getElementById("tipoEntregaFinal").value, enderecoEntregaFinal: document.getElementById("enderecoEntregaFinal").value.trim(), dataHoraAgendamento: document.getElementById("dataHoraAgendamento").value.trim(), servicosRealizados: document.getElementById("servicosRealizados").value.trim(), aparelhoTestado: document.getElementById("chkAparelhoTestado").checked, pagamentoRecebido: document.getElementById("chkPagamentoRecebido").checked, financeiroAprovado, laudoSaidaEnviado, resumoFinalEnviado },
    registros: registrosOS.map(r => ({ ...r })),
    pagamento: { forma: d.forma, parcelas: d.parcelas, taxa: d.taxa, acrescimo: d.acrescimo, total: d.totalFinal, precisaTroco: d.precisaTroco, valorTroco: d.valorTroco },
    fotos: { checkin: [], checkout: [] }
  };
}
function comTravaHistorico(acao) {
  // Web Locks coordena abas na mesma origem; o fallback ainda verifica a revisão.
  return navigator.locks?.request ? navigator.locks.request(STORAGE_KEY, acao) : Promise.resolve().then(acao);
}
function exigirRevisaoOS(numero, anterior, atual) {
  if (JSON.stringify(anterior) !== JSON.stringify(atual)) throw new Error(`A OS ${numero} mudou durante a operação. Reabra-a no histórico antes de tentar novamente.`);
}
async function salvarOS(status) {
  if (!osSessaoNumero && ordensDaReferencia(validarAceiteReferencia(campoWorkflow('referenciaAceite').value)).length) {
    throw new Error('Este check-in já tem uma OS no histórico. Abra o registro existente para continuar sem duplicá-lo.');
  }
  if (conflitoHistorico) throw new Error("Esta OS mudou em outra aba. Reabra-a pelo histórico antes de salvar.");
  const sessao = osSessaoNumero, dados = coletarDadosOS(), anteriorAtual = getHistorico().find(o => o.numero === sessao);
  dados.atualizadoEm = new Date().toISOString(); dados.status = status; dados.fotos = await capturarFotosOS(anteriorAtual?.fotos);
  return comTravaHistorico(() => {
  if (sessao !== osSessaoNumero) throw new Error("O atendimento aberto mudou durante o salvamento.");
  const h = getHistorico();
  // Outra aba pode ter criado esta referência enquanto as fotos eram lidas.
  if (!sessao && ordensDaReferencia(validarAceiteReferencia(dados.workflow?.referenciaAceite)).length) {
    throw new Error('Este check-in já tem uma OS no histórico. Abra o registro existente para continuar sem duplicá-lo.');
  }
  exigirRevisaoOS(sessao, anteriorAtual, h.find(o => o.numero === sessao));
  validarTransicaoOS(dados, status, "formulario");
  if (osSessaoNumero) {
    const idx = h.findIndex(o => o.numero === osSessaoNumero);
    if (idx >= 0) {
      const anterior = h[idx]; if (anterior.idInterno) dados.idInterno = anterior.idInterno; dados.numero = osSessaoNumero; dados.criadoEm = anterior.criadoEm || dados.atualizadoEm;
      if (anterior.diagnostico?.solucaoCustom) dados.diagnostico.solucaoCustom = anterior.diagnostico.solucaoCustom;
      if (!dados.diagnostico.solucaoRecomendada && anterior.diagnostico?.solucaoRecomendada) dados.diagnostico.solucaoRecomendada = anterior.diagnostico.solucaoRecomendada;
      if (anterior.observacaoPDF) dados.observacaoPDF = anterior.observacaoPDF;
      if (anterior.preOrcamento?.enviado) {
        preOrcamentoEnviado = true;
        dados.preOrcamento = {
          ...anterior.preOrcamento,
          ...dados.preOrcamento,
          escolhasCliente: dados.preOrcamento.escolhasCliente,
          registrosCancelados: dados.preOrcamento.registrosCancelados,
          enviado: true,
          registrosOriginais: (anterior.preOrcamento.registrosOriginais || anterior.registros || []).map(r => ({ ...r }))
        };
      }
      h[idx] = dados; setHistorico(h); statusOSAtual = dados.status; sincronizarStatusEtapas(statusOSAtual); return osSessaoNumero;
    }
  }
  if (osSessaoNumero) throw new Error('A OS aberta não está mais no histórico. Reabra o atendimento; nenhuma nova OS foi criada.');
  dados.numero = gerarNumeroOS(h); dados.idInterno = novaChaveFotosRascunho(); dados.criadoEm = new Date().toISOString(); h.push(dados); setHistorico(h); osSessaoNumero = dados.numero; revisaoOSSessao = assinaturaRevisaoOS(getHistorico().find(o => o.numero === dados.numero)); statusOSAtual = dados.status; sincronizarStatusEtapas(statusOSAtual); return dados.numero;
  });
}
function renderizarFiltroStatus() {
  const cont = document.getElementById("filtroStatus");
  // Não recriar o select durante a escolha: mantém foco e uso por teclado no mesmo controle.
  if (!cont.options.length) {
    const todos = document.createElement('option'); todos.value = 'Todos'; todos.textContent = 'Todos os status'; cont.appendChild(todos);
    STATUS_OS.forEach(status => { const op = document.createElement('option'); op.value = status.key; op.textContent = status.label; cont.appendChild(op); });
    cont.onchange = () => { filtroHistoricoAtual = cont.value; renderizarHistorico(); };
  }
  cont.value = filtroHistoricoAtual;
}
function sincronizarStatusEtapas(status) {
  if (STATUS_OS.some(item => item.key === status)) statusOSAtual = status;
  document.querySelectorAll(".status-workflow-value").forEach(element => { element.textContent = rotuloStatusOS(statusOSAtual); });
}
function mostrarConflitoHistorico() {
  const aviso = document.getElementById("avisoConflitoHistorico");
  aviso.textContent = "A OS mudou em outra aba ou após este rascunho. Suas alterações não serão gravadas por cima dela. Reabra a OS pelo histórico antes de continuar.";
  aviso.classList.remove("hidden");
}
let renderHistoricoStorageId = null;
window.addEventListener("storage", event => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  // clear() tem old/new nulos: ainda precisa limpar a lista e proteger a sessão.
  if (event.key !== null && event.oldValue === event.newValue && !osSessaoNumero) return;
  if (osSessaoNumero) {
    try {
      if (event.key === null) conflitoHistorico = conflitoHistorico || revisaoOSSessao !== null;
      else {
        const antes = event.oldValue ? JSON.parse(event.oldValue) : [];
        const depois = event.newValue ? JSON.parse(event.newValue) : [];
        conflitoHistorico = conflitoHistorico || assinaturaRevisaoOS(antes.find(o => o.numero === osSessaoNumero)) !== assinaturaRevisaoOS(depois.find(o => o.numero === osSessaoNumero));
      }
    } catch { conflitoHistorico = true; }
  }
  if (conflitoHistorico) mostrarConflitoHistorico();
  // Uma renderização por rajada; a verificação do conflito acima continua imediata.
  if (modoAtual === "historico") {
    clearTimeout(renderHistoricoStorageId);
    renderHistoricoStorageId = setTimeout(() => { renderHistoricoStorageId = null; if (modoAtual === "historico") renderizarHistorico(); }, 120);
  }
});
function configurarStatusWorkflow() {
  sincronizarStatusEtapas(statusOSAtual);
}
function atualizarStatusOS(status) {
  if (!STATUS_OS.some(item => item.key === status)) throw new Error(`Status de OS inválido: ${status}`);
  statusOSAtual = status;
  sincronizarStatusEtapas(status);
  if (!osSessaoNumero || conflitoHistorico) return;
  const historico = getHistorico(), indice = historico.findIndex(os => os.numero === osSessaoNumero);
  if (indice < 0 || historico[indice].status === status) return;
  historico[indice].status = status;
  historico[indice].atualizadoEm = new Date().toISOString();
  setHistorico(historico);
  if (modoAtual === "historico") renderizarHistorico();
}
const TAMANHO_PAGINA_HISTORICO = 30;
const visaoHistorico = { fonte: null, ordenados: [], porStatus: new Map(), cards: new Map(), filtro: null, termo: null, limite: TAMANHO_PAGINA_HISTORICO };
function indiceHistorico() {
  const fonte = fonteHistorico();
  if (fonte !== visaoHistorico.fonte) {
    // Índice, ordem e assinaturas somente quando o snapshot validado mudar.
    const ordenados = [...fonte.parsed].sort((a, b) => (b.criadoEm || "").localeCompare(a.criadoEm || "")).map(os => ({
      os, assinatura: assinaturaRevisaoOS(os),
      buscaKey: normalizarTexto([os.numero, os.cliente?.nome, os.cliente?.telefone, os.aparelho?.marca, os.aparelho?.modelo, os.aparelho?.defeito].join(' ')).toLocaleLowerCase('pt-BR')
    }));
    const porStatus = new Map(), atuais = new Map();
    ordenados.forEach(item => {
      if (!porStatus.has(item.os.status)) porStatus.set(item.os.status, []);
      porStatus.get(item.os.status).push(item); atuais.set(item.os.numero, item.assinatura);
    });
    for (const [numero, salvo] of visaoHistorico.cards) if (atuais.get(numero) !== salvo.assinatura) visaoHistorico.cards.delete(numero);
    Object.assign(visaoHistorico, { fonte, ordenados, porStatus });
  }
  return visaoHistorico;
}
function carregarMaisHistorico() {
  visaoHistorico.limite += TAMANHO_PAGINA_HISTORICO;
  renderizarHistorico();
}
function renderizarHistorico() {
  renderizarFiltroStatus();
  const cont = document.getElementById("listaHistorico"), mais = document.getElementById('btnCarregarMaisHistorico');
  const indice = indiceHistorico();
  const termo = normalizarTexto(document.getElementById("buscaHistorico")?.value || "").toLocaleLowerCase("pt-BR");
  if (indice.filtro !== filtroHistoricoAtual || indice.termo !== termo) indice.limite = TAMANHO_PAGINA_HISTORICO;
  indice.filtro = filtroHistoricoAtual; indice.termo = termo;
  let fs = filtroHistoricoAtual === "Todos" ? indice.ordenados : indice.porStatus.get(filtroHistoricoAtual) || [];
  if (termo) fs = fs.filter(item => item.buscaKey.includes(termo));
  mais.classList.toggle('hidden', fs.length <= indice.limite);
  if (!fs.length) {
    const texto = termo ? "Nenhuma OS encontrada." : "Nenhuma OS neste filtro.";
    if (cont.children.length !== 1 || !cont.firstElementChild.classList.contains('historico-vazio') || cont.firstElementChild.textContent !== texto) {
      const d = document.createElement("div"); d.className = "historico-vazio"; d.textContent = texto; cont.replaceChildren(d);
    }
    return;
  }
  const nos = fs.slice(0, indice.limite).map(item => {
    let salvo = indice.cards.get(item.os.numero);
    if (!salvo || salvo.assinatura !== item.assinatura) {
      salvo = { assinatura: item.assinatura, card: criarCardOS(item.os) }; indice.cards.set(item.os.numero, salvo);
    }
    return salvo.card;
  });
  // Reutiliza nós inalterados (incluindo foco/detalhes); carregar mais só acrescenta o bloco.
  const desejados = new Set(nos);
  for (const filho of [...cont.children]) if (!desejados.has(filho)) filho.remove();
  nos.forEach((no, i) => { if (cont.children[i] !== no) cont.insertBefore(no, cont.children[i] || null); });
}
function popularStatusAgrupados(select, status) {
  select.replaceChildren();
  const grupos = new Map();
  STATUS_OS.forEach(item => {
    if (!grupos.has(item.grupo)) {
      const grupo = document.createElement("optgroup"); grupo.label = item.grupo;
      grupos.set(item.grupo, grupo); select.appendChild(grupo);
    }
    const option = document.createElement("option");
    option.value = item.key; option.textContent = rotuloStatusOS(item.key);
    option.selected = item.key === status;
    grupos.get(item.grupo).appendChild(option);
  });
}
function criarCardOS(os) {
  const c = os.cliente || {}, a = os.aparelho || {}, p = os.pagamento || {}, d = os.diagnostico || {}, co = os.comodato || {}, regs = (os.registros || []).filter(r => r.selecionado !== false);
  const card = document.createElement("div"); card.className = "os-card";
  const header = document.createElement("div"); header.className = "os-card-header";
  const nb = document.createElement("div");
  const numEl = document.createElement("div"); numEl.className = "os-card-numero"; numEl.textContent = `OS ${os.numero || "—"}`;
  const dataEl = document.createElement("div"); dataEl.className = "os-card-data"; dataEl.textContent = `Criada em ${fmtData(os.criadoEm)}`; nb.append(numEl, dataEl);
  const st = STATUS_OS.find(s => s.key === os.status) || STATUS_OS[0], badge = document.createElement("span"); badge.className = `os-status-badge status-${st.badge}`; badge.textContent = rotuloStatusOS(os.status || st.key);
  header.append(nb, badge); card.appendChild(header);
  const body = document.createElement("div"); body.className = "os-card-body"; const total = p.total || regs.reduce((t, r) => t + r.quantidade * r.valor, 0);
  const nomeEl = document.createElement("strong"); nomeEl.textContent = c.nome || "—"; body.appendChild(nomeEl); body.appendChild(document.createElement("br")); body.appendChild(document.createTextNode(`${a.marca || ""} ${a.modelo || ""}`)); body.appendChild(document.createElement("br"));
  if (regs.length) { const totEl = document.createElement("span"); totEl.style.color = "#d1d5db"; totEl.textContent = `Total: ${fmtMoeda(total)}`; body.appendChild(totEl); }
  card.appendChild(body);
  const numeroId = String(os.numero || "");
  const detId = `detalhes_${/[^a-zA-Z0-9_-]/.test(numeroId) ? numeroId.replace(/[^a-zA-Z0-9_-]/g, "_") : numeroId}`;
  const detBtn = document.createElement("button"); detBtn.type = "button"; detBtn.className = "btn-detalhes"; detBtn.textContent = "▼ Ver detalhes"; detBtn.setAttribute("aria-expanded", "false"); detBtn.setAttribute("aria-controls", detId);
  const det = document.createElement("div"); det.className = "detalhes-os"; det.id = detId;
  const addLinha = (label, valor) => { const div = document.createElement("div"), b = document.createElement("strong"); b.textContent = `${label}:`; div.appendChild(b); div.appendChild(document.createTextNode(` ${valor}`)); det.appendChild(div); };
  addLinha("CPF", c.cpf || "—"); addLinha("Telefone", c.telefone || "—"); addLinha("Defeito", a.defeito || "—"); addLinha("Diagnóstico", `${d.statusReparo || "—"} · Defeitos: ${(d.defeitos || []).length} · Não testados: ${(d.naoTestados || []).length}`); addLinha("Pagamento", `${p.forma || "—"} · Total: ${fmtMoeda(total)}`);
  if (co.solicitado) addLinha("Comodato", `${co.disponivel ? "Sim" : "Sem disp."}${co.recolhido ? " (recolhido)" : ""}`);
  detBtn.onclick = () => { const aberto = det.classList.toggle("aberto"); detBtn.setAttribute("aria-expanded", String(aberto)); detBtn.textContent = aberto ? "▲ Ocultar" : "▼ Ver detalhes"; }; card.append(detBtn, det);
  const sel = document.createElement("select"); sel.className = "status-select"; sel.setAttribute("aria-label", `Alterar status da OS ${os.numero || ""}`); popularStatusAgrupados(sel, os.status); sel.onchange = () => executarAcao(() => alterarStatusOS(os.numero, sel.value)); card.appendChild(sel);
  const actions = document.createElement("div"); actions.className = "os-card-actions";
  const be = document.createElement("button"); be.type = "button"; be.className = "btn-os-edit"; be.textContent = "✏️ Editar"; be.onclick = () => carregarOSNoFormulario(os.numero); actions.appendChild(be);
  const bp = document.createElement("button"); bp.type = "button"; bp.className = "btn-os-pdf"; bp.textContent = "📄 PDF"; bp.disabled = os.status !== "Concluído"; bp.title = bp.disabled ? "Apenas OS concluídas" : "Gerar PDF"; bp.onclick = () => abrirMenuPDF(os.numero); actions.appendChild(bp);
  const bd = document.createElement("button"); bd.type = "button"; bd.className = "btn-os-delete"; bd.textContent = "🗑️ Excluir"; bd.onclick = () => executarAcao(() => excluirOS(os.numero)); actions.appendChild(bd);
  card.appendChild(actions); return card;
}
function obterCpfCliente() { const formCpf = document.getElementById("cpf").value.trim(); if (formCpf) return formCpf; if (osSessaoNumero) { const os = getHistorico().find(o => o.numero === osSessaoNumero); if (os?.cliente?.cpf) return os.cliente.cpf; } return "—"; }
function saudacaoTecnico() { return `Oi, ${primeiroNomeCliente()}! 👋 Tudo bem?\n\nAqui é da F5Tec. Seu *${modeloAparelho()}* chegou à nossa bancada. Já concluímos o checklist completo de entrada e já temos o Laudo de Diagnóstico Técnico do seu aparelho.\nVeja o que encontramos:`; }
function saudacaoOrcamento() { return `Oi, ${primeiroNomeCliente()}! 👋\n\nO orçamento final do seu *${modeloAparelho()}* está pronto! ✅\nEle foi preparado com base nos itens escolhidos por você e na forma de pagamento combinada.\nConfira os detalhes abaixo:`; }
function saudacaoLaudoSaida() {
  if (radioValor("statusReparo") === "Cancelamento") return `Oi, ${primeiroNomeCliente()}!\n\nO atendimento do seu *${modeloAparelho()}* foi cancelado. O aparelho será devolvido sem reparo.\n\nFinalizamos o checklist de saída. Segue o Relatório de Saída sem Reparo abaixo:`;
  return `Oi, ${primeiroNomeCliente()}!\n\nBoas notícias: seu *${modeloAparelho()}* está pronto!\n\nFinalizamos o checklist de saída. Segue o Relatório de Reparo e Testes abaixo:`;
}
function saudacaoCheckoutFinal() {
  return radioValor("statusReparo") === "Cancelamento"
    ? `Oi, ${primeiroNomeCliente()}!\n\nO atendimento do seu *${modeloAparelho()}* foi encerrado sem reparo. Abaixo está o histórico do atendimento.`
    : `Oi, ${primeiroNomeCliente()}!\n\nSeu atendimento na F5Tec foi concluído com sucesso.\nAbaixo está o histórico completo do atendimento.`;
}
/* #endregion */

/* #region [BLOCO 13: MENSAGENS WHATSAPP E LAUDOS] - INÍCIO */
function secaoCliente() { return `*1. CLIENTE* 👤\n- Nome: *${nomeCompletoCliente() || "—"}*\n- CPF: *${obterCpfCliente()}*\n- Telefone: *${document.getElementById("telefone").value || "—"}*${document.getElementById("telefoneAdicional").value ? `\n- Tel. adicional: *${document.getElementById("telefoneAdicional").value}*` : ""}`; }
function rotuloStatusOS(status) { return STATUS_OS.find(item => item.key === status)?.label || status; }
function secaoStatusAtendimento(status = statusOSAtual) { return `*STATUS DO ATENDIMENTO: ${rotuloStatusOS(status)}*`; }
function secaoAparelho() {
  const observation = document.getElementById("observacao").value;
  return `*2. APARELHO* 📱\n- Modelo: ${respostaEmNegritoWhatsApp(`${document.getElementById("marca").value} ${document.getElementById("modelo").value}${document.getElementById("cor").value ? ` (${document.getElementById("cor").value})` : ""}`)}\n- Tipo: ${respostaEmNegritoWhatsApp(document.getElementById("tipo").value)}\n- Defeito: ${respostaEmNegritoWhatsApp(document.getElementById("defeito").value)}${observation.trim() ? `\n- Obs.: ${respostaEmNegritoWhatsApp(observation)}` : ""}`;
}
function secaoTriagem() { return "*3. CHECKLIST DE CHECK-IN* 📝\n" + itensTriagem.map(i => `- ${i.label} *${radioValor(i.id)}*`).join("\n"); }
function secaoColetaCliente() {
  if (document.getElementById("servicoEntrega").value !== "Sim") return "";
  const linhas = ["*4. AGENDAMENTO DE COLETA* 📍", `- Endereço: ${respostaEmNegritoWhatsApp(document.getElementById("enderecoEntrega").value)}`];
  const referencia = document.getElementById("pontoReferencia").value.trim(), dataHora = formatarDataHoraLocal(document.getElementById("dataHoraRetirada").value.trim());
  if (referencia) linhas.push(`- Referência: ${respostaEmNegritoWhatsApp(referencia)}`); linhas.push(`- Proposta de coleta do cliente (aguardando aceite da assistência): *${dataHora || "—"}*`); return linhas.join("\n");
}
function atualizarPrioridadesChecklist() {
  itensHardware.forEach((_, i) => {
    const defeito = radioValor(`hw_${i}`) === "Defeito", campo = document.getElementById(`prioridade_hw_${i}`);
    campo.disabled = !defeito;
    if (!defeito) campo.checked = false;
    document.getElementById(`linhaPrioridade_hw_${i}`).classList.toggle("hidden", !defeito);
  });
}
function coletarPrioridadesChecklist() {
  return itensHardware.map((_, i) => `hw_${i}`).filter(chave => radioValor(chave) === "Defeito" && document.getElementById(`prioridade_${chave}`).checked);
}
function restaurarPrioridadesChecklist(chaves) {
  itensHardware.forEach((_, i) => { document.getElementById(`prioridade_hw_${i}`).checked = Array.isArray(chaves) && chaves.includes(`hw_${i}`); });
  atualizarPrioridadesChecklist();
}
function obterSolucaoRecomendada() {
  const obs = document.getElementById("preOrcamentoObs")?.value?.trim() || "", temMO = registrosOS.some(r => r.id === "checklist_mao_de_obra") || itensHardware.some((_, i) => radioValor(`hw_${i}`) === "Defeito");
  const prioridade = coletarPrioridadesChecklist().map(chave => itensHardware[Number(chave.slice(3))]).join(", ");
  const servicos = registrosOS.filter(r => r.categoria === "Serviço" && r.id !== "checklist_mao_de_obra" && !r.descricao.startsWith("Taxa")).map(r => r.descricao), partes = [];
  if (temMO) partes.push(CFG.solucaoManutencaoCompleta); if (servicos.length) partes.push(servicos.join(", ")); if (prioridade) partes.push(`PRIORIDADE: ${prioridade}`); if (obs) partes.push(`Observações: ${obs}`); return partes.join(" ");
}
function sugerirServicosAutorizados() {
  if (radioValor("statusReparo") === "Cancelamento") return "Nenhum serviço realizado (cancelamento).";
  const itens = registrosSelecionados().filter(r => !String(r.id).startsWith("taxa_") && !/^Taxa\b/i.test(r.descricao));
  const temPecas = itens.some(r => r.categoria === "Peça");
  return [...new Set(itens.filter(r => !(temPecas && (r.id === "checklist_mao_de_obra" || /^Mão de obra/i.test(r.descricao))))
    .map(r => r.categoria === "Peça" ? `Troca de ${r.descricao}` : r.descricao))].join("; ");
}
function atualizarServicosAutomaticos(forcar = false) {
  const campo = document.getElementById("servicosRealizados");
  // Edições antigas ou programáticas não são substituídas silenciosamente.
  if (!forcar && (servicosManuais || (campo.value.trim() && campo.value !== ultimoServicoAutomatico))) return;
  const sugestao = sugerirServicosAutorizados();
  if (campo.value !== sugestao) invalidarLaudoSaida();
  campo.value = sugestao; ultimoServicoAutomatico = sugestao; servicosManuais = false;
}
function obterServicosRealizados(os = null) {
  const atual = document.getElementById("servicosRealizados")?.value.trim();
  return atual || os?.checkout?.servicosRealizados?.trim() || "";
}
function secaoPreOrcamento(registros = registrosOS) {
  if (!registros.length) return "";
  let r = "*PRÉ-ORÇAMENTO (ESTIMATIVA — NÃO É VALOR FINAL)* 💰\nCom base nos defeitos identificados no diagnóstico, esta é a lista estimada de peças e serviços necessários 👇\n";
  ["Peça","Serviço"].forEach(cat => { const regs = registros.filter(x => x.categoria === cat); if (!regs.length) return; r += `\n*${cat === "Peça" ? "Peças" : "Serviços"}*\n`; regs.forEach(x => r += `• ${x.descricao}: ${x.quantidade} × ${fmtItemValor(x.valor)} = ${x.valor > 0 ? fmtMoeda(x.quantidade * x.valor) : "A definir"}\n`); });
  const total = registros.filter(x => x.categoria === "Peça" || x.categoria === "Serviço").reduce((soma, x) => soma + x.quantidade * x.valor, 0);
  r += `\n*TOTAL ESTIMADO: ${fmtMoeda(total)}*\n\nEste é um pré-orçamento. O valor final depende dos itens que você autorizar e da forma de pagamento escolhida.`; return r;
}
function secaoLaudoCompleto(prefixo, tipo, numeroOS, variante = "pre", opcoes = {}) {
  const d = gerarRelatorioDiagnostico(prefixo), marca = document.getElementById("marca").value.trim(), modelo = document.getElementById("modelo").value.trim(), cor = document.getElementById("cor").value.trim(), defeito = document.getElementById("defeito").value.trim(), arrumar = Object.prototype.hasOwnProperty.call(opcoes, "solucaoRecomendada") ? opcoes.solucaoRecomendada : obterSolucaoRecomendada(), registros = opcoes.registros || registrosOS, total = d.ok.length + d.defeitos.length + d.naoTestados.length;
  let r = tipo === "saida" ? (radioValor("statusReparo") === "Cancelamento" ? "*Relatório de Saída sem Reparo*" : "*Relatório de Reparo e Testes*") : "*Laudo Técnico de Diagnóstico*"; r += "\n─────────────────────────────\n\n";
  r += `*Aparelho:* ${respostaEmNegritoWhatsApp(`${marca} ${modelo}${cor ? ` (${cor})` : ""}`)}\n*OS / Protocolo:* *${numeroOS || "—"}*\n*Reclamação:* *${defeito || "—"}*\n\nApós abertura técnica e testes de bancada, identificamos o seguinte quadro no seu aparelho:\n\n`;
  if (tipo === "saida") {
    r += "*SERVIÇOS REALIZADOS*\n";
    r += `${respostaEmNegritoWhatsApp(obterServicosRealizados() || "Não informado.")}\n\n`;
    if (d.ok.length) r += `*ITENS TESTADOS E APROVADOS*\n${d.ok.map(x => `• *${x}*`).join("\n")}\n\n`;
    r += `*DIAGNÓSTICO CONSTATADO*\n${d.defeitos.length ? d.defeitos.map(x => `• *${x}*`).join("\n") : "• Nenhum defeito funcional identificado nos itens testados."}\n\n`;
    const porEscolha = defeitosMantidosPorEscolha();
    if (porEscolha.length) r += `*DEFEITOS MANTIDOS POR ESCOLHA DO CLIENTE*\n${porEscolha.map(item => `• ${respostaEmNegritoWhatsApp(item)} — não incluído no reparo por escolha do cliente.`).join("\n")}\n\n`;
    if (d.naoTestados.length) r += `*ITENS NÃO TESTADOS*\n${d.naoTestados.map(x => `• *${x}*`).join("\n")}\n\n`;
  } else {
    r += "*DIAGNÓSTICO CONSTATADO*\n";
    if (d.defeitos.length) d.defeitos.forEach(x => r += `• *${x}*\n`); else r += "• *Nenhum defeito funcional identificado nos itens testados.*\n";
    if (d.ok.length) { r += "\n*ITENS APROVADOS*\n"; d.ok.forEach(x => r += `• *${x}*\n`); }
    if (d.naoTestados.length) { r += "\n*ITENS NÃO TESTADOS*\n"; d.naoTestados.forEach(x => r += `• *${x}*\n`); }
    const tituloSolucao = opcoes.solucaoEscolhida ? "SOLUÇÃO ESCOLHIDA PELO CLIENTE" : "SOLUÇÃO RECOMENDADA";
    r += `\n*${tituloSolucao}*\n• *${arrumar || "A definir conforme aprovação do orçamento."}*\n`;
  }
  r += `\n*RESUMO DO CHECKLIST*\n- Itens avaliados: *${total}*\n- Aprovados: *${d.ok.length}*\n- Defeitos: *${d.defeitos.length}*\n- Não testados: *${d.naoTestados.length}*\n\n`;
  if (tipo === "diagnostico") {
    if (variante === "final") { r += "*ORÇAMENTO FINAL*\nConfira os valores abaixo e confirme a aprovação para seguirmos com o reparo."; }
    else if (variante === "pre") {
      const pre = secaoPreOrcamento(registros);
      if (pre) r += `${pre}\n\n`;
      r += "*PRÓXIMOS PASSOS*\n1) Quais itens do *pré-orçamento acima* você autoriza? Você pode escolher apenas a solução prioritária ou outros itens.\n2) Forma de pagamento padrão: *PIX*.\nSe preferir outra forma, informe:\n• Dinheiro: precisa de troco? Para quanto?\n• Cartão de crédito: informe as parcelas\n\nApós sua resposta, ajustaremos os itens e o pagamento e enviaremos o orçamento final para sua aprovação.";
    }
  } else if (tipo === "saida") { r += "Aparelho liberado para entrega após conferência dos itens acima."; }
  return r;
}
function secaoAgendamento() {
  if (document.getElementById("servicoEntrega").value !== "Sim") return "";
  return `*AGENDAMENTO DE COLETA*\n- Endereço: ${respostaEmNegritoWhatsApp(document.getElementById("enderecoEntrega").value)}${document.getElementById("pontoReferencia").value ? `\n- Referência: ${respostaEmNegritoWhatsApp(document.getElementById("pontoReferencia").value.trim())}` : ""}\n${resumoAgendamentoColeta()}`;
}
function secaoComodato(incluirFotosAnexadas = true) {
  if (!radioValor("comodato").startsWith("Sim")) return "";
  const disp = radioValor("disponibilidadeComodato"); let r = "*APARELHO EM COMODATO*\n- Disponibilidade: " + respostaEmNegritoWhatsApp(disp);
  if (disp === "Não") return `${r}\n\n*IMPORTANTE:* No momento, não há aparelho em comodato disponível. O atendimento seguirá sem aparelho reserva.`;
  if (disp === "Sim") { const cor = document.getElementById("comodatoCor").value; r += `\n- Aparelho: ${respostaEmNegritoWhatsApp(`${document.getElementById("comodatoMarca").value} ${document.getElementById("comodatoModelo").value}${cor ? ` (${cor})` : ""}`)}`; if (document.getElementById("comodatoObservacao").value) r += `\n- Estado: ${respostaEmNegritoWhatsApp(document.getElementById("comodatoObservacao").value)}`; if (incluirFotosAnexadas) r += "\n- Fotos do aparelho em comodato nos links ao final."; } return r;
}
function secaoComodatoDevolucao() {
  if (!temComodatoDisponibilizado()) return "";
  const estado = radioValor("comodatoEstadoDevolucao"), obs = document.getElementById("comodatoObsDevolucao")?.value.trim() || "";
  let r = "*DEVOLUÇÃO DO COMODATO*\n"; r += `- Aparelho: *${document.getElementById("comodatoMarca").value} ${document.getElementById("comodatoModelo").value}*\n- Estado na devolução: *${estado}*`;
  if (obs) r += `\n- Observação: *${obs}*`;
  if (campoWorkflow("resolucaoAvaria").value) r += `\n- Ocorrência: ${respostaEmNegritoWhatsApp(`${campoWorkflow("resolucaoAvaria").value} — ${campoWorkflow("motivoResolucaoAvaria").value.trim()}`)}`;
  r += `\n- Recolhido pela assistência: *${document.getElementById("chkComodatoRecolhido").checked ? "Sim" : "Não"}*`;
  r += "\n- Fotos do aparelho devolvido nos links ao final.";
  return r;
}
function secaoAvaliacaoAtendimento() { return `*Avalie nosso atendimento* ${"\u2B50\uFE0F".repeat(5)}\nSua opinião sincera ajuda a F5Tec a melhorar. Escolha a nota que representa sua experiência. Avalie de 1 a 5 estrelas.\n${CFG.linkAvaliacaoGoogle}\n\nSe algo não estiver de acordo, avise-nos pelo WhatsApp: ${CFG.redesSociais.whatsapp}. Nossa prioridade é resolver e melhorar sua experiência.`; }
function atualizarResumoEscolhasCliente() {
  const selecionados = registrosSelecionados().filter(r => !String(r.id).startsWith("taxa_"));
  const adiados = registrosOS.filter(r => r.selecionado === false);
  const pagamento = obterDadosPagamento();
  document.getElementById("resumoEscolhasCliente").textContent = [
    `Escolhidos pelo cliente: ${selecionados.length ? selecionados.map(r => r.descricao).join(", ") : "Nenhum item de reparo selecionado"}.`,
    `Deixados para depois: ${adiados.length ? adiados.map(r => r.descricao).join(", ") : "Nenhum"}.`,
    `Pagamento: ${pagamento.forma || "Selecione a forma de pagamento abaixo"}${pagamento.forma === "Cartão de Crédito" ? ` (${pagamento.parcelas}x)` : ""}.`,
    `Total do orçamento final: ${fmtMoeda(pagamento.totalFinal)}.`,
    "A aprovação dos valores finais continua sendo confirmada separadamente."
  ].join("\n");
}
function coletarEscolhasCliente() {
  return { analisouDiagnostico: document.getElementById("clienteAnalisouDiagnostico").checked,
    observacao: document.getElementById("escolhasClienteObs").value.trim(),
    formaPagamento: document.getElementById("formaPagamento").value,
    itensSelecionados: registrosSelecionados().map(r => String(r.id)),
    itensAdiados: registrosOS.filter(r => r.selecionado === false).map(r => String(r.id)) };
}
function secaoEscolhasCliente() {
  const escolha = coletarEscolhasCliente(), adiados = registrosOS.filter(r => r.selecionado === false);
  return "*REGISTRO DAS ESCOLHAS DO CLIENTE*\n" +
    "Os itens incluídos neste orçamento correspondem às escolhas do cliente registradas pela assistência na seleção do orçamento." +
    `\n- Forma de pagamento escolhida: ${respostaEmNegritoWhatsApp(escolha.formaPagamento || "A confirmar")}` +
    (adiados.length ? `\n- Não incluídos neste orçamento (ficam para depois): ${adiados.map(r => respostaEmNegritoWhatsApp(r.descricao)).join(", ")}` : "\n- Todos os itens listados foram incluídos.") +
    "\nEste registro não equivale à aprovação dos valores finais. Responda APROVADO após conferir o orçamento.";
}
function secaoSolucaoEscolhida() {
  const itens = registrosSelecionados().filter(r => !r.descricao.startsWith("Taxa") && r.id !== "checklist_mao_de_obra");
  if (!itens.length) return "*ITENS ESCOLHIDOS PELO CLIENTE*\nNenhum item de reparo foi selecionado.";
  const linhas = ["*ITENS ESCOLHIDOS PELO CLIENTE*"];
  ["Peça", "Serviço"].forEach(categoria => {
    const selecionados = itens.filter(item => item.categoria === categoria);
    if (selecionados.length) linhas.push(`- ${categoria === "Peça" ? "Peças" : "Serviços"}: ${selecionados.map(item => respostaEmNegritoWhatsApp(item.descricao)).join(", ")}`);
  });
  return linhas.join("\n");
}
function gerarMensagemCheckin(link) {
  const statusInicial = "Pré-Check-in Recebido";
  const partes = ["*F5Tec - CHECK-IN* 📋", secaoStatusAtendimento(statusInicial), secaoCliente(), secaoAparelho(), `*DESBLOQUEIO PARA USO TÉCNICO*\n- Senha / padrão: ${document.getElementById("senha").value.trim() || "Não informado"}`, secaoTriagem(), secaoColetaCliente()];
  if (document.getElementById("aceiteTermos").checked) partes.push("Termos de serviço: *Aceitos digitalmente*");
  if (link) partes.push(`*LINK PARA O TÉCNICO CONTINUAR:*\n${link}\n\nEste link contém dados do cliente. Compartilhe apenas com a equipe técnica.`); return formatarMensagemWhatsApp(partes.filter(Boolean).join("\n\n"));
}
function gerarMensagemTecnico(numeroOS, preOrcamentoOriginal = null) {
  const opcoesLaudo = preOrcamentoOriginal ? {
    registros: preOrcamentoOriginal.registrosOriginais || [],
    solucaoRecomendada: preOrcamentoOriginal.solucaoRecomendada || ""
  } : {};
  const partes = [saudacaoTecnico(), secaoStatusAtendimento(), secaoCliente(), secaoAparelho()];
  const ag = secaoAgendamento(); if (ag) partes.push(ag);
  partes.push(secaoLaudoCompleto("hw_", "diagnostico", numeroOS, "pre", opcoesLaudo));
  return formatarMensagemWhatsApp(partes.filter(Boolean).join("\n\n"));
}
function gerarMensagemOrcamento(numeroOS) {
  const partes = [
    saudacaoOrcamento(),
    secaoStatusAtendimento(),
    `*CONFIRMAÇÃO DAS ESCOLHAS — ORÇAMENTO FINAL — OS ${numeroOS || "—"}*\n_(Valores e itens escolhidos pelo cliente — este documento não é o relatório de reparo e testes)_`,
    secaoCliente(),
    secaoAparelho(),
    secaoEscolhasCliente(),
    secaoSolucaoEscolhida(),
    gerarResumoRegistrosOS(),
    gerarResumoPagamento(),
    "Confira os itens e valores acima e responda *APROVADO* para confirmarmos o serviço."
  ];
  return formatarMensagemWhatsApp(partes.filter(Boolean).join("\n\n"));
}
function gerarMensagemAprovacao(numeroOS) {
  const partes = [
    `Oi, ${primeiroNomeCliente()}! 👋\n\nRecebemos sua aprovação do orçamento final do seu *${modeloAparelho()}*.`,
    `*APROVAÇÃO CONFIRMADA — OS ${numeroOS || "—"}*`,
    secaoStatusAtendimento("Em Manutenção"),
    "Vamos iniciar a manutenção do aparelho na bancada e avisaremos você quando houver uma nova atualização."
  ];
  return formatarMensagemWhatsApp(partes.join("\n\n"));
}
function gerarMensagemLaudoSaida(numeroOS) {
  const partes = [
    saudacaoLaudoSaida(),
    radioValor("statusReparo") === "Cancelamento" ? "*STATUS DO ATENDIMENTO: Sem reparo — aguardando devolução*" : "*STATUS DO ATENDIMENTO: Serviço concluído — aguardando retirada / entrega*",
    secaoCliente(),
    secaoAparelho(),
    radioValor("statusReparo") === "Cancelamento" ? "*RELATÓRIO DE SAÍDA SEM REPARO*" : "*RELATÓRIO DE REPARO E TESTES*\n_(Manutenção concluída e checklist funcional de saída)_",
    secaoLaudoCompleto("out_", "saida", numeroOS),
    radioValor("statusReparo") === "Cancelamento" ? "*TAXAS DO CANCELAMENTO*" : "*PAGAMENTO DO ORÇAMENTO FINAL APROVADO*",
    gerarResumoRegistrosOS(),
    gerarResumoPagamento(),
    temComodatoDisponibilizado() ? "*COMODATO COM O CLIENTE*\nDevolva o aparelho reserva no momento de receber seu aparelho." : ""
  ];
  const lembreteComodato = temComodatoDisponibilizado() ? "\n\nLembre-se de devolver o aparelho em comodato no momento da entrega do seu aparelho." : "";
  partes.push("*COMO DESEJA RECEBER O APARELHO?*\n- Retirada na bancada (loja)\n- Tele-entrega (informe o endereço e a melhor data/horário)" + lembreteComodato + "\nResponda a esta mensagem com sua preferência e o melhor dia/horário para agendarmos.");
  return formatarMensagemWhatsApp(partes.filter(Boolean).join("\n\n"));
}
function gerarMensagemCancelamento(numeroOS) {
  if (desistenciaAdministrativa()) return mensagemDesistencia(numeroOS);
  const os = getHistorico().find(item => item.numero === numeroOS);
  const original = os?.preOrcamento?.registrosOriginais || registrosCancelados;
  const solucao = obterSolucaoRecomendada();
  const taxas = registrosOS.filter(item => item.descricao.startsWith("Taxa"));
  const totalTaxas = taxas.reduce((total, item) => total + item.quantidade * item.valor, 0);
  const resumoTaxas = `*TAXAS APLICÁVEIS*\n${taxas.length ? taxas.map(item => `- ${item.descricao}: ${respostaEmNegritoWhatsApp(fmtMoeda(item.quantidade * item.valor))}`).join("\n") : "- Nenhuma taxa registrada."}\n- Total: ${respostaEmNegritoWhatsApp(fmtMoeda(totalTaxas))}`;
  const partes = [
    `Oi, ${primeiroNomeCliente()}! O atendimento do seu *${modeloAparelho()}* foi cancelado. Nenhum reparo foi realizado.`,
    secaoStatusAtendimento(), secaoCliente(), secaoAparelho(),
    secaoLaudoCompleto("hw_", "diagnostico", numeroOS, "resumo", { registros: original, solucaoRecomendada: solucao }),
    "*COMPROVANTE DE CANCELAMENTO*", resumoTaxas, secaoItensRetiradosCancelamento(numeroOS),
    "O aparelho será devolvido sem reparo. Entre em contato conosco para combinar a devolução."
  ];
  return formatarMensagemWhatsApp(partes.filter(Boolean).join("\n\n"));
}
function fmtDataCurta(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("pt-BR");
}
// Garantia de 90 dias contada a partir do encerramento do atendimento (decisão 2026-12-04).
// Para OS já concluída/cancelada/entregue usa atualizadoEm (carimbo do encerramento); senão, criadoEm.
function calcularDataGarantia(os, dataEncerramentoISO) {
  const baseISO = dataEncerramentoISO || (["Concluído", "Cancelado", "Entregue"].includes(os?.status) ? os?.atualizadoEm : null) || os?.criadoEm;
  const base = new Date(baseISO || Date.now());
  return new Date(base.getTime() + 90 * 24 * 60 * 60 * 1000);
}
function secaoHistoricoAtendimento(numeroOS) {
  const os = getHistorico().find(o => o.numero === numeroOS);
  const abertura = fmtDataCurta(os?.criadoEm);
  const encerramento = fmtDataCurta(os?.atualizadoEm);
  return `*HISTÓRICO DE ATENDIMENTO — OS ${numeroOS || "—"}*\n- Abertura: ${respostaEmNegritoWhatsApp(abertura)}\n- Encerramento: ${respostaEmNegritoWhatsApp(encerramento)}`;
}
function secaoRespostaOrcamento() {
  const resposta = radioValor("statusReparo");
  const linhas = ["*RESPOSTA AO ORÇAMENTO E APROVAÇÃO*"];
  if (resposta === "Cancelamento") {
    linhas.push(`- Resposta do cliente ao orçamento: ${respostaEmNegritoWhatsApp("Cancelado — devolver sem reparo")}`);
  } else {
    linhas.push(`- Resposta do cliente ao orçamento: ${respostaEmNegritoWhatsApp(resposta)}`);
    linhas.push(`- Aprovação financeira: ${respostaEmNegritoWhatsApp(financeiroAprovado ? "Confirmada" : "Não confirmada")}`);
  }
  return linhas.join("\n");
}
function secaoItensAdiados() {
  const adiados = registrosOS.filter(r => r.selecionado === false);
  const linhas = ["*ITENS NÃO INCLUÍDOS (FICAM PARA DEPOIS)*"];
  if (!adiados.length) linhas.push("- Todos os itens listados foram incluídos.");
  else adiados.forEach(r => linhas.push(`- ${respostaEmNegritoWhatsApp(r.descricao)}${r.valor > 0 ? ` — ${respostaEmNegritoWhatsApp(fmtMoeda(r.quantidade * r.valor))}` : ""}`));
  return linhas.join("\n");
}
function secaoTaxas() {
  const taxas = registrosOS.filter(r => String(r.id).startsWith("taxa_"));
  if (!taxas.length) return "";
  const linhas = ["*TAXAS*"];
  taxas.forEach(t => linhas.push(`- ${t.descricao}: ${respostaEmNegritoWhatsApp(fmtMoeda(t.quantidade * t.valor))}`));
  linhas.push(`- Total de taxas: ${respostaEmNegritoWhatsApp(fmtMoeda(taxas.reduce((acc, t) => acc + t.quantidade * t.valor, 0)))}`);
  return linhas.join("\n");
}
function secaoPrioridadesObservacoes() {
  const prioridades = coletarPrioridadesChecklist().map(chave => itensHardware[Number(chave.slice(3))]);
  const obs = document.getElementById("preOrcamentoObs")?.value?.trim() || "";
  if (!prioridades.length && !obs) return "";
  const linhas = ["*PRIORIDADES E OBSERVAÇÕES*"];
  linhas.push(`- Prioridades: ${respostaEmNegritoWhatsApp(prioridades.length ? prioridades.join(", ") : "Não informadas")}`);
  linhas.push(`- Observações: ${respostaEmNegritoWhatsApp(obs || "Não informadas")}`);
  return linhas.join("\n");
}
function secaoItensRetiradosCancelamento(numeroOS) {
  const os = getHistorico().find(o => o.numero === numeroOS);
  const retirados = registrosCancelados.length ? registrosCancelados : (os?.preOrcamento?.registrosCancelados || []);
  if (!retirados.length) return "";
  const linhas = ["*ITENS RETIRADOS DO ORÇAMENTO*"];
  retirados.forEach(r => linhas.push(`- ${respostaEmNegritoWhatsApp(r.descricao)}${r.valor > 0 ? ` — ${respostaEmNegritoWhatsApp(fmtMoeda(r.quantidade * r.valor))}` : ""}`));
  return linhas.join("\n");
}
function secaoChecklistResumido(prefixo) {
  const r = gerarRelatorioDiagnostico(prefixo);
  return [`- Testes OK: *${r.ok.length}*`,
    `- Defeitos: ${respostaEmNegritoWhatsApp(r.defeitos.join(', ') || 'Nenhum')}`,
    `- Não testados: ${respostaEmNegritoWhatsApp(r.naoTestados.join(', ') || 'Nenhum')}`].join('\n');
}
function gerarMensagemCheckout(numeroOS) {
  if (desistenciaAdministrativa()) return mensagemDesistencia(numeroOS);
  const cancelado = radioValor("statusReparo") === "Cancelamento";
  const os = getHistorico().find(o => o.numero === numeroOS);
  const partes = [
    saudacaoCheckoutFinal(),
    secaoStatusAtendimento(cancelado ? "Cancelado" : "Concluído"),
    secaoHistoricoAtendimento(numeroOS),
    secaoRespostaOrcamento(),
    secaoAvaliacaoAtendimento(),
    secaoCliente(),
    secaoAparelho(),
    secaoAgendamento(),
    secaoComodato(false),
    "*LAUDO TÉCNICO DE DIAGNÓSTICO (ENTRADA)*",
    secaoChecklistResumido("hw_"),
    secaoPrioridadesObservacoes(),
    cancelado ? "*CANCELAMENTO — TAXAS E PAGAMENTO*" : "*ORÇAMENTO FINAL APROVADO (PEÇAS, SERVIÇOS E PAGAMENTO)*",
    secaoSolucaoEscolhida(),
    secaoItensAdiados(),
    secaoTaxas(),
    gerarResumoRegistrosOS(),
    gerarResumoPagamento(),
    cancelado ? secaoItensRetiradosCancelamento(numeroOS) : "",
    cancelado ? "*RELATÓRIO DE SAÍDA SEM REPARO*" : "*RELATÓRIO DE REPARO E TESTES*",
    secaoChecklistResumido("out_"),
    `- Serviços realizados: ${respostaEmNegritoWhatsApp(obterServicosRealizados() || "Nenhum reparo")}`
  ];
  if (!cancelado) {
    const dataGarantia = calcularDataGarantia(os);
    partes.push(`*GARANTIA*\n- Garantia: ${respostaEmNegritoWhatsApp(`até ${dataGarantia.toLocaleDateString("pt-BR")}`)} (90 dias a partir do encerramento do atendimento)`);
    partes.push(`- Aparelho testado e funcionando plenamente: ${respostaEmNegritoWhatsApp(document.getElementById("chkAparelhoTestado").checked ? "Sim" : "Não")}`);
  }
  const tipo = document.getElementById("tipoEntregaFinal").value;
  if (tipo) { let e = `*AGENDAMENTO DE ENTREGA*\n- Modalidade: *${rotuloModalidadeEntrega(tipo)}*`; if (tipo === "Tele-busca e Entrega") { e += `\n- Endereço: ${respostaEmNegritoWhatsApp(document.getElementById("enderecoEntregaFinal").value)}`; } e += `\n- Data/hora: *${formatarDataHoraLocal(document.getElementById("dataHoraAgendamento").value.trim()) || "—"}*\n${resumoRespostaEntrega()}`; partes.push(e); }
  const comDev = secaoComodatoDevolucao(); if (comDev) partes.push(comDev);
  partes.push("Obrigado pela confiança! Volte sempre que precisar.\nEquipe F5Tec");
  return formatarMensagemWhatsApp(partes.filter(Boolean).join("\n\n"));
}
function atualizarEnvioTermos() {
  const area = document.getElementById('areaEnviarTermosCompletos');
  const os = osSessaoNumero ? getHistorico().find(item => item.numero === osSessaoNumero) : null;
  const mostrar = modoAtual === 'checkout';
  area.classList.toggle('hidden', !mostrar);
  document.getElementById('btnEnviarTermosCompletos').disabled = enviando;
  document.getElementById('destinatarioTermosCompletos').textContent = os
    ? `Termos em mensagem separada — OS ${os.numero} · ${os.cliente?.nome || 'Cliente'}. Não altera o aceite registrado.`
    : 'Abra uma OS para enviar os termos completos em mensagem separada.';
}
function gerarMensagemTermosCompletos(os) {
  const termos = obterTermosCompletos();
  if (!termos) throw new Error('O texto completo dos termos não está disponível. Recarregue a página.');
  return `*TERMOS COMPLETOS DE SERVIÇO E GARANTIA — OS ${os.numero}*\n\n${termos}`;
}
async function enviarTermosCompletosWhatsApp() {
  if (enviando || modoAtual !== 'checkout') return false;
  const retorno = document.getElementById('retornoEnvioTermos');
  const informar = texto => { retorno.textContent = texto; retorno.classList.remove('hidden'); };
  const os = osSessaoNumero ? getHistorico().find(item => item.numero === osSessaoNumero) : null;
  if (!os) { informar('Abra a OS do cliente antes de enviar os termos.'); return false; }
  const telefone = document.getElementById('telefone').value;
  if (!whatsappValido(telefone)) { informar('Telefone do cliente inválido. Corrija o cadastro da OS antes de enviar os termos.'); return false; }
  const enviado = await executarEnvioWhatsApp(async () => {
    try {
      const texto = gerarMensagemTermosCompletos(os);
      const aberto = abrirWhatsApp(`https://wa.me/${normalizarWhatsapp(telefone)}?text=${encodeURIComponent(texto)}`);
      informar(aberto ? 'Termos completos preparados no WhatsApp. Confira o texto e confirme o envio na conversa.' : 'Não foi possível abrir o WhatsApp. Tente enviar os termos novamente.');
      return Boolean(aberto);
    } catch (erro) { informar(`Não foi possível preparar os termos: ${erro.message}`); return false; }
  }, false);
  if (enviado) concluirNaAbaHistorico(os.numero);
  return enviado;
}
async function enviarDiagnosticoCliente(numeroDestino, waWin, reenvio = false) {
  const statusAnterior = statusOSAtual;
  const numero = await salvarOS(["Pré-Check-in Recebido", "Agendamento Pendente", "Recebido na Bancada", "Em Diagnóstico", "Agendamento", "Laudo Preliminar Concluído"].includes(statusAnterior) ? "Em Orçamento" : statusAnterior);
  const os = getHistorico().find(item => item.numero === numero);
  // O primeiro registro continua imutável no histórico; o reenvio usa a revisão atual.
  const original = reenvio ? { registrosOriginais: os.registros, solucaoRecomendada: obterSolucaoRecomendada() } : null;
  const enviado = await enviarMensagemComFotos(numeroDestino, gerarMensagemTecnico(numero, original), obterFotosEtapaAtual("checkin", false), waWin);
  if (!enviado) { await salvarOS(statusAnterior); return false; }
  marcarPreOrcamentoEnviado(numero); atualizarStatusReparo();
  return true;
}
async function reenviarPreOrcamento() {
  if (enviando) return false;
  if (!getWhatsappCliente()) { await mostrarAlerta("Corrija o telefone do cliente na aba 1.", "Telefone inválido"); return; }
  const pendencias = obterPendenciasDiagnostico();
  if (pendencias.length) { await mostrarPendenciasDiagnostico(pendencias); return false; }
  return executarEnvioWhatsApp(waWin => enviarDiagnosticoCliente(getWhatsappCliente(), waWin, preOrcamentoEnviado));
}
function notificarCheckout(mensagem) {
  const retorno = document.getElementById("retornoEnvioCheckout");
  retorno.textContent = mensagem; retorno.classList.remove("hidden");
}
async function enviarLaudoSaidaAntecipado() {
  if (enviando) return false;
  if (!financeiroAprovado) { notificarCheckout("Confirme a aprovação financeira na aba 3 antes de enviar o laudo de saída.", "Aprovação pendente"); return; }
  if (!checklistSaidaCompleto()) {
    const fotosFaltantes = [["fotoSaida1", "frente"], ["fotoSaida2", "verso"], ["fotoSaida7", "IMEI"]].filter(([id]) => !document.getElementById(id).files.length && !obterFotoSalva("checkout", id));
    const testeFaltante = itensHardware.findIndex((_, i) => !document.querySelector(`input[name="out_${i}"]:checked`));
    const pendencias = [];
    if (fotosFaltantes.length) pendencias.push(`foto(s) de ${fotosFaltantes.map(([, nome]) => nome).join(", ")}`);
    if (testeFaltante >= 0) pendencias.push("resultados do checklist");
    notificarCheckout(`Antes de enviar, preencha: ${pendencias.join(" e ")}. Não é necessário escolher entrega ou retirada nesta etapa.`);
    const campo = fotosFaltantes.length ? document.getElementById(fotosFaltantes[0][0]) : document.querySelector(`input[name="out_${testeFaltante}"]`);
    campo?.focus({ preventScroll: true }); campo?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  if (!obterServicosRealizados()) { notificarCheckout("Registre os serviços realmente realizados pela assistência antes de enviar o Laudo.", "Serviços realizados"); document.getElementById("servicosRealizados").focus(); return; }
  const wpp = getWhatsappCliente(); if (!wpp) { notificarCheckout("Telefone do cliente inválido. Corrija na aba 1.", "Sem WhatsApp"); return; }
  return executarEnvioWhatsApp(async waWin => {
    const status = osSessaoNumero ? (getHistorico().find(o => o.numero === osSessaoNumero)?.status || "Em Manutenção") : "Em Manutenção";
    const numero = await salvarOS(status), msg = gerarMensagemLaudoSaida(numero);
    const enviado = await enviarMensagemComFotos(wpp, msg, obterFotosEtapaAtual("checkout", false), waWin);
    if (!enviado) { notificarCheckout("O compartilhamento foi cancelado. O laudo continua pendente de envio.", "Envio cancelado"); return; }
    laudoSaidaEnviado = true;
    if (status !== "Agendamento de Entrega") atualizarStatusOS("Check-out Concluído");
    const h = getHistorico(), idx = h.findIndex(o => o.numero === numero);
    if (idx >= 0) { h[idx].checkout = { ...(h[idx].checkout || {}), laudoSaidaEnviado: true }; setHistorico(h); }
    salvarRascunho();
    atualizarVisibilidadeEnviarLaudo(); atualizarVisibilidadeChecklistFinalizacao(); atualizarEstadoEnvio();
    notificarCheckout(radioValor("statusReparo") === "Cancelamento" ? "Relatório de Saída sem Reparo preparado para envio ao cliente." : "Relatório de Reparo e Testes e resumo do pagamento preparados para envio. Aguarde a resposta do cliente com a forma de recebimento.", "WhatsApp aberto");
  }, false);
}

const bibliotecasLocais = new Map();
function carregarBibliotecaLocal(caminho, disponivel) {
  if (disponivel()) return Promise.resolve(true);
  if (!bibliotecasLocais.has(caminho)) {
    // Promise compartilhada: chamadas simultâneas não duplicam script nem download.
    const promessa = new Promise(resolve => {
      const script = document.createElement('script'); script.src = new URL(caminho, BASE_RECURSOS).href; script.async = true;
      let timer;
      const terminar = sucesso => {
        clearTimeout(timer); script.onload = script.onerror = null;
        if (!sucesso) { script.remove(); bibliotecasLocais.delete(caminho); }
        resolve(sucesso);
      };
      script.onload = () => terminar(Boolean(disponivel())); script.onerror = () => terminar(false);
      timer = setTimeout(() => terminar(false), 15000);
      document.head.appendChild(script);
    });
    bibliotecasLocais.set(caminho, promessa);
  }
  return bibliotecasLocais.get(caminho);
}
function carregarJSPDF() { return carregarBibliotecaLocal('./vendor/jspdf.umd.min.js', () => Boolean(window.jspdf?.jsPDF)); }
async function gerarQRCodeDataURL(texto) {
  await carregarBibliotecaLocal('./vendor/qrcode.min.js', () => typeof QRCode !== 'undefined');
  if (typeof QRCode === "undefined") { console.warn("QRCode lib não carregada"); return null; }
  if (typeof QRCode.toDataURL === "function") {
    return new Promise(resolve => {
      try {
        QRCode.toDataURL(texto, { width: 400, margin: 1, color: { dark: "#000000", light: "#ffffff" } }, (err, url) => {
          if (err) { console.warn("QR code falhou:", err); resolve(null); return; }
          resolve(url);
        });
      } catch (e) { console.warn("QR code exception:", e); resolve(null); }
    });
  }
  const cont = document.createElement("div");
  cont.style.cssText = "position:fixed;left:-9999px;top:-9999px;visibility:hidden;";
  document.body.appendChild(cont);
  try {
    new QRCode(cont, {
      text: texto, width: 256, height: 256,
      colorDark: "#000000", colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel?.M
    });
    const canvas = cont.querySelector("canvas");
    if (canvas) return canvas.toDataURL("image/png");
    const img = cont.querySelector("img");
    return img?.src || null;
  } catch (e) {
    console.warn("QR code exception:", e);
    return null;
  } finally {
    cont.remove();
  }
}
/* #endregion */

/* #region [BLOCO 14: GERAÇÃO DE PDF (A4 E TÉRMICO)] - INÍCIO */
async function prepararFotosAtendimentoPDF(os, incluirEntrada = true, incluirSaida = true) {
  // Nunca misturar os anexos abertos de outra OS com o documento do histórico.
  if (os.numero !== osSessaoNumero) return os;
  const entradaIds = incluirEntrada ? [...fotosEntradaIds, ...fotosComodatoEntradaIds] : [];
  const saidaIds = incluirSaida ? [...fotosSaidaCapturaIds, ...fotosComodatoSaidaIds] : [];
  if (![...entradaIds, ...saidaIds].some(id => document.getElementById(id)?.files.length)) return os;
  // Captura inclusive anexos novos ainda não salvos e fotos do reserva que
  // continuem anexadas, independentemente da disponibilidade atual do comodato.
  // Uma falha de leitura impede o PDF; não gera documento faltando uma foto.
  const anterior = os.fotos || {};
  const entrada = incluirEntrada ? await capturarFotosEtapa(entradaIds, anterior.checkin || [], anterior.indices?.checkin || {}) : { fotos: anterior.checkin || [], indices: anterior.indices?.checkin || {} };
  const saida = incluirSaida ? await capturarFotosEtapa(saidaIds, anterior.checkout || [], anterior.indices?.checkout || {}) : { fotos: anterior.checkout || [], indices: anterior.indices?.checkout || {} };
  const fotos = { ...anterior, checkin: entrada.fotos, checkout: saida.fotos, indices: { ...anterior.indices, checkin: entrada.indices, checkout: saida.indices } };
  await comTravaHistorico(() => {
    const historico = getHistorico(), salva = historico.find(item => item.numero === os.numero);
    if (salva) {
      exigirRevisaoOS(os.numero, anterior, salva.fotos || {});
      salva.fotos = fotos; setHistorico(historico);
    }
  });
  return { ...os, fotos };
}
function obterFotosBase64(os) { return { checkin: document.getElementById("pdfIncluirFotosCheckin").checked ? os.fotos?.checkin || [] : [], checkout: document.getElementById("pdfIncluirFotosCheckout").checked ? os.fotos?.checkout || [] : [] }; }
function adicionarChecklistPDF(doc, y, maxY, pageW, titulo, checklistObj) {
  const margin = 14, maxW = pageW - 28; if (y > maxY - 20) { doc.addPage(); y = 15; }
  doc.setFillColor(235,235,235); doc.rect(margin, y - 4, maxW, 7, "F"); doc.setFontSize(11); doc.setFont("helvetica","bold"); doc.text(titulo, margin + 2, y + 1); y += 8; doc.setFontSize(9); doc.setFont("helvetica","normal");
  const itens = Object.entries(checklistObj || {}).filter(([_, v]) => v && v !== "Não informado"); if (!itens.length) { doc.text("Nenhum item registrado.", margin + 2, y); return y + 5; }
  const itemList = itensHardware; for (let i = 0; i < itemList.length; i++) {
    const key = titulo.includes("Entrada") ? `hw_${i}` : `out_${i}`, valor = checklistObj[key]; if (!valor || valor === "Não informado") continue;
    if (y > maxY - 10) { doc.addPage(); y = 15; } doc.setFont("helvetica","bold"); doc.text(`${itemList[i]}:`, margin + 2, y); doc.setFont("helvetica","normal");
    let cor = [0,0,0]; if (valor === "OK") cor = [21, 128, 61]; else if (valor === "Defeito") cor = [185, 28, 28]; else if (valor === "Não Testado") cor = [180, 83, 9];
    doc.setTextColor(cor[0], cor[1], cor[2]); doc.text(valor, margin + 55, y); doc.setTextColor(0,0,0); y += 4;
  } return y + 4;
}
function adicionarFotosPDF(doc, y, maxY, pageW, titulo, fotos, maxW) {
  if (!fotos?.length) return y;
  const margin = 14, imgW = (maxW - 10) / 2, imgH = imgW * 1.2;
  if (y + 8 + imgH > maxY) { doc.addPage(); y = 15; }
  doc.setFillColor(235,235,235); doc.rect(margin, y - 4, maxW, 7, "F");
  doc.setFontSize(11); doc.setFont("helvetica","bold"); doc.text(titulo, margin + 2, y + 1); y += 8;
  for (let i = 0; i < fotos.length; i += 2) {
    if (y + imgH > maxY) { doc.addPage(); y = 15; }
    for (let coluna = 0; coluna < 2 && i + coluna < fotos.length; coluna++) {
      doc.addImage(fotos[i + coluna], "JPEG", margin + coluna * (imgW + 10), y, imgW, imgH);
    }
    y += imgH + 5;
  }
  return y + 4;
}
async function gerarPDFA4(numero, dadosCustom) {
  let os = dadosCustom || getHistorico().find(o => o.numero === numero); if (!os) { await mostrarAlerta("OS não encontrada.", "Erro"); return; }
  os = await prepararFotosAtendimentoPDF(os, document.getElementById("pdfIncluirFotosCheckin").checked, document.getElementById("pdfIncluirFotosCheckout").checked);
  await carregarJSPDF();
  const { jsPDF } = window.jspdf || {}; if (!jsPDF) { await mostrarAlerta("PDF não carregado.", "Erro"); return; }
  const cli = os.cliente || {}, ap = os.aparelho || {}, ent = os.entrega || {}, pag = os.pagamento || {};
  const dataCriacao = os.criadoEm ? new Date(os.criadoEm) : new Date();
  const dataValida = !Number.isNaN(dataCriacao.getTime()) ? dataCriacao : new Date();
  const qrUrl = await gerarQRCodeDataURL(CFG.linkAvaliacaoGoogle); const doc = new jsPDF({ unit:"mm", format:"a4" }); const pageW = doc.internal.pageSize.getWidth(), maxY = 270, maxW = pageW - 28; let y = 15;
  doc.setFontSize(14); doc.setFont("helvetica","bold"); doc.text("F5Tec Assistência Técnica", pageW / 2, y, { align: "center" }); y += 6;
  doc.setFontSize(9); doc.setFont("helvetica","normal"); doc.text(`CPF/CNPJ: ${CFG.cnpj} · Contato: ${CFG.telefoneContato}`, pageW / 2, y, { align: "center" }); y += 4; doc.text(CFG.enderecoEmpresa, pageW / 2, y, { align: "center" }); y += 6;
  doc.setDrawColor(0,0,0); doc.line(14, y, pageW - 14, y); y += 6;
  doc.setFontSize(16); doc.setFont("helvetica","bold"); doc.text("Ordem de Serviço", pageW / 2, y, { align: "center" }); y += 8;
  doc.setFontSize(10); doc.setFont("helvetica","normal"); doc.text(`O.S. Nº: ${os.numero}`, 14, y);
  const dtStr = dataValida.toLocaleDateString("pt-BR"); doc.text(`Abertura: ${dtStr}`, pageW - 14, y, { align: "right" }); y += 5;
  const prev = calcularDataGarantia(os); doc.text(`Garantia: ${prev.toLocaleDateString("pt-BR")}`, pageW - 14, y, { align: "right" }); y += 8;
  const secao = t => { if (y > maxY - 20) { doc.addPage(); y = 15; } doc.setFillColor(235,235,235); doc.rect(14, y - 4, maxW, 7, "F"); doc.setFontSize(11); doc.setFont("helvetica","bold"); doc.text(t, 16, y + 1); y += 8; };
  const campo = (label, valor) => { if (y > maxY - 10) { doc.addPage(); y = 15; } doc.setFontSize(10); doc.setFont("helvetica","bold"); doc.text(label + ":", 16, y); doc.setFont("helvetica","normal"); const lines = doc.splitTextToSize(String(valor || "—"), maxW - 35); doc.text(lines, 45, y); y += Math.max(1, lines.length) * 5; };
  secao("DADOS DO CLIENTE"); campo("Nome", cli.nome); campo("CPF", cli.cpf || "—"); campo("Endereço", ent.endereco || "Não informado"); campo("Telefone", cli.telefone); y += 3;
  secao("INFORMAÇÕES DO PRODUTO"); campo("Tipo", ap.tipo); campo("Marca", ap.marca); campo("Modelo", ap.modelo); campo("Cor", ap.cor); y += 3;
  secao("DIAGNÓSTICO E SERVIÇO"); campo("Reclamação", ap.defeito); const solucao = os.workflow?.desistenciaSemRecebimento ? "Desistência antes do recebimento: sem vistoria, diagnóstico ou reparo." : os.diagnostico?.solucaoCustom || os.checkout?.servicosRealizados || (os.registros || []).filter(r => r.selecionado !== false && r.categoria === "Serviço").map(r => r.descricao).join(", ") || "A definir"; campo("Itens arrumados", solucao); y += 3;
  const naoReparados = defeitosMantidosPorEscolha(os);
  if (naoReparados.length) { secao("DEFEITOS MANTIDOS POR ESCOLHA DO CLIENTE"); campo("Sem reparo", naoReparados.join(", ")); }
  secao("VALORES"); const servicos = (os.registros || []).filter(r => r.selecionado !== false && r.categoria === "Serviço"), pecas = (os.registros || []).filter(r => r.selecionado !== false && r.categoria === "Peça");
  doc.setFont("helvetica","bold"); doc.text("Serviços:", 16, y); y += 5; doc.setFont("helvetica","normal"); servicos.forEach(s => campo("-", `${s.quantidade}× ${s.descricao} — ${fmtMoeda(s.quantidade * s.valor)}`));
  const totServ = servicos.reduce((t, s) => t + s.quantidade * s.valor, 0); doc.setFont("helvetica","bold"); doc.text(`Valor serviços: ${fmtMoeda(totServ)}`, 16, y); y += 7; doc.text("Peças/Produtos:", 16, y); y += 5;
  doc.setFont("helvetica","normal"); pecas.forEach(p => campo("-", `${p.quantidade}× ${p.descricao} — ${fmtMoeda(p.quantidade * p.valor)}`)); const totPec = pecas.reduce((t, p) => t + p.quantidade * p.valor, 0);
  const valorFinal = pag.total || (totServ + totPec);
  doc.setFont("helvetica","bold"); doc.text(`Valor peças/produtos: ${fmtMoeda(totPec)}`, 16, y); y += 7; doc.setFontSize(12); doc.text(`Valor Final: ${fmtMoeda(valorFinal)}`, 16, y); y += 6;
  const formaTxt = pag.forma === "Cartão de Crédito" && pag.parcelas > 1 ? `Cartão de Crédito (${pag.parcelas}x de ${fmtMoeda(valorFinal / pag.parcelas)})` : (pag.forma || "Não informada");
  doc.setFontSize(10); doc.setFont("helvetica","normal"); doc.text(`Condição de pagamento: ${formaTxt}`, 16, y); y += 8;
  const incCheckin = !os.workflow?.desistenciaSemRecebimento && document.getElementById("pdfIncluirCheckin")?.checked, incLaudo = !os.workflow?.desistenciaSemRecebimento && document.getElementById("pdfIncluirLaudo")?.checked, incCheckout = !os.workflow?.desistenciaSemRecebimento && document.getElementById("pdfIncluirCheckout")?.checked;
  if (incCheckin) y = adicionarChecklistPDF(doc, y, maxY, pageW, "CHECKLIST DE ENTRADA (CLIENTE)", os.checklist?.hw);
  if (incLaudo) { secao("Laudo do Diagnóstico"); const diag = os.diagnostico || {}; campo("Resultado", diag.statusReparo || "—"); campo("Defeitos Identificados", (diag.defeitos || []).join(", ") || "Nenhum"); campo("Itens Não Testados", (diag.naoTestados || []).join(", ") || "Nenhum"); y += 3; }
  if (incCheckout) y = adicionarChecklistPDF(doc, y, maxY, pageW, "CHECKLIST DE SAÍDA (CHECKOUT)", os.checklist?.out);
  const fotos = obterFotosBase64(os); if (fotos.checkin.length) y = adicionarFotosPDF(doc, y, maxY, pageW, "FOTOS DE CHECK-IN (ENTRADA)", fotos.checkin, maxW); if (fotos.checkout.length) y = adicionarFotosPDF(doc, y, maxY, pageW, "FOTOS DE CHECK-OUT (SAÍDA)", fotos.checkout, maxW);
  if (os.observacaoPDF) { if (y > maxY - 15) { doc.addPage(); y = 15; } doc.setFont("helvetica","italic"); const lines = doc.splitTextToSize("Obs: " + os.observacaoPDF, maxW); doc.text(lines, 16, y); y += Math.max(1, lines.length) * 5; }
  y += 6;
  if (qrUrl) { if (y > maxY - 40) { doc.addPage(); y = 15; } doc.setDrawColor(200,200,200); doc.line(14, y, pageW - 14, y); y += 6; doc.setFontSize(11); doc.setFont("helvetica","bold"); doc.text("Avalie nosso atendimento no Google:", 14, y); y += 6; doc.addImage(qrUrl, "PNG", 14, y, 35, 35); doc.setFontSize(8); doc.setFont("helvetica","normal"); const reviewLines = doc.splitTextToSize("Escaneie o QR code com a câmera do celular para avaliar a F5Tec.\n" + CFG.linkAvaliacaoGoogle, maxW - 45); doc.text(reviewLines, 52, y + 4); y += 40; }
  if (y > maxY - 12) { doc.addPage(); y = 15; }
  y += 3; doc.setFontSize(9); doc.setFont("helvetica","italic"); const notaAceite = textoEvidenciaAceite(os); const lines = doc.splitTextToSize(notaAceite, maxW); doc.text(lines, 14, y);
  doc.save(`F5Tec_OS_${os.numero}_A4.pdf`);
}
async function gerarPDFTermico(numero, largura, dadosCustom) {
  let os = dadosCustom || getHistorico().find(o => o.numero === numero); if (!os) { await mostrarAlerta("OS não encontrada.", "Erro"); return; }
  os = await prepararFotosAtendimentoPDF(os, document.getElementById("pdfIncluirFotosCheckin").checked, document.getElementById("pdfIncluirFotosCheckout").checked);
  await carregarJSPDF();
  const { jsPDF } = window.jspdf || {}; if (!jsPDF) { await mostrarAlerta("PDF não carregado.", "Erro"); return; }
  const cli = os.cliente || {}, ap = os.aparelho || {}, ent = os.entrega || {}, pag = os.pagamento || {};
  const dataCriacao = os.criadoEm ? new Date(os.criadoEm) : new Date();
  const dataValida = !Number.isNaN(dataCriacao.getTime()) ? dataCriacao : new Date();
  const qrUrl = await gerarQRCodeDataURL(CFG.linkAvaliacaoGoogle); const doc = new jsPDF({ unit:"mm", format:[largura, 400] }); const pageW = doc.internal.pageSize.getWidth(), margin = 3, maxW = pageW - margin * 2, maxY = 385; let y = 8;
  const txt = (text, size = 8, style = "normal", align) => { doc.setFontSize(size); doc.setFont("helvetica", style); doc.splitTextToSize(String(text || "—"), maxW).forEach(line => { if (y > maxY) { doc.addPage(); y = 8; } doc.text(line, align === "center" ? pageW / 2 : margin, y, { align: align === "center" ? "center" : "left" }); y += 4; }); };
  const linha = () => { if (y > maxY) { doc.addPage(); y = 8; } y += 1; doc.line(margin, y, pageW - margin, y); y += 3; };
  txt("F5Tec Assistência Técnica", 10, "bold", "center"); txt(`CPF/CNPJ: ${CFG.cnpj}`, 7, "normal", "center"); txt(`Contato: ${CFG.telefoneContato}`, 7, "normal", "center"); linha();
  txt(`O.S. Nº: ${os.numero}`, 9, "bold"); txt(`Data: ${dataValida.toLocaleDateString("pt-BR")}`, 7); const prev = calcularDataGarantia(os); txt(`Garantia: ${prev.toLocaleDateString("pt-BR")}`, 7); linha();
  txt("DADOS DO CLIENTE", 9, "bold"); txt(`Nome: ${cli.nome || "—"}`, 7); txt(`CPF: ${cli.cpf || "—"}`, 7); txt(`Tel: ${cli.telefone || "—"}`, 7); if (ent.endereco) txt(`End: ${ent.endereco}`, 7); linha();
  txt("INFORMAÇÕES DO PRODUTO", 9, "bold"); txt(`Marca: ${ap.marca || "—"}`, 7); txt(`Modelo: ${ap.modelo || "—"}`, 7); txt(`Cor: ${ap.cor || "—"}`, 7); linha();
  txt("DIAGNÓSTICO E SERVIÇO", 9, "bold"); txt(`Reclamação: ${ap.defeito || "—"}`, 7); const solucao = os.workflow?.desistenciaSemRecebimento ? "Desistência antes do recebimento: sem vistoria, diagnóstico ou reparo." : os.diagnostico?.solucaoCustom || os.checkout?.servicosRealizados || (os.registros || []).filter(r => r.selecionado !== false && r.categoria === "Serviço").map(r => r.descricao).join(", ") || "A definir"; txt(`Itens arrumados: ${solucao}`, 7); linha();
  const naoReparados = defeitosMantidosPorEscolha(os);
  if (naoReparados.length) { txt("DEFEITOS MANTIDOS POR ESCOLHA DO CLIENTE", 8, "bold"); txt(naoReparados.join(", "), 7); linha(); }
  txt("VALORES", 9, "bold"); const servicos = (os.registros || []).filter(r => r.selecionado !== false && r.categoria === "Serviço"), pecas = (os.registros || []).filter(r => r.selecionado !== false && r.categoria === "Peça");
  servicos.forEach(s => txt(`  ${s.quantidade}x ${s.descricao} - ${fmtMoeda(s.quantidade * s.valor)}`, 7)); const totServ = servicos.reduce((t, s) => t + s.quantidade * s.valor, 0); pecas.forEach(p => txt(`  ${p.quantidade}x ${p.descricao} - ${fmtMoeda(p.quantidade * p.valor)}`, 7)); const totPec = pecas.reduce((t, p) => t + p.quantidade * p.valor, 0);
  txt(`Total: ${fmtMoeda(pag.total || (totServ + totPec))}`, 9, "bold", "center");
  linha();
  const incCheckin = !os.workflow?.desistenciaSemRecebimento && document.getElementById("pdfIncluirCheckin")?.checked, incLaudo = !os.workflow?.desistenciaSemRecebimento && document.getElementById("pdfIncluirLaudo")?.checked, incCheckout = !os.workflow?.desistenciaSemRecebimento && document.getElementById("pdfIncluirCheckout")?.checked;
  if (incCheckin) { txt("CHECKLIST DE ENTRADA", 8, "bold"); const hw = os.checklist?.hw || {}; itensHardware.forEach((item, i) => { const v = hw[`hw_${i}`]; if (v && v !== "Não informado") txt(`${item}: ${v}`, 7); }); linha(); }
  if (incLaudo) { txt("Laudo do Diagnóstico", 8, "bold"); const d = os.diagnostico || {}; txt(`Resultado: ${d.statusReparo || "—"}`, 7); if (d.defeitos?.length) txt(`Defeitos: ${d.defeitos.join(", ")}`, 7); linha(); }
  if (incCheckout) { txt("CHECKLIST DE SAÍDA", 8, "bold"); const out = os.checklist?.out || {}; itensHardware.forEach((item, i) => { const v = out[`out_${i}`]; if (v && v !== "Não informado") txt(`${item}: ${v}`, 7); }); linha(); }
  const fotos = obterFotosBase64(os);
  if (fotos.checkin.length) { txt("FOTOS DE CHECK-IN", 8, "bold"); const imgW = maxW - 4; fotos.checkin.forEach((b64) => { if (y + imgW * 1.2 > maxY) { doc.addPage(); y = 8; } doc.addImage(b64, "JPEG", margin + 2, y, imgW, imgW * 1.2); y += imgW * 1.2 + 4; }); linha(); }
  if (fotos.checkout.length) { txt("FOTOS DE CHECK-OUT", 8, "bold"); const imgW = maxW - 4; fotos.checkout.forEach((b64) => { if (y + imgW * 1.2 > maxY) { doc.addPage(); y = 8; } doc.addImage(b64, "JPEG", margin + 2, y, imgW, imgW * 1.2); y += imgW * 1.2 + 4; }); linha(); }
  if (os.observacaoPDF) { txt(`Obs: ${os.observacaoPDF}`, 6, "italic"); linha(); }
  if (qrUrl) { if (y > 330) { doc.addPage(); y = 8; } txt("AVALIE NO GOOGLE", 9, "bold", "center"); const qrSize = largura === 58 ? 35 : 40; doc.addImage(qrUrl, "PNG", (pageW - qrSize) / 2, y, qrSize, qrSize); y += qrSize + 2; txt("Escaneie o QR code acima", 6, "italic", "center"); }
  y += 4; doc.line(margin, y, pageW - margin, y); y += 3; txt(textoEvidenciaAceite(os), 6, "italic", "center");
  doc.save(`F5Tec_OS_${os.numero}_${largura}mm.pdf`);
}
/* #endregion */

/* #region [BLOCO 15: SUBMIT DO WHATSAPP E RASCUNHO] - INÍCIO */
async function executarEnvioWhatsApp(acao, reservar = true) {
  if (enviando) return false;
  enviando = true;
  let waWin = null;
  const modoInicial = modoAtual;
  const areas = [document.getElementById("formOS"), document.querySelector(".mode-switch")].filter(Boolean);
  const estadosInert = areas.map(el => el.inert);
  areas.forEach(el => { el.inert = true; });
  const botoes = [document.getElementById("btnEnviarTermosCompletos"), document.querySelector(".btn-submit"), document.getElementById("btnReenviarPreOrcamento"), document.getElementById("btnEnviarLaudoSaida"), document.getElementById("btnEnviarConfirmacaoColeta")].filter(Boolean);
  botoes.forEach(btn => { btn.disabled = true; btn.setAttribute("aria-busy", "true"); });
  document.getElementById("textoBotaoEnvio").textContent = "Preparando envio...";
  try { waWin = reservar ? reservarJanelaWhatsApp() : null; return await acao(waWin); }
  catch (e) {
    if (waWin && !waWin.closed) waWin.close();
    if (modoAtual === "checkout") notificarCheckout("Não foi possível concluir: " + e.message);
    else await mostrarAlerta("Não foi possível concluir: " + e.message, "Envio não concluído");
    return false;
  } finally {
    enviando = false;
    botoes.forEach(btn => { btn.disabled = false; btn.removeAttribute("aria-busy"); });
    atualizarVisibilidadeReenvioPreOrcamento();
    areas.forEach((el, i) => { el.inert = estadosInert[i]; });
    atualizarEstadoEnvio();
    if (modoInicial !== modoAtual && modoAtual === "checkout") {
      document.getElementById("blocoCheckout").focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    } else if (!document.querySelector("dialog[open]") && document.activeElement === document.body) {
      (modoInicial === modoAtual ? document.querySelector(".btn-submit") : document.getElementById('menuEtapas') || document.querySelector('.mode-btn[aria-selected="true"]'))?.focus();
    }
  }
}
async function enviarWhatsApp(event) {
  if (event) event.preventDefault(); if (enviando || modoAtual === 'checkout' && resumoFinalJaEnviado()) return false;
  if (modoAtual === 'os' && radioValor('statusReparo') === 'Reprovado') { voltarEdicaoOrcamento(); return; }
  if (modoAtual === "tecnico") {
    if (!isBancadaLiberada()) { atualizarBloqueioBancada(); document.querySelector('[data-confirmacao="aparelhoRecebido"] input:not(:disabled)')?.focus(); return; }
    alternarModo("os");
    return;
  }
  if (modoAtual === "checkout" && !desistenciaAdministrativa() && !laudoSaidaEnviado) return enviarLaudoSaidaAntecipado();

  const pronto = atualizarEstadoEnvio();
  if (!pronto && modoAtual === 'checkout' && laudoSaidaEnviado && document.getElementById('respostaAgendamentoEntrega').value !== 'Sim') {
    validacaoIniciada = true; atualizarEstadoEnvio();
    const campo = document.querySelector('[data-confirmacao="respostaAgendamentoEntrega"] input');
    window.F5TECFluxo?.revelar(campo);
    campo.scrollIntoView({block:'center', behavior:'auto'}); campo.focus({preventScroll:true});
    notificarCheckout('Registre a resposta real do cliente ao horário de entrega / retirada. O resumo será liberado após o aceite e as conferências finais.');
    return false;
  }
  if (!pronto) { validacaoIniciada = true; atualizarEstadoEnvio(); irParaPrimeiraPendencia(); return; }

  if (modoAtual === "cliente") {
    if (!validarCPF(document.getElementById("cpf").value)) { await mostrarAlerta("CPF inválido. Confira os dígitos informados.", "Verifique"); document.getElementById("cpf").focus(); return; }
    if (!document.getElementById("aceiteTermos").checked) { await mostrarAlerta("É preciso aceitar os Termos de Serviço.", "Termos"); return; }
  }

  const modosCliente = ["tecnico", "os", "checkout"], numeroDestino = modosCliente.includes(modoAtual) ? getWhatsappCliente() : NUMERO_CLIENTE;
  if (modosCliente.includes(modoAtual) && !numeroDestino) { await mostrarAlerta("Telefone do cliente inválido. Corrija na aba 1 (Triagem e Check-in).", "WhatsApp do cliente"); return; }

  return executarEnvioWhatsApp(async waWin => {
    if (modoAtual === "cliente") {
      const statusInicial = "Pré-Check-in Recebido";
      registrarAceiteLocal();
      await salvarOS(statusInicial);
      const link = gerarLinkCheckin("tecnico");
      const msg = gerarMensagemCheckin(link);
      const url = `https://wa.me/${numeroDestino}?text=${encodeURIComponent(msg)}`;
      abrirWhatsApp(url, waWin, true);
    }
    else if (modoAtual === "os") {
      await processarOrcamentoCliente(waWin);
    }
    else if (modoAtual === "checkout") {
      const statusAnterior = statusOSAtual;
      const numero = await salvarOS(statusAnterior);
      const msg = gerarMensagemCheckout(numero);
      const gruposFotos = desistenciaAdministrativa() ? [] : obterFotosAtendimentoPorCategoria();
      const fotos = gruposFotos.flatMap(grupo => grupo.arquivos);
      const categorias = gruposFotos.flatMap(grupo => grupo.arquivos.map(() => grupo.titulo));
      const enviado = await enviarMensagemComFotos(numeroDestino, msg, fotos, waWin, categorias);
      if (!enviado) { notificarCheckout("O compartilhamento foi cancelado. O checkout continua pendente de envio."); return; }
      laudoSaidaEnviado = true; resumoFinalEnviado = true;
      salvarRascunho();
      // Não oferecer outro disparo se a abertura já ocorreu e a gravação falhar.
      document.getElementById('linkWhatsAppCheckout').classList.add('hidden');
      await salvarOS(desistenciaAdministrativa() ? "Cancelado" : "Concluído");
      notificarCheckout("Histórico do atendimento preparado no WhatsApp. Atendimento encerrado no sistema.");
      atualizarEnvioTermos();
      agendarSalvamentoRascunho();
    }
  }, modoAtual !== "checkout" && !(modoAtual === "os" && (financeiroAprovado || radioValor("statusReparo") === "Aprovado")));
}

function concluirNaAbaHistorico(numero) {
  filtroHistoricoAtual = "Todos";
  document.getElementById("buscaHistorico").value = "";
  alternarModo("historico", true);
  document.getElementById("btnPDFEncerramento").textContent = "Preparar PDF / escolher formato";
  const resumo = document.getElementById("resumoEncerramentoPDF"); resumo.dataset.numero = numero; resumo.classList.remove("hidden"); resumo.focus(); resumo.scrollIntoView({ block: "center" });
  agendarSalvamentoRascunho();
}
// Rascunhos duráveis independentes por aba. A chave legada continua sendo um
// espelho de compatibilidade; nunca é a única cópia depois de um salvamento.
const PREFIXO_RASCUNHOS = `${CFG.rascunhoKey}:aba:`;
const CHAVE_SESSAO_RASCUNHO = `${CFG.rascunhoKey}:sessao`;
const CHAVE_GERACAO_RASCUNHO = `${CFG.rascunhoKey}:geracao`;
let abaRascunho = novaChaveFotosRascunho(), origemRascunho = null, geracaoRascunho = null;
let clonarFotosAoRestaurar = false, rascunhoInvalido = false, posseRascunho = false;
const chaveRascunhoDaAba = () => PREFIXO_RASCUNHOS + abaRascunho;
function adquirirPosseRascunho(candidata) {
  abaRascunho = candidata; posseRascunho = false;
  if (!navigator.locks?.request) return;
  return new Promise(resolve => {
    const independente = () => { abaRascunho = novaChaveFotosRascunho(); posseRascunho = false; resolve(); };
    function tentar(id, tentativa) {
      try {
        navigator.locks.request(`${PREFIXO_RASCUNHOS}posse:${id}`, { ifAvailable: true }, lock => {
          if (!lock) {
            if (tentativa < 2) tentar(novaChaveFotosRascunho(), tentativa + 1); else independente();
            return;
          }
          abaRascunho = id; posseRascunho = true; resolve();
          return new Promise(() => {}); // liberada ao destruir o documento
        }).catch(independente);
      } catch { independente(); }
    }
    tentar(candidata, 0);
  });
}
function prepararRascunhoDaAba() {
  let anterior, retomavel = false;
  try {
    anterior = sessionStorage.getItem(CHAVE_SESSAO_RASCUNHO);
    geracaoRascunho = localStorage.getItem(CHAVE_GERACAO_RASCUNHO);
    if (anterior && /^[a-zA-Z0-9-]{1,80}$/.test(anterior)) {
      origemRascunho = PREFIXO_RASCUNHOS + anterior;
      retomavel = JSON.parse(localStorage.getItem(origemRascunho))?.posseRascunho === true;
    }
  } catch { /* armazenamento indisponível ou cópia inválida: não reutiliza identidade */ }
  // sessionStorage pode ser herdado por uma aba duplicada. Toda identidade
  // reutilizável exige uma posse exclusiva; falhas criam cópia não retomável.
  const novoLink = new URLSearchParams(location.hash.slice(1)).has('d') || new URLSearchParams(location.search).has('d');
  return adquirirPosseRascunho(!novoLink && retomavel ? anterior : abaRascunho);
}
function outrosRascunhos() {
  const itens = [];
  for (let i = 0; i < localStorage.length; i++) {
    const chave = localStorage.key(i);
    if (!chave.startsWith(PREFIXO_RASCUNHOS) || chave === chaveRascunhoDaAba()) continue;
    try {
      const dados = JSON.parse(localStorage.getItem(chave));
      itens.push({ chave, rotulo: `${dados.osSessaoNumero || 'Sem OS'} · ${fmtData(dados.salvoEm)}` });
    } catch { itens.push({ chave, rotulo: 'Rascunho inválido — preserve uma cópia antes de remover' }); }
  }
  return itens;
}
function atualizarOutrosRascunhos() {
  const area = document.getElementById('outrosRascunhos'), select = document.getElementById('rascunhoParaRecuperar');
  if (modoAtual !== 'historico' || !abasProtegidasDesbloqueadas) { area.classList.add('hidden'); return; }
  try {
    const itens = outrosRascunhos(), anterior = select.value;
    select.replaceChildren();
    for (const item of itens) { const opcao = document.createElement('option'); opcao.value = item.chave; opcao.textContent = item.rotulo; select.appendChild(opcao); }
    if (itens.some(item => item.chave === anterior)) select.value = anterior;
    area.classList.toggle('hidden', !itens.length);
  } catch { area.classList.add('hidden'); }
}
async function recuperarOutroRascunho() {
  if (enviando || modoAtual !== 'historico' || !abasProtegidasDesbloqueadas) return;
  const chave = document.getElementById('rascunhoParaRecuperar').value;
  if (!outrosRascunhos().some(item => item.chave === chave)) return;
  const raw = localStorage.getItem(chave);
  if (!salvarRascunho()) throw new Error('Não foi possível preservar o atendimento atual. Libere espaço antes de recuperar outro rascunho.');
  // Mantém a cópia atual e a fonte para recuperação; a edição passa a outra cópia.
  const abaAnterior = abaRascunho, posseAnterior = posseRascunho;
  const preparando = adquirirPosseRascunho(novaChaveFotosRascunho());
  if (preparando) await preparando;
  if (!carregarRascunho(raw, true)) { abaRascunho = abaAnterior; posseRascunho = posseAnterior; return; }
  await restaurarFotosRascunho();
  salvarRascunho(); alternarModo('cliente', true); atualizarEstadoEnvio(); atualizarOutrosRascunhos();
}
function removerRascunhoDaAba() {
  localStorage.removeItem(chaveRascunhoDaAba());
  const raw = localStorage.getItem(CFG.rascunhoKey);
  if (raw) {
    try { const dados = JSON.parse(raw); if (!dados.abaRascunho || dados.abaRascunho === abaRascunho) localStorage.removeItem(CFG.rascunhoKey); }
    catch { /* Preserva o original inválido para recuperação manual. */ }
  }
}
function salvarRascunho() {
  if (carregandoRascunho || rascunhoInvalido) return false;
  const dados = { abaRascunho, posseRascunho, confirmacaoRecebimentoExplicita: true, fields: {}, radios: {}, checks: {}, chaveFotosRascunho, revisaoOSSessao, conflitoHistorico, registrosOS, registrosCancelados, ultimoServicoAutomatico, servicosManuais, saidaPorEscolha: [...saidaPorEscolha], proximoRegistroId, moDispensada, ajustesChecklist, osSessaoNumero, financeiroAprovado, preOrcamentoEnviado, laudoSaidaEnviado, resumoFinalEnviado, statusOSAtual, modoAtual, salvoEm: new Date().toISOString() };
  document.querySelectorAll("#formOS input[id], #formOS select[id], #formOS textarea[id]").forEach(el => { if (el.id === "senha" || el.type === "file" || el.type === "radio" || el.type === "checkbox") return; dados.fields[el.id] = el.value; });
  document.querySelectorAll("#formOS input[type=radio]:checked").forEach(el => { dados.radios[el.name] = el.value; });
  document.querySelectorAll("#formOS input[type=checkbox]").forEach(el => { if (el.id) dados.checks[el.id] = el.checked; });
  try {
    if (localStorage.getItem(CHAVE_GERACAO_RASCUNHO) !== geracaoRascunho) { avisarFalhaRascunho('Os dados locais foram limpos em outra aba. Recarregue antes de iniciar outro atendimento.'); return false; }
    const raw = JSON.stringify(sanitizarDados(dados));
    localStorage.setItem(chaveRascunhoDaAba(), raw);
    try { sessionStorage.setItem(CHAVE_SESSAO_RASCUNHO, abaRascunho); } catch { /* recuperação pela lista local */ }
    try { localStorage.setItem(CFG.rascunhoKey, raw); } catch { /* espelho opcional; a cópia desta aba já é durável */ }
    return true;
  }
  catch { return false; }
}
function avisarFalhaRascunho(mensagem = 'Rascunho inválido ou indisponível. O original foi preservado; recupere uma cópia antes de continuar.') {
  rascunhoInvalido = true;
  const aviso = document.getElementById('avisoRascunho');
  aviso.textContent = mensagem;
  aviso.classList.add('text-danger'); aviso.classList.remove('hidden');
}
function agendarSalvamentoRascunho() {
  if (carregandoRascunho) return; if (salvandoRascunhoId) clearTimeout(salvandoRascunhoId);
  salvandoRascunhoId = setTimeout(() => { const salvo = salvarRascunho(); salvandoRascunhoId = null; const aviso = document.getElementById("avisoRascunho"); if (aviso) { aviso.textContent = salvo ? "✓ Rascunho salvo automaticamente" : "Rascunho não salvo: verifique espaço e permissões do navegador."; aviso.classList.toggle("text-danger", !salvo); aviso.classList.remove("hidden"); if (ocultarAvisoRascunhoId) clearTimeout(ocultarAvisoRascunhoId); ocultarAvisoRascunhoId = setTimeout(() => aviso.classList.add("hidden"), 2000); } }, 1500);
}
function carregarRascunho(raw, limparFormulario = false) {
  let dados;
  try {
    dados = sanitizarDados(JSON.parse(raw ?? localStorage.getItem(origemRascunho || chaveRascunhoDaAba()) ?? localStorage.getItem(CFG.rascunhoKey)));
  } catch { avisarFalhaRascunho(); return false; }
  if (!dados) return false;
  carregandoRascunho = true;
  try {
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) throw new Error('Rascunho inválido.');
    for (const [grupo, tipo] of [['fields','string'],['radios','string'],['checks','boolean']]) {
      const valores = dados[grupo] || {};
      if (typeof valores !== 'object' || Array.isArray(valores) || Object.values(valores).some(v => typeof v !== tipo || (tipo === 'string' && v.length > 20000))) throw new Error('Campos do rascunho inválidos.');
    }
    const registrosValidados = validarHistorico([{ numero: '2000-0001', registros: dados.registrosOS || [] }])[0].registros;
    const canceladosValidados = validarHistorico([{ numero: '2000-0001', registros: dados.registrosCancelados || [] }])[0].registros;
    if (dados.fields?.recebimentosJSON) {
      try { window.F5TECUtils.validarRecebimentos(JSON.parse(dados.fields.recebimentosJSON)); }
      catch { throw new Error('Rascunho de recebimentos inválido.'); }
    }
    if (limparFormulario) { document.getElementById('formOS').reset(); document.querySelectorAll('.foto-preview').forEach(el => el.remove()); }
    rascunhoInvalido = false;
    clonarFotosAoRestaurar = dados.abaRascunho !== abaRascunho;
    if (typeof dados.chaveFotosRascunho === "string" && /^[a-zA-Z0-9-]{1,80}$/.test(dados.chaveFotosRascunho)) chaveFotosRascunho = dados.chaveFotosRascunho;
    Object.entries(dados.fields || {}).forEach(([id, val]) => { const el = document.getElementById(id); if (el && el.closest("#formOS") && el.id !== "senha" && !["file", "checkbox", "radio"].includes(el.type) && typeof val === "string") el.value = val; });
    Object.entries(dados.radios || {}).forEach(([name, val]) => { const el = document.querySelector(`input[name="${CSS.escape(name)}"][value="${CSS.escape(val)}"]`); if (el?.closest("#formOS") && typeof val === "string") el.checked = true; });
    if (!dados.fields?.statusReparo && dados.radios?.statusReparo) document.getElementById("statusReparo").value = dados.radios.statusReparo === "Negada" ? "Reprovado" : dados.radios.statusReparo;
    Object.entries(dados.checks || {}).forEach(([id, val]) => { const el = document.getElementById(id); if (el?.closest("#formOS") && el.type === "checkbox" && typeof val === "boolean") el.checked = val; });
    if (!dados.confirmacaoRecebimentoExplicita && Object.entries(dados.radios || {}).some(([n,v]) => n.startsWith('hw_') && ['OK','Defeito','Não Testado'].includes(v))) campoWorkflow('aparelhoRecebido').checked = true;
    registrosOS = registrosValidados; proximoRegistroId = Math.max(0, ...registrosOS.filter(r => typeof r.id === "number").map(r => r.id)) + 1;
    registrosCancelados = canceladosValidados;
    restaurarSaidaPorEscolha(dados.saidaPorEscolha);
    ultimoServicoAutomatico = typeof dados.ultimoServicoAutomatico === "string" ? dados.ultimoServicoAutomatico : "";
    servicosManuais = typeof dados.servicosManuais === "boolean" ? dados.servicosManuais : Boolean(document.getElementById("servicosRealizados").value.trim());
    atualizarPrioridadesChecklist();
    recuperarChecklistDeAjustesLegados(dados.ajustesChecklist);
    reconstruirAjustesChecklist(); moDispensada = Boolean(dados.moDispensada); sequenciaPadrao = [];
    sequenciaPadrao.forEach(n => { const btn = document.querySelector(`.dot-btn[data-ponto="${CSS.escape(String(n))}"]`); if (btn) btn.classList.add("selected"); });
    osSessaoNumero = typeof dados.osSessaoNumero === "string" ? dados.osSessaoNumero : null; financeiroAprovado = Boolean(dados.financeiroAprovado); preOrcamentoEnviado = Boolean(dados.preOrcamentoEnviado); laudoSaidaEnviado = Boolean(dados.laudoSaidaEnviado); resumoFinalEnviado = Boolean(dados.resumoFinalEnviado); statusOSAtual = (osSessaoNumero && getHistorico().find(os => os.numero === osSessaoNumero)?.status) || dados.statusOSAtual || "Em Diagnóstico"; sincronizarStatusEtapas(statusOSAtual);
    const atual = osSessaoNumero ? getHistorico().find(o => o.numero === osSessaoNumero) : null;
    revisaoOSSessao = typeof dados.revisaoOSSessao === "string" ? dados.revisaoOSSessao : assinaturaRevisaoOS(atual);
    conflitoHistorico = Boolean(dados.conflitoHistorico) || (Boolean(osSessaoNumero) && assinaturaRevisaoOS(atual) !== revisaoOSSessao);
    if (conflitoHistorico) { financeiroAprovado = false; laudoSaidaEnviado = false; mostrarConflitoHistorico(); }
    atualizarCampoAcessorios(); atualizarCamposEntrega(); atualizarCamposEntregaFinal(); renderizarRegistrosOS();
    if (financeiroAprovado) document.getElementById("btnModoCheckout").disabled = false;
    atualizarBloqueioBancada(); atualizarVisibilidadeEnviarLaudo(); atualizarVisibilidadeChecklistFinalizacao(); atualizarAreaComodatoDevolucao(); atualizarVisibilidadeReenvioPreOrcamento();
    const aviso = document.getElementById("avisoRascunho"); if (aviso) { aviso.textContent = `✓ Rascunho recuperado (${new Date(dados.salvoEm).toLocaleString("pt-BR")})`; aviso.classList.remove("hidden"); }
  } catch { avisarFalhaRascunho(); return false; } finally { carregandoRascunho = false; } return true;
}
/* #endregion */

/* #region [BLOCO 16: EDITOR DE PDF, HISTÓRICO, BACKUP, RESET E INIT] - INÍCIO */
function abrirMenuPDF(numero) {
  const os = getHistorico().find(o => o.numero === numero); if (!os) { mostrarAlerta("OS não encontrada.", "Erro"); return; } osEmEdicaoPDF = numero;
  revisaoEdicaoPDF = assinaturaRevisaoOS(os);
  ultimoFocoAntesPDF = document.activeElement;
  document.getElementById("editCliente").value = os.cliente?.nome || ""; document.getElementById("editCpf").value = os.cliente?.cpf || ""; document.getElementById("editTelefone").value = os.cliente?.telefone || ""; document.getElementById("editEndereco").value = os.entrega?.endereco || "";
  document.getElementById("editMarca").value = os.aparelho?.marca || ""; document.getElementById("editModelo").value = os.aparelho?.modelo || ""; document.getElementById("editCor").value = os.aparelho?.cor || ""; document.getElementById("editTipo").value = os.aparelho?.tipo || "";
  document.getElementById("editDefeito").value = os.aparelho?.defeito || ""; document.getElementById("editSolucao").value = os.diagnostico?.solucaoCustom || os.checkout?.servicosRealizados || (os.registros || []).filter(r => r.selecionado !== false && r.categoria === "Serviço").map(r => r.descricao).join(", ") || ""; document.getElementById("editObsPDF").value = os.observacaoPDF || ""; document.getElementById("editFormaPagamento").value = os.pagamento?.forma || "";
  document.getElementById("pdfIncluirCheckin").checked = Boolean(os.checklist?.hw); document.getElementById("pdfIncluirLaudo").checked = Boolean(os.diagnostico); document.getElementById("pdfIncluirCheckout").checked = Boolean(os.checklist?.out); document.getElementById("pdfIncluirFotosCheckin").checked = true; document.getElementById("pdfIncluirFotosCheckout").checked = true;
  document.querySelectorAll('input[name="formatoPDF"]').forEach(r => { r.checked = r.value === (os.checkout?.preferenciaPDF === "58mm" ? "58mm" : "a4"); }); document.getElementById("dialogoEditarPDF").showModal();
}
function fecharEditorPDF() {
  osEmEdicaoPDF = null; revisaoEdicaoPDF = null;
  document.getElementById("dialogoEditarPDF").close();
  if (ultimoFocoAntesPDF?.focus && document.contains(ultimoFocoAntesPDF)) { try { ultimoFocoAntesPDF.focus(); } catch {} }
  ultimoFocoAntesPDF = null;
}
async function aplicarEdicaoPDF() {
  if (!osEmEdicaoPDF) return;
  const numero = osEmEdicaoPDF, revisao = revisaoEdicaoPDF;
  const valor = id => document.getElementById(id).value.trim();
  // Pagamento é somente consulta neste editor. Alterações financeiras passam
  // exclusivamente pela aba 3, que recalcula valores e invalida a aprovação.
  const edicao = {
    cliente: { nome: valor('editCliente'), cpf: valor('editCpf'), telefone: valor('editTelefone') },
    entrega: { endereco: valor('editEndereco') },
    aparelho: { marca: valor('editMarca'), modelo: valor('editModelo'), cor: valor('editCor'), tipo: valor('editTipo'), defeito: valor('editDefeito') },
    solucao: valor('editSolucao'), observacao: valor('editObsPDF'), forma: valor('editFormaPagamento')
  };
  const formato = document.querySelector('input[name="formatoPDF"]:checked')?.value || 'a4';
  const os = await comTravaHistorico(() => {
    if (osEmEdicaoPDF !== numero || revisaoEdicaoPDF !== revisao) throw new Error('O editor de PDF mudou. Reabra o documento antes de salvar.');
    const h = getHistorico(), idx = h.findIndex(o => o.numero === numero);
    if (idx < 0 || assinaturaRevisaoOS(h[idx]) !== revisao) throw new Error('Esta OS foi alterada ou excluída enquanto o editor de PDF estava aberto. Feche e reabra o editor antes de salvar.');
    const atual = h[idx];
    if (edicao.forma !== (atual.pagamento?.forma || '')) throw new Error('Altere a forma de pagamento na aba 3 e aprove novamente os valores antes de gerar o PDF.');
    atual.cliente = { ...atual.cliente, ...edicao.cliente };
    atual.entrega = { ...atual.entrega, ...edicao.entrega };
    atual.aparelho = { ...atual.aparelho, ...edicao.aparelho };
    if (edicao.solucao) atual.diagnostico = { ...atual.diagnostico, solucaoCustom: edicao.solucao };
    if (edicao.observacao) atual.observacaoPDF = edicao.observacao; else delete atual.observacaoPDF;
    atual.atualizadoEm = new Date().toISOString();
    setHistorico(h);
    // Não deixar o formulário aberto da mesma OS sobrescrever as correções
    // cadastrais no próximo salvamento. Não limpa anexos nem dispara mudanças financeiras.
    if (osSessaoNumero === numero) {
      const campos = { cliente: edicao.cliente.nome, cpf: edicao.cliente.cpf, telefone: edicao.cliente.telefone, enderecoEntrega: edicao.entrega.endereco, marca: edicao.aparelho.marca, modelo: edicao.aparelho.modelo, cor: edicao.aparelho.cor, tipo: edicao.aparelho.tipo, defeito: edicao.aparelho.defeito };
      for (const [id, texto] of Object.entries(campos)) document.getElementById(id).value = texto;
    }
    return atual;
  });
  fecharEditorPDF();
  if (formato === '58mm') await gerarPDFTermico(numero, 58, os); else await gerarPDFA4(numero, os);
  renderizarHistorico();
}
function executarAcao(acao) {
  const falha = e => modoAtual === "checkout"
    ? notificarCheckout(e.message || "Não foi possível concluir a ação.")
    : mostrarAlerta(e.message || "Não foi possível concluir a ação.", "Erro");
  try { return Promise.resolve(acao()).catch(falha); }
  catch (e) { return Promise.resolve(falha(e)); }
}
function alterarStatusOS(numero, novoStatus) {
  if (!STATUS_OS.some(s => s.key === novoStatus)) throw new Error("Status inválido."); const h = getHistorico(), idx = h.findIndex(o => o.numero === numero); if (idx < 0) return; validarTransicaoOS(h[idx], novoStatus); h[idx].status = novoStatus; h[idx].atualizadoEm = new Date().toISOString(); if (osSessaoNumero === numero) { statusOSAtual = novoStatus; sincronizarStatusEtapas(novoStatus); } setHistorico(h); renderizarHistorico(); }
async function excluirOS(numero) { const os = getHistorico().find(o => o.numero === numero); if (os?.comodato?.disponivel && !comodatoLiberado(os)) throw new Error("Conclua o recolhimento e a ocorrência do comodato antes de excluir esta OS."); const ok = await confirmarAcao(`Excluir a OS ${numero}? Esta ação não pode ser desfeita.`, "Excluir OS", "Excluir", "Cancelar"); if (!ok) return; const h = getHistorico().filter(o => o.numero !== numero); setHistorico(h); if (osSessaoNumero === numero) osSessaoNumero = null; renderizarHistorico(); }
async function limparHistorico() {
  const ok = await confirmarAcao("Excluir TODAS as ordens, o rascunho e os dados do atendimento neste navegador? Backups baixados e mensagens enviadas não serão apagados. Exporte um backup se necessário.", "Limpar dados locais", "Apagar tudo", "Cancelar");
  if (!ok) return;
  // Interrompe salvamentos agendados para não recriar dados pessoais após apagar.
  clearTimeout(salvandoRascunhoId); clearTimeout(ocultarAvisoRascunhoId);
  try {
    preservarSequenciasOS(lerCacheHistorico().parsed);
    geracaoRascunho = novaChaveFotosRascunho();
    localStorage.setItem(CHAVE_GERACAO_RASCUNHO, geracaoRascunho);
    for (const { chave } of outrosRascunhos()) localStorage.removeItem(chave);
    localStorage.removeItem(chaveRascunhoDaAba());
    localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(CFG.rascunhoKey);
  }
  catch { throw new Error("Não foi possível apagar os dados locais. Verifique as permissões do navegador."); }
  erroHistoricoAvisado = false;
  cacheLinksFotos.clear();
  reiniciarFormulario();
  try { await window.F5TECFotosRascunho?.excluir(); }
  catch { avisarFotosRascunho("Histórico apagado, mas não foi possível apagar todas as fotos locais. Remova os dados do site no navegador.", true); }
  renderizarHistorico();
  await mostrarAlerta("Histórico, rascunho e atendimento removidos deste navegador. Cópias externas devem ser excluídas separadamente.", "Dados locais apagados");
}
function carregarOSNoFormulario(numero) {
  document.getElementById("retornoEnvioTermos").classList.add("hidden");
  document.getElementById("resumoEncerramentoPDF").classList.add("hidden");
  const os = getHistorico().find(o => o.numero === numero); if (!os) { mostrarAlerta("OS não encontrada.", "Erro"); return; }
  clearTimeout(salvandoRascunhoId); clearTimeout(debounceEnvioId);
  conflitoHistorico = false;
  descartarFotosRascunho();
  document.getElementById("formOS").reset();
  restaurarWorkflow(os.workflow);
  // OS anterior a esta regra: evidência física existente não deve ficar retroativamente bloqueada.
  if (!os.workflow?.confirmacaoRecebimentoExplicita && (Object.values(os.checklist?.hw || {}).some(v => ['OK','Defeito','Não Testado'].includes(v)) || fotosEntradaIds.some(id => fotoDaOS(os, 'checkin', id)))) campoWorkflow('aparelhoRecebido').checked = true;
  // Histórico antigo: preservar a decisão de taxa já gravada, inclusive isenção.
  if (!os.workflow) campoWorkflow("decisaoTaxaDiagnostico").value = os.registros?.some(r => r.id === "taxa_Taxa de Diagnóstico") ? "cobrar" : "isentar";
  sequenciaPadrao = []; document.querySelectorAll(".dot-btn").forEach(b => { b.classList.remove("selected"); b.setAttribute("aria-pressed", "false"); });
  document.querySelectorAll(".foto-preview").forEach(p => p.remove());
  document.getElementById("comodatoObsDevolucao").value = "";
  registrosCancelados = (os.preOrcamento?.registrosCancelados || []).map(r => ({ ...r }));
  restaurarSaidaPorEscolha(os.checkout?.saidaPorEscolha);
  osSessaoNumero = numero;
  revisaoOSSessao = assinaturaRevisaoOS(os);
  statusOSAtual = os.status || "Em Diagnóstico"; sincronizarStatusEtapas(statusOSAtual);
  const comodatoSolicitado = os.comodato?.solicitado ?? (os.comodato?.disponibilidade === "Sim" || os.comodato?.disponivel === true);
  const radioComodato = document.querySelector(`input[name="comodato"][value="${comodatoSolicitado ? "Sim (Sujeito a disponibilidade)" : "Não"}"]`);
  if (radioComodato) radioComodato.checked = true;
  const disponibilidade = os.comodato?.disponibilidade || (comodatoSolicitado ? (os.comodato?.disponivel ? "Sim" : "Não") : "");
  if (disponibilidade === "Sim" || disponibilidade === "Não") {
    const radioDisponibilidade = document.querySelector(`input[name="disponibilidadeComodato"][value="${disponibilidade}"]`);
    if (radioDisponibilidade) radioDisponibilidade.checked = true;
  }
  document.getElementById("cliente").value = os.cliente?.nome || ""; document.getElementById("cpf").value = os.cliente?.cpf || ""; document.getElementById("telefone").value = os.cliente?.telefone || ""; document.getElementById("telefoneAdicional").value = os.cliente?.telefoneAdicional || ""; document.getElementById("marca").value = os.aparelho?.marca || ""; document.getElementById("modelo").value = os.aparelho?.modelo || ""; document.getElementById("cor").value = os.aparelho?.cor || ""; document.getElementById("tipo").value = os.aparelho?.tipo || ""; document.getElementById("senha").value = os.aparelho?.senha || ""; document.getElementById("defeito").value = os.aparelho?.defeito || ""; document.getElementById("observacao").value = os.aparelho?.observacao || ""; document.getElementById("possuiAcessorios").value = os.aparelho?.possuiAcessorios || "";
  atualizarCampoAcessorios(); document.getElementById("acessorios").value = os.aparelho?.acessorios || ""; document.getElementById("servicoEntrega").value = os.entrega?.servico || ""; atualizarCamposEntrega(); document.getElementById("enderecoEntrega").value = os.entrega?.endereco || ""; document.getElementById("pontoReferencia").value = os.entrega?.referencia || ""; document.getElementById("dataHoraRetirada").value = os.entrega?.dataHora || ""; document.getElementById("dataHoraColetaTecnico").value = os.entrega?.dataHoraColetaTecnico || "";
  document.getElementById("origemDataColeta").value = os.entrega?.origemNovaData || "Assistência";
  atualizarDiaSemanaRetirada(); atualizarDiaSemanaColeta(); atualizarResumoAgendamento(); document.getElementById("aceiteTermos").checked = Boolean(os.termosAceitos); document.getElementById("tipoEntregaFinal").value = os.checkout?.tipoEntregaFinal || ""; document.getElementById("enderecoEntregaFinal").value = os.checkout?.enderecoEntregaFinal || ""; document.getElementById("dataHoraAgendamento").value = os.checkout?.dataHoraAgendamento || ""; atualizarDiaSemanaAgendamento(); document.getElementById("chkAparelhoTestado").checked = Boolean(os.checkout?.aparelhoTestado); document.getElementById("chkPagamentoRecebido").checked = Boolean(os.checkout?.pagamentoRecebido); atualizarCamposEntregaFinal();
  document.getElementById("chkComodatoRecolhido").checked = Boolean(os.comodato?.recolhido);
  const estadoComodato = os.comodato?.devolucao?.estado || "";
  const estadoComodatoNormalizado = estadoComodato === "Não Teste" ? "Não Testado" : estadoComodato;
  const radioEstadoComodato = document.querySelector(`input[name="comodatoEstadoDevolucao"][value="${CSS.escape(estadoComodatoNormalizado)}"]`);
  if (radioEstadoComodato) radioEstadoComodato.checked = true;
  else if (estadoComodato && estadoComodato !== "Não informado" && !os.comodato?.devolucao?.observacao) document.getElementById("comodatoObsDevolucao").value = estadoComodato;
  if (document.getElementById("comodatoObsDevolucao")) document.getElementById("comodatoObsDevolucao").value = os.comodato?.devolucao?.observacao || document.getElementById("comodatoObsDevolucao").value;
  if (os.triagem) itensTriagem.forEach(i => { const v = os.triagem[i.id]; if (!v || v === "Não informado") return; const inp = document.querySelector(`input[name="${i.id}"][value="${CSS.escape(v)}"]`); if (inp) inp.checked = true; });
  if (os.checklist?.hw) Object.entries(os.checklist.hw).forEach(([name, val]) => { if (!val || val === "Não informado") return; const inp = document.querySelector(`input[name="${CSS.escape(name)}"][value="${CSS.escape(val)}"]`); if (inp) inp.checked = true; });
  if (os.checklist?.out) Object.entries(os.checklist.out).forEach(([name, val]) => { if (!val || val === "Não informado") return; const inp = document.querySelector(`input[name="${CSS.escape(name)}"][value="${CSS.escape(val)}"]`); if (inp) inp.checked = true; });
  if (os.diagnostico?.statusReparo) {
    const statusReparo = os.diagnostico.statusReparo === "Negada" ? "Reprovado" : os.diagnostico.statusReparo;
    document.getElementById("statusReparo").value = statusReparo;
  }
  if (os.entrega?.agendamentoConfirmado && os.entrega.agendamentoConfirmado !== "Não informado") { const inp = document.querySelector(`input[name="confirmacaoAgendamento"][value="${CSS.escape(os.entrega.agendamentoConfirmado)}"]`); if (inp) inp.checked = true; }
  if (os.entrega?.clienteConfirmouAgendamento && os.entrega.clienteConfirmouAgendamento !== "Não informado") { const inp = document.querySelector(`input[name="clienteConfirmouAgendamento"][value="${CSS.escape(os.entrega.clienteConfirmouAgendamento)}"]`); if (inp) inp.checked = true; }
  document.getElementById("comodatoMarca").value = os.comodato?.marca || ""; document.getElementById("comodatoModelo").value = os.comodato?.modelo || ""; document.getElementById("comodatoCor").value = os.comodato?.cor || ""; document.getElementById("comodatoObservacao").value = os.comodato?.observacao || ""; document.getElementById("preOrcamentoObs").value = os.preOrcamento?.observacao || ""; document.getElementById("servicosRealizados").value = os.checkout?.servicosRealizados || "";
  registrosOS = Array.isArray(os.registros) ? os.registros.map(r => ({ ...r })) : [];
  const taxaDeslocamentoSalva = registrosOS.find(r => r.id === "taxa_Taxa de Deslocamento");
  document.getElementById("chkTaxaDiagnostico").checked = registrosOS.some(r => r.id === "taxa_Taxa de Diagnóstico");
  document.getElementById("chkTaxaDeslocamento").checked = Boolean(taxaDeslocamentoSalva);
  if (taxaDeslocamentoSalva) {
    if (!os.workflow?.localidadeDeslocamento) campoWorkflow("localidadeDeslocamento").value = /Arroio do Sal/.test(taxaDeslocamentoSalva.descricao) ? "local" : "km";
    const distanciaNaDescricao = /\(([\d.,]+) km/.exec(taxaDeslocamentoSalva.descricao);
    const distancia = distanciaNaDescricao ? parseNumeroDecimal(distanciaNaDescricao[1]) : taxaDeslocamentoSalva.valor / (2 * CFG.valorKm);
    document.getElementById("inputDistancia").value = String(distancia);
  }
  document.getElementById("campoDistanciaDeslocamento").classList.toggle("hidden", !taxaDeslocamentoSalva);
  document.getElementById("inputDistancia").required = Boolean(taxaDeslocamentoSalva);
 proximoRegistroId = Math.max(0, ...registrosOS.filter(r => typeof r.id === "number").map(r => r.id)) + 1; reconstruirAjustesChecklist();
  if (os.pagamento?.forma) {
    document.getElementById("formaPagamento").value = os.pagamento.forma;
    if (os.pagamento.parcelas) document.getElementById("parcelasCartao").value = String(os.pagamento.parcelas);
    if (os.pagamento.taxa != null && os.pagamento.taxa !== "") document.getElementById("taxaCartao").value = String(os.pagamento.taxa).replace(".",",");
    document.getElementById("precisaTroco").value = os.pagamento.precisaTroco ? "Sim" : "Não";
    document.getElementById("valorTroco").value = os.pagamento.valorTroco || "";
    toggleTroco();
  }
  for (const id of ['confirmacaoAparelhoTestado', 'confirmacaoComodatoRecolhido']) document.getElementById(id).value = ['Sim', 'Não'].includes(os.checkout?.[id]) ? os.checkout[id] : '';
  document.getElementById("clienteAnalisouDiagnostico").checked = Boolean(os.preOrcamento?.escolhasCliente?.analisouDiagnostico);
  document.getElementById("escolhasClienteObs").value = os.preOrcamento?.escolhasCliente?.observacao || "";
  ["situacaoAcessorios", "observacaoAcessorios"].forEach(id => document.getElementById(id).value = os.aparelho?.[id] || "");
  ["situacaoAcessoriosSaida", "observacaoAcessoriosSaida"].forEach(id => document.getElementById(id).value = os.checkout?.[id] || "");
  document.getElementById("origemAgendamentoEntrega").value = os.checkout?.origemAgendamentoEntrega || "Assistência";
  document.getElementById("respostaAgendamentoEntrega").value = os.checkout?.respostaAgendamentoEntrega || "Aguardando";
  restaurarPrioridadesChecklist(os.preOrcamento?.prioridades);
  ultimoServicoAutomatico = os.checkout?.servicosAutomaticos ? document.getElementById("servicosRealizados").value : "";
  servicosManuais = !os.checkout?.servicosAutomaticos && Boolean(document.getElementById("servicosRealizados").value.trim());
  preOrcamentoEnviado = Boolean(os.preOrcamento?.enviado); laudoSaidaEnviado = Boolean(os.checkout?.laudoSaidaEnviado); resumoFinalEnviado = Boolean(os.checkout?.resumoFinalEnviado);
  financeiroAprovado = os.checkout?.financeiroAprovado ?? (["Em Manutenção", "Agendamento de Entrega", "Concluído"].includes(os.status) || laudoSaidaEnviado);
  document.getElementById("btnModoCheckout").disabled = !financeiroAprovado;
  renderizarRegistrosOS();
  atualizarCamposPagamento(); atualizarStatusReparo(); atualizarCamposComodato(); atualizarBloqueioBancada(); atualizarVisibilidadeEnviarLaudo(); atualizarVisibilidadeChecklistFinalizacao(); atualizarAreaComodatoDevolucao(); atualizarVisibilidadeReenvioPreOrcamento();
  document.dispatchEvent(new Event("darktech:reiniciar"));
  alternarModo("tecnico", true); salvarRascunho(); setTimeout(() => window.scrollTo({ top: 0, behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }), 100);
}
function baixarJSON(obj, nome) { baixarTextoJSON(JSON.stringify(obj, null, 2), nome); }
function baixarTextoJSON(texto, nome) { const blob = new Blob([texto], { type: "application/json" }); const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = nome; document.body.appendChild(a); a.click(); document.body.removeChild(a); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function exportarBackup() { const dados = getHistorico(); if (!dados.length) { mostrarAlerta("Nada para exportar.", "Backup"); return; } baixarJSON(dados, `f5tec_backup_${new Date().toISOString().slice(0,10)}.json`); }
async function importarBackup(file) {
  if (!file) return;
  try {
    if (file.size > LIMITE_BACKUP_BYTES) throw new Error("O backup excede o limite de 50 MiB.");
    let entrada;
    try { entrada = JSON.parse(await file.text()); }
    catch { throw new Error('O backup não contém JSON válido ou não pôde ser lido. Nenhum dado foi importado.'); }
    const registrosValidos = validarHistorico(entrada);
    const ok = await confirmarAcao(`Importar ${registrosValidos.length} OS? Os registros atuais serão substituídos (o backup atual será baixado antes; arquivos antigos podem conter senhas).`, "Importar Backup", "Importar", "Cancelar"); if (!ok) return;
    const atualRaw = localStorage.getItem(STORAGE_KEY);
    if (atualRaw) {
      // Preserva o arquivo original mesmo se estiver corrompido, antes de substituir.
      let atuais;
      try { atuais = validarHistorico(JSON.parse(atualRaw)); } catch { atuais = null; }
      if (atuais) baixarJSON(atuais, `f5tec_backup_pre_import_${Date.now()}.json`);
      else baixarTextoJSON(atualRaw, `f5tec_recuperacao_original_${Date.now()}.json`);
    }
    setHistorico(registrosValidos, true);
    reiniciarFormulario(); alternarModo("historico", true);
    renderizarHistorico(); await mostrarAlerta(`${registrosValidos.length} OS importadas com sucesso.`, "Sucesso");
  } catch (e) { await mostrarAlerta("Erro ao importar: " + e.message, "Erro"); }
}
async function resetarAtendimento() {
  if (modoAtual !== "cliente" || enviando) return;
  const ok = await confirmarAcao("Reiniciar todos os dados do atendimento atual?", "Novo Atendimento", "Sim, reiniciar", "Cancelar"); if (!ok) return;
  reiniciarFormulario();
}
function reiniciarFormulario() {
  clearTimeout(salvandoRascunhoId); clearTimeout(ocultarAvisoRascunhoId); clearTimeout(debounceEnvioId);
  conflitoHistorico = false; revisaoOSSessao = null; rascunhoInvalido = false;
  descartarFotosRascunho();
  document.getElementById("formOS").reset(); restaurarWorkflow(); registrosOS = []; proximoRegistroId = 1; Object.keys(ajustesChecklist).forEach(k => delete ajustesChecklist[k]); moDispensada = false; sequenciaPadrao = [];
  document.querySelectorAll(".dot-btn").forEach(b => { b.classList.remove("selected"); b.setAttribute("aria-pressed", "false"); }); document.querySelectorAll(".foto-preview").forEach(p => p.remove());
  const enderecoFinal = document.getElementById("enderecoEntregaFinal"); if (enderecoFinal) enderecoFinal.disabled = false;
  const blocoBancada = document.getElementById("blocoBancada"); if (blocoBancada) blocoBancada.inert = false;
  document.getElementById("btnModoCheckout").disabled = true;
  document.getElementById("retornoEnvioTermos").classList.add("hidden");
  document.getElementById("retornoEnvioCheckout").classList.add("hidden"); document.getElementById("linkWhatsAppCheckout").classList.add("hidden");
  ultimoServicoAutomatico = ""; servicosManuais = false; atualizarPrioridadesChecklist();
  document.getElementById("resumoEncerramentoPDF").classList.add("hidden");
  saidaPorEscolha.clear();
  registrosCancelados = []; osSessaoNumero = null; financeiroAprovado = false; preOrcamentoEnviado = false; laudoSaidaEnviado = false; resumoFinalEnviado = false; referenciaLinkPendente = null; statusOSAtual = "Pré-Check-in Recebido"; validacaoIniciada = false; abasProtegidasDesbloqueadas = false; enviando = false; sincronizarStatusEtapas(statusOSAtual);
  try { removerRascunhoDaAba(); } catch {} const aviso = document.getElementById("avisoRascunho"); if (aviso) aviso.classList.add("hidden");
  atualizarCampoAcessorios(); atualizarCamposEntrega(); atualizarCamposEntregaFinal(); atualizarCamposPagamento(); renderizarRegistrosOS(); atualizarBloqueioBancada(); atualizarVisibilidadeEnviarLaudo(); atualizarVisibilidadeChecklistFinalizacao(); atualizarAreaComodatoDevolucao(); atualizarVisibilidadeReenvioPreOrcamento();
  alternarModo("cliente", true); document.dispatchEvent(new Event("darktech:reiniciar")); atualizarEstadoEnvio(); window.scrollTo({ top: 0, behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
(async function init() {
  try {
    const ano = document.getElementById("anoAtual"); if (ano) ano.textContent = String(new Date().getFullYear());
    const versao = document.getElementById("versaoSistema"); if (versao) versao.textContent = CFG.versao || "—";
    const linkPriv = document.getElementById("linkPoliticaPrivacidade"); if (linkPriv && CFG.politicaPrivacidade) { linkPriv.href = CFG.politicaPrivacidade; linkPriv.hidden = false; }
    const preparandoRascunho = prepararRascunhoDaAba();
    if (preparandoRascunho) await preparandoRascunho;
    configurarPreviewsFotos(); atualizarMinimoDataCalendario(); popularParcelas(); configurarStatusWorkflow();
    window.F5TECBoot?.checkpoint(2);
    if (new URLSearchParams(window.location.search).has("d") || new URLSearchParams(window.location.hash.slice(1)).has("d")) carregarDadosDaURL();
    else if (carregarRascunho()) { await restaurarFotosRascunho(); setTimeout(() => { const aviso = document.getElementById("avisoRascunho"); if (aviso) setTimeout(() => aviso.classList.add("hidden"), 4000); }, 100); }
    window.F5TECBoot?.checkpoint(3);
    atualizarBloqueioBancada(); atualizarEstadoEnvio(); atualizarVisibilidadeEnviarLaudo(); atualizarVisibilidadeChecklistFinalizacao(); atualizarAreaComodatoDevolucao(); atualizarVisibilidadeReenvioPreOrcamento();
    document.getElementById("btnNovoAtendimento")?.classList.toggle("hidden", modoAtual !== "cliente");
    window.addEventListener("beforeunload", e => { if (osSessaoNumero || registrosOS.length) { e.preventDefault(); e.returnValue = ""; } });
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") salvarRascunho(); }); window.addEventListener("pagehide", salvarRascunho);
    window.F5TECBoot?.ready();
  } catch (e) {
    window.F5TECBoot?.fail();
    console.error("Erro na inicialização. Código: INICIALIZACAO_FALHOU.");
    const errEl = document.createElement("p");
    errEl.setAttribute("role", "alert");
    errEl.style.cssText = "padding:16px;background:#450a0a;color:#fca5a5;text-align:center;font-family:sans-serif;";
    errEl.textContent = "Erro ao inicializar o sistema. Recarregue a página.";
    document.body.prepend(errEl);
  }
})();
/* #endregion */