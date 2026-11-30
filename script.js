/* ===== INÍCIO: script.js — Parte 1/2 ===== */
// ================= GUARD DE CARREGAMENTO =================
if (!window.F5TEC_CONFIG || !window.F5TECUtils) {
  document.body.innerHTML = '<p style="padding:24px;color:#fca5a5;font-family:sans-serif;">Erro de carregamento: config.js ou utils.js não foram encontrados. Recarregue a página.</p>';
  throw new Error("Config/utils não carregados");
}

// ================= ESTADO E CONSTANTES =================
const CFG = window.F5TEC_CONFIG;
const {
  escapeHTML: esc, sha256, validarCPF, mascaraCPF, mascaraTelefone,
  normalizarTexto, calcularPagamento, proximoNumeroOS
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
  return tpl.content.textContent.split("\n").map(l => l.trim()).filter(Boolean).join("\n");
};
function obterTermosCompletos() {
  const box = document.querySelector(".terms-box");
  if (!box) return "";
  return box.innerText.trim();
}
function primeiroNomeCliente() {
  const nomeCompleto = document.getElementById("cliente").value.trim();
  return nomeCompleto.split(/\s+/)[0] || "cliente";
}
function modeloAparelho() {
  const m = document.getElementById("marca").value.trim();
  const mo = document.getElementById("modelo").value.trim();
  return `${m} ${mo}`.trim() || "aparelho";
}

let modoAtual = "cliente", abasProtegidasDesbloqueadas = false, modoProtegidoPendente = null;
let ultimoFocoAntesDialog = null, sequenciaPadrao = [], validacaoIniciada = false;
let financeiroAprovado = false, osSessaoNumero = null, filtroHistoricoAtual = "Todos";
let preOrcamentoEnviado = false;
let laudoSaidaEnviado = false;
let osEmEdicaoPDF = null, debounceEnvioId = null, registrosOS = [], proximoRegistroId = 1;
const ajustesChecklist = {};
let moDispensada = false;
let enviando = false;
let consentimentoFotosPublicas = false, salvandoRascunhoId = null, carregandoRascunho = false, debounceBuscaId = null;

// NOVO: backup dos itens do pré-orçamento quando o técnico marca "Reprovado"
let backupRegistrosReprovado = null;

const TAXAS_PARCELAMENTO = CFG.taxasParcelamento;
const itensTriagem = [
  { id:"caiu", label:"Caiu?", opcoes:["Sim","Não","Não sei"] },
  { id:"molhou", label:"Molhou?", opcoes:["Sim","Não","Não sei"] },
  { id:"liga", label:"Liga?", opcoes:["Sim","Não","Reiniciando"] },
  { id:"travado", label:"Travado?", opcoes:["Sim","Não"] },
  { id:"carrega", label:"Carrega?", opcoes:["Sim","Não"] },
  { id:"assistencia", label:"Já foi à assistência?", opcoes:["Sim","Não"] },
  { id:"backup", label:"Backup dos dados?", opcoes:["Sim","Não"] },
  { id:"comodato", label:"Precisa de Aparelho Reserva?", opcoes:["Sim (Sujeito a disponibilidade)","Não"] }
];
const itensHardware = ["Aro","Tampa","Lentes da câmera","Tela","Bateria","Carregamento","Auricular","Campainha Viva-voz","Microfone 1","Microfone 2","Conector Fone","Connector USB","Câmera frontal","Câmera traseira","Flash","Wifi Bluetooth GPS","Rede móvel","Chip e cartão de memória","Botão +","Botão -","Botão Power","Botão Biometria","Botão Assistente","Vibracall","Aproximação"];
const fotosEntradaIds = ["fotoEntrada1","fotoEntrada2","fotoEntrada3","fotoEntrada4","fotoEntrada5","fotoEntrada6"];
const fotosSaidaIds = ["fotoSaida1","fotoSaida2","fotoSaida3","fotoSaida4","fotoSaida5","fotoSaida6","fotoSaida7"];
const CALENDARIOS = {
  retirada:    { titulo:"Selecionar data e horário de coleta do aparelho",   input:"dataHoraRetirada",       botao:"abrirCalendarioRetirada",       valor:"valorDataHoraRetirada",       confirmacao:"confirmacaoDataHoraRetirada" },
  coleta:      { titulo:"Selecionar nova data e horário de coleta",          input:"dataHoraColetaTecnico",  botao:"abrirCalendarioColetaTecnico",  valor:"valorDataHoraColetaTecnico",  confirmacao:"confirmacaoDataHoraColetaTecnico" },
  agendamento: { titulo:"Selecionar data e horário de entrega/retirada",     input:"dataHoraAgendamento",    botao:"abrirCalendarioAgendamento",    valor:"valorDataHoraAgendamento",    confirmacao:"confirmacaoDataHoraAgendamento" }
};
let calendarioAtual = "retirada";
let mesExibidoCalendario = new Date(), dataRascunhoCalendario = "";
const cfgCalendario = chave => CALENDARIOS[chave] || CALENDARIOS.retirada;

// ================= HELPERS =================
const fmtMoeda = v => Number(v || 0).toLocaleString("pt-BR", { style:"currency", currency:"BRL" });
const fmtPct = v => Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits:2 });
const fmtData = iso => { try { return new Date(iso).toLocaleString("pt-BR"); } catch { return iso || ""; } };
const totalCat = cat => registrosOS.filter(r => r.categoria === cat).reduce((t,r) => t + (r.quantidade * r.valor), 0);
const radioValor = n => { const el = document.querySelector(`input[name="${n}"]:checked`); return el ? el.value : "Não informado"; };

// NOVO: helpers do modo Reprovação
function ehOrcamentoReprovado() { return radioValor("statusReparo") === "Reprovado"; }
function ehTaxa(r) {
  return r.id === "taxa_Taxa de Deslocamento" || r.id === "taxa_Taxa de Diagnóstico";
}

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
  if (!horario || !/^\d{2}:\d{2}$/.test(horario)) return true;
  const h = Number(horario.slice(0, 2));
  return h >= HORARIO_MIN && h < HORARIO_MAX;
}

function mostrarOpcoesDialogo(mensagem, titulo, opcoes) {
  return new Promise(resolve => {
    const dlg = document.getElementById("dialogoModal");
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
    const h = () => { dlg.removeEventListener("close", h); resolve(dlg.returnValue); };
    dlg.addEventListener("close", h); dlg.showModal();
  });
}
const mostrarAlerta = (msg, titulo) => mostrarOpcoesDialogo(msg, titulo || "Aviso", [{ valor:"ok", label:"OK", primario:true }]);
async function confirmarAcao(msg, titulo, ok, cancel) {
  const r = await mostrarOpcoesDialogo(msg, titulo || "Confirmar", [{ valor:"cancel", label:cancel||"Cancelar" }, { valor:"ok", label:ok||"Confirmar", primario:true }]);
  return r === "ok";
}

// ================= WHATSAPP DO CLIENTE =================
function getWhatsappCliente() {
  const raw = document.getElementById("telefone")?.value || "";
  let d = raw.replace(/\D/g, "");
  if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
  if (d.length === 10 || d.length === 11) return "55" + d;
  return null;
}

// ================= LÓGICA DE NEGÓCIO =================
function atualizarCamposComodato() {
  const simCliente = radioValor("comodato").startsWith("Sim");
  const temDisp = radioValor("disponibilidadeComodato") === "Sim";
  document.getElementById("areaComodato").classList.toggle("hidden", !simCliente || modoAtual !== "tecnico");
  document.getElementById("avisoComodatoCliente").classList.toggle("hidden", !simCliente || modoAtual === "tecnico");
  if (simCliente && modoAtual === "tecnico") {
    document.getElementById("camposComodato").classList.toggle("hidden", !temDisp);
    ["comodatoMarca","comodatoModelo","comodatoCor","comodatoObservacao","comodatoFotoFrente","comodatoFotoVerso","comodatoFotoIMEI"].forEach(id => { const el = document.getElementById(id); if (el) el.required = temDisp; });
  }
  const linha = document.getElementById("linhaChkComodato");
  const chk = document.getElementById("chkComodatoRecolhido");
  if (linha) {
    const deveMostrar = simCliente && temDisp;
    linha.classList.toggle("hidden", !deveMostrar);
    if (chk) chk.required = deveMostrar;
  }
}

function atualizarAreaComodatoDevolucao() {
  const area = document.getElementById("areaComodatoDevolucao");
  if (!area) return;
  const solicitado = radioValor("comodato").startsWith("Sim");
  const disponivel = radioValor("disponibilidadeComodato") === "Sim";
  const mostrar = solicitado && disponivel && modoAtual === "checkout";
  area.classList.toggle("hidden", !mostrar);
  if (!mostrar) return;
  const info = document.getElementById("infoComodatoDevolucao");
  const marca = document.getElementById("comodatoMarca").value.trim() || "—";
  const modelo = document.getElementById("comodatoModelo").value.trim() || "—";
  const cor = document.getElementById("comodatoCor").value.trim();
  const obs = document.getElementById("comodatoObservacao").value.trim();
  info.innerHTML = `
    <div><strong>Aparelho emprestado:</strong> ${esc(marca)} ${esc(modelo)}${cor ? ` (${esc(cor)})` : ""}</div>
    <div><strong>Estado na entrega do comodato:</strong> ${esc(obs || "—")}</div>
  `;
  ["comodatoEstadoDevolucao","comodatoObsDevolucao","comodatoDevFrente","comodatoDevVerso","comodatoDevIMEI"].forEach(id => {
    const el = document.getElementById(id); if (el) el.required = mostrar;
  });
}

function atualizarStatusReparo() {
  const btnAjustar = Array.from(document.querySelectorAll("button")).find(b => b.textContent.includes("Ajustar valores na aba 3"));
  if (btnAjustar) btnAjustar.classList.toggle("hidden", !preOrcamentoEnviado);
  if (modoAtual !== "tecnico") return;
  const s = radioValor("statusReparo");
  document.getElementById("btnModoOS").disabled = (s !== "Aprovado" && s !== "Reprovado") || !preOrcamentoEnviado;
  const blocoTaxas = document.getElementById("blocoTaxasReprovado");
  if (s === "Reprovado") {
    document.getElementById("avisoReprovado").classList.remove("hidden");
    blocoTaxas.classList.remove("hidden");
    aplicarModoReprovado();
  } else {
    document.getElementById("avisoReprovado").classList.add("hidden");
    blocoTaxas.classList.add("hidden");
    removerModoReprovado();
  }
  atualizarEstadoEnvio();
}

// NOVO: aplica o modo Reprovação (remove itens do pré-orçamento, adiciona taxas automáticas)
function aplicarModoReprovado() {
  const aviso = document.getElementById("avisoReprovadoModo");
  if (aviso) aviso.classList.remove("hidden");

  // Backup dos itens do pré-orçamento (só uma vez, para preservar edições do técnico)
  if (!backupRegistrosReprovado) {
    backupRegistrosReprovado = registrosOS.filter(r => !ehTaxa(r)).map(r => ({ ...r }));
  }

  // Remove os itens do pré-orçamento (mantém apenas as taxas)
  registrosOS = registrosOS.filter(r => ehTaxa(r));

  // Adiciona Taxa de Diagnóstico se ainda não existir
  if (!registrosOS.some(r => r.id === "taxa_Taxa de Diagnóstico")) {
    registrosOS.push({ id: "taxa_Taxa de Diagnóstico", categoria: "Serviço", descricao: "Taxa de Diagnóstico", quantidade: 1, valor: CFG.taxaDiagnostico });
  }
  document.getElementById("chkTaxaDiagnostico").checked = true;

  // Adiciona Taxa de Deslocamento (padrão Arroio do Sal = R$ 30)
  document.getElementById("chkTaxaDeslocamento").checked = true;
  document.getElementById("chkForaArroioDoSal").checked = false;
  document.getElementById("campoDistanciaDeslocamento").classList.remove("hidden");
  atualizarTaxaDeslocamento();

  renderizarRegistrosOS();
}

// NOVO: remove o modo Reprovação (restaura itens do pré-orçamento)
function removerModoReprovado() {
  const aviso = document.getElementById("avisoReprovadoModo");
  if (aviso) aviso.classList.add("hidden");

  if (!backupRegistrosReprovado) return;

  const backupIds = new Set(backupRegistrosReprovado.map(r => r.id));
  // Remove taxas e itens que estavam no backup
  registrosOS = registrosOS.filter(r => !ehTaxa(r) && !backupIds.has(r.id));
  // Restaura os itens do pré-orçamento (preserva itens novos adicionados durante o modo reprovado)
  registrosOS = [...registrosOS, ...backupRegistrosReprovado];
  backupRegistrosReprovado = null;

  // Desmarca checkboxes e esconde campos
  const chkDiag = document.getElementById("chkTaxaDiagnostico");
  if (chkDiag) chkDiag.checked = false;
  const chkDesl = document.getElementById("chkTaxaDeslocamento");
  if (chkDesl) chkDesl.checked = false;
  document.getElementById("campoDistanciaDeslocamento").classList.add("hidden");
  document.getElementById("blocoInputDistancia").classList.add("hidden");
  const inputDist = document.getElementById("inputDistancia");
  if (inputDist) inputDist.value = "";

  renderizarRegistrosOS();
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
  if (enderecoFinal) enderecoFinal.required = isTeleBusca && !chkMesmo.checked;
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
    if (!origem) { mostrarAlerta("Preencha o endereço na aba do cliente primeiro.", "Endereço vazio"); chk.checked = false; return; }
    campo.value = origem; campo.disabled = true; campo.required = false;
  } else { campo.disabled = false; campo.required = true; }
}

