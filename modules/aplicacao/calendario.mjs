import { dataCivil } from "../expediente-local.mjs?v=26";
// Todos os dias podem ser agendados. Metadados de feriados legados são preservados.
export function avisoDiaComercial(data) {
  return data && !dataCivil(data) ? "Data inválida." : "";
}

// Máscara HH:MM (24 horas) para o campo de horário dos agendamentos.
// Hora de um dígito 3–9 já vira 0H (digitou 7, é 07); hora acima de 23 e
// minuto acima de 59 são corrigidos na hora; o campo nunca guarda 90:00.
export function mascararHorario(valor) {
  let digitos = String(valor || "")
    .replace(/\D/g, "")
    .slice(0, 4);
  if (!digitos) return "";
  if (digitos[0] >= "3") digitos = ("0" + digitos).slice(0, 4);
  const hora = String(Math.min(Number(digitos.slice(0, 2)), 23)).padStart(
    2,
    "0",
  );
  if (digitos.length <= 2) return hora;
  const digitosMinuto = digitos.slice(2);
  const minuto = String(Math.min(Number(digitosMinuto), 59)).padStart(
    digitosMinuto.length,
    "0",
  );
  return `${hora}:${minuto}`;
}
// Ao concluir (blur): "7" → 07:00, "930" → 09:30, "12" → 12:00 e o minuto
// incompleto é completado ("07:3" → 07:30), sempre dentro de 00:00–23:59.
export function normalizarHorario(valor) {
  let d = String(valor || "")
    .replace(/\D/g, "")
    .slice(0, 4);
  if (!d) return "";
  if (d[0] >= "3") d = ("0" + d).slice(0, 4);
  const hora = String(Math.min(Number(d.slice(0, 2)), 23)).padStart(2, "0");
  if (d.length <= 2) return `${hora}:00`;
  const minuto = String(
    Math.min(Number((d.slice(2) + "0").slice(0, 2)), 59),
  ).padStart(2, "0");
  return `${hora}:${minuto}`;
}
export function editarHorarioCalendario(finalizar = false) {
  const campo = document.getElementById("horarioRetiradaRascunho");
  campo.value = finalizar
    ? normalizarHorario(campo.value)
    : mascararHorario(campo.value);
  atualizarPreviewCalendario();
}

// calendario: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  CALENDARIOS,
  HORARIO_MAX,
  HORARIO_MIN,
  cfgCalendario,
} from "./contexto.mjs?v=26";
import {
  formatarDataHoraLocal,
  horarioComercial,
  obterDiaSemanaLocal,
  radioValor,
} from "./dialogos.mjs?v=26";
import {
  atualizarBloqueioBancada,
  atualizarConfirmacaoCliente,
} from "./agendamento-entrega.mjs?v=26";
import { atualizarEstadoEnvio } from "./envio-estado.mjs?v=26";

export function atualizarDiaSemanaCalendario(chave) {
  const cfg = cfgCalendario(chave),
    campo = document.getElementById(cfg.input);
  if (!campo) return;
  const diaSemana = obterDiaSemanaLocal(campo.value),
    valor = document.getElementById(cfg.valor),
    confirmacao = document.getElementById(cfg.confirmacao);
  if (valor)
    valor.textContent = campo.value
      ? formatarDataHoraLocal(campo.value)
      : "Selecione data e horário";
  if (confirmacao) {
    confirmacao.textContent = diaSemana
      ? "Data e horário registrados. O aceite da proposta é informado separadamente."
      : "";
    confirmacao.classList.toggle("hidden", !diaSemana);
  }
}

export function normalizarDataCalendario(valor) {
  const texto = String(valor || "").trim();
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(texto) ? texto : "";
}

export const atualizarDiaSemanaRetirada = () =>
  atualizarDiaSemanaCalendario("retirada");

export const atualizarDiaSemanaColeta = () =>
  atualizarDiaSemanaCalendario("coleta");

export const atualizarDiaSemanaAgendamento = () =>
  atualizarDiaSemanaCalendario("agendamento");

export function atualizarPreviewCalendario() {
  const cfg = cfgCalendario(estado.calendarioAtual),
    horario = document.getElementById("horarioRetiradaRascunho").value;
  const diaSemana = estado.dataRascunhoCalendario
    ? obterDiaSemanaLocal(`${estado.dataRascunhoCalendario}T00:00`)
    : "";
  const preview = document.getElementById("diaSemanaRetiradaRascunho"),
    minimo = document.getElementById(cfg.input).min;
  const inputHorario = document.getElementById("horarioRetiradaRascunho");
  inputHorario.min =
    minimo && estado.dataRascunhoCalendario === minimo.slice(0, 10)
      ? minimo.slice(11, 16)
      : "09:00";
  preview.textContent = diaSemana
    ? `Dia selecionado: ${diaSemana}${horarioComercial(horario) ? ` às ${horario}` : ""}`
    : "Selecione um dia";
  atualizarConfirmacaoCalendario();
}