// ================= AGENDAMENTO DA COLETA =================
function isBancadaLiberada() {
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

function atualizarConfirmacaoCliente() {
  const campo = document.getElementById("campoConfirmacaoCliente");
  const prop = document.getElementById("servicoEntrega").value === "Sim" && radioValor("confirmacaoAgendamento") === "Não";
  campo.classList.toggle("hidden", !prop);
  const confirmado = radioValor("clienteConfirmouAgendamento") === "Sim";
  const btn = Array.from(document.querySelectorAll("button")).find(b => b.textContent.includes("Enviar proposta via WhatsApp"));
  if (btn) btn.classList.toggle("hidden", confirmado);
  if (prop && radioValor("clienteConfirmouAgendamento") === "Propor") {
    abrirCalendario("coleta");
  }
  atualizarBloqueioBancada();
  atualizarEstadoEnvio();
}

function atualizarBloqueioBancada() {
  const aviso = document.getElementById("avisoAgendamentoPendente");
  const bloco = document.getElementById("blocoBancada");
  if (!aviso || !bloco) return;
  const servico = document.getElementById("servicoEntrega").value;
  if (servico !== "Sim") { aviso.classList.add("hidden"); bloco.classList.remove("bloqueado"); return; }
  const liberada = isBancadaLiberada();
  aviso.classList.toggle("hidden", liberada);
  bloco.classList.toggle("bloqueado", !liberada);
  if (!liberada) {
    let txt = "Confirme o horário com o cliente antes de iniciar o check-in de bancada.";
    const conf = radioValor("confirmacaoAgendamento");
    if (conf === "Não" && document.getElementById("dataHoraColetaTecnico").value) {
      const clienteConf = radioValor("clienteConfirmouAgendamento");
      if (clienteConf === "Propor") {
        txt = "Escolha a nova data no calendário e reenvie a proposta ao cliente.";
      } else if (clienteConf !== "Sim") {
        txt = "Envie a nova proposta de data via WhatsApp e aguarde a confirmação do cliente.";
      }
    } else if (conf === "Não") {
      txt = "Selecione a nova data proposta para o cliente.";
    }
    document.getElementById("avisoAgendamentoPendenteTexto").textContent = txt;
  }
}

async function enviarPropostaAgendamento() {
  if (radioValor("clienteConfirmouAgendamento") === "Sim") {
    await mostrarAlerta("O cliente já confirmou a nova data. Não é necessário reenviar a proposta.", "Já confirmado");
    return;
  }
  const novaData = document.getElementById("dataHoraColetaTecnico").value.trim();
  if (!novaData) { await mostrarAlerta("Selecione a nova data primeiro (calendário).", "Faltou a data"); return; }
  if (!horarioComercial(novaData.slice(11, 16))) { await mostrarAlerta("Horário fora do comercial (9h–17h).", "Atenção"); return; }
  const wpp = getWhatsappCliente();
  if (!wpp) { await mostrarAlerta("Telefone do cliente inválido ou ausente. Verifique o cadastro na aba 1.", "Sem WhatsApp"); return; }
  const primeiroNome = primeiroNomeCliente();
  const aparelho = modeloAparelho();
  const dataFmt = formatarDataHoraLocal(novaData);
  const msg = `Oi, ${primeiroNome}! Tudo bem? 👋\n\nAqui é da F5TEC, sobre a coleta do seu *${aparelho}*.\n\n` +
    `Infelizmente não conseguimos atender no horário que você pediu.\n` +
    `Podemos fazer a coleta em: *${dataFmt}*\n\n` +
    `Essa data e horário ficam bons pra você? Responda *SIM* pra gente confirmar.\n\n` +
    `_Equipe F5TEC_`;
  abrirWhatsApp(`https://wa.me/${wpp}?text=${encodeURIComponent(msg)}`);
}

async function enviarConfirmacaoAgendamento() {
  const tipo = document.getElementById("tipoEntregaFinal").value;
  if (!tipo) { await mostrarAlerta("Selecione primeiro como o cliente vai receber.", "Tipo pendente"); return; }
  const dataHora = document.getElementById("dataHoraAgendamento").value.trim();
  if (!dataHora) { await mostrarAlerta("Selecione a data/horário do agendamento no calendário.", "Data pendente"); return; }
  const wpp = getWhatsappCliente();
  if (!wpp) { await mostrarAlerta("Telefone do cliente inválido. Corrija na aba 1.", "Sem WhatsApp"); return; }
  const primeiroNome = primeiroNomeCliente();
  const aparelho = modeloAparelho();
  const dataFmt = formatarDataHoraLocal(dataHora);
  let msg = `Oi, ${primeiroNome}! Tudo bem? 👋\n\nPassando pra confirmar o agendamento do seu *${aparelho}*.\n\n`;
  msg += `*Modalidade:* ${tipo}\n`;
  msg += `*Data e horário:* ${dataFmt}\n`;
  if (tipo === "Tele-busca e Entrega") {
    msg += `*Endereço:* ${document.getElementById("enderecoEntregaFinal").value.trim() || "—"}\n`;
  }
  msg += `\nPode confirmar pra gente? Responda *SIM* se estiver tudo certo.\n\n_Equipe F5TEC_`;
  abrirWhatsApp(`https://wa.me/${wpp}?text=${encodeURIComponent(msg)}`);
}

// ================= APROVAÇÃO FINANCEIRA =================
async function aprovarFinanceiro() {
  if (!formularioValidoVisivel() && modoAtual === "os") { await mostrarAlerta("Preencha todos os campos.", "Incompleto"); return; }
  const d = obterDadosPagamento();
  if (d.forma === "Cartão de Crédito" && !d.taxaValida) { await mostrarAlerta("Informe a taxa.", "Taxa ausente"); document.getElementById("taxaCartao").focus(); return; }
  if (!(d.total > 0 && d.forma)) { await mostrarAlerta("Adicione itens e forma de pagamento.", "Vazio"); return; }
  financeiroAprovado = true;
  document.getElementById("btnModoCheckout").disabled = false;
  const btn = document.getElementById("btnAprovarFinanceiro");
  btn.textContent = "✅ Aprovado (Checkout Liberado)"; btn.style.background = "#15803d";
  alternarModo("checkout", true);
}

// ================= PAGAMENTO =================
function popularParcelas() {
  const s = document.getElementById("parcelasCartao"); s.replaceChildren();
  for (let i = 1; i <= 18; i++) { const o = document.createElement("option"); o.value = String(i); o.textContent = i === 1 ? "1x (à vista)" : `${i}x`; s.appendChild(o); }
}
function atualizarTaxaCartao() {
  const p = document.getElementById("parcelasCartao").value;
  const taxa = TAXAS_PARCELAMENTO[p] != null ? TAXAS_PARCELAMENTO[p] : CFG.taxaCartaoPadrao;
  document.getElementById("taxaCartao").value = Number(taxa).toFixed(2).replace(".",",");
}
function obterDadosPagamento() {
  const calculo = calcularPagamento({
    total: totalCat("Peça") + totalCat("Serviço"),
    forma: document.getElementById("formaPagamento").value,
    parcelas: document.getElementById("parcelasCartao").value,
    taxaTexto: document.getElementById("taxaCartao").value
  });
  return {
    ...calculo,
    precisaTroco: document.getElementById("precisaTroco").value === "Sim",
    valorTroco: document.getElementById("valorTroco").value
  };
}
function renderizarPagamento() {
  const d = obterDadosPagamento();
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
  document.getElementById("btnAprovarFinanceiro").disabled = !(d.total > 0 && d.forma);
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
  if (cartao) atualizarTaxaCartao();
  renderizarPagamento();
}
function gerarResumoPagamento() {
  const d = obterDadosPagamento();
  let r = "*FORMA DE PAGAMENTO*\n";
  if (!d.forma) return r + "- Não informada";
  r += `- Forma: *${d.forma}*\n`;
  if (d.forma === "Cartão de Crédito") { r += `- Parcelas: *${d.parcelas}x de ${fmtMoeda(d.valorParcela)}*\n`; r += `- Taxa: *${fmtPct(d.taxa)}%* (acréscimo ${fmtMoeda(d.acrescimo)})\n`; }
  else if (d.forma === "PIX") r += `- PIX: *${CFG.pix}*\n`;
  else if (d.forma === "Dinheiro") r += `- Troco: *${d.precisaTroco ? `Sim, para R$ ${d.valorTroco}` : "Não (exato)"}*\n`;
  r += `- *Total a pagar: ${fmtMoeda(d.totalFinal)}*`;
  return r;
}

// ================= REGISTROS =================
function registrarAjusteChecklist(r, campo, valor) {
  if (r.origem !== "checklist" || !r.chave) return;
  ajustesChecklist[r.chave] = { ...(ajustesChecklist[r.chave] || {}), [campo]: valor };
}
function reconstruirAjustesChecklist() {
  Object.keys(ajustesChecklist).forEach(k => delete ajustesChecklist[k]);
  moDispensada = false;
  registrosOS.filter(r => r.origem === "checklist" && r.chave).forEach(r => {
    ajustesChecklist[r.chave] = { quantidade: r.quantidade, valor: r.valor };
  });
}
function criarItemRegistro(r) {
  const item = document.createElement("div"); item.className = "registro-item";
  const det = document.createElement("div");
  const desc = document.createElement("strong"); desc.textContent = r.descricao;
  if (r.origem === "checklist") {
    const origem = document.createElement("small"); origem.className = "registro-origem";
    origem.textContent = " sugerido pelo checklist"; desc.appendChild(origem);
  }
  const edicao = document.createElement("div"); edicao.className = "registro-edicao";
  const qtd = document.createElement("input");
  qtd.type = "number"; qtd.min = "1"; qtd.step = "1"; qtd.value = String(r.quantidade);
  qtd.title = "Quantidade"; qtd.setAttribute("aria-label", `Quantidade de ${r.descricao}`);
  qtd.addEventListener("change", () => {
    const v = Number(qtd.value);
    if (!Number.isInteger(v) || v < 1) { qtd.value = String(r.quantidade); return; }
    r.quantidade = v; registrarAjusteChecklist(r, "quantidade", v);
    renderizarRegistrosOS(); agendarSalvamentoRascunho();
  });
  const val = document.createElement("input");
  val.type = "text"; val.inputMode = "decimal"; val.className = "registro-valor-input";
  val.value = r.valor > 0 ? Number(r.valor).toFixed(2).replace(".", ",") : "";
  val.placeholder = "0,00";
  val.title = "Valor unitário (informado pelo técnico)"; val.setAttribute("aria-label", `Valor unitário de ${r.descricao}`);
  val.addEventListener("change", () => {
    const texto = val.value.trim().replace(",", ".");
    const v = texto === "" ? 0 : Number(texto);
    if (!Number.isFinite(v) || v < 0) { val.value = r.valor > 0 ? Number(r.valor).toFixed(2).replace(".", ",") : ""; return; }
    r.valor = v; registrarAjusteChecklist(r, "valor", v);
    renderizarRegistrosOS(); agendarSalvamentoRascunho();
  });
  edicao.append(qtd, val); det.append(desc, edicao);
  const dir = document.createElement("div"); dir.style.textAlign = "right";
  const tot = document.createElement("div"); tot.className = "registro-valor";
  tot.textContent = r.valor > 0 ? fmtMoeda(r.quantidade * r.valor) : "A definir";
  const rem = document.createElement("button"); rem.type = "button"; rem.className = "btn-remover"; rem.textContent = "Remover";
  rem.onclick = () => removerRegistroOS(r.id);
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
  renderizarPreOrcamento();
  renderizarPagamento();
}
function fmtItemValor(valor) { return valor > 0 ? fmtMoeda(valor) : "A definir"; }
const itensSemPreco = () => registrosOS.filter(r => !(Number(r.valor) > 0));
function focarPrimeiroValorPendente() {
  const alvo = [...document.querySelectorAll(".registro-valor-input")].find(i => !i.value.trim());
  if (alvo) { alvo.focus(); alvo.scrollIntoView({ block: "center", behavior: "smooth" }); }
}
function renderizarPreOrcamento() {
  const area = document.getElementById("areaPreOrcamento"), cont = document.getElementById("conteudoPreOrcamento");
  if (!area || !cont) return;
  if (!registrosOS.length) { area.classList.add("hidden"); cont.replaceChildren(); return; }
  area.classList.remove("hidden"); cont.replaceChildren();
  ["Peça","Serviço"].forEach(cat => {
    const regs = registrosOS.filter(r => r.categoria === cat);
    if (!regs.length) return;
    const titulo = document.createElement("div"); titulo.className = "pre-titulo";
    titulo.textContent = cat === "Peça" ? "Peças" : "Serviços"; cont.appendChild(titulo);
    regs.forEach(r => {
      const linha = document.createElement("div"); linha.className = "pre-linha";
      linha.textContent = `${r.descricao} — ${r.quantidade}× ${fmtItemValor(r.valor)} = ${r.valor > 0 ? fmtMoeda(r.quantidade * r.valor) : "A definir"}`;
      cont.appendChild(linha);
    });
  });
  const total = document.createElement("div"); total.className = "pre-total";
  total.textContent = `Total estimado: ${fmtMoeda(totalCat("Peça") + totalCat("Serviço"))}`;
  const nota = document.createElement("small"); nota.className = "field-note";
  nota.textContent = "Valores informados pelo técnico. Preencha os itens “A definir” antes de enviar.";
  cont.append(total, nota);
  atualizarStatusReparo();
}
function adicionarRegistroOS() {
  const cat = document.getElementById("categoriaRegistro").value;
  const desc = document.getElementById("descricaoRegistro").value.trim();
  const qtd = Number(document.getElementById("quantidadeRegistro").value.trim());
  const val = Number(document.getElementById("valorRegistro").value.trim().replace(",","."));
  if (!desc) { document.getElementById("descricaoRegistro").focus(); mostrarAlerta("Informe a descrição."); return; }
  if (!Number.isInteger(qtd) || qtd < 1) { document.getElementById("quantidadeRegistro").focus(); mostrarAlerta("Quantidade inválida."); return; }
  if (!Number.isFinite(val) || val < 0) { document.getElementById("valorRegistro").focus(); mostrarAlerta("Valor inválido."); return; }
  registrosOS.push({ id: proximoRegistroId++, categoria: cat, descricao: desc, quantidade: qtd, valor: val });
  document.getElementById("descricaoRegistro").value = ""; document.getElementById("quantidadeRegistro").value = "1"; document.getElementById("valorRegistro").value = "";
  document.getElementById("descricaoRegistro").focus(); renderizarRegistrosOS(); agendarSalvamentoRascunho();
}
function removerRegistroOS(id) {
  const removido = registrosOS.find(r => r.id === id);
  registrosOS = registrosOS.filter(r => r.id !== id);
  if (id === "taxa_Taxa de Deslocamento") document.getElementById("chkTaxaDeslocamento").checked = false;
  if (id === "taxa_Taxa de Diagnóstico") document.getElementById("chkTaxaDiagnostico").checked = false;
  if (id === "checklist_mao_de_obra") moDispensada = true;
  if (removido?.origem === "checklist" && removido.chave) {
    document.querySelectorAll(`input[name="${removido.chave}"]`).forEach(r => r.checked = false);
    renderizarDiagnostico();
  }
  renderizarRegistrosOS(); agendarSalvamentoRascunho();
}
function toggleTaxaDeslocamento() {
  const chk = document.getElementById("chkTaxaDeslocamento");
  document.getElementById("campoDistanciaDeslocamento").classList.toggle("hidden", !chk.checked);
  atualizarTaxaDeslocamento();
}
// REESCRITA: agora trata Arroio do Sal (fixo R$ 30) vs. fora (R$ 1/km × 2 ida-e-volta)
function atualizarTaxaDeslocamento() {
  const chk = document.getElementById("chkTaxaDeslocamento");
  const chkFora = document.getElementById("chkForaArroioDoSal");
  const blocoInput = document.getElementById("blocoInputDistancia");
  const id = "taxa_Taxa de Deslocamento";

  if (blocoInput) blocoInput.classList.toggle("hidden", !chkFora.checked);

  if (!chk.checked) {
    registrosOS = registrosOS.filter(r => r.id !== id);
    renderizarRegistrosOS();
    return;
  }

  let valor, descricao;
  if (chkFora.checked) {
    const raw = document.getElementById("inputDistancia").value;
    const dist = Number(raw);
    if (raw === "" || !Number.isFinite(dist) || dist <= 0) {
      registrosOS = registrosOS.filter(r => r.id !== id);
      renderizarRegistrosOS();
      return;
    }
    // Ida e volta: dobra a distância informada
    valor = dist * 2 * CFG.valorKm;
    descricao = `Taxa de Deslocamento (${dist} km ida-e-volta)`;
  } else {
    // Arroio do Sal: valor fixo de R$ 30
    valor = CFG.taxaDeslocamentoArroioDoSal;
    descricao = "Taxa de Deslocamento (Arroio do Sal)";
  }

  const exist = registrosOS.find(r => r.id === id);
  if (exist) { exist.valor = valor; exist.descricao = descricao; }
  else registrosOS.push({ id, categoria: "Serviço", descricao, quantidade: 1, valor });
  renderizarRegistrosOS();
}
function adicionarTaxaDiagnostico() {
  const id = "taxa_Taxa de Diagnóstico";
  if (document.getElementById("chkTaxaDiagnostico").checked) { if (!registrosOS.some(r => r.id === id)) registrosOS.push({ id, categoria:"Serviço", descricao:"Taxa de Diagnóstico", quantidade:1, valor:CFG.taxaDiagnostico }); }
  else registrosOS = registrosOS.filter(r => r.id !== id);
  renderizarRegistrosOS();
}
function sincronizarPecasChecklist() {
  // NOVO: não sincroniza itens de checklist quando orçamento está Reprovado
  if (ehOrcamentoReprovado()) return;
  itensHardware.forEach((item, i) => {
    const chave = `hw_${i}`, id = `checklist_${chave}`;
    const comDefeito = radioValor(chave) === "Defeito";
    const existente = registrosOS.find(r => r.id === id);
    if (comDefeito && !existente) {
      const ajuste = ajustesChecklist[chave] || {};
      registrosOS.push({
        id, origem: "checklist", chave, categoria: "Peça",
        descricao: item,
        quantidade: Number.isInteger(ajuste.quantidade) && ajuste.quantidade > 0 ? ajuste.quantidade : 1,
        valor: Number.isFinite(ajuste.valor) ? ajuste.valor : 0
      });
    } else if (!comDefeito && existente) {
      registrosOS = registrosOS.filter(r => r.id !== id);
    }
  });
  const idMO = "checklist_mao_de_obra";
  const temDefeito = itensHardware.some((_, i) => radioValor(`hw_${i}`) === "Defeito");
  if (!temDefeito) {
    registrosOS = registrosOS.filter(r => r.id !== idMO);
    moDispensada = false;
  } else if (!moDispensada && !registrosOS.some(r => r.id === idMO)) {
    const ajusteMO = ajustesChecklist.mao_de_obra || {};
    registrosOS.push({
      id: idMO, origem: "checklist", chave: "mao_de_obra", categoria: "Serviço",
      descricao: "Mão de obra (MO)", quantidade: 1,
      valor: Number.isFinite(ajusteMO.valor) ? ajusteMO.valor : 0
    });
  }
  renderizarRegistrosOS();
  agendarSalvamentoRascunho();
}
function gerarResumoRegistrosOS() {
  if (!registrosOS.length) return "*PEÇAS E SERVIÇOS*\n- Nenhum registro.";
  let r = "*PEÇAS E SERVIÇOS*\n";
  ["Peça","Serviço"].forEach(cat => {
    const regs = registrosOS.filter(x => x.categoria === cat);
    r += `\n*${cat === "Peça" ? "Peças" : "Serviços"}*\n`;
    if (!regs.length) r += "- Nenhum\n";
    else regs.forEach(x => r += `- ${x.descricao}: ${x.quantidade} × ${fmtMoeda(x.valor)} = ${fmtMoeda(x.quantidade * x.valor)}\n`);
  });
  r += `\n- Total peças: ${fmtMoeda(totalCat("Peça"))}\n- Total serviços: ${fmtMoeda(totalCat("Serviço"))}\n- *TOTAL: ${fmtMoeda(totalCat("Peça") + totalCat("Serviço"))}*`;
  return r;
}

// ================= FORMULÁRIO E CHECKLISTS =================
function criarGrupoOpcoes(contId, lista, opcoesPadrao, prefixo) {
  const cont = document.getElementById(contId); if (!cont) return; cont.replaceChildren();
  lista.forEach((item, idx) => {
    const nome = typeof item === "string" ? item : item.label;
    const chave = typeof item === "string" ? prefixo + idx : item.id;
    const ops = typeof item === "string" ? opcoesPadrao : item.opcoes;
    const fs = document.createElement("fieldset"); fs.className = "field";
    const lg = document.createElement("legend"); lg.textContent = nome; fs.appendChild(lg);
    const grp = document.createElement("div"); grp.className = "radio-group"; grp.id = "grp_" + chave; fs.appendChild(grp);
    cont.appendChild(fs);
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
  });
}
criarGrupoOpcoes("perguntasTriagem", itensTriagem, [], "");
criarGrupoOpcoes("listaHardware", itensHardware, ["OK","Defeito","Não Testado"], "hw_");
criarGrupoOpcoes("listaHardwareSaida", itensHardware, ["OK","Defeito","Não Testado"], "out_");

function atualizarCampoAcessorios() {
  const sim = document.getElementById("possuiAcessorios").value === "Sim";
  document.getElementById("campoListaAcessorios").classList.toggle("hidden", !sim);
  document.getElementById("acessorios").required = sim;
  if (!sim) document.getElementById("acessorios").value = "";
}
function atualizarCamposEntrega() {
  const sim = document.getElementById("servicoEntrega").value === "Sim";
  document.getElementById("camposEntrega").classList.toggle("hidden", !sim);
  document.getElementById("enderecoEntrega").required = sim;
  if (!sim) {
    ["enderecoEntrega","pontoReferencia","linkLocalizacao","dataHoraRetirada","dataHoraColetaTecnico"].forEach(id => document.getElementById(id).value = "");
    document.querySelectorAll('input[name="confirmacaoAgendamento"]').forEach(r => r.checked = false);
    document.querySelectorAll('input[name="clienteConfirmouAgendamento"]').forEach(r => r.checked = false);
  }
  atualizarDiaSemanaRetirada();
  atualizarDiaSemanaColeta();
  atualizarResumoAgendamento(); atualizarCamposAgendamento();
}
function atualizarDiaSemanaCalendario(chave) {
  const cfg = cfgCalendario(chave);
  const campo = document.getElementById(cfg.input); if (!campo) return;
  const diaSemana = obterDiaSemanaLocal(campo.value);
  const valor = document.getElementById(cfg.valor);
  const confirmacao = document.getElementById(cfg.confirmacao);
  if (valor) valor.textContent = campo.value ? formatarDataHoraLocal(campo.value) : "Selecione data e horário";
  if (confirmacao) {
    confirmacao.textContent = diaSemana ? "Data e horário confirmados." : "";
    confirmacao.classList.toggle("hidden", !diaSemana);
  }
}
function normalizarDataCalendario(valor) {
  const texto = String(valor || "").trim();
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(texto) ? texto : "";
}
const atualizarDiaSemanaRetirada = () => atualizarDiaSemanaCalendario("retirada");
const atualizarDiaSemanaColeta = () => atualizarDiaSemanaCalendario("coleta");
const atualizarDiaSemanaAgendamento = () => atualizarDiaSemanaCalendario("agendamento");

function atualizarPreviewCalendario() {
  const cfg = cfgCalendario(calendarioAtual);
  const horario = document.getElementById("horarioRetiradaRascunho").value;
  const diaSemana = dataRascunhoCalendario ? obterDiaSemanaLocal(`${dataRascunhoCalendario}T00:00`) : "";
  const preview = document.getElementById("diaSemanaRetiradaRascunho");
  const minimo = document.getElementById(cfg.input).min;
  const inputHorario = document.getElementById("horarioRetiradaRascunho");
  inputHorario.min = minimo && dataRascunhoCalendario === minimo.slice(0, 10) ? minimo.slice(11, 16) : "09:00";
  preview.textContent = diaSemana ? `Dia selecionado: ${diaSemana}${horario ? ` às ${horario}` : ""}` : "Selecione um dia";
  atualizarConfirmacaoCalendario();
}
function atualizarConfirmacaoCalendario() {
  const cfg = cfgCalendario(calendarioAtual);
  const horario = document.getElementById("horarioRetiradaRascunho").value;
  const minimo = document.getElementById(cfg.input).min;
  const valor = dataRascunhoCalendario && horario ? `${dataRascunhoCalendario}T${horario}` : "";
  const erro = document.getElementById("erroCalendarioRetirada");
  const botao = document.getElementById("confirmarDataHoraRetirada");
  const invalido = Boolean(valor && minimo && valor < minimo);
  const foraComercial = Boolean(horario && !horarioComercial(horario));
  let msg = "";
  if (foraComercial) msg = `Atendimento apenas das ${HORARIO_MIN}h às ${HORARIO_MAX}h.`;
  else if (invalido) msg = "Escolha um horário futuro.";
  erro.textContent = msg;
  erro.classList.toggle("hidden", !msg);
  botao.disabled = !valor || invalido || foraComercial;
}
function renderizarCalendario() {
  const cfg = cfgCalendario(calendarioAtual);
  const ano = mesExibidoCalendario.getFullYear();
  const mes = mesExibidoCalendario.getMonth();
  const inicioMes = new Date(ano, mes, 1);
  const diasNoMes = new Date(ano, mes + 1, 0).getDate();
  const offset = (inicioMes.getDay() + 6) % 7;
  const grade = document.getElementById("calendarioRetirada");
  const minimo = document.getElementById(cfg.input).min;
  const menorData = minimo ? minimo.slice(0, 10) : "";
  document.getElementById("mesAnoCalendarioRetirada").textContent =
    inicioMes.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  grade.replaceChildren();
  for (let i = 0; i < offset; i++) {
    const vazio = document.createElement("span");
    vazio.className = "calendar-empty";
    vazio.setAttribute("aria-hidden", "true");
    grade.appendChild(vazio);
  }
  for (let dia = 1; dia <= diasNoMes; dia++) {
    const data = `${ano}-${String(mes + 1).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "calendar-day";
    botao.textContent = String(dia);
    botao.setAttribute("aria-label", new Date(ano, mes, dia).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }));
    botao.setAttribute("aria-pressed", String(data === dataRascunhoCalendario));
    if (data === dataRascunhoCalendario) botao.classList.add("selected");
    botao.disabled = Boolean(menorData && data < menorData);
    botao.addEventListener("click", () => {
      dataRascunhoCalendario = data;
      renderizarCalendario();
      atualizarPreviewCalendario();
    });
    grade.appendChild(botao);
  }
  atualizarPreviewCalendario();
}
function atualizarMinimoDataCalendario() {
  const agora = new Date();
  agora.setMinutes(agora.getMinutes() - agora.getTimezoneOffset());
  const minimo = agora.toISOString().slice(0, 16);
  Object.values(CALENDARIOS).forEach(cfg => {
    const campo = document.getElementById(cfg.input);
    if (campo) campo.min = minimo;
  });
}
const atualizarMinimoDataRetirada = () => atualizarMinimoDataCalendario();
function abrirCalendario(chave) {
  calendarioAtual = chave;
  atualizarMinimoDataCalendario();
  const cfg = cfgCalendario(chave);
  const valor = document.getElementById(cfg.input).value;
  dataRascunhoCalendario = normalizarDataCalendario(valor) ? valor.slice(0, 10) : "";
  let horarioInicial = dataRascunhoCalendario ? valor.slice(11, 16) : "";
  if (horarioInicial && !horarioComercial(horarioInicial)) horarioInicial = "";
  document.getElementById("horarioRetiradaRascunho").value = horarioInicial;
  document.getElementById("tituloCalendarioRetirada").textContent = cfg.titulo;
  const base = dataRascunhoCalendario
    ? new Date(Number(dataRascunhoCalendario.slice(0, 4)), Number(dataRascunhoCalendario.slice(5, 7)) - 1, Number(dataRascunhoCalendario.slice(8, 10)))
    : new Date();
  mesExibidoCalendario = new Date(base.getFullYear(), base.getMonth(), 1);
  const erro = document.getElementById("erroCalendarioRetirada");
  erro.textContent = "";
  erro.classList.add("hidden");
  Object.values(CALENDARIOS).forEach(c => document.getElementById(c.botao)?.setAttribute("aria-expanded", "false"));
  renderizarCalendario();
  document.getElementById(cfg.botao).setAttribute("aria-expanded", "true");
  document.getElementById("dialogoDataHoraRetirada").showModal();
}
const abrirCalendarioRetirada = () => abrirCalendario("retirada");
function confirmarDataHoraCalendario() {
  const cfg = cfgCalendario(calendarioAtual);
  const horario = document.getElementById("horarioRetiradaRascunho").value;
  if (!dataRascunhoCalendario || !horario) {
    atualizarConfirmacaoCalendario();
    document.getElementById("horarioRetiradaRascunho").focus();
    return;
  }
  if (!horarioComercial(horario)) {
    atualizarConfirmacaoCalendario();
    document.getElementById("horarioRetiradaRascunho").focus();
    return;
  }
  const valor = `${dataRascunhoCalendario}T${horario}`;
  const minimo = document.getElementById(cfg.input).min;
  if (minimo && valor < minimo) {
    atualizarConfirmacaoCalendario();
    document.getElementById("horarioRetiradaRascunho").focus();
    return;
  }
  const campo = document.getElementById(cfg.input);
  campo.value = valor;
  campo.dispatchEvent(new Event("input", { bubbles: true }));
  campo.dispatchEvent(new Event("change", { bubbles: true }));
  document.getElementById("dialogoDataHoraRetirada").close();

  if (calendarioAtual === "coleta" && radioValor("clienteConfirmouAgendamento") === "Propor") {
    setTimeout(async () => {
      await enviarPropostaAgendamento();
      const aguardando = document.querySelector('input[name="clienteConfirmouAgendamento"][value="Aguardando"]');
      if (aguardando) { aguardando.checked = true; atualizarConfirmacaoCliente(); }
    }, 150);
  }
}
const confirmarDataHoraRetirada = () => confirmarDataHoraCalendario();
function limparDataHoraCalendario() {
  const cfg = cfgCalendario(calendarioAtual);
  const campo = document.getElementById(cfg.input);
  campo.value = "";
  campo.dispatchEvent(new Event("input", { bubbles: true }));
  campo.dispatchEvent(new Event("change", { bubbles: true }));
  document.getElementById("dialogoDataHoraRetirada").close();
}
const limparDataHoraRetirada = () => limparDataHoraCalendario();
function atualizarResumoAgendamento() {
  document.getElementById("clienteAgendamento").textContent = document.getElementById("cliente").value.trim() || "—";
  document.getElementById("telefoneAgendamento").textContent = document.getElementById("telefone").value.trim() || "—";
  document.getElementById("enderecoAgendamento").textContent = document.getElementById("enderecoEntrega").value.trim() || "—";
  document.getElementById("referenciaAgendamento").textContent = document.getElementById("pontoReferencia").value.trim() || "—";
  document.getElementById("preferenciaAgendamento").textContent = formatarDataHoraLocal(document.getElementById("dataHoraRetirada").value.trim()) || "—";
  const link = document.getElementById("linkLocalizacao").value.trim();
  const linkEl = document.getElementById("linkAgendamento"), txtEl = document.getElementById("linkAgendamentoTexto");
  linkEl.classList.add("hidden"); txtEl.classList.toggle("hidden", !link); txtEl.textContent = link || "—";
  if (!link) return;
  let url = link; if (!/^https?:\/\//i.test(url)) url = "https://" + url;
  try { const u = new URL(url); if (u.protocol === "http:" || u.protocol === "https:") { linkEl.href = u.href; linkEl.classList.remove("hidden"); txtEl.classList.add("hidden"); } } catch {}
}
function atualizarCamposAgendamento() {
  const sol = document.getElementById("servicoEntrega").value === "Sim", res = radioValor("confirmacaoAgendamento");
  const prop = sol && res === "Não";
  document.getElementById("campoNovoAgendamento").classList.toggle("hidden", !prop);
  document.getElementById("campoConfirmacaoCliente").classList.toggle("hidden", !prop);
  const campo = document.getElementById("dataHoraColetaTecnico"); campo.required = prop;
  if (res === "Sim" && campo.value) {
    campo.value = "";
    document.querySelectorAll('input[name="clienteConfirmouAgendamento"]').forEach(r => r.checked = false);
    atualizarDiaSemanaColeta();
  }
  atualizarBloqueioBancada();
  atualizarEstadoEnvio();
}

// ================= VISIBILIDADE CHECKOUT =================
function checklistSaidaCompleto() {
  // NOVO: no modo Reprovado, o checkout é simplificado — não exige fotos nem bancada
  if (ehOrcamentoReprovado()) return true;
  const fotosOk = fotosSaidaIds.every(id => document.getElementById(id)?.files.length > 0);
  const bancadaOk = itensHardware.every((_, i) => document.querySelector(`input[name="out_${i}"]:checked`));
  return fotosOk && bancadaOk;
}

function atualizarVisibilidadeEnviarLaudo() {
  const bloco = document.getElementById("avisoEnviarLaudoSaida");
  if (!bloco) return;
  // NOVO: no modo Reprovado, não há laudo de saída de manutenção
  if (ehOrcamentoReprovado()) { bloco.classList.add("hidden"); return; }
  const completo = checklistSaidaCompleto();
  bloco.classList.toggle("hidden", !completo || laudoSaidaEnviado);
  const btn = bloco.querySelector("button");
  if (btn) btn.disabled = laudoSaidaEnviado;
}

function atualizarVisibilidadeChecklistFinalizacao() {
  const bloco = document.getElementById("campoChecklistFinalizacao");
  if (!bloco) return;
  const tipo = document.getElementById("tipoEntregaFinal").value;
  const tipoOk = tipo === "Retirada na loja" || tipo === "Tele-busca e Entrega";
  const agendado = Boolean(document.getElementById("dataHoraAgendamento").value);
  const completo = checklistSaidaCompleto();
  const valido = completo && tipoOk && agendado;
  bloco.classList.toggle("hidden", !valido);
  const isReprovado = ehOrcamentoReprovado();
  const chkAp = document.getElementById("chkAparelhoTestado");
  const chkPg = document.getElementById("chkPagamentoRecebido");
  const chkCom = document.getElementById("chkComodatoRecolhido");
  if (chkAp) {
    const linhaAp = chkAp.closest(".checkbox-row");
    if (linhaAp) linhaAp.classList.toggle("hidden", isReprovado);
    chkAp.required = valido && !isReprovado;
    if (isReprovado) chkAp.checked = false;
  }
  if (chkPg) chkPg.required = valido;
  if (chkCom) {
    const precisaCom = !document.getElementById("linhaChkComodato")?.classList.contains("hidden");
    chkCom.required = valido && precisaCom;
  }
}

// NOVO: alterna visibilidade do checkout para o modo Reprovado
function atualizarModoCheckoutReprovado() {
  const isReprovado = ehOrcamentoReprovado();
  const aviso = document.getElementById("avisoCheckoutReprovado");
  const laudo = document.getElementById("laudoCheckoutNormal");
  const fotosSaida = document.getElementById("fotosSaida");
  const areaChecklist = document.getElementById("areaChecklistSaida");
  const avisoLaudo = document.getElementById("avisoEnviarLaudoSaida");

  if (aviso) aviso.classList.toggle("hidden", !isReprovado);
  if (laudo) laudo.classList.toggle("hidden", isReprovado);
  if (fotosSaida) fotosSaida.classList.toggle("hidden", isReprovado);
  if (areaChecklist) areaChecklist.classList.toggle("hidden", isReprovado);
  if (avisoLaudo) avisoLaudo.classList.toggle("hidden", isReprovado);
}

// ================= INDICADORES E DIAGNÓSTICO =================
function atualizarIndicadoresPendencia(mostrar) {
  const pend = [];
  const sel = modoAtual === "os" ? "#blocoDadosOS .field, #blocoOS .field"
    : modoAtual === "checkout" ? "#blocoCheckout .field, #blocoCheckout .checkbox-row"
    : "#formOS .field, #formOS .checkbox-row";
  const nomeDe = alvo => (alvo?.textContent || alvo?.getAttribute("aria-label") || "Campo").trim().replace(/\s+/g, " ");
  const rotuloDe = (container, ctrl, padrao) =>
    Array.from(container.querySelectorAll("label")).find(l => l.htmlFor === ctrl.id) ||
    ctrl.closest("label") || ctrl.closest(".checkbox-row") || padrao;
  const marcar = (ctrl, alvo) => {
    if (mostrar) ctrl.setAttribute("aria-invalid", "true"); else ctrl.removeAttribute("aria-invalid");
    alvo.classList.toggle("controle-pendente", mostrar);
    pend.push({ campo: alvo, nome: nomeDe(alvo) });
  };
  const limpar = (ctrl, alvo) => {
    ctrl.removeAttribute("aria-invalid");
    alvo?.classList.remove("controle-pendente");
  };
  const calendarios = [["dataHoraRetirada", "abrirCalendarioRetirada"], ["dataHoraColetaTecnico", "abrirCalendarioColetaTecnico"], ["dataHoraAgendamento", "abrirCalendarioAgendamento"]];

  document.querySelectorAll(sel).forEach(c => {
    const visivel = c.getClientRects().length > 0;
    const direto = el => el.closest(".field, .checkbox-row") === c;
    const limparFilhos = () => {
      c.querySelector("legend, .radio-group")?.classList.remove("controle-pendente");
      c.querySelectorAll("input, select, textarea, button").forEach(el => {
        if (!direto(el)) return;
        const alvo = el.type === "radio" ? (el.closest(".radio-pill") || el) : rotuloDe(c, el, el);
        el.removeAttribute("aria-invalid"); alvo?.classList.remove("controle-pendente");
      });
    };
    if (!visivel) { limparFilhos(); return; }

    const radios = Array.from(c.querySelectorAll('input[type="radio"]')).filter(direto);
    if (radios.length) {
      const sem = !radios.some(r => r.checked);
      const obrigatorio = c.id !== "statusReparoField" && c.id !== "disponibilidadeComodato";
      const alvoGrupo = c.querySelector("legend") || c.querySelector(".radio-group") || radios[0];
      if (sem && obrigatorio) {
        alvoGrupo.classList.toggle("controle-pendente", mostrar);
        radios.forEach(r => {
          if (mostrar) r.setAttribute("aria-invalid", "true"); else r.removeAttribute("aria-invalid");
          (r.closest(".radio-pill") || r).classList.toggle("controle-pendente", mostrar);
        });
        pend.push({ campo: alvoGrupo, nome: nomeDe(alvoGrupo) });
      } else {
        alvoGrupo.classList.remove("controle-pendente");
        radios.forEach(r => limpar(r, r.closest(".radio-pill") || r));
      }
    }

    c.querySelectorAll('input:not([type="radio"]), select, textarea').forEach(ctrl => {
      if (!direto(ctrl) || !ctrl.willValidate) return;
      if (ctrl.id === "dataHoraRetirada" || ctrl.id === "dataHoraColetaTecnico" || ctrl.id === "dataHoraAgendamento") return;
      const alvo = rotuloDe(c, ctrl, ctrl);
      if (!ctrl.checkValidity()) marcar(ctrl, alvo);
      else limpar(ctrl, alvo);
    });

    calendarios.forEach(([inputId, btnId]) => {
      const campo = document.getElementById(inputId), botao = document.getElementById(btnId);
      if (!botao || !direto(botao)) return;
      const obrigatorio = (campo?.required || false) && !campo?.value;
      const alvo = rotuloDe(c, botao, botao);
      if (obrigatorio) marcar(botao, alvo);
      else limpar(botao, alvo);
    });
  });

  const res = document.getElementById("validationSummary");
  res.classList.toggle("hidden", !mostrar || pend.length === 0);
  if (mostrar && pend.length > 0) document.getElementById("validationMessage").textContent = `⚠ Faltam ${pend.length} item(ns). Próximo: ${pend[0].nome}`;
  return pend;
}
const formularioValidoVisivel = () => Array.from(document.getElementById("formOS").elements).every(c => {
  if (c.id === "dataHoraRetirada" || c.id === "dataHoraColetaTecnico" || c.id === "dataHoraAgendamento") return true;
  return !c.willValidate || c.getClientRects().length === 0 || c.checkValidity();
})
  && (document.getElementById("servicoEntrega").value !== "Sim" || Boolean(document.getElementById("dataHoraRetirada").value))
  && (!document.getElementById("dataHoraColetaTecnico").required || Boolean(document.getElementById("dataHoraColetaTecnico").value));

function irParaPrimeiraPendencia() {
  const p = Array.from(document.querySelectorAll('#formOS [aria-invalid="true"], #formOS .controle-pendente'))
    .find(c => c.getClientRects().length > 0);
  if (!p) return;
  p.scrollIntoView({ behavior: "smooth", block: "center" });
  let foco = null;
  if (p.matches("input, select, textarea, button")) foco = p;
  else if (p.htmlFor) foco = document.getElementById(p.htmlFor);
  if (!foco && p.tagName === "LEGEND") {
    const fs = p.closest("fieldset");
    foco = fs?.querySelector('input:not([type="hidden"]):not(:disabled), select, textarea, button');
  }
  if (!foco) foco = p.querySelector("input:not([type='hidden']), select, textarea, button");
  foco?.focus();
}

function gerarRelatorioDiagnostico(prefixo) {
  const def = [], nt = [], ok = [];
  itensHardware.forEach((n, i) => {
    const v = radioValor(prefixo + i);
    if (v === "Defeito") def.push(n);
    else if (v === "Não Testado") nt.push(n);
    else if (v === "OK") ok.push(n);
  });
  return { defeitos: def, naoTestados: nt, ok };
}

function renderizarDiagnostico() {
  const area = document.getElementById("areaDiagnostico"), cont = document.getElementById("conteudoDiagnostico");
  if (!area || !cont) return;
  if (modoAtual !== "tecnico") { area.classList.add("hidden"); return; }
  area.classList.remove("hidden");

  const d = gerarRelatorioDiagnostico("hw_");
  if (!d.defeitos.length && !d.naoTestados.length && !d.ok.length) {
    cont.innerHTML = `<div style="background:#1f2937;border:1px dashed #374151;border-radius:6px;padding:16px;font-size:0.85rem;color:#9ca3af;text-align:center;">Marque os itens do checklist acima para visualizar o Laudo Técnico.</div>`;
    return;
  }

  const marca = esc(document.getElementById("marca").value.trim() || "—");
  const modelo = esc(document.getElementById("modelo").value.trim() || "—");
  const cor = esc(document.getElementById("cor").value.trim());
  const defeito = esc(document.getElementById("defeito").value.trim() || "—");
  const numOS = esc(osSessaoNumero || "(gerado no envio)");
  const total = d.ok.length + d.defeitos.length + d.naoTestados.length;
  const arrumar = esc(obterSolucaoRecomendada());

  let html = `<div style="background:#1f2937;border-left:4px solid #3b82f6;border-radius:4px;padding:14px;margin-bottom:10px;">
    <div style="font-size:0.95rem;font-weight:700;color:#fff;margin-bottom:10px;">LAUDO TÉCNICO DE DIAGNÓSTICO — F5TEC</div>
    <div style="font-size:0.85rem;color:#d1d5db;line-height:1.7;">
      <div><strong style="color:#93c5fd;">Aparelho:</strong> ${marca} ${modelo}${cor ? ` (${cor})` : ""}</div>
      <div><strong style="color:#93c5fd;">OS / Protocolo:</strong> ${numOS}</div>
      <div><strong style="color:#93c5fd;">Reclamação:</strong> ${defeito}</div>
    </div>
    <div style="font-size:0.82rem;color:#9ca3af;margin-top:10px;padding-top:10px;border-top:1px solid #374151;font-style:italic;">
      Após abertura técnica e testes de bancada, identificamos o seguinte quadro:
    </div>
  </div>`;

  html += `<div style="background:#450a0a;border:1px solid #7f1d1d;border-radius:8px;padding:12px;margin-bottom:10px;">
    <strong style="color:#fca5a5;font-size:0.9rem;">DIAGNÓSTICO CONSTATADO:</strong>
    <ul style="margin:6px 0 0;padding-left:20px;color:#f87171;font-size:0.85rem;line-height:1.6;">${d.defeitos.length ? d.defeitos.map(x => `<li>${esc(x)}</li>`).join("") : '<li>Nenhum defeito funcional identificado nos itens testados.</li>'}</ul>
  </div>`;

  if (d.naoTestados.length) {
    html += `<div style="background:#451a03;border:1px solid #78350f;border-radius:8px;padding:12px;margin-bottom:10px;">
      <strong style="color:#fcd34d;font-size:0.9rem;">ITENS NÃO TESTADOS:</strong>
      <ul style="margin:6px 0 0;padding-left:20px;color:#fbbf24;font-size:0.85rem;line-height:1.6;">${d.naoTestados.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
    </div>`;
  }

  html += `<div style="background:#064e3b;border:1px solid #047857;border-radius:8px;padding:12px;margin-bottom:10px;">
    <strong style="color:#6ee7b7;font-size:0.9rem;">SOLUÇÃO RECOMENDADA:</strong>
    <div style="margin-top:6px;color:#a7f3d0;font-size:0.85rem;line-height:1.6;">${arrumar || "A definir conforme aprovação do orçamento."}</div>
  </div>`;

  html += `<div style="background:#1f2937;border-radius:6px;padding:12px;font-size:0.85rem;color:#d1d5db;line-height:1.7;">
    <strong style="color:#fff;">RESUMO DO CHECKLIST</strong><br>
    Itens avaliados: <strong>${total}</strong> · Aprovados: <strong style="color:#6ee7b7;">${d.ok.length}</strong> · Defeitos: <strong style="color:#f87171;">${d.defeitos.length}</strong> · Não testados: <strong style="color:#fbbf24;">${d.naoTestados.length}</strong>
  </div>`;

  cont.innerHTML = html;
}

function atualizarEstadoEnvio() {
  const btn = document.querySelector(".btn-submit"), txt = document.getElementById("textoBotaoEnvio");
  if (enviando) { btn.disabled = true; return false; }
  if (modoAtual === "cliente") {
    const triagemOk = itensTriagem.every(i => document.querySelector(`input[name="${i.id}"]:checked`));
    const pronto = formularioValidoVisivel() && triagemOk;
    atualizarIndicadoresPendencia(validacaoIniciada);
    btn.classList.toggle("awaiting-completion", !pronto);
    btn.setAttribute("aria-disabled", String(!pronto));
    txt.textContent = pronto ? "Enviar Cadastro para a Assistência" : "Verificar Preenchimento";
    return pronto;
  }
  if (modoAtual === "tecnico") {
    if (!isBancadaLiberada()) {
      atualizarIndicadoresPendencia(false);
      btn.classList.add("awaiting-completion");
      btn.setAttribute("aria-disabled", "true");
      txt.textContent = "Aguardando confirmação do agendamento";
      return false;
    }
    if (!getWhatsappCliente()) {
      atualizarIndicadoresPendencia(false);
      btn.classList.add("awaiting-completion");
      btn.setAttribute("aria-disabled", "true");
      txt.textContent = "Corrija o telefone do cliente (aba 1)";
      return false;
    }
    const fotosOk = fotosEntradaIds.every(id => document.getElementById(id).files.length > 0);
    const bancadaOk = itensHardware.every((_, i) => document.querySelector(`input[name="hw_${i}"]:checked`));
    const status = radioValor("statusReparo");
    const precosOk = itensSemPreco().length === 0;
    document.getElementById("btnModoOS").disabled = (status !== "Aprovado" && status !== "Reprovado") || !precosOk || !preOrcamentoEnviado;
    atualizarIndicadoresPendencia(validacaoIniciada);
    renderizarDiagnostico();
    const pronto = fotosOk && bancadaOk && status !== "Não informado" && precosOk;
    btn.classList.toggle("awaiting-completion", !pronto);
    btn.setAttribute("aria-disabled", String(!pronto));
    txt.textContent = !precosOk ? "Preencher Valores do Pré-Orçamento" : pronto ? "Enviar Laudo para o Cliente" : "Verificar Checklist";
    return pronto;
  }
  if (modoAtual === "os") {
    if (!getWhatsappCliente()) {
      btn.classList.add("awaiting-completion");
      btn.setAttribute("aria-disabled", "true");
      txt.textContent = "Corrija o telefone do cliente (aba 1)";
      return false;
    }
    const pend = atualizarIndicadoresPendencia(validacaoIniciada);
    const pronto = pend.length === 0;
    btn.classList.toggle("awaiting-completion", !pronto);
    btn.setAttribute("aria-disabled", String(!pronto));
    txt.textContent = pronto ? "Enviar Orçamento para o Cliente" : "Verificar Dados Financeiros";
    return pronto;
  }
  if (modoAtual === "checkout") {
    if (!getWhatsappCliente()) {
      btn.classList.add("awaiting-completion");
      btn.setAttribute("aria-disabled", "true");
      txt.textContent = "Corrija o telefone do cliente (aba 1)";
      return false;
    }
    const isReprovado = ehOrcamentoReprovado();
    atualizarVisibilidadeEnviarLaudo();
    atualizarVisibilidadeChecklistFinalizacao();
    atualizarModoCheckoutReprovado();
    // NOVO: no modo Reprovado, não exige fotos de saída, checklist de bancada nem laudo de saída
    const fotosOk = isReprovado || fotosSaidaIds.every(id => document.getElementById(id).files.length > 0);
    const bancadaOk = isReprovado || itensHardware.every((_, i) => document.querySelector(`input[name="out_${i}"]:checked`));
    const chkAp = isReprovado || document.getElementById("chkAparelhoTestado")?.checked;
    const chkPg = document.getElementById("chkPagamentoRecebido")?.checked;
    const chkCom = document.getElementById("chkComodatoRecolhido");
    const precisaComodato = !document.getElementById("linhaChkComodato")?.classList.contains("hidden");
    const chkComOk = !precisaComodato || chkCom?.checked;
    const laudoOk = isReprovado || laudoSaidaEnviado;
    const pend = atualizarIndicadoresPendencia(validacaoIniciada);
    const pronto = fotosOk && bancadaOk && chkAp && chkPg && chkComOk && pend.length === 0 && financeiroAprovado && laudoOk;
    btn.classList.toggle("awaiting-completion", !pronto);
    btn.setAttribute("aria-disabled", String(!pronto));
    txt.textContent = !laudoOk ? "Envie o Laudo de Saída ao Cliente" : pronto ? "Finalizar OS e Enviar Checkout ao Cliente" : "Verificar Checklist de Saída";
    return pronto;
  }
  if (modoAtual === "historico") {
    btn.classList.add("awaiting-completion");
    btn.disabled = true;
    btn.setAttribute("aria-disabled", "true");
    txt.textContent = "Histórico de Ordens";
    return false;
  }
  return false;
}

// ================= EVENT LISTENERS =================
const formularioOS = document.getElementById("formOS");
formularioOS.addEventListener("input", () => {
  clearTimeout(debounceEnvioId); debounceEnvioId = setTimeout(atualizarEstadoEnvio, 150);
  agendarSalvamentoRascunho();
});
formularioOS.addEventListener("change", () => {
  atualizarEstadoEnvio();
  agendarSalvamentoRascunho();
});
["dataHoraRetirada", "dataHoraColetaTecnico", "dataHoraAgendamento"].forEach(id => {
  const campo = document.getElementById(id); if (!campo) return;
  const atualizar = () => {
    if (id === "dataHoraRetirada") { atualizarDiaSemanaRetirada(); atualizarResumoAgendamento(); }
    else if (id === "dataHoraColetaTecnico") atualizarDiaSemanaColeta();
    else if (id === "dataHoraAgendamento") { atualizarDiaSemanaAgendamento(); atualizarVisibilidadeChecklistFinalizacao(); }
  };
  campo.addEventListener("input", atualizar);
  campo.addEventListener("change", atualizar);
});
document.getElementById("abrirCalendarioRetirada").addEventListener("click", abrirCalendarioRetirada);
document.getElementById("abrirCalendarioColetaTecnico").addEventListener("click", () => abrirCalendario("coleta"));
document.getElementById("abrirCalendarioAgendamento").addEventListener("click", () => abrirCalendario("agendamento"));
document.getElementById("mesAnteriorRetirada").addEventListener("click", () => {
  mesExibidoCalendario = new Date(mesExibidoCalendario.getFullYear(), mesExibidoCalendario.getMonth() - 1, 1);
  renderizarCalendario();
});
document.getElementById("mesSeguinteRetirada").addEventListener("click", () => {
  mesExibidoCalendario = new Date(mesExibidoCalendario.getFullYear(), mesExibidoCalendario.getMonth() + 1, 1);
  renderizarCalendario();
});
document.getElementById("horarioRetiradaRascunho").addEventListener("input", atualizarPreviewCalendario);
document.getElementById("dialogoDataHoraRetirada").addEventListener("close", () => {
  Object.values(CALENDARIOS).forEach(c => document.getElementById(c.botao)?.setAttribute("aria-expanded", "false"));
});
document.getElementById("limparDataHoraRetirada").addEventListener("click", limparDataHoraRetirada);
document.getElementById("cancelarDataHoraRetirada").addEventListener("click", () => {
  document.getElementById("dialogoDataHoraRetirada").close();
});
document.getElementById("confirmarDataHoraRetirada").addEventListener("click", confirmarDataHoraRetirada);
document.getElementById("irParaPendencia").addEventListener("click", irParaPrimeiraPendencia);
document.getElementById("buscaHistorico").addEventListener("input", () => {
  clearTimeout(debounceBuscaId);
  debounceBuscaId = setTimeout(renderizarHistorico, 150);
});
document.querySelector(".mode-switch").addEventListener("keydown", e => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
  const botoes = Array.from(document.querySelectorAll(".mode-btn")).filter(b => !b.disabled);
  const atual = botoes.indexOf(document.activeElement);
  if (atual < 0) return;
  e.preventDefault();
  let proximo = atual;
  if (e.key === "ArrowRight") proximo = (atual + 1) % botoes.length;
  else if (e.key === "ArrowLeft") proximo = (atual - 1 + botoes.length) % botoes.length;
  else if (e.key === "Home") proximo = 0;
  else proximo = botoes.length - 1;
  botoes[proximo].focus();
  botoes[proximo].click();
});
document.getElementById("possuiAcessorios").addEventListener("change", atualizarCampoAcessorios);
document.getElementById("formaPagamento").addEventListener("change", atualizarCamposPagamento);
document.getElementById("parcelasCartao").addEventListener("change", () => { atualizarTaxaCartao(); renderizarPagamento(); });
document.getElementById("taxaCartao").addEventListener("input", renderizarPagamento);
document.getElementById("chkMesmoEndereco").addEventListener("change", atualizarVisibilidadeChecklistFinalizacao);
document.getElementById("blocoOS").addEventListener("input", () => {
  if (financeiroAprovado) {
    financeiroAprovado = false;
    document.getElementById("btnModoCheckout").disabled = true;
    const btn = document.getElementById("btnAprovarFinanceiro"); btn.textContent = "✅ Aprovar Orçamento e Liberar Checkout"; btn.style.background = "";
    atualizarEstadoEnvio();
  }
});

const cpfInput = document.getElementById("cpf");
if (cpfInput) {
  const validarCPFCustom = () => {
    if (cpfInput.value.trim() === "") { cpfInput.setCustomValidity(""); return; }
    cpfInput.setCustomValidity(validarCPF(cpfInput.value) ? "" : "CPF inválido");
  };
  cpfInput.addEventListener("input", () => { cpfInput.value = mascaraCPF(cpfInput.value); validarCPFCustom(); });
  cpfInput.addEventListener("blur", validarCPFCustom);
}
["telefone", "telefoneAdicional"].forEach(id => {
  const el = document.getElementById(id); if (!el) return;
  el.addEventListener("input", () => { el.value = mascaraTelefone(el.value); });
});

document.querySelectorAll('input[name="statusReparo"]').forEach(r => {
  r.addEventListener("change", () => {
    if (modoAtual === "tecnico" && r.checked && (r.value === "Aprovado" || r.value === "Reprovado") && preOrcamentoEnviado) {
      setTimeout(() => { if (modoAtual === "tecnico" && preOrcamentoEnviado) alternarModo("os", true); }, 500);
    }
  });
});

document.querySelectorAll('input[name="clienteConfirmouAgendamento"][value="Propor"]').forEach(el => {
  el.addEventListener("click", () => {
    if (radioValor("confirmacaoAgendamento") === "Não") abrirCalendario("coleta");
  });
});

// ================= ACESSO PROTEGIDO =================
const formAcesso = document.getElementById("formAcessoProtegido");
formAcesso.addEventListener("submit", async e => {
  e.preventDefault();
  const senha = document.getElementById("senhaAbas"), erro = document.getElementById("erroSenhaAbas");
  let hash = "";
  try { hash = await sha256(senha.value); } catch (_) {
    await mostrarAlerta("Este navegador não suporta validação segura. Use HTTPS.", "Erro");
    return;
  }
  if (!hash || hash !== CFG.senhaAbasHash) { erro.classList.remove("hidden"); senha.select(); return; }
  const m = modoProtegidoPendente;
  modoProtegidoPendente = null; formAcesso.reset();
  document.getElementById("dialogAcessoProtegido").close(); erro.classList.add("hidden");
  if (m) alternarModo(m, true);
  if (ultimoFocoAntesDialog?.focus) try { ultimoFocoAntesDialog.focus(); } catch {}
  ultimoFocoAntesDialog = null;
});
document.getElementById("cancelarSenha").addEventListener("click", () => {
  modoProtegidoPendente = null; formAcesso.reset();
  document.getElementById("dialogAcessoProtegido").close(); document.getElementById("erroSenhaAbas").classList.add("hidden");
  if (ultimoFocoAntesDialog?.focus) try { ultimoFocoAntesDialog.focus(); } catch {}
  ultimoFocoAntesDialog = null;
});

function alternarModo(modo, senhaOk) {
  if (["tecnico","os","checkout","historico"].includes(modo) && !abasProtegidasDesbloqueadas && !senhaOk) {
    ultimoFocoAntesDialog = document.activeElement; modoProtegidoPendente = modo;
    document.getElementById("senhaAbas").value = ""; document.getElementById("erroSenhaAbas").classList.add("hidden");
    document.getElementById("dialogAcessoProtegido").showModal(); document.getElementById("senhaAbas").focus();
    return;
  }
  if (modo === "os" && !preOrcamentoEnviado) {
    mostrarAlerta("Envie o pré-orçamento ao cliente pela aba 2 antes de acessar o orçamento final.", "Pré-orçamento pendente");
    return;
  }
  if (senhaOk) abasProtegidasDesbloqueadas = true;
  if (modo === "cliente") abasProtegidasDesbloqueadas = false;
  modoAtual = modo;
  const botoes = { cliente:document.getElementById("btnModoCliente"), tecnico:document.getElementById("btnModoTecnico"), os:document.getElementById("btnModoOS"), checkout:document.getElementById("btnModoCheckout"), historico:document.getElementById("btnModoHistorico") };
  Object.values(botoes).forEach(b => { b.classList.remove("active"); b.setAttribute("aria-selected","false"); b.tabIndex = -1; });
  if (botoes[modo]) { botoes[modo].classList.add("active"); botoes[modo].setAttribute("aria-selected","true"); botoes[modo].tabIndex = 0; }
  ["blocoDadosOS","blocoTriagem","blocoTermos"].forEach(id => document.getElementById(id).classList.toggle("hidden", modo !== "cliente"));
  document.getElementById("blocoTecnico").classList.toggle("hidden", modo !== "tecnico");
  document.getElementById("blocoOS").classList.toggle("hidden", modo !== "os");
  document.getElementById("blocoCheckout").classList.toggle("hidden", modo !== "checkout");
  document.getElementById("blocoHistorico").classList.toggle("hidden", modo !== "historico");
  const sE = document.getElementById("servicoEntrega").value === "Sim";
  document.getElementById("areaAgendamentoColeta").classList.toggle("hidden", !sE || modo !== "tecnico");
  atualizarResumoAgendamento(); atualizarCamposAgendamento();
  if (modo === "tecnico") {
    const m = document.getElementById("marca").value.trim() || "—";
    const mo = document.getElementById("modelo").value.trim() || "—";
    const cor = document.getElementById("cor").value.trim();
    const def = document.getElementById("defeito").value.trim() || "—";
    const cont = document.getElementById("tituloAparelhoConteudo"); cont.replaceChildren();
    const l1 = document.createElement("div"); l1.style.cssText = "margin-top:4px;color:#fff;font-weight:700;"; l1.textContent = `${m} ${mo}${cor ? ` (${cor})` : ""}`;
    const l2 = document.createElement("div"); l2.style.cssText = "margin-top:6px;font-size:0.82rem;color:#d1d5db;";
    const s = document.createElement("strong"); s.textContent = "Defeito: "; l2.appendChild(s); l2.appendChild(document.createTextNode(def)); cont.append(l1, l2);
  }
  if (modo === "historico") renderizarHistorico();
  atualizarCamposPagamento(); atualizarStatusReparo(); atualizarCamposComodato(); atualizarBloqueioBancada(); atualizarEstadoEnvio();
  if (modo === "checkout") { atualizarCamposEntregaFinal(); atualizarVisibilidadeEnviarLaudo(); atualizarVisibilidadeChecklistFinalizacao(); atualizarAreaComodatoDevolucao(); atualizarModoCheckoutReprovado(); }
  if (modo !== "cliente" && modo !== "historico") irParaPrimeiraPendencia();
}

function addPonto(num, btn) {
  if (!sequenciaPadrao.includes(num)) {
    sequenciaPadrao.push(num);
    btn.classList.add("selected");
    document.getElementById("senha").value = "Padrão: " + sequenciaPadrao.join(" -> ");
  }
}
function limparPadrao() {
  sequenciaPadrao = [];
  document.querySelectorAll(".dot-btn").forEach(b => b.classList.remove("selected"));
  document.getElementById("senha").value = "";
}

function marcarTodosOK(prefixo) {
  itensHardware.forEach((item, idx) => {
    const grp = document.getElementById("grp_" + prefixo + "_" + idx);
    if (!grp) return;
    const val = item === "Botão Assistente" ? "Não Testado" : "OK";
    const alvo = grp.querySelector(`input[value="${val}"]`);
    if (alvo) alvo.checked = true;
  });
  if (prefixo === "hw") sincronizarPecasChecklist();
  renderizarDiagnostico();
  atualizarEstadoEnvio();
}
function marcarTodosNaoTestados(prefixo) {
  itensHardware.forEach((item, idx) => {
    if (["Aro","Tampa","Lentes da câmera"].includes(item)) return;
    const grp = document.getElementById("grp_" + prefixo + "_" + idx); if (!grp) return;
    const alvo = grp.querySelector('input[value="Não Testado"]'); if (alvo) alvo.checked = true;
  });
  if (prefixo === "hw") sincronizarPecasChecklist();
  renderizarDiagnostico();
  atualizarEstadoEnvio();
}

function abrirWhatsApp(url) {
  const a = document.createElement("a"); a.href = url; a.target = "_blank"; a.rel = "noopener noreferrer"; a.style.display = "none";
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
}
function obterFotosEtapaAtual() {
  const ids = modoAtual === "tecnico" ? fotosEntradaIds : fotosSaidaIds;
  const arr = [];
  ids.forEach(id => { const inp = document.getElementById(id); if (inp?.files) Array.from(inp.files).forEach(f => arr.push(f)); });
  if (modoAtual === "tecnico" && radioValor("comodato").startsWith("Sim") && radioValor("disponibilidadeComodato") === "Sim") {
    ["comodatoFotoFrente","comodatoFotoVerso","comodatoFotoIMEI"].forEach(id => {
      const inp = document.getElementById(id);
      if (inp?.files) Array.from(inp.files).forEach(f => arr.push(f));
    });
  }
  if (modoAtual === "checkout" && radioValor("comodato").startsWith("Sim") && radioValor("disponibilidadeComodato") === "Sim") {
    ["comodatoDevFrente","comodatoDevVerso","comodatoDevIMEI"].forEach(id => {
      const inp = document.getElementById(id);
      if (inp?.files) Array.from(inp.files).forEach(f => arr.push(f));
    });
  }
  return arr;
}
/* ===== FIM: script.js — Parte 1/2 ===== */
/* ===== INÍCIO: script.js — Parte 2/2 ===== */

// =====================================================================
// ⚠️ CORREÇÃO: substitua as funções "aplicarModoReprovado" e
// "removerModoReprovado" da Parte 1/2 por estas versões corrigidas.
// (Evita loop de renderização via early-exit de estado.)
// =====================================================================
function aplicarModoReprovado() {
  const aviso = document.getElementById("avisoReprovadoModo");
  if (aviso) aviso.classList.remove("hidden");

  // Backup dos itens do pré-orçamento (só uma vez)
  if (!backupRegistrosReprovado) {
    backupRegistrosReprovado = registrosOS.filter(r => !ehTaxa(r)).map(r => ({ ...r }));
  }

  const temNaoTaxa = registrosOS.some(r => !ehTaxa(r));
  const temDiag = registrosOS.some(r => r.id === "taxa_Taxa de Diagnóstico");
  const temDesl = registrosOS.some(r => r.id === "taxa_Taxa de Deslocamento");
  const chkDiag = document.getElementById("chkTaxaDiagnostico");
  const chkDesl = document.getElementById("chkTaxaDeslocamento");
  // Early-exit: já está tudo pronto (evita loop renderização)
  if (!temNaoTaxa && temDiag && temDesl && chkDiag.checked && chkDesl.checked) return;

  registrosOS = registrosOS.filter(r => ehTaxa(r));
  if (!registrosOS.some(r => r.id === "taxa_Taxa de Diagnóstico")) {
    registrosOS.push({ id: "taxa_Taxa de Diagnóstico", categoria: "Serviço", descricao: "Taxa de Diagnóstico", quantidade: 1, valor: CFG.taxaDiagnostico });
  }
  if (!registrosOS.some(r => r.id === "taxa_Taxa de Deslocamento")) {
    registrosOS.push({ id: "taxa_Taxa de Deslocamento", categoria: "Serviço", descricao: "Taxa de Deslocamento (Arroio do Sal)", quantidade: 1, valor: CFG.taxaDeslocamentoArroioDoSal });
  }

  const desl = registrosOS.find(r => r.id === "taxa_Taxa de Deslocamento");
  const isFora = desl && /ida-e-volta/.test(desl.descricao);

  chkDiag.checked = true;
  chkDesl.checked = true;
  document.getElementById("campoDistanciaDeslocamento").classList.remove("hidden");
  document.getElementById("chkForaArroioDoSal").checked = Boolean(isFora);
  document.getElementById("blocoInputDistancia").classList.toggle("hidden", !isFora);
  const inputDist = document.getElementById("inputDistancia");
  if (isFora && inputDist) {
    const m = /\((\d+) km/.exec(desl.descricao);
    inputDist.value = m ? m[1] : "";
  }

  renderizarRegistrosOS();
}

function removerModoReprovado() {
  const aviso = document.getElementById("avisoReprovadoModo");
  if (aviso) aviso.classList.add("hidden");
  if (!backupRegistrosReprovado) return;

  const backupIds = new Set(backupRegistrosReprovado.map(r => r.id));
  registrosOS = registrosOS.filter(r => !ehTaxa(r) && !backupIds.has(r.id));
  registrosOS = [...registrosOS, ...backupRegistrosReprovado];
  backupRegistrosReprovado = null;

  const chkDiag = document.getElementById("chkTaxaDiagnostico");
  if (chkDiag) chkDiag.checked = false;
  const chkDesl = document.getElementById("chkTaxaDeslocamento");
  if (chkDesl) chkDesl.checked = false;
  const chkFora = document.getElementById("chkForaArroioDoSal");
  if (chkFora) chkFora.checked = false;
  const inputDist = document.getElementById("inputDistancia");
  if (inputDist) inputDist.value = "";
  document.getElementById("campoDistanciaDeslocamento").classList.add("hidden");
  document.getElementById("blocoInputDistancia").classList.add("hidden");

  renderizarRegistrosOS();
}

// ================= COMPRESSÃO DE URL =================
const LINK_CAMPOS = [
  "cliente","cpf","telefone","telefoneAdicional","marca","modelo","cor","tipo",
  "possuiAcessorios","acessorios","servicoEntrega","enderecoEntrega","pontoReferencia",
  "linkLocalizacao","dataHoraRetirada","defeito","observacao","senha"
];
const SEP_CAMPO = "\u001f", SEP_TRIAGEM = "\u001e";
const VALORES_CURTOS = {
  "Sim": "S", "Não": "N", "Não sei": "I", "Reiniciando": "R",
  "Sim (Sujeito a disponibilidade)": "C"
};
const VALORES_LONGOS = Object.fromEntries(Object.entries(VALORES_CURTOS).map(([k, v]) => [v, k]));
const valorCurto = v => VALORES_CURTOS[v] || v;
const valorLongo = v => VALORES_LONGOS[v] || v;
const modoCurto = m => m === "os" ? "O" : m === "tecnico" ? "T" : (m || "");
const modoLongo = m => m === "O" ? "os" : m === "T" ? "tecnico" : (m || "");
const lzParaUri = s => s.replace(/\+/g, "_").replace(/\$/g, "~");
const lzDeUri = s => s.replace(/_/g, "+").replace(/~/g, "$");
const utf8ToB64Url = str => {
  const b = new TextEncoder().encode(str); let bin = "";
  for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]);
  return btoa(bin).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
};
const b64UrlToUtf8 = b => {
  let s = b.replace(/-/g,"+").replace(/_/g,"/"); while (s.length % 4) s += "=";
  const bin = atob(s), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(arr);
};
function comprimirPayload(texto) {
  if (typeof LZString !== "undefined" && LZString.compressToEncodedURIComponent) {
    try { return "C" + lzParaUri(LZString.compressToEncodedURIComponent(texto)); }
    catch (e) { console.warn("LZString compress falhou, usando base64:", e); }
  }
  return "B" + utf8ToB64Url(texto);
}
function descomprimirPayload(enc) {
  if (!enc) throw new Error("vazio");
  const flag = enc[0], corpo = enc.slice(1);
  if (flag === "C" || flag === "L") {
    if (typeof LZString === "undefined") throw new Error("LZString");
    const r = LZString.decompressFromEncodedURIComponent(lzDeUri(corpo));
    if (!r) throw new Error("vazio");
    return r;
  }
  if (flag === "B") return b64UrlToUtf8(corpo);
  throw new Error("formato de link desconhecido");
}
function gerarPayloadCompacto(modo) {
  const valores = LINK_CAMPOS.map(id => {
    const v = document.getElementById(id)?.value || "";
    return id === "possuiAcessorios" || id === "servicoEntrega" ? valorCurto(v) : v;
  });
  const triagem = itensTriagem.map(i => {
    const v = radioValor(i.id);
    return v === "Não informado" ? "" : valorCurto(v);
  });
  return ["C1", modoCurto(modo), ...valores, triagem.join(SEP_TRIAGEM)].join(SEP_CAMPO);
}
function parsearPayload(raw, modoUrl) {
  if (raw.startsWith("C1" + SEP_CAMPO)) {
    const p = raw.split(SEP_CAMPO);
    const dados = {};
    LINK_CAMPOS.forEach((id, i) => {
      let v = p[i + 2];
      if (v && (id === "possuiAcessorios" || id === "servicoEntrega")) v = valorLongo(v);
      if (v) dados[id] = v;
    });
    const triagem = p[LINK_CAMPOS.length + 2];
    if (triagem) {
      const valores = triagem.split(SEP_TRIAGEM);
      dados.triagem = {};
      itensTriagem.forEach((item, i) => { if (valores[i]) dados.triagem[item.id] = valorLongo(valores[i]); });
    }
    return { dados, modo: modoLongo(p[1]) || modoUrl || "" };
  }
  return { dados: JSON.parse(raw), modo: modoUrl || "" };
}
function gerarLinkCheckin(modo) {
  const enc = comprimirPayload(gerarPayloadCompacto(modo));
  return `${URL_BASE_OFICIAL}?d=${enc}`;
}
function carregarDadosDaURL() {
  const p = new URLSearchParams(window.location.search);
  const d = p.get("d"), m = p.get("m"); if (!d) return false;
  try {
    const { dados, modo } = parsearPayload(descomprimirPayload(d), m);
    ["cliente","cpf","telefone","telefoneAdicional","marca","modelo","cor","tipo","senha","defeito","observacao","enderecoEntrega","pontoReferencia","linkLocalizacao","dataHoraRetirada"].forEach(id => {
      if (dados[id] != null) {
        const el = document.getElementById(id); if (!el) return;
        el.value = id === "cpf" ? mascaraCPF(dados[id]) : id === "telefone" || id === "telefoneAdicional" ? mascaraTelefone(dados[id]) : dados[id];
      }
    });
    if (dados.possuiAcessorios) { document.getElementById("possuiAcessorios").value = dados.possuiAcessorios; atualizarCampoAcessorios(); if (dados.acessorios) document.getElementById("acessorios").value = dados.acessorios; }
    if (dados.servicoEntrega) { document.getElementById("servicoEntrega").value = dados.servicoEntrega; atualizarCamposEntrega(); }
    if (dados.triagem) itensTriagem.forEach(item => {
      const v = dados.triagem[item.id]; if (!v || v === "Não informado") return;
      const inp = document.querySelector(`input[name="${item.id}"][value="${CSS.escape(v)}"]`); if (inp) inp.checked = true;
    });
    abasProtegidasDesbloqueadas = true;
    setTimeout(() => { alternarModo(modo === "os" ? "os" : "tecnico", true); setTimeout(irParaPrimeiraPendencia, 100); }, 80);
    return true;
  } catch (e) { console.error(e); setTimeout(() => mostrarAlerta("Link inválido.", "Erro"), 200); return false; }
}

// ================= FOTOS =================
function configurarPreviewsFotos() {
  document.querySelectorAll('input[type="file"][accept*="image"]').forEach(inp => {
    if (inp.dataset.previewReady) return;
    inp.dataset.previewReady = "1";
    inp.addEventListener("change", () => {
      const cont = inp.parentElement;
      let prev = cont.querySelector(".foto-preview");
      if (!prev) { prev = document.createElement("div"); prev.className = "foto-preview"; cont.appendChild(prev); }
      prev.replaceChildren();
      if (inp.files?.[0]) {
        const u = URL.createObjectURL(inp.files[0]);
        const img = document.createElement("img"); img.src = u;
        img.onload = () => URL.revokeObjectURL(u); img.onerror = () => URL.revokeObjectURL(u);
        prev.appendChild(img);
      }
    });
  });
}
function comprimirImagem(file, maxDim = 1600, q = 0.82) {
  return new Promise(resolve => {
    try {
      const r = new FileReader();
      r.onload = ev => {
        const img = new Image();
        img.onload = () => {
          try {
            let w = img.naturalWidth, h = img.naturalHeight;
            if (w > maxDim || h > maxDim) { const ratio = Math.min(maxDim / w, maxDim / h); w = Math.round(w * ratio); h = Math.round(h * ratio); }
            const c = document.createElement("canvas"); c.width = w; c.height = h;
            c.getContext("2d").drawImage(img, 0, 0, w, h);
            c.toBlob(blob => blob ? resolve(new File([blob], (file.name || "foto").replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" })) : resolve(file), "image/jpeg", q);
          } catch { resolve(file); }
        };
        img.onerror = () => resolve(file); img.src = ev.target.result;
      };
      r.onerror = () => resolve(file); r.readAsDataURL(file);
    } catch { resolve(file); }
  });
}
async function uploadFotoTemporaria(file) {
  try { const fd = new FormData(); fd.append("reqtype","fileupload"); fd.append("fileToUpload",file); const r = await fetch("https://catbox.moe/user/api.php",{method:"POST",body:fd}); if (r.ok) { const t = (await r.text()).trim(); if (t.startsWith("http")) return t; } } catch (e) { console.warn("catbox.moe falhou:", e); }
  try { const fd = new FormData(); fd.append("file",file); const r = await fetch("https://tmpfiles.org/api/v1/upload",{method:"POST",body:fd}); if (r.ok) { const j = await r.json(); const u = j?.data?.url; if (u) return u.replace("tmpfiles.org/","tmpfiles.org/dl/"); } } catch (e) { console.warn("tmpfiles.org falhou:", e); }
  try { const fd = new FormData(); fd.append("file",file); const r = await fetch("https://0x0.st",{method:"POST",body:fd}); if (r.ok) { const t = (await r.text()).trim(); if (t.startsWith("http")) return t; } } catch (e) { console.warn("0x0.st falhou:", e); }
  return null;
}

function mostrarFotosParaDownload(arquivos, waUrl) {
  const dlg = document.createElement("dialog");
  dlg.setAttribute("aria-labelledby", "tituloFotosDl");
  const urls = [];
  let html = `<form method="dialog">
    <h2 id="tituloFotosDl">Fotos prontas</h2>
    <p style="font-size:0.88rem;color:#9ca3af;">Baixe as fotos abaixo e anexe manualmente no WhatsApp.</p>
    <div style="max-height:50vh;overflow-y:auto;display:grid;gap:12px;margin-bottom:12px;">`;
  arquivos.forEach((f, i) => {
    const u = URL.createObjectURL(f); urls.push(u);
    html += `<div><img src="${esc(u)}" alt="Foto ${i+1}" style="max-width:100%;border-radius:6px;display:block;margin-bottom:6px;"><a href="${esc(u)}" download="f5tec_foto_${i+1}.jpg" style="display:inline-block;padding:8px 14px;background:#3b82f6;color:#fff;text-decoration:none;border-radius:6px;font-weight:600;">Baixar Foto ${i+1}</a></div>`;
  });
  html += `</div>
    <a href="${esc(waUrl)}" target="_blank" rel="noopener noreferrer" style="display:block;margin-bottom:8px;padding:12px;background:#22c55e;color:#fff;text-align:center;text-decoration:none;border-radius:6px;font-weight:700;">Abrir WhatsApp</a>
    <div class="dialog-actions"><button type="submit" class="btn-primary">Fechar</button></div>
  </form>`;
  dlg.innerHTML = html;
  dlg.addEventListener("close", () => {
    urls.forEach(u => URL.revokeObjectURL(u));
    dlg.remove();
  }, { once: true });
  document.body.appendChild(dlg);
  dlg.showModal();
}

async function enviarMensagemComFotos(numero, textoBase, arquivos) {
  const waUrl = `https://wa.me/${numero}?text=${encodeURIComponent(textoBase)}`;
  if (!arquivos.length) { abrirWhatsApp(waUrl); return; }
  const comps = []; for (const f of arquivos) comps.push(await comprimirImagem(f));

  if (navigator.share) {
    try { await navigator.share({ files: comps, text: textoBase }); return; }
    catch (e) { if (e?.name === "AbortError") return; }
  }

  if (!consentimentoFotosPublicas) {
    const escolha = await mostrarOpcoesDialogo(
      "O compartilhamento nativo não está disponível neste navegador. Para anexar as fotos, elas serão enviadas para um serviço público temporário e os links aparecerão na mensagem.\n\nVocê autoriza esse envio? Evite fotos de documentos pessoais.",
      "Privacidade das fotos",
      [
        { valor: "manual", label: "Baixar e anexar depois" },
        { valor: "upload", label: "Autorizo envio temporário", primario: true },
        { valor: "texto", label: "Enviar só o texto" }
      ]
    );
    if (escolha === "texto") { abrirWhatsApp(waUrl); return; }
    if (escolha === "manual") { mostrarFotosParaDownload(comps, waUrl); return; }
    if (escolha === "upload") consentimentoFotosPublicas = true;
  }

  let urls = [];
  try {
    const r = await Promise.all(comps.map(f => Promise.race([uploadFotoTemporaria(f), new Promise(res => setTimeout(() => res(null), 7000))])));
    urls = r.filter(u => u);
  } catch {}
  let final = textoBase;
  if (urls.length) { final += "\n\nFotos da inspeção:"; urls.forEach((u, i) => final += `\nFoto ${i+1}:${u}`); }
  abrirWhatsApp(`https://wa.me/${numero}?text=${encodeURIComponent(final)}`);
  if (!urls.length) setTimeout(() => mostrarFotosParaDownload(comps, waUrl), 400);
}

// ================= HISTÓRICO =================
const getHistorico = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    const lista = Array.isArray(parsed) ? parsed : [];
    return lista.map(os => os && os.status === "Negada" ? { ...os, status: "Reprovado" } : os);
  } catch { return []; }
};
const setHistorico = h => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(h)); } catch { mostrarAlerta("Não foi possível salvar.", "Erro"); } };
function marcarPreOrcamentoEnviado(numero) {
  preOrcamentoEnviado = true;
  const h = getHistorico(), idx = h.findIndex(o => o.numero === numero);
  if (idx < 0) return;
  h[idx].preOrcamento = { ...(h[idx].preOrcamento || {}), enviado: true };
  setHistorico(h);
}
function gerarNumeroOS() {
  return proximoNumeroOS(getHistorico(), new Date().getFullYear());
}
function coletarDadosOS() {
  const d = obterDadosPagamento(), diag = gerarRelatorioDiagnostico("hw_"), diagOut = gerarRelatorioDiagnostico("out_");
  return {
    cliente: { nome: document.getElementById("cliente").value.trim(), cpf: document.getElementById("cpf").value.trim(), telefone: document.getElementById("telefone").value.trim(), telefoneAdicional: document.getElementById("telefoneAdicional").value.trim() },
    aparelho: {
      marca: document.getElementById("marca").value.trim(), modelo: document.getElementById("modelo").value.trim(),
      cor: document.getElementById("cor").value.trim(), tipo: document.getElementById("tipo").value,
      senha: document.getElementById("senha").value, defeito: document.getElementById("defeito").value.trim(),
      observacao: document.getElementById("observacao").value.trim(),
      possuiAcessorios: document.getElementById("possuiAcessorios").value, acessorios: document.getElementById("acessorios").value.trim()
    },
    entrega: {
      servico: document.getElementById("servicoEntrega").value, endereco: document.getElementById("enderecoEntrega").value.trim(),
      referencia: document.getElementById("pontoReferencia").value.trim(), link: document.getElementById("linkLocalizacao").value.trim(),
      dataHora: document.getElementById("dataHoraRetirada").value.trim(),
      agendamentoConfirmado: radioValor("confirmacaoAgendamento"),
      dataHoraColetaTecnico: document.getElementById("dataHoraColetaTecnico").value.trim(),
      clienteConfirmouAgendamento: radioValor("clienteConfirmouAgendamento")
    },
    triagem: itensTriagem.reduce((a, i) => { a[i.id] = radioValor(i.id); return a; }, {}),
    preOrcamento: { observacao: document.getElementById("preOrcamentoObs")?.value?.trim() || "", enviado: preOrcamentoEnviado },
    termosAceitos: document.getElementById("aceiteTermos").checked,
    checklist: {
      hw: Object.fromEntries(itensHardware.map((_, i) => [`hw_${i}`, radioValor(`hw_${i}`)])),
      out: Object.fromEntries(itensHardware.map((_, i) => [`out_${i}`, radioValor(`out_${i}`)]))
    },
    diagnostico: { statusReparo: radioValor("statusReparo"), defeitos: diag.defeitos, naoTestados: diag.naoTestados, ok: diag.ok.length },
    diagnosticoSaida: { defeitos: diagOut.defeitos, naoTestados: diagOut.naoTestados, ok: diagOut.ok.length },
    comodato: {
      solicitado: radioValor("comodato").startsWith("Sim"),
      disponivel: radioValor("disponibilidadeComodato") === "Sim",
      marca: document.getElementById("comodatoMarca").value.trim(),
      modelo: document.getElementById("comodatoModelo").value.trim(),
      cor: document.getElementById("comodatoCor").value.trim(),
      observacao: document.getElementById("comodatoObservacao").value.trim(),
      recolhido: document.getElementById("chkComodatoRecolhido").checked,
      devolucao: {
        estado: document.getElementById("comodatoEstadoDevolucao")?.value.trim() || "",
        observacao: document.getElementById("comodatoObsDevolucao")?.value.trim() || ""
      }
    },
    checkout: {
      tipoEntregaFinal: document.getElementById("tipoEntregaFinal").value,
      enderecoEntregaFinal: document.getElementById("enderecoEntregaFinal").value.trim(),
      dataHoraAgendamento: document.getElementById("dataHoraAgendamento").value.trim(),
      aparelhoTestado: document.getElementById("chkAparelhoTestado").checked,
      pagamentoRecebido: document.getElementById("chkPagamentoRecebido").checked,
      laudoSaidaEnviado
    },
    registros: registrosOS.map(r => ({ ...r })),
    // NOVO: persiste o backup dos itens para permitir restaurar se voltar a Aprovado
    backupRegistrosReprovado: backupRegistrosReprovado ? backupRegistrosReprovado.map(r => ({ ...r })) : null,
    pagamento: { forma: d.forma, parcelas: d.parcelas, taxa: d.taxa, acrescimo: d.acrescimo, total: d.totalFinal, precisaTroco: d.precisaTroco, valorTroco: d.valorTroco }
  };
}
function salvarOS(status) {
  const h = getHistorico(), dados = coletarDadosOS();
  dados.atualizadoEm = new Date().toISOString(); dados.status = status;
  if (osSessaoNumero) {
    const idx = h.findIndex(o => o.numero === osSessaoNumero);
    if (idx >= 0) {
      const anterior = h[idx];
      dados.numero = osSessaoNumero;
      dados.criadoEm = anterior.criadoEm;
      if (anterior.diagnostico?.solucaoCustom) dados.diagnostico.solucaoCustom = anterior.diagnostico.solucaoCustom;
      if (anterior.observacaoPDF) dados.observacaoPDF = anterior.observacaoPDF;
      if (anterior.preOrcamento?.enviado) { preOrcamentoEnviado = true; dados.preOrcamento.enviado = true; }
      h[idx] = dados; setHistorico(h); return osSessaoNumero;
    }
  }
  dados.numero = gerarNumeroOS(); dados.criadoEm = new Date().toISOString(); osSessaoNumero = dados.numero;
  h.push(dados); setHistorico(h); return dados.numero;
}
function renderizarFiltroStatus() {
  const cont = document.getElementById("filtroStatus"); cont.replaceChildren();
  ["Todos", ...STATUS_OS.map(s => s.key)].forEach(op => {
    const b = document.createElement("button"); b.type = "button";
    b.className = "filtro-btn" + (filtroHistoricoAtual === op ? " active" : "");
    b.textContent = op; b.onclick = () => { filtroHistoricoAtual = op; renderizarHistorico(); };
    cont.appendChild(b);
  });
}
function renderizarHistorico() {
  renderizarFiltroStatus();
  const cont = document.getElementById("listaHistorico"); cont.replaceChildren();
  const h = getHistorico().sort((a, b) => (b.criadoEm || "").localeCompare(a.criadoEm || ""));
  let fs = filtroHistoricoAtual === "Todos" ? h : h.filter(o => o.status === filtroHistoricoAtual);
  const termo = normalizarTexto(document.getElementById("buscaHistorico")?.value || "").toLocaleLowerCase("pt-BR");
  if (termo) {
    fs = fs.filter(o => [o.numero, o.cliente?.nome, o.cliente?.telefone, o.aparelho?.marca, o.aparelho?.modelo, o.aparelho?.defeito]
      .some(v => normalizarTexto(v).toLocaleLowerCase("pt-BR").includes(termo)));
  }
  if (!fs.length) { const d = document.createElement("div"); d.className = "historico-vazio"; d.textContent = termo ? "Nenhuma OS encontrada para esta busca." : "Nenhuma OS neste filtro."; cont.appendChild(d); return; }
  fs.forEach(os => cont.appendChild(criarCardOS(os)));
}
function criarCardOS(os) {
  const c = os.cliente || {}, a = os.aparelho || {}, p = os.pagamento || {}, d = os.diagnostico || {}, co = os.comodato || {}, regs = os.registros || [];
  const card = document.createElement("div"); card.className = "os-card";
  const header = document.createElement("div"); header.className = "os-card-header";
  const nb = document.createElement("div");
  const numEl = document.createElement("div"); numEl.className = "os-card-numero"; numEl.textContent = `OS ${os.numero || "—"}`;
  const dataEl = document.createElement("div"); dataEl.className = "os-card-data"; dataEl.textContent = `Criada em ${fmtData(os.criadoEm)}`;
  nb.append(numEl, dataEl);
  const st = STATUS_OS.find(s => s.key === os.status) || STATUS_OS[0];
  const badge = document.createElement("span"); badge.className = `os-status-badge status-${st.badge}`; badge.textContent = os.status || st.key;
  header.append(nb, badge); card.appendChild(header);
  const body = document.createElement("div"); body.className = "os-card-body";
  const total = p.total || regs.reduce((t, r) => t + r.quantidade * r.valor, 0);
  const nomeEl = document.createElement("strong"); nomeEl.textContent = c.nome || "—";
  body.appendChild(nomeEl);
  body.appendChild(document.createElement("br"));
  body.appendChild(document.createTextNode(`${a.marca || ""} ${a.modelo || ""}`));
  body.appendChild(document.createElement("br"));
  if (regs.length) {
    const totEl = document.createElement("span"); totEl.style.color = "#d1d5db"; totEl.textContent = `Total: ${fmtMoeda(total)}`;
    body.appendChild(totEl);
  }
  card.appendChild(body);
  const detBtn = document.createElement("button"); detBtn.type = "button"; detBtn.className = "btn-detalhes"; detBtn.textContent = "▼ Ver detalhes";
  const det = document.createElement("div"); det.className = "detalhes-os";
  const addLinha = (label, valor) => {
    const div = document.createElement("div");
    const b = document.createElement("strong"); b.textContent = `${label}:`;
    div.appendChild(b); div.appendChild(document.createTextNode(` ${valor}`));
    det.appendChild(div);
  };
  addLinha("CPF", c.cpf || "—");
  addLinha("Telefone", c.telefone || "—");
  addLinha("Defeito", a.defeito || "—");
  addLinha("Diagnóstico", `${d.statusReparo || "—"} · Defeitos: ${(d.defeitos || []).length} · Não testados: ${(d.naoTestados || []).length}`);
  addLinha("Pagamento", `${p.forma || "—"} · Total: ${fmtMoeda(total)}`);
  if (co.solicitado) addLinha("Comodato", `${co.disponivel ? "Sim" : "Sem disp."}${co.recolhido ? " (recolhido)" : ""}`);
  detBtn.onclick = () => { det.classList.toggle("aberto"); detBtn.textContent = det.classList.contains("aberto") ? "▲ Ocultar" : "▼ Ver detalhes"; };
  card.append(detBtn, det);
  const sel = document.createElement("select"); sel.className = "status-select";
  STATUS_OS.forEach(s => { const o = document.createElement("option"); o.value = s.key; o.textContent = s.key; if (s.key === os.status) o.selected = true; sel.appendChild(o); });
  sel.onchange = () => alterarStatusOS(os.numero, sel.value); card.appendChild(sel);
  const actions = document.createElement("div"); actions.className = "os-card-actions";
  const be = document.createElement("button"); be.className = "btn-os-edit"; be.textContent = "✏️ Editar"; be.onclick = () => carregarOSNoFormulario(os.numero); actions.appendChild(be);
  const bp = document.createElement("button"); bp.className = "btn-os-pdf"; bp.textContent = "📄 PDF"; bp.disabled = os.status !== "Concluído"; bp.title = bp.disabled ? "Apenas OS concluídas" : "Gerar PDF"; bp.onclick = () => abrirMenuPDF(os.numero); actions.appendChild(bp);
  const bd = document.createElement("button"); bd.className = "btn-os-delete"; bd.textContent = "🗑️ Excluir"; bd.onclick = () => excluirOS(os.numero); actions.appendChild(bd);
  card.appendChild(actions);
  return card;
}

// ================= CPF / SAUDAÇÕES =================
function obterCpfCliente() {
  const formCpf = document.getElementById("cpf").value.trim();
  if (formCpf) return formCpf;
  if (osSessaoNumero) {
    const os = getHistorico().find(o => o.numero === osSessaoNumero);
    if (os?.cliente?.cpf) return os.cliente.cpf;
  }
  return "—";
}
function saudacaoTecnico() {
  return `Oi, ${primeiroNomeCliente()}! 👋 Tudo bem?\n\n` +
    `Aqui é da F5TEC. Seu *${modeloAparelho()}* chegou na nossa bancada e já fizemos o check-in completo e o diagnóstico técnico.\n` +
    `Vou te explicar direitinho o que a gente encontrou 👇`;
}
function saudacaoOrcamento() {
  return `Oi, ${primeiroNomeCliente()}! 👋\n\n` +
    `O orçamento final do seu *${modeloAparelho()}* está pronto! 🎯\n` +
    `Preparei ele com base nos itens que você autorizou e na forma de pagamento que a gente combinou.\n` +
    `Dá uma olhada e confirma pra gente seguir com o reparo 👇`;
}
// NOVO: saudação para o cenário de reprovação
function saudacaoReprovacao() {
  return `Oi, ${primeiroNomeCliente()}! 👋\n\n` +
    `Sobre o seu *${modeloAparelho()}*: fizemos toda a análise técnica e, como o orçamento de manutenção não foi autorizado, seguem abaixo as taxas referentes à avaliação.\n` +
    `Vou deixar o comprovante e a forma de pagamento 👇`;
}
function saudacaoLaudoSaida() {
  return `Oi, ${primeiroNomeCliente()}! 🎉\n\n` +
    `Boas notícias: seu *${modeloAparelho()}* está PRONTO! ✅\n\n` +
    `Passamos por todo o checklist de saída, testamos cada função e está tudo funcionando perfeitamente.\n` +
    `Segue o laudo completo abaixo 👇`;
}
function saudacaoCheckoutFinal() {
  return `Oi, ${primeiroNomeCliente()}! 🎉\n\n` +
    `Seu atendimento na F5TEC foi concluído com sucesso! ✅\n\n` +
    `Preparamos abaixo um resumo completo de tudo que rolou no seu atendimento, pra você guardar.\n` +
    `Obrigado pela confiança! 🙏`;
}