export function atualizarConfirmacaoCalendario() {
  const cfg = cfgCalendario(estado.calendarioAtual),
    horario = document.getElementById("horarioRetiradaRascunho").value;
  const minimo = document.getElementById(cfg.input).min,
    valor =
      estado.dataRascunhoCalendario && horario
        ? `${estado.dataRascunhoCalendario}T${horario}`
        : "";
  const erro = document.getElementById("erroCalendarioRetirada"),
    botao = document.getElementById("confirmarDataHoraRetirada");
  const invalido = Boolean(valor && minimo && valor < minimo),
    foraComercial = Boolean(horario && !horarioComercial(horario));
  let msg = avisoDiaComercial(estado.dataRascunhoCalendario);
  if (horario && !/^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/.test(horario))
    msg = "Horário inválido. Use HH:MM, entre 00:00 e 23:59.";
  else if (foraComercial)
    msg = `Atendimento apenas das ${HORARIO_MIN}h às ${HORARIO_MAX}h.`;
  else if (invalido) msg = "Escolha um horário futuro.";
  erro.textContent = msg;
  erro.classList.toggle("hidden", !msg);
  botao.disabled =
    !valor ||
    invalido ||
    foraComercial ||
    Boolean(avisoDiaComercial(estado.dataRascunhoCalendario));
}

export function renderizarCalendario() {
  const cfg = cfgCalendario(estado.calendarioAtual),
    ano = estado.mesExibidoCalendario.getFullYear(),
    mes = estado.mesExibidoCalendario.getMonth();
  const inicioMes = new Date(ano, mes, 1),
    diasNoMes = new Date(ano, mes + 1, 0).getDate(),
    offset = (inicioMes.getDay() + 6) % 7;
  const grade = document.getElementById("calendarioRetirada"),
    minimo = document.getElementById(cfg.input).min,
    menorData = minimo ? minimo.slice(0, 10) : "";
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
    botao.setAttribute(
      "aria-label",
      new Date(ano, mes, dia).toLocaleDateString("pt-BR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
    );
    botao.setAttribute(
      "aria-pressed",
      String(data === estado.dataRascunhoCalendario),
    );
    if (data === estado.dataRascunhoCalendario) botao.classList.add("selected");
    botao.disabled = Boolean(
      (menorData && data < menorData) || avisoDiaComercial(data),
    );
    const aviso = avisoDiaComercial(data);
    if (aviso) botao.title = aviso;
    botao.dataset.data = data;
    botao.addEventListener("click", () => {
      estado.dataRascunhoCalendario = data;
      renderizarCalendario();
      grade.querySelector(`[data-data="${data}"]`)?.focus();
      atualizarPreviewCalendario();
    });
    grade.appendChild(botao);
  }
  atualizarPreviewCalendario();
}