// ================= MENSAGENS WHATSAPP =================
function obterSugestaoAgendamento() {
  if (document.getElementById("servicoEntrega").value !== "Sim") return "";
  if (radioValor("confirmacaoAgendamento") !== "Não") return "";
  return normalizarDataCalendario(document.getElementById("dataHoraColetaTecnico").value);
}
function secaoCliente() {
  return `*1. CLIENTE*\n- Nome: *${document.getElementById("cliente").value || "—"}*\n- CPF: *${obterCpfCliente()}*\n- Telefone: *${document.getElementById("telefone").value || "—"}*${document.getElementById("telefoneAdicional").value ? `\n- Tel. adicional: *${document.getElementById("telefoneAdicional").value}*` : ""}`;
}
function secaoAparelho() {
  const acc = document.getElementById("possuiAcessorios").value;
  const accessories = acc === "Sim" && document.getElementById("acessorios").value
    ? " - " + document.getElementById("acessorios").value
    : "";
  const observation = document.getElementById("observacao").value;
  return `*2. APARELHO*\n- Modelo: *${document.getElementById("marca").value} ${document.getElementById("modelo").value} (${document.getElementById("cor").value})*\n- Tipo: *${document.getElementById("tipo").value}*\n- Acessórios: *${acc}*${accessories}\n- Defeito: *${document.getElementById("defeito").value || "—"}*${observation ? `\n- Obs: *${observation}*` : ""}`;
}
function secaoTriagem() {
  return "*3. TRIAGEM INICIAL*\n" + itensTriagem.map(i => `- ${i.label} *${radioValor(i.id)}*`).join("\n");
}
function secaoColetaCliente() {
  if (document.getElementById("servicoEntrega").value !== "Sim") return "";
  const linhas = [
    "*4. COLETA / ENTREGA*",
    `- Endereço: *${document.getElementById("enderecoEntrega").value || "—"}*`
  ];
  const referencia = document.getElementById("pontoReferencia").value.trim();
  const mapa = document.getElementById("linkLocalizacao").value.trim();
  const dataHora = formatarDataHoraLocal(document.getElementById("dataHoraRetirada").value.trim());
  if (referencia) linhas.push(`- Referência: *${referencia}*`);
  if (mapa) linhas.push(`- Link do Maps: ${mapa}`);
  linhas.push(`- Preferência de coleta do aparelho: *${dataHora || "—"}*`);
  return linhas.join("\n");
}
function obterSolucaoRecomendada() {
  const obs = document.getElementById("preOrcamentoObs")?.value?.trim() || "";
  const temMO = registrosOS.some(r => r.id === "checklist_mao_de_obra") ||
    itensHardware.some((_, i) => radioValor(`hw_${i}`) === "Defeito");
  const servicos = registrosOS
    .filter(r => r.categoria === "Serviço" && r.id !== "checklist_mao_de_obra" && !r.descricao.startsWith("Taxa"))
    .map(r => r.descricao);
  const partes = [];
  if (temMO) partes.push(CFG.solucaoManutencaoCompleta);
  if (servicos.length) partes.push(servicos.join(", "));
  if (obs) partes.push(obs);
  return partes.join(" ");
}
function secaoPreOrcamento() {
  if (!registrosOS.length) return "";
  let r = "*PRÉ-ORÇAMENTO (ESTIMATIVA — NÃO É VALOR FINAL)*\n";
  r += "Baseado em todos os defeitos que encontramos no diagnóstico, essa é a lista de peças e serviços necessários 👇\n";
  ["Peça","Serviço"].forEach(cat => {
    const regs = registrosOS.filter(x => x.categoria === cat);
    if (!regs.length) return;
    r += `\n*${cat === "Peça" ? "Peças" : "Serviços"}*\n`;
    regs.forEach(x => r += `• ${x.descricao}: ${x.quantidade} × ${fmtItemValor(x.valor)} = ${x.valor > 0 ? fmtMoeda(x.quantidade * x.valor) : "A definir"}\n`);
  });
  r += `\n*TOTAL ESTIMADO: ${fmtMoeda(totalCat("Peça") + totalCat("Serviço"))}*`;
  r += "\n\nEste é um pré-orçamento. O valor final depende dos itens que você autorizar e da forma de pagamento escolhida.";
  return r;
}
// NOVO: seção com o comprovante de taxas (para o cenário de reprovação)
function secaoTaxasReprovado() {
  const taxas = registrosOS.filter(ehTaxa);
  if (!taxas.length) return "";
  let r = "*COMPROVANTE DE TAXAS*\n";
  taxas.forEach(t => {
    r += `• ${t.descricao}: ${fmtMoeda(t.quantidade * t.valor)}\n`;
  });
  const total = taxas.reduce((s, t) => s + t.quantidade * t.valor, 0);
  r += `\n*TOTAL A PAGAR: ${fmtMoeda(total)}*`;
  return r;
}
function secaoLaudoCompleto(prefixo, tipo, numeroOS, variante = "pre") {
  const d = gerarRelatorioDiagnostico(prefixo);
  const marca = document.getElementById("marca").value.trim();
  const modelo = document.getElementById("modelo").value.trim();
  const cor = document.getElementById("cor").value.trim();
  const defeito = document.getElementById("defeito").value.trim();
  const arrumar = obterSolucaoRecomendada();
  const total = d.ok.length + d.defeitos.length + d.naoTestados.length;

  let r = tipo === "saida" ? "*🔍 LAUDO TÉCNICO DE ENTREGA*" : "*🔍 LAUDO TÉCNICO DE DIAGNÓSTICO*";
  r += "\n─────────────────────────────\n\n";
  r += `*Aparelho:* *${marca} ${modelo}${cor ? ` (${cor})` : ""}*\n`;
  r += `*OS / Protocolo:* *${numeroOS || "—"}*\n`;
  r += `*Reclamação:* *${defeito || "—"}*\n\n`;
  r += `Após abertura técnica e testes de bancada, identificamos o seguinte quadro no seu aparelho:\n\n`;

  if (tipo === "saida" && arrumar) {
    r += `*SERVIÇOS REALIZADOS*\n`;
    registrosOS.filter(x => x.categoria === "Serviço").forEach(x => r += `• *${x.descricao}*\n`);
    r += "\n";
    if (d.defeitos.length) {
      r += `*DIAGNÓSTICO CONSTATADO*\n`;
      d.defeitos.forEach(x => r += `• *${x}*\n`);
      r += "\n";
    }
  } else {
    r += `*DIAGNÓSTICO CONSTATADO*\n`;
    if (d.defeitos.length) {
      d.defeitos.forEach(x => r += `• *${x}*\n`);
    } else {
      r += `• *Nenhum defeito funcional identificado nos itens testados.*\n`;
    }
    if (d.naoTestados.length) {
      r += `\n*ITENS NÃO TESTADOS*\n`;
      d.naoTestados.forEach(x => r += `• *${x}*\n`);
    }
    r += `\n*SOLUÇÃO RECOMENDADA*\n`;
    r += `• *${arrumar || "A definir conforme aprovação do orçamento."}*\n`;
  }

  r += `\n*RESUMO DO CHECKLIST*\n`;
  r += `- Itens avaliados: *${total}*\n`;
  r += `- Aprovados: *${d.ok.length}*\n`;
  r += `- Defeitos: *${d.defeitos.length}*\n`;
  r += `- Não testados: *${d.naoTestados.length}*\n\n`;

  if (tipo === "diagnostico") {
    if (variante === "final") {
      r += "*ORÇAMENTO FINAL*\n";
      r += "Confira os valores abaixo e nos confirme a aprovação para seguirmos com o reparo.\n";
      r += "_Ao aprovar você concorda com os Termos de Serviço e Garantia da F5TEC._";
    } else {
      const pre = secaoPreOrcamento();
      if (pre) r += `${pre}\n\n`;
      r += "*PRÓXIMOS PASSOS*\n";
      r += "1) Quais itens do *pré-orçamento acima* você autoriza? (Priorize a SOLUÇÃO RECOMENDADA!)\n";
      r += "2) Qual sua *intenção de pagamento*?\n";
      r += "• Dinheiro: Precisa de troco? Para quanto? Ou já tem o dinheiro exato?\n";
      r += "• PIX\n";
      r += "• Cartão de crédito: informe as parcelas\n";
      r += "\n";
      r += "Após sua resposta, ajustamos os itens e o pagamento e enviamos o orçamento para sua aprovação.\n";
      r += "_Ao aprovar o orçamento você concorda com os Termos de Serviço e Garantia da F5TEC._";
    }
  } else {
    r += "Aparelho liberado para entrega após conferência dos itens acima.";
  }
  return r;
}
function secaoAgendamento() {
  if (document.getElementById("servicoEntrega").value !== "Sim") return "";
  const conf = radioValor("confirmacaoAgendamento"), novo = document.getElementById("dataHoraColetaTecnico").value.trim();
  let r = "*📅 AGENDAMENTO DA COLETA*\n";
  r += `- Endereço: *${document.getElementById("enderecoEntrega").value || "—"}*\n`;
  if (document.getElementById("pontoReferencia").value) r += `- Referência: *${document.getElementById("pontoReferencia").value}*\n`;
  if (document.getElementById("linkLocalizacao").value) r += `- Localização: ${document.getElementById("linkLocalizacao").value}\n`;
  r += `- Preferência informada: *${formatarDataHoraLocal(document.getElementById("dataHoraRetirada").value.trim()) || "—"}*\n`;
  r += `- Confirmação: *${conf}*`;
  if (conf === "Não" && novo) {
    r += `\n\n*NOVA DATA PROPOSTA PELA ASSISTÊNCIA:* *${formatarDataHoraLocal(novo)}*`;
    r += `\nConfirmação do cliente: *${radioValor("clienteConfirmouAgendamento")}*`;
  }
  return r;
}
function secaoComodato() {
  if (!radioValor("comodato").startsWith("Sim")) return "";
  const disp = radioValor("disponibilidadeComodato");
  let r = "*📱 APARELHO RESERVA (COMODATO)*\n- Disponibilidade: *" + (disp || "—") + "*";
  if (disp === "Sim") {
    const cor = document.getElementById("comodatoCor").value;
    r += `\n- Aparelho: *${document.getElementById("comodatoMarca").value} ${document.getElementById("comodatoModelo").value}${cor ? ` (${cor})` : ""}*`;
    if (document.getElementById("comodatoObservacao").value) r += `\n- Estado: *${document.getElementById("comodatoObservacao").value}*`;
    r += `\n- Fotos do comodato anexadas acima.`;
  }
  return r;
}
function secaoComodatoDevolucao() {
  if (!radioValor("comodato").startsWith("Sim") || radioValor("disponibilidadeComodato") !== "Sim") return "";
  const estado = document.getElementById("comodatoEstadoDevolucao")?.value.trim() || "—";
  const obs = document.getElementById("comodatoObsDevolucao")?.value.trim() || "—";
  let r = "*🔄 DEVOLUÇÃO DO COMODATO*\n";
  r += `- Aparelho: *${document.getElementById("comodatoMarca").value} ${document.getElementById("comodatoModelo").value}*\n`;
  r += `- Estado na devolução: *${estado}*\n`;
  r += `- Obs.: *${obs}*`;
  return r;
}
function gerarMensagemCheckin(link) {
  const partes = ["*F5TEC — CHECK-IN*", secaoCliente(), secaoAparelho(), secaoTriagem(), secaoColetaCliente()];
  if (document.getElementById("aceiteTermos").checked) partes.push("*Termos de serviço:* Aceitos digitalmente");
  if (link) partes.push(`*LINK PARA O TÉCNICO CONTINUAR:*\n${link}\n\nEste link contém dados do cliente. Compartilhe apenas com a equipe técnica.`);
  return partes.filter(Boolean).join("\n\n");
}
function gerarMensagemTecnico(numeroOS) {
  const partes = [
    saudacaoTecnico(),
    secaoCliente(),
    secaoAparelho()
  ];
  const ag = secaoAgendamento(); if (ag) partes.push(ag);
  const co = secaoComodato(); if (co) partes.push(co);
  partes.push(secaoLaudoCompleto("hw_", "diagnostico", numeroOS, "pre"));
  const termos = obterResumoTermos(); if (termos) partes.push(termos);
  return partes.filter(Boolean).join("\n\n");
}
function gerarMensagemOrcamento(numeroOS) {
  const partes = [
    saudacaoOrcamento(),
    secaoCliente(),
    secaoAparelho(),
    secaoLaudoCompleto("hw_", "diagnostico", numeroOS, "final"),
    gerarResumoRegistrosOS(),
    gerarResumoPagamento(),
    obterResumoTermos()
  ];
  return partes.filter(Boolean).join("\n\n");
}
// NOVO: mensagem específica para orçamento reprovado
function gerarMensagemReprovacao(numeroOS) {
  const partes = [
    saudacaoReprovacao(),
    secaoCliente(),
    secaoAparelho(),
    secaoTaxasReprovado(),
    gerarResumoPagamento(),
    "*O aparelho será devolvido nas mesmas condições em que foi recebido.*",
    obterResumoTermos()
  ];
  return partes.filter(Boolean).join("\n\n");
}
function gerarMensagemLaudoSaida(numeroOS) {
  const partes = [
    saudacaoLaudoSaida(),
    secaoCliente(),
    secaoAparelho(),
    secaoLaudoCompleto("out_", "saida", numeroOS),
    gerarResumoRegistrosOS(),
    gerarResumoPagamento()
  ];
  partes.push(
    "*📦 COMO DESEJA RECEBER O APARELHO?*\n" +
    "• Retirada na loja\n" +
    "• Tele-busca e Entrega (informe endereço e melhor data/horário)\n\n" +
    "Responda esta mensagem com a sua preferência e o melhor dia/horário pra gente agendar."
  );
  return partes.filter(Boolean).join("\n\n");
}
// ATUALIZADO: mensagem de checkout agora considera o cenário de reprovação
function gerarMensagemCheckout(numeroOS) {
  const isReprovado = ehOrcamentoReprovado();
  const partes = [];

  if (isReprovado) {
    partes.push(
      `Oi, ${primeiroNomeCliente()}! 👋\n\n` +
      `Seu *${modeloAparelho()}* está sendo devolvido nas mesmas condições em que foi recebido, conforme combinado.\n` +
      `Segue abaixo o resumo do atendimento e o comprovante das taxas 👇`
    );
    partes.push("━━━━━━━━━━━━━━━━━━━━");
    partes.push(secaoCliente());
    partes.push(secaoAparelho());
    partes.push(secaoTaxasReprovado());
    partes.push(gerarResumoPagamento());
    partes.push("*O aparelho não foi submetido a nenhum procedimento de manutenção. Será entregue exatamente como recebido.*");
  } else {
    partes.push(saudacaoCheckoutFinal());
    partes.push("━━━━━━━━━━━━━━━━━━━━");
    partes.push(secaoCliente());
    partes.push(secaoAparelho());
    partes.push(secaoTriagem());
    partes.push(secaoLaudoCompleto("out_", "saida", numeroOS));
    partes.push(gerarResumoRegistrosOS());
    partes.push(gerarResumoPagamento());
  }

  const tipo = document.getElementById("tipoEntregaFinal").value;
  if (tipo) {
    let e = `*📦 ENTREGA FINAL*\n- Modalidade: *${tipo}*`;
    if (tipo === "Tele-busca e Entrega") {
      e += `\n- Endereço: *${document.getElementById("enderecoEntregaFinal").value || "—"}*`;
    }
    e += `\n- Data/hora: *${formatarDataHoraLocal(document.getElementById("dataHoraAgendamento").value.trim()) || "—"}*`;
    partes.push(e);
  }

  const comDev = secaoComodatoDevolucao(); if (comDev) partes.push(comDev);
  partes.push("━━━━━━━━━━━━━━━━━━━━");
  partes.push("*📋 TERMOS COMPLETOS DE SERVIÇO E GARANTIA*\n\n" + obterTermosCompletos());
  partes.push(
    "━━━━━━━━━━━━━━━━━━━━\n" +
    "*⭐ AVALIE NOSSO ATENDIMENTO*\n\n" +
    "Se o atendimento foi bom, sua avaliação no Google ajuda MUITO a gente a continuar crescendo:\n\n" +
    `👉 ${CFG.linkAvaliacaoGoogle}\n\n` +
    "Muito obrigado pela confiança! Volte sempre que precisar. 💙\n" +
    "_Equipe F5TEC_"
  );
  return partes.filter(Boolean).join("\n\n");
}

// ================= M4: COMPROVANTE DE REPROVAÇÃO =================
async function enviarComprovanteReprovadoWhatsApp() {
  if (!ehOrcamentoReprovado()) {
    await mostrarAlerta("Este botão só está disponível quando o orçamento está Reprovado.", "Aviso");
    return;
  }
  const taxas = registrosOS.filter(ehTaxa);
  if (!taxas.length) {
    await mostrarAlerta("Adicione as taxas (deslocamento e/ou diagnóstico) antes de enviar.", "Sem taxas");
    return;
  }
  const wpp = getWhatsappCliente();
  if (!wpp) { await mostrarAlerta("Telefone do cliente inválido. Corrija na aba 1.", "Sem WhatsApp"); return; }

  const total = taxas.reduce((s, t) => s + t.quantidade * t.valor, 0);
  const linhasTaxas = taxas.map(t => `• ${t.descricao}: ${fmtMoeda(t.quantidade * t.valor)}`).join("\n");
  const msg = `Oi, ${primeiroNomeCliente()}! 👋\n\n` +
    `Sobre o seu *${modeloAparelho()}*: como o orçamento de manutenção não foi autorizado, seguem abaixo as taxas referentes à avaliação técnica.\n\n` +
    `*COMPROVANTE DE TAXAS*\n${linhasTaxas}\n\n` +
    `*TOTAL A PAGAR: ${fmtMoeda(total)}*\n\n` +
    `${gerarResumoPagamento()}\n\n` +
    `O aparelho será entregue nas mesmas condições em que foi recebido.\n\n` +
    `Qualquer dúvida, estamos à disposição!\n_Equipe F5TEC_`;
  abrirWhatsApp(`https://wa.me/${wpp}?text=${encodeURIComponent(msg)}`);
}