export function atualizarMinimoDataCalendario() {
  const agora = new Date();
  const minimo = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}T${String(agora.getHours()).padStart(2, "0")}:${String(agora.getMinutes()).padStart(2, "0")}`;
  Object.values(CALENDARIOS).forEach((cfg) => {
    const campo = document.getElementById(cfg.input);
    if (campo) campo.min = minimo;
  });
}

export function abrirCalendario(chave) {
  estado.ultimoFocoAntesCalendario = document.activeElement;
  estado.calendarioAtual = chave;
  atualizarMinimoDataCalendario();
  const cfg = cfgCalendario(chave),
    valor = document.getElementById(cfg.input).value;
  estado.dataRascunhoCalendario = normalizarDataCalendario(valor)
    ? valor.slice(0, 10)
    : "";
  let horarioInicial = estado.dataRascunhoCalendario ? valor.slice(11, 16) : "";
  if (horarioInicial && !horarioComercial(horarioInicial)) horarioInicial = "";
  document.getElementById("horarioRetiradaRascunho").value = horarioInicial;
  document.getElementById("tituloCalendarioRetirada").textContent = cfg.titulo;
  const base = estado.dataRascunhoCalendario
    ? new Date(
        Number(estado.dataRascunhoCalendario.slice(0, 4)),
        Number(estado.dataRascunhoCalendario.slice(5, 7)) - 1,
        Number(estado.dataRascunhoCalendario.slice(8, 10)),
      )
    : new Date();
  estado.mesExibidoCalendario = new Date(
    base.getFullYear(),
    base.getMonth(),
    1,
  );
  const erro = document.getElementById("erroCalendarioRetirada");
  erro.textContent = "";
  erro.classList.add("hidden");
  Object.values(CALENDARIOS).forEach((c) =>
    document.getElementById(c.botao)?.setAttribute("aria-expanded", "false"),
  );
  renderizarCalendario();
  document.getElementById(cfg.botao).setAttribute("aria-expanded", "true");
  document.getElementById("dialogoDataHoraRetirada").showModal();
}

export const abrirCalendarioRetirada = () => abrirCalendario("retirada");

export function confirmarDataHoraCalendario() {
  editarHorarioCalendario(true);
  const cfg = cfgCalendario(estado.calendarioAtual),
    horario = document.getElementById("horarioRetiradaRascunho").value;
  if (!estado.dataRascunhoCalendario || !horario) {
    atualizarConfirmacaoCalendario();
    document.getElementById("horarioRetiradaRascunho").focus();
    return;
  }
  if (
    !horarioComercial(horario) ||
    avisoDiaComercial(estado.dataRascunhoCalendario)
  ) {
    atualizarConfirmacaoCalendario();
    document.getElementById("horarioRetiradaRascunho").focus();
    return;
  }
  const valor = `${estado.dataRascunhoCalendario}T${horario}`,
    minimo = document.getElementById(cfg.input).min;
  if (minimo && valor < minimo) {
    atualizarConfirmacaoCalendario();
    document.getElementById("horarioRetiradaRascunho").focus();
    return;
  }
  if (estado.calendarioAtual === "coleta") {
    if (radioValor("clienteConfirmouAgendamento") === "Propor")
      document.getElementById("origemDataColeta").value = "Cliente";
    document.querySelector(
      'input[name="clienteConfirmouAgendamento"][value="Aguardando"]',
    ).checked = true;
  }
  const campo = document.getElementById(cfg.input);
  campo.value = valor;
  campo.dispatchEvent(new Event("input", { bubbles: true }));
  campo.dispatchEvent(new Event("change", { bubbles: true }));
  document.getElementById("dialogoDataHoraRetirada").close();
}

export const confirmarDataHoraRetirada = () => confirmarDataHoraCalendario();

export function limparDataHoraCalendario() {
  const cfg = cfgCalendario(estado.calendarioAtual),
    campo = document.getElementById(cfg.input);
  campo.value = "";
  campo.dispatchEvent(new Event("input", { bubbles: true }));
  campo.dispatchEvent(new Event("change", { bubbles: true }));
  document.getElementById("dialogoDataHoraRetirada").close();
}

export const limparDataHoraRetirada = () => limparDataHoraCalendario();

export function atualizarResumoAgendamento() {
  document.getElementById("clienteAgendamento").textContent =
    document.getElementById("cliente").value.trim() || "—";
  document.getElementById("telefoneAgendamento").textContent =
    document.getElementById("telefone").value.trim() || "—";
  document.getElementById("enderecoAgendamento").textContent =
    document.getElementById("enderecoEntrega").value.trim() || "—";
  document.getElementById("referenciaAgendamento").textContent =
    document.getElementById("pontoReferencia").value.trim() || "—";
  document.getElementById("preferenciaAgendamento").textContent =
    formatarDataHoraLocal(
      document.getElementById("dataHoraRetirada").value.trim(),
    ) || "—";
}

export function atualizarCamposAgendamento() {
  const sol = document.getElementById("servicoEntrega").value === "Sim",
    res = radioValor("confirmacaoAgendamento"),
    prop = sol && res === "Não";
  document
    .getElementById("campoNovoAgendamento")
    .classList.toggle("hidden", !prop);
  document
    .getElementById("campoConfirmacaoCliente")
    .classList.toggle("hidden", !prop);
  const campo = document.getElementById("dataHoraColetaTecnico");
  campo.required = prop;
  if (res === "Sim" && campo.value) {
    campo.value = "";
    document
      .querySelectorAll('input[name="clienteConfirmouAgendamento"]')
      .forEach((r) => (r.checked = false));
    atualizarDiaSemanaColeta();
  }
  atualizarConfirmacaoCliente();
  atualizarBloqueioBancada();
  atualizarEstadoEnvio();
}