async function gerarComprovanteReprovadoPDF(formato) {
  if (!ehOrcamentoReprovado()) {
    await mostrarAlerta("O comprovante só pode ser gerado quando o orçamento está Reprovado.", "Aviso");
    return;
  }
  const taxas = registrosOS.filter(ehTaxa);
  if (!taxas.length) {
    await mostrarAlerta("Adicione as taxas antes de gerar o comprovante.", "Sem taxas");
    return;
  }
  const { jsPDF } = window.jspdf || {};
  if (!jsPDF) { await mostrarAlerta("PDF não carregado.", "Erro"); return; }

  const total = taxas.reduce((s, t) => s + t.quantidade * t.valor, 0);
  const nomeCliente = document.getElementById("cliente").value.trim() || "—";
  const cpfCliente = document.getElementById("cpf").value.trim() || "—";
  const telefoneCliente = document.getElementById("telefone").value.trim() || "—";
  const aparelho = modeloAparelho();
  const formaPag = document.getElementById("formaPagamento").value || "A definir";
  const numero = osSessaoNumero || "(em aberto)";
  const dataStr = new Date().toLocaleDateString("pt-BR");

  if (formato === "a4") {
    const doc = new jsPDF({ unit: "mm", format: "a4" });
    const pageW = doc.internal.pageSize.getWidth();
    const maxW = pageW - 28;
    let y = 15;
    doc.setFontSize(14); doc.setFont("helvetica","bold");
    doc.text("F5Tec Assistência Técnica", pageW / 2, y, { align: "center" }); y += 6;
    doc.setFontSize(9); doc.setFont("helvetica","normal");
    doc.text(`CPF/CNPJ: ${CFG.cnpj} · Contato: ${CFG.telefoneContato}`, pageW / 2, y, { align: "center" }); y += 4;
    doc.text(CFG.enderecoEmpresa, pageW / 2, y, { align: "center" }); y += 6;
    doc.setDrawColor(0,0,0); doc.line(14, y, pageW - 14, y); y += 6;
    doc.setFontSize(16); doc.setFont("helvetica","bold");
    doc.text("Comprovante de Taxas", pageW / 2, y, { align: "center" }); y += 4;
    doc.setFontSize(10); doc.setFont("helvetica","normal");
    doc.text("(Orçamento de manutenção não autorizado)", pageW / 2, y, { align: "center" }); y += 8;

    doc.setFontSize(10);
    doc.text(`O.S. Nº: ${numero}`, 14, y);
    doc.text(`Data: ${dataStr}`, pageW - 14, y, { align: "right" }); y += 6;
    doc.setDrawColor(200,200,200); doc.line(14, y, pageW - 14, y); y += 6;

    doc.setFont("helvetica","bold"); doc.text("Cliente:", 14, y); y += 5;
    doc.setFont("helvetica","normal"); doc.text(`${nomeCliente}`, 14, y); y += 4;
    doc.text(`CPF: ${cpfCliente} · Tel: ${telefoneCliente}`, 14, y); y += 6;
    doc.setFont("helvetica","bold"); doc.text(`Aparelho: ${aparelho}`, 14, y); y += 8;

    doc.setFont("helvetica","bold"); doc.text("Taxas:", 14, y); y += 6;
    doc.setFont("helvetica","normal");
    taxas.forEach(t => {
      doc.text(`- ${t.descricao}`, 16, y);
      doc.text(fmtMoeda(t.quantidade * t.valor), pageW - 16, y, { align: "right" }); y += 5;
    });
    y += 2;
    doc.setDrawColor(0,0,0); doc.line(14, y, pageW - 14, y); y += 5;
    doc.setFontSize(12); doc.setFont("helvetica","bold");
    doc.text("TOTAL A PAGAR:", 14, y);
    doc.text(fmtMoeda(total), pageW - 14, y, { align: "right" }); y += 8;
    doc.setFontSize(10); doc.setFont("helvetica","normal");
    doc.text(`Forma de pagamento: ${formaPag}`, 14, y); y += 10;
    doc.setFontSize(9); doc.setFont("helvetica","italic");
    const obs = "O aparelho será devolvido nas mesmas condições em que foi recebido. Este comprovante refere-se exclusivamente às taxas de avaliação técnica (diagnóstico e/ou deslocamento) referentes ao orçamento de manutenção que não foi autorizado.";
    const lines = doc.splitTextToSize(obs, maxW);
    doc.text(lines, 14, y);
    doc.save(`F5TEC_Comprovante_${numero}_A4.pdf`);
  } else {
    const largura = formato === "58mm" ? 58 : 60;
    const doc = new jsPDF({ unit: "mm", format: [largura, 250] });
    const pageW = doc.internal.pageSize.getWidth();
    const margin = 3, maxW = pageW - margin * 2;
    let y = 8;
    const txt = (text, size = 8, style = "normal", align) => {
      doc.setFontSize(size); doc.setFont("helvetica", style);
      doc.splitTextToSize(String(text || "—"), maxW).forEach(line => {
        doc.text(line, align === "center" ? pageW / 2 : margin, y, { align: align === "center" ? "center" : "left" });
        y += 4;
      });
    };
    txt("F5Tec Assistência Técnica", 10, "bold", "center");
    txt(`CPF/CNPJ: ${CFG.cnpj}`, 7, "normal", "center");
    txt(`Contato: ${CFG.telefoneContato}`, 7, "normal", "center");
    y += 1; doc.line(margin, y, pageW - margin, y); y += 3;
    txt("COMPROVANTE DE TAXAS", 10, "bold", "center");
    txt("(Orçamento não autorizado)", 7, "italic", "center");
    y += 2;
    txt(`O.S.: ${numero}`, 7);
    txt(`Data: ${dataStr}`, 7);
    y += 1; doc.line(margin, y, pageW - margin, y); y += 3;
    txt(`Cliente: ${nomeCliente}`, 7);
    txt(`CPF: ${cpfCliente}`, 7);
    txt(`Tel: ${telefoneCliente}`, 7);
    txt(`Aparelho: ${aparelho}`, 7);
    y += 1; doc.line(margin, y, pageW - margin, y); y += 3;
    txt("TAXAS", 8, "bold");
    taxas.forEach(t => {
      txt(`- ${t.descricao}`, 7);
      txt(`  ${fmtMoeda(t.quantidade * t.valor)}`, 7, "bold");
    });
    y += 1; doc.line(margin, y, pageW - margin, y); y += 2;
    txt(`TOTAL: ${fmtMoeda(total)}`, 10, "bold", "center");
    txt(`Pagamento: ${formaPag}`, 7, "normal", "center");
    y += 3; doc.line(margin, y, pageW - margin, y); y += 3;
    txt("O aparelho será devolvido nas mesmas condições em que foi recebido.", 6, "italic", "center");
    txt("Este comprovante refere-se apenas às taxas de avaliação técnica.", 6, "italic", "center");
    doc.save(`F5TEC_Comprovante_${numero}_${largura}mm.pdf`);
  }
}

// ================= AÇÃO: ENVIAR LAUDO DE SAÍDA ANTECIPADO =================
async function enviarLaudoSaidaAntecipado() {
  if (ehOrcamentoReprovado()) {
    await mostrarAlerta("Checkout não se aplica — orçamento reprovado. Utilize o comprovante de taxas na aba 3.", "Aviso");
    return;
  }
  if (laudoSaidaEnviado) {
    await mostrarAlerta("O laudo de saída já foi enviado ao cliente.", "Já enviado");
    return;
  }
  if (!checklistSaidaCompleto()) {
    await mostrarAlerta("Preencha todas as fotos de saída e o checklist do aparelho antes de enviar.", "Checklist incompleto");
    return;
  }
  const wpp = getWhatsappCliente();
  if (!wpp) {
    await mostrarAlerta("Telefone do cliente inválido. Corrija na aba 1.", "Sem WhatsApp");
    return;
  }
  const numero = salvarOS(osSessaoNumero ? (getHistorico().find(o => o.numero === osSessaoNumero)?.status || "Em Manutenção") : "Em Manutenção");
  const msg = gerarMensagemLaudoSaida(numero);
  try {
    await enviarMensagemComFotos(wpp, msg, obterFotosEtapaAtual());
    laudoSaidaEnviado = true;
    const h = getHistorico(), idx = h.findIndex(o => o.numero === numero);
    if (idx >= 0) {
      h[idx].checkout = { ...(h[idx].checkout || {}), laudoSaidaEnviado: true };
      setHistorico(h);
    }
    atualizarVisibilidadeEnviarLaudo();
    atualizarVisibilidadeChecklistFinalizacao();
    atualizarEstadoEnvio();
    await mostrarAlerta("Laudo de manutenção e pagamento enviados ao cliente. Aguarde a resposta com a forma de recebimento.", "Enviado");
  } catch (e) {
    console.error(e);
    await mostrarAlerta("Erro ao enviar: " + e.message, "Erro");
  }
}

// ================= GERAÇÃO DE QR CODE =================
async function gerarQRCodeDataURL(texto) {
  return new Promise((resolve) => {
    if (typeof QRCode === "undefined") { console.warn("QRCode lib não carregada"); resolve(null); return; }
    try {
      QRCode.toDataURL(texto, { width: 400, margin: 1, color: { dark: "#000000", light: "#ffffff" } }, (err, url) => {
        if (err) { console.warn("QR code falhou:", err); resolve(null); return; }
        resolve(url);
      });
    } catch (e) { console.warn("QR code exception:", e); resolve(null); }
  });
}

// ================= GERAÇÃO DE PDF =================
async function gerarPDFA4(numero, dadosCustom) {
  const os = dadosCustom || getHistorico().find(o => o.numero === numero);
  if (!os) { await mostrarAlerta("OS não encontrada.", "Erro"); return; }
  const { jsPDF } = window.jspdf || {};
  if (!jsPDF) { await mostrarAlerta("PDF não carregado.", "Erro"); return; }
  const qrUrl = await gerarQRCodeDataURL(CFG.linkAvaliacaoGoogle);
  const doc = new jsPDF({ unit:"mm", format:"a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const maxW = pageW - 28;
  let y = 15;
  doc.setFontSize(14); doc.setFont("helvetica","bold");
  doc.text("F5Tec Assistência Técnica", pageW / 2, y, { align: "center" }); y += 6;
  doc.setFontSize(9); doc.setFont("helvetica","normal");
  doc.text(`CPF/CNPJ: ${CFG.cnpj} · Contato: ${CFG.telefoneContato}`, pageW / 2, y, { align: "center" }); y += 4;
  doc.text(CFG.enderecoEmpresa, pageW / 2, y, { align: "center" }); y += 6;
  doc.setDrawColor(0,0,0); doc.line(14, y, pageW - 14, y); y += 6;
  doc.setFontSize(16); doc.setFont("helvetica","bold");
  doc.text("Ordem de Serviço", pageW / 2, y, { align: "center" }); y += 8;
  doc.setFontSize(10); doc.setFont("helvetica","normal");
  doc.text(`O.S. Nº: ${os.numero}`, 14, y);
  const dtStr = new Date(os.criadoEm).toLocaleDateString("pt-BR");
  doc.text(`Abertura: ${dtStr}`, pageW - 14, y, { align: "right" }); y += 5;
  const prev = new Date(new Date(os.criadoEm).getTime() + 90*24*60*60*1000);
  doc.text(`Garantia: ${prev.toLocaleDateString("pt-BR")}`, pageW - 14, y, { align: "right" }); y += 8;
  const secao = t => { doc.setFillColor(235,235,235); doc.rect(14, y - 4, maxW, 7, "F"); doc.setFontSize(11); doc.setFont("helvetica","bold"); doc.text(t, 16, y + 1); y += 8; };
  const campo = (label, valor) => {
    doc.setFontSize(10); doc.setFont("helvetica","bold"); doc.text(label + ":", 16, y);
    doc.setFont("helvetica","normal");
    const lines = doc.splitTextToSize(String(valor || "—"), maxW - 35);
    doc.text(lines, 45, y); y += Math.max(1, lines.length) * 5;
  };
  secao("DADOS DO CLIENTE");
  campo("Nome", os.cliente.nome);
  campo("CPF", os.cliente.cpf || "—");
  campo("Endereço", os.entrega.endereco || "Não informado");
  campo("Telefone", os.cliente.telefone);
  y += 3;
  secao("INFORMAÇÕES DO PRODUTO");
  campo("Tipo", os.aparelho.tipo);
  campo("Marca", os.aparelho.marca);
  campo("Modelo", os.aparelho.modelo);
  campo("Cor", os.aparelho.cor);
  y += 3;
  secao("DIAGNÓSTICO E SERVIÇO");
  campo("Reclamação", os.aparelho.defeito);
  const solucao = os.diagnostico?.solucaoCustom || (os.registros || []).filter(r => r.categoria === "Serviço").map(r => r.descricao).join(", ") || "A definir";
  campo("Itens arrumados", solucao);
  y += 3;
  secao("GARANTIA");
  campo("Garantia até", prev.toLocaleDateString("pt-BR") + " (90 dias)");
  y += 3;
  secao("VALORES");
  const servicos = (os.registros || []).filter(r => r.categoria === "Serviço");
  const pecas = (os.registros || []).filter(r => r.categoria === "Peça");
  doc.setFont("helvetica","bold"); doc.text("Serviços:", 16, y); y += 5;
  doc.setFont("helvetica","normal");
  servicos.forEach(s => campo("-", `${s.descricao} - ${fmtMoeda(s.quantidade * s.valor)}`));
  const totServ = servicos.reduce((t, s) => t + s.quantidade * s.valor, 0);
  doc.setFont("helvetica","bold"); doc.text(`Valor serviços: ${fmtMoeda(totServ)}`, 16, y); y += 7;
  doc.text("Peças/Produtos:", 16, y); y += 5;
  doc.setFont("helvetica","normal");
  pecas.forEach(p => campo("-", `${p.quantidade} - ${p.descricao} - ${fmtMoeda(p.valor)}`));
  const totPec = pecas.reduce((t, p) => t + p.quantidade * p.valor, 0);
  doc.setFont("helvetica","bold"); doc.text(`Valor peças/produtos: ${fmtMoeda(totPec)}`, 16, y); y += 7;
  doc.setFontSize(12); doc.text(`Valor Final: ${fmtMoeda(os.pagamento.total || (totServ + totPec))}`, 16, y); y += 6;
  doc.setFontSize(10); doc.setFont("helvetica","normal");
  doc.text(`Condição de pagamento: ${os.pagamento.forma || "Não informada"}`, 16, y); y += 8;
  if (os.observacaoPDF) {
    doc.setFont("helvetica","italic");
    const lines = doc.splitTextToSize("Obs: " + os.observacaoPDF, maxW);
    doc.text(lines, 16, y); y += Math.max(1, lines.length) * 5;
  }
  y += 6;
  if (qrUrl) {
    doc.setDrawColor(200,200,200); doc.line(14, y, pageW - 14, y); y += 6;
    doc.setFontSize(11); doc.setFont("helvetica","bold");
    doc.text("Avalie nosso atendimento no Google:", 14, y); y += 6;
    doc.addImage(qrUrl, "PNG", 14, y, 35, 35);
    doc.setFontSize(8); doc.setFont("helvetica","normal");
    const reviewLines = doc.splitTextToSize(
      "Escaneie o QR code com a câmera do celular para avaliar a F5TEC.\n" + CFG.linkAvaliacaoGoogle,
      maxW - 45
    );
    doc.text(reviewLines, 52, y + 4);
    y += 40;
  }
  y += 3;
  doc.setFontSize(9); doc.setFont("helvetica","italic");
  const notaAceite = "Documento com ACEITE DIGITAL — o cliente concordou com os Termos de Serviço e Garantia no ato do check-in via WhatsApp. Nenhuma assinatura física é necessária.";
  const lines = doc.splitTextToSize(notaAceite, maxW);
  doc.text(lines, 14, y);
  doc.save(`F5TEC_OS_${os.numero}_A4.pdf`);
}
async function gerarPDFTermico(numero, largura, dadosCustom) {
  const os = dadosCustom || getHistorico().find(o => o.numero === numero);
  if (!os) { await mostrarAlerta("OS não encontrada.", "Erro"); return; }
  const { jsPDF } = window.jspdf || {};
  if (!jsPDF) { await mostrarAlerta("PDF não carregado.", "Erro"); return; }
  const qrUrl = await gerarQRCodeDataURL(CFG.linkAvaliacaoGoogle);
  const doc = new jsPDF({ unit:"mm", format:[largura, 300] });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 3, maxW = pageW - margin * 2;
  let y = 8;
  const txt = (text, size = 8, style = "normal", align) => {
    doc.setFontSize(size); doc.setFont("helvetica", style);
    doc.splitTextToSize(String(text || "—"), maxW).forEach(line => {
      doc.text(line, align === "center" ? pageW / 2 : margin, y, { align: align === "center" ? "center" : "left" });
      y += 4;
    });
  };
  txt("F5Tec Assistência Técnica", 10, "bold", "center");
  txt(`CPF/CNPJ: ${CFG.cnpj}`, 7, "normal", "center");
  txt(`Contato: ${CFG.telefoneContato}`, 7, "normal", "center");
  y += 1; doc.line(margin, y, pageW - margin, y); y += 3;
  txt(`O.S. Nº: ${os.numero}`, 9, "bold");
  txt(`Data: ${new Date(os.criadoEm).toLocaleDateString("pt-BR")}`, 7);
  const prev = new Date(new Date(os.criadoEm).getTime() + 90*24*60*60*1000);
  txt(`Garantia: ${prev.toLocaleDateString("pt-BR")}`, 7);
  y += 1; doc.line(margin, y, pageW - margin, y); y += 3;
  txt("DADOS DO CLIENTE", 9, "bold");
  txt(`Nome: ${os.cliente.nome || "—"}`, 7);
  txt(`CPF: ${os.cliente.cpf || "—"}`, 7);
  txt(`Tel: ${os.cliente.telefone || "—"}`, 7);
  if (os.entrega.endereco) txt(`End: ${os.entrega.endereco}`, 7);
  y += 1; doc.line(margin, y, pageW - margin, y); y += 3;
  txt("INFORMAÇÕES DO PRODUTO", 9, "bold");
  txt(`Tipo: ${os.aparelho.tipo || "—"}`, 7);
  txt(`Marca: ${os.aparelho.marca || "—"}`, 7);
  txt(`Modelo: ${os.aparelho.modelo || "—"}`, 7);
  txt(`Cor: ${os.aparelho.cor || "—"}`, 7);
  y += 1; doc.line(margin, y, pageW - margin, y); y += 3;
  txt("DIAGNÓSTICO E SERVIÇO", 9, "bold");
  txt(`Reclamação: ${os.aparelho.defeito || "—"}`, 7);
  const solucao = os.diagnostico?.solucaoCustom || (os.registros || []).filter(r => r.categoria === "Serviço").map(r => r.descricao).join(", ") || "A definir";
  txt(`Itens arrumados: ${solucao}`, 7);
  y += 1; doc.line(margin, y, pageW - margin, y); y += 3;
  txt("GARANTIA", 9, "bold");
  txt(`Garantia até ${prev.toLocaleDateString("pt-BR")} (90 dias)`, 7);
  y += 1; doc.line(margin, y, pageW - margin, y); y += 3;
  txt("VALORES", 9, "bold");
  const servicos = (os.registros || []).filter(r => r.categoria === "Serviço");
  const pecas = (os.registros || []).filter(r => r.categoria === "Peça");
  txt("Serviços:", 8, "bold");
  servicos.forEach(s => txt(`  ${s.descricao} - ${fmtMoeda(s.quantidade * s.valor)}`, 7));
  const totServ = servicos.reduce((t, s) => t + s.quantidade * s.valor, 0);
  txt(`Subtotal serviços: ${fmtMoeda(totServ)}`, 7, "bold");
  txt("Peças/Produtos:", 8, "bold");
  pecas.forEach(p => txt(`  ${p.quantidade} - ${p.descricao} - ${fmtMoeda(p.valor)}`, 7));
  const totPec = pecas.reduce((t, p) => t + p.quantidade * p.valor, 0);
  txt(`Subtotal peças: ${fmtMoeda(totPec)}`, 7, "bold");
  y += 1; doc.line(margin, y, pageW - margin, y); y += 2;
  txt(`VALOR FINAL: ${fmtMoeda(os.pagamento.total || (totServ + totPec))}`, 10, "bold", "center");
  txt(`Pagamento: ${os.pagamento.forma || "Não informada"}`, 7, "normal", "center");
  if (os.observacaoPDF) {
    y += 1;
    txt(`Obs: ${os.observacaoPDF}`, 6, "italic");
  }
  if (qrUrl) {
    y += 3; doc.line(margin, y, pageW - margin, y); y += 4;
    txt("AVALIE NO GOOGLE", 9, "bold", "center");
    const qrSize = largura === 58 ? 35 : 40;
    const qrX = (pageW - qrSize) / 2;
    doc.addImage(qrUrl, "PNG", qrX, y, qrSize, qrSize);
    y += qrSize + 2;
    txt("Escaneie o QR code acima", 6, "italic", "center");
  }
  y += 4;
  doc.line(margin, y, pageW - margin, y); y += 3;
  txt("Aceite digital — o cliente concordou com os Termos de Serviço e Garantia via WhatsApp.", 6, "italic", "center");
  doc.save(`F5TEC_OS_${os.numero}_${largura}mm.pdf`);
}

// ================= ENVIAR WHATSAPP (submit handler) =================
async function enviarWhatsApp(event) {
  if (event) event.preventDefault();
  if (enviando) return;

  const pronto = atualizarEstadoEnvio();
  if (!pronto) {
    validacaoIniciada = true;
    atualizarEstadoEnvio();
    irParaPrimeiraPendencia();
    return;
  }

  if (modoAtual === "cliente") {
    if (!validarCPF(document.getElementById("cpf").value)) {
      await mostrarAlerta("CPF inválido. Confira os números.", "Verifique");
      document.getElementById("cpf").focus();
      return;
    }
    if (!document.getElementById("aceiteTermos").checked) {
      await mostrarAlerta("É preciso aceitar os Termos de Serviço.", "Termos");
      return;
    }
  }

  const modosCliente = ["tecnico", "os", "checkout"];
  const numeroDestino = modosCliente.includes(modoAtual) ? getWhatsappCliente() : NUMERO_CLIENTE;
  if (modosCliente.includes(modoAtual) && !numeroDestino) {
    await mostrarAlerta("Telefone do cliente inválido. Corrija na aba 1 (Cadastro).", "WhatsApp do cliente");
    return;
  }

  enviando = true;
  const btn = document.querySelector(".btn-submit");
  const txt = document.getElementById("textoBotaoEnvio");
  btn.disabled = true;
  txt.textContent = "Preparando envio...";

  try {
    if (modoAtual === "cliente") {
      salvarOS("Em Diagnóstico");
      const link = gerarLinkCheckin("tecnico");
      const msg = gerarMensagemCheckin(link);
      abrirWhatsApp(`https://wa.me/${numeroDestino}?text=${encodeURIComponent(msg)}`);
    } else if (modoAtual === "tecnico") {
      const numero = salvarOS("Em Orçamento");
      const msg = gerarMensagemTecnico(numero);
      const fotos = obterFotosEtapaAtual();
      await enviarMensagemComFotos(numeroDestino, msg, fotos);
      preOrcamentoEnviado = true;
      marcarPreOrcamentoEnviado(numero);
      atualizarStatusReparo();
    } else if (modoAtual === "os") {
      // ATUALIZADO: roteia para mensagem de reprovação quando for o caso
      const status = ehOrcamentoReprovado() ? "Reprovado" : "Aprovado";
      const numero = salvarOS(status);
      const msg = status === "Reprovado" ? gerarMensagemReprovacao(numero) : gerarMensagemOrcamento(numero);
      abrirWhatsApp(`https://wa.me/${numeroDestino}?text=${encodeURIComponent(msg)}`);
    } else if (modoAtual === "checkout") {
      // ATUALIZADO: no modo reprovado mantém status "Reprovado" no histórico
      const statusFinal = ehOrcamentoReprovado() ? "Reprovado" : "Concluído";
      const numero = salvarOS(statusFinal);
      const msg = gerarMensagemCheckout(numero);
      const fotos = obterFotosEtapaAtual();
      await enviarMensagemComFotos(numeroDestino, msg, fotos);
    }
  } catch (e) {
    console.error(e);
    await mostrarAlerta("Erro ao enviar: " + e.message, "Erro");
  } finally {
    enviando = false;
    btn.disabled = false;
    atualizarEstadoEnvio();
  }
}

// ================= RASCUNHO =================
function salvarRascunho() {
  if (carregandoRascunho) return;
  const dados = { fields: {}, radios: {}, checks: {}, registrosOS, proximoRegistroId, moDispensada, ajustesChecklist, sequenciaPadrao, osSessaoNumero, financeiroAprovado, preOrcamentoEnviado, laudoSaidaEnviado, modoAtual, backupRegistrosReprovado, salvoEm: new Date().toISOString() };
  document.querySelectorAll("#formOS input[id], #formOS select[id], #formOS textarea[id]").forEach(el => {
    if (el.type === "file" || el.type === "radio" || el.type === "checkbox") return;
    dados.fields[el.id] = el.value;
  });
  document.querySelectorAll("#formOS input[type=radio]:checked").forEach(el => { dados.radios[el.name] = el.value; });
  document.querySelectorAll("#formOS input[type=checkbox]").forEach(el => { dados.checks[el.id] = el.checked; });
  try { localStorage.setItem(CFG.rascunhoKey, JSON.stringify(dados)); } catch {}
}
function agendarSalvamentoRascunho() {
  if (carregandoRascunho) return;
  if (salvandoRascunhoId) clearTimeout(salvandoRascunhoId);
  salvandoRascunhoId = setTimeout(() => {
    salvarRascunho();
    salvandoRascunhoId = null;
    const aviso = document.getElementById("avisoRascunho");
    if (aviso) {
      aviso.textContent = "✓ Rascunho salvo automaticamente";
      aviso.classList.remove("hidden");
      setTimeout(() => aviso.classList.add("hidden"), 2000);
    }
  }, 1500);
}
function carregarRascunho() {
  let dados;
  try { dados = JSON.parse(localStorage.getItem(CFG.rascunhoKey)); } catch { return false; }
  if (!dados) return false;
  carregandoRascunho = true;
  try {
    Object.entries(dados.fields || {}).forEach(([id, val]) => { const el = document.getElementById(id); if (el) el.value = val; });
    Object.entries(dados.radios || {}).forEach(([name, val]) => {
      const el = document.querySelector(`input[name="${name}"][value="${CSS.escape(val)}"]`);
      if (el) el.checked = true;
    });
    Object.entries(dados.checks || {}).forEach(([id, val]) => { const el = document.getElementById(id); if (el && el.type === "checkbox") el.checked = val; });
    registrosOS = Array.isArray(dados.registrosOS) ? dados.registrosOS : [];
    proximoRegistroId = Math.max(0, ...registrosOS.filter(r => typeof r.id === "number").map(r => r.id)) + 1;
    moDispensada = Boolean(dados.moDispensada);
    Object.assign(ajustesChecklist, dados.ajustesChecklist || {});
    sequenciaPadrao = Array.isArray(dados.sequenciaPadrao) ? dados.sequenciaPadrao : [];
    sequenciaPadrao.forEach(n => { const btn = document.querySelector(`.dot-btn[onclick*="addPonto(${n}"]`); if (btn) btn.classList.add("selected"); });
    osSessaoNumero = dados.osSessaoNumero || null;
    financeiroAprovado = Boolean(dados.financeiroAprovado);
    preOrcamentoEnviado = Boolean(dados.preOrcamentoEnviado);
    laudoSaidaEnviado = Boolean(dados.laudoSaidaEnviado);
    backupRegistrosReprovado = Array.isArray(dados.backupRegistrosReprovado) ? dados.backupRegistrosReprovado.map(r => ({ ...r })) : null;
    atualizarCampoAcessorios();
    atualizarCamposEntrega();
    atualizarCamposEntregaFinal();
    renderizarRegistrosOS();
    if (financeiroAprovado) {
      document.getElementById("btnModoCheckout").disabled = false;
      const btn = document.getElementById("btnAprovarFinanceiro"); btn.textContent = "✅ Aprovado (Checkout Liberado)"; btn.style.background = "#15803d";
    }
    atualizarBloqueioBancada();
    atualizarVisibilidadeEnviarLaudo();
    atualizarVisibilidadeChecklistFinalizacao();
    atualizarAreaComodatoDevolucao();
    atualizarModoCheckoutReprovado();
    const aviso = document.getElementById("avisoRascunho");
    if (aviso) { aviso.textContent = `✓ Rascunho recuperado (${new Date(dados.salvoEm).toLocaleString("pt-BR")})`; aviso.classList.remove("hidden"); }
  } finally {
    carregandoRascunho = false;
  }
  return true;
}

// ================= EDITOR DE PDF =================
function abrirMenuPDF(numero) {
  const os = getHistorico().find(o => o.numero === numero);
  if (!os) { mostrarAlerta("OS não encontrada.", "Erro"); return; }
  osEmEdicaoPDF = numero;
  document.getElementById("editCliente").value = os.cliente?.nome || "";
  document.getElementById("editCpf").value = os.cliente?.cpf || "";
  document.getElementById("editTelefone").value = os.cliente?.telefone || "";
  document.getElementById("editEndereco").value = os.entrega?.endereco || "";
  document.getElementById("editMarca").value = os.aparelho?.marca || "";
  document.getElementById("editModelo").value = os.aparelho?.modelo || "";
  document.getElementById("editCor").value = os.aparelho?.cor || "";
  document.getElementById("editTipo").value = os.aparelho?.tipo || "";
  document.getElementById("editDefeito").value = os.aparelho?.defeito || "";
  document.getElementById("editSolucao").value = os.diagnostico?.solucaoCustom || (os.registros || []).filter(r => r.categoria === "Serviço").map(r => r.descricao).join(", ") || "";
  document.getElementById("editObsPDF").value = os.observacaoPDF || "";
  document.getElementById("editFormaPagamento").value = os.pagamento?.forma || "";
  document.querySelectorAll('input[name="formatoPDF"]').forEach(r => { r.checked = r.value === "a4"; });
  document.getElementById("dialogoEditarPDF").showModal();
}
function fecharEditorPDF() {
  osEmEdicaoPDF = null;
  document.getElementById("dialogoEditarPDF").close();
}
async function aplicarEdicaoPDF() {
  if (!osEmEdicaoPDF) return;
  const numero = osEmEdicaoPDF;
  const h = getHistorico(), idx = h.findIndex(o => o.numero === numero);
  if (idx < 0) { await mostrarAlerta("OS não encontrada.", "Erro"); fecharEditorPDF(); return; }
  const os = h[idx];
  os.cliente.nome = document.getElementById("editCliente").value.trim();
  os.cliente.cpf = document.getElementById("editCpf").value.trim();
  os.cliente.telefone = document.getElementById("editTelefone").value.trim();
  os.entrega.endereco = document.getElementById("editEndereco").value.trim();
  os.aparelho.marca = document.getElementById("editMarca").value.trim();
  os.aparelho.modelo = document.getElementById("editModelo").value.trim();
  os.aparelho.cor = document.getElementById("editCor").value.trim();
  os.aparelho.tipo = document.getElementById("editTipo").value.trim();
  os.aparelho.defeito = document.getElementById("editDefeito").value.trim();
  const solucao = document.getElementById("editSolucao").value.trim();
  if (solucao) os.diagnostico = { ...(os.diagnostico || {}), solucaoCustom: solucao };
  const obsPDF = document.getElementById("editObsPDF").value.trim();
  if (obsPDF) os.observacaoPDF = obsPDF; else delete os.observacaoPDF;
  const formaEd = document.getElementById("editFormaPagamento").value;
  if (formaEd) os.pagamento = { ...(os.pagamento || {}), forma: formaEd };
  h[idx] = os; setHistorico(h);
  const formato = document.querySelector('input[name="formatoPDF"]:checked')?.value || "a4";
  fecharEditorPDF();
  if (formato === "a4") await gerarPDFA4(numero, os);
  else if (formato === "58mm") await gerarPDFTermico(numero, 58, os);
  else await gerarPDFTermico(numero, 60, os);
  renderizarHistorico();
}

// ================= AÇÕES DO HISTÓRICO =================
function alterarStatusOS(numero, novoStatus) {
  const h = getHistorico(), idx = h.findIndex(o => o.numero === numero);
  if (idx < 0) return;
  h[idx].status = novoStatus;
  h[idx].atualizadoEm = new Date().toISOString();
  setHistorico(h);
  renderizarHistorico();
}
async function excluirOS(numero) {
  const ok = await confirmarAcao(`Excluir a OS ${numero}? Esta ação não pode ser desfeita.`, "Excluir OS", "Excluir", "Cancelar");
  if (!ok) return;
  const h = getHistorico().filter(o => o.numero !== numero);
  setHistorico(h);
  if (osSessaoNumero === numero) osSessaoNumero = null;
  renderizarHistorico();
}
async function limparHistorico() {
  const ok = await confirmarAcao("Excluir TODAS as ordens do histórico? Recomendamos exportar um backup antes.", "Limpar Histórico", "Apagar tudo", "Cancelar");
  if (!ok) return;
  try { localStorage.removeItem(STORAGE_KEY); } catch {}
  osSessaoNumero = null;
  renderizarHistorico();
  mostrarAlerta("Histórico limpo.", "Pronto");
}
function carregarOSNoFormulario(numero) {
  const os = getHistorico().find(o => o.numero === numero);
  if (!os) { mostrarAlerta("OS não encontrada.", "Erro"); return; }
  osSessaoNumero = numero;
  document.getElementById("cliente").value = os.cliente?.nome || "";
  document.getElementById("cpf").value = os.cliente?.cpf || "";
  document.getElementById("telefone").value = os.cliente?.telefone || "";
  document.getElementById("telefoneAdicional").value = os.cliente?.telefoneAdicional || "";
  document.getElementById("marca").value = os.aparelho?.marca || "";
  document.getElementById("modelo").value = os.aparelho?.modelo || "";
  document.getElementById("cor").value = os.aparelho?.cor || "";
  document.getElementById("tipo").value = os.aparelho?.tipo || "";
  document.getElementById("senha").value = os.aparelho?.senha || "";
  document.getElementById("defeito").value = os.aparelho?.defeito || "";
  document.getElementById("observacao").value = os.aparelho?.observacao || "";
  document.getElementById("possuiAcessorios").value = os.aparelho?.possuiAcessorios || "";
  atualizarCampoAcessorios();
  document.getElementById("acessorios").value = os.aparelho?.acessorios || "";
  document.getElementById("servicoEntrega").value = os.entrega?.servico || "";
  atualizarCamposEntrega();
  document.getElementById("enderecoEntrega").value = os.entrega?.endereco || "";
  document.getElementById("pontoReferencia").value = os.entrega?.referencia || "";
  document.getElementById("linkLocalizacao").value = os.entrega?.link || "";
  document.getElementById("dataHoraRetirada").value = os.entrega?.dataHora || "";
  document.getElementById("dataHoraColetaTecnico").value = os.entrega?.dataHoraColetaTecnico || "";
  atualizarDiaSemanaRetirada(); atualizarDiaSemanaColeta(); atualizarResumoAgendamento();
  document.getElementById("aceiteTermos").checked = Boolean(os.termosAceitos);
  document.getElementById("tipoEntregaFinal").value = os.checkout?.tipoEntregaFinal || "";
  document.getElementById("enderecoEntregaFinal").value = os.checkout?.enderecoEntregaFinal || "";
  document.getElementById("dataHoraAgendamento").value = os.checkout?.dataHoraAgendamento || "";
  atualizarDiaSemanaAgendamento();
  document.getElementById("chkAparelhoTestado").checked = Boolean(os.checkout?.aparelhoTestado);
  document.getElementById("chkPagamentoRecebido").checked = Boolean(os.checkout?.pagamentoRecebido);
  atualizarCamposEntregaFinal();
  document.getElementById("chkComodatoRecolhido").checked = Boolean(os.comodato?.recolhido);
  if (document.getElementById("comodatoEstadoDevolucao")) document.getElementById("comodatoEstadoDevolucao").value = os.comodato?.devolucao?.estado || "";
  if (document.getElementById("comodatoObsDevolucao")) document.getElementById("comodatoObsDevolucao").value = os.comodato?.devolucao?.observacao || "";
  if (os.triagem) itensTriagem.forEach(i => {
    const v = os.triagem[i.id]; if (!v || v === "Não informado") return;
    const inp = document.querySelector(`input[name="${i.id}"][value="${CSS.escape(v)}"]`); if (inp) inp.checked = true;
  });
  if (os.checklist?.hw) Object.entries(os.checklist.hw).forEach(([name, val]) => {
    if (!val || val === "Não informado") return;
    const inp = document.querySelector(`input[name="${name}"][value="${CSS.escape(val)}"]`); if (inp) inp.checked = true;
  });
  if (os.checklist?.out) Object.entries(os.checklist.out).forEach(([name, val]) => {
    if (!val || val === "Não informado") return;
    const inp = document.querySelector(`input[name="${name}"][value="${CSS.escape(val)}"]`); if (inp) inp.checked = true;
  });
  if (os.diagnostico?.statusReparo) {
    const inp = document.querySelector(`input[name="statusReparo"][value="${CSS.escape(os.diagnostico.statusReparo)}"]`); if (inp) inp.checked = true;
  }
  if (os.entrega?.agendamentoConfirmado && os.entrega.agendamentoConfirmado !== "Não informado") {
    const inp = document.querySelector(`input[name="confirmacaoAgendamento"][value="${CSS.escape(os.entrega.agendamentoConfirmado)}"]`); if (inp) inp.checked = true;
  }
  if (os.entrega?.clienteConfirmouAgendamento && os.entrega.clienteConfirmouAgendamento !== "Não informado") {
    const inp = document.querySelector(`input[name="clienteConfirmouAgendamento"][value="${CSS.escape(os.entrega.clienteConfirmouAgendamento)}"]`); if (inp) inp.checked = true;
  }
  if (os.comodato?.disponivel != null) {
    const inp = document.querySelector(`input[name="disponibilidadeComodato"][value="${os.comodato.disponivel ? "Sim" : "Não"}"]`); if (inp) inp.checked = true;
  }
  document.getElementById("comodatoMarca").value = os.comodato?.marca || "";
  document.getElementById("comodatoModelo").value = os.comodato?.modelo || "";
  document.getElementById("comodatoCor").value = os.comodato?.cor || "";
  document.getElementById("comodatoObservacao").value = os.comodato?.observacao || "";
  document.getElementById("preOrcamentoObs").value = os.preOrcamento?.observacao || "";
  registrosOS = Array.isArray(os.registros) ? os.registros.map(r => ({ ...r })) : [];
  proximoRegistroId = Math.max(0, ...registrosOS.filter(r => typeof r.id === "number").map(r => r.id)) + 1;
  // NOVO: restaura o backup dos itens do pré-orçamento (para permitir voltar a Aprovado)
  backupRegistrosReprovado = Array.isArray(os.backupRegistrosReprovado) ? os.backupRegistrosReprovado.map(r => ({ ...r })) : null;
  reconstruirAjustesChecklist();
  if (os.pagamento?.forma) {
    document.getElementById("formaPagamento").value = os.pagamento.forma;
    if (os.pagamento.parcelas) document.getElementById("parcelasCartao").value = String(os.pagamento.parcelas);
    if (os.pagamento.taxa) document.getElementById("taxaCartao").value = String(os.pagamento.taxa).replace(".",",");
  }
  preOrcamentoEnviado = Boolean(os.preOrcamento?.enviado);
  laudoSaidaEnviado = Boolean(os.checkout?.laudoSaidaEnviado);
  renderizarRegistrosOS();
  atualizarCamposPagamento(); atualizarStatusReparo(); atualizarCamposComodato(); atualizarBloqueioBancada();
  atualizarVisibilidadeEnviarLaudo();
  atualizarVisibilidadeChecklistFinalizacao();
  atualizarAreaComodatoDevolucao();
  atualizarModoCheckoutReprovado();
  alternarModo("tecnico", true);
  setTimeout(() => window.scrollTo({ top: 0, behavior: "smooth" }), 100);
}

// ================= BACKUP =================
function baixarJSON(obj, nome) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = nome;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exportarBackup() {
  const dados = getHistorico();
  if (!dados.length) { mostrarAlerta("Nada para exportar.", "Backup"); return; }
  baixarJSON(dados, `f5tec_backup_${new Date().toISOString().slice(0,10)}.json`);
}
async function importarBackup(file) {
  if (!file) return;
  try {
    const texto = await file.text();
    const dados = JSON.parse(texto);
    if (!Array.isArray(dados)) throw new Error("Formato inválido: esperava uma lista de OS.");
    const ok = await confirmarAcao(
      `Importar ${dados.length} OS? Os registros atuais serão substituídos (backup atual será baixado antes).`,
      "Importar Backup", "Importar", "Cancelar"
    );
    if (!ok) return;
    const atuais = getHistorico();
    if (atuais.length) baixarJSON(atuais, `f5tec_backup_pre_import_${Date.now()}.json`);
    setHistorico(dados);
    renderizarHistorico();
    await mostrarAlerta(`${dados.length} OS importadas com sucesso.`, "Sucesso");
  } catch (e) {
    await mostrarAlerta("Erro ao importar: " + e.message, "Erro");
  }
}

// ================= RESET =================
async function resetarAtendimento() {
  const ok = await confirmarAcao("Resetar todos os dados do atendimento atual?", "Novo Atendimento", "Sim, resetar", "Cancelar");
  if (!ok) return;
  document.getElementById("formOS").reset();
  registrosOS = [];
  proximoRegistroId = 1;
  Object.keys(ajustesChecklist).forEach(k => delete ajustesChecklist[k]);
  moDispensada = false;
  sequenciaPadrao = [];
  document.querySelectorAll(".dot-btn").forEach(b => b.classList.remove("selected"));
  document.querySelectorAll(".foto-preview").forEach(p => p.remove());
  document.querySelectorAll('input[type="file"]').forEach(inp => { delete inp.dataset.previewReady; });
  osSessaoNumero = null;
  financeiroAprovado = false;
  preOrcamentoEnviado = false;
  laudoSaidaEnviado = false;
  validacaoIniciada = false;
  abasProtegidasDesbloqueadas = false;
  enviando = false;
  backupRegistrosReprovado = null;
  try { localStorage.removeItem(CFG.rascunhoKey); } catch {}
  const aviso = document.getElementById("avisoRascunho");
  if (aviso) aviso.classList.add("hidden");
  const btnApr = document.getElementById("btnAprovarFinanceiro");
  btnApr.textContent = "✅ Aprovar Orçamento e Liberar Checkout"; btnApr.style.background = ""; btnApr.disabled = true;
  document.getElementById("btnModoCheckout").disabled = true;
  document.getElementById("btnModoOS").disabled = true;
  atualizarCampoAcessorios();
  atualizarCamposEntrega();
  atualizarCamposEntregaFinal();
  atualizarCamposPagamento();
  renderizarRegistrosOS();
  atualizarBloqueioBancada();
  atualizarVisibilidadeEnviarLaudo();
  atualizarVisibilidadeChecklistFinalizacao();
  atualizarAreaComodatoDevolucao();
  atualizarModoCheckoutReprovado();
  alternarModo("cliente", true);
  configurarPreviewsFotos();
  atualizarEstadoEnvio();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ================= INICIALIZAÇÃO =================
(function init() {
  configurarPreviewsFotos();
  atualizarMinimoDataCalendario();
  popularParcelas();
  if (carregarRascunho()) {
    setTimeout(() => {
      const aviso = document.getElementById("avisoRascunho");
      if (aviso) setTimeout(() => aviso.classList.add("hidden"), 4000);
    }, 100);
  } else {
    carregarDadosDaURL();
  }
  atualizarBloqueioBancada();
  atualizarEstadoEnvio();
  atualizarVisibilidadeEnviarLaudo();
  atualizarVisibilidadeChecklistFinalizacao();
  atualizarAreaComodatoDevolucao();
  atualizarModoCheckoutReprovado();
})();
/* ===== FIM: script.js — Parte 2/2 ===== */