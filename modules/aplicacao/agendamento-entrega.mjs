// agendamento-entrega: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=12";
import {
  ehPCAtual,
  modeloAparelho,
  primeiroNomeCliente,
  sessao,
} from "./contexto.mjs?v=12";
import {
  formatarDataHoraLocal,
  formatarMensagemWhatsApp,
  getWhatsappCliente,
  mostrarAlerta,
  radioValor,
  respostaEmNegritoWhatsApp,
} from "./dialogos.mjs?v=12";
import {
  atualizarVisibilidadeAgendamentoColeta,
  pendenciasComodatoTecnico,
} from "./comodato.mjs?v=12";
import { atualizarDiaSemanaAgendamento } from "./calendario.mjs?v=12";
import { atualizarVisibilidadeChecklistFinalizacao } from "./diagnostico.mjs?v=12";
import {
  atualizarEstadoEnvio,
  mostrarPendenciasDiagnostico,
} from "./envio-estado.mjs?v=12";
import {
  abrirWhatsApp,
  obterFotosComodatoEntrada,
} from "./acesso-navegacao.mjs?v=12";
import { enviarMensagemComFotos } from "./fotos-interface.mjs?v=12";
import { salvarOS } from "./historico-atendimento.mjs?v=12";
import { atualizarStatusOS } from "./historico-interface.mjs?v=12";
import { secaoStatusAtendimento } from "./mensagens.mjs?v=12";

import { notificarCheckout } from "./envio-mensagens.mjs?v=12";
import { executarEnvioWhatsApp } from "./envio-formulario.mjs?v=12";
import { salvarRascunho } from "./rascunho.mjs?v=12";

export function atualizarCamposEntregaFinal() {
  const tipo = document.getElementById("tipoEntregaFinal").value;
  const isTeleBusca = tipo === "Tele-busca e Entrega";
  const isRetirada = tipo === "Retirada na loja";
  const mostra = isTeleBusca || isRetirada;
  document
    .getElementById("camposEntregaFinal")
    .classList.toggle("hidden", !mostra);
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

export function copiarEnderecoColeta() {
  const chk = document.getElementById("chkMesmoEndereco"),
    campo = document.getElementById("enderecoEntregaFinal");
  const origem = document.getElementById("enderecoEntrega").value.trim();
  if (chk.checked) {
    if (!origem) {
      mostrarAlerta(
        "Preencha o endereço na aba 1 (Triagem e Check-in) primeiro.",
        "Endereço vazio",
      );
      chk.checked = false;
      return;
    }
    campo.value = origem;
    campo.disabled = true;
    campo.required = false;
  } else {
    campo.disabled = false;
    campo.required = true;
  }
}

export function isAgendamentoColetaConfirmado() {
  const servico = document.getElementById("servicoEntrega").value;
  if (servico !== "Sim") return true;
  const conf = radioValor("confirmacaoAgendamento");
  if (conf === "Sim") return true;
  if (conf === "Não") {
    const novaData = document
      .getElementById("dataHoraColetaTecnico")
      .value.trim();
    const clienteConf = radioValor("clienteConfirmouAgendamento");
    return Boolean(novaData) && clienteConf === "Sim";
  }
  return false;
}

export function isBancadaLiberada() {
  return (
    isAgendamentoColetaConfirmado() &&
    document.getElementById("aparelhoRecebido").checked
  );
}

export function statusAtualDaColeta() {
  if (document.getElementById("servicoEntrega").value !== "Sim")
    return "Pré-Check-in Recebido";
  if (isAgendamentoColetaConfirmado()) return "Agendamento";
  return radioValor("confirmacaoAgendamento") === "Não"
    ? "Agendamento Pendente"
    : "Pré-Check-in Recebido";
}

export function atualizarConfirmacaoCliente() {
  const doCliente =
    document.getElementById("origemDataColeta").value === "Cliente";
  document.getElementById("rotuloRespostaNovaData").textContent = doCliente
    ? "A assistência aceitou a nova data proposta pelo cliente? *"
    : "O cliente aceitou a nova data proposta pela assistência? *";
  document.getElementById("textoAceiteNovaData").textContent = doCliente
    ? "Aceito pela assistência"
    : "Aceito pelo cliente";
  document.getElementById("textoRecusaNovaData").textContent = doCliente
    ? "Recusado pela assistência"
    : "Recusado pelo cliente";
  document.getElementById("textoAguardandoNovaData").textContent = doCliente
    ? "Aguardando resposta da assistência"
    : "Aguardando resposta do cliente";
  document.getElementById("resumoStatusColeta").textContent =
    resumoAgendamentoColeta().replace(/\*/g, "");
  const campo = document.getElementById("campoConfirmacaoCliente");
  const prop =
    document.getElementById("servicoEntrega").value === "Sim" &&
    radioValor("confirmacaoAgendamento") === "Não";
  campo.classList.toggle("hidden", !prop);
  if (
    ["Pré-Check-in Recebido", "Agendamento Pendente", "Agendamento"].includes(
      estado.statusOSAtual,
    )
  ) {
    atualizarStatusOS(statusAtualDaColeta());
  }
  atualizarVisibilidadeAgendamentoColeta();
  atualizarBloqueioBancada();
  atualizarEstadoEnvio();
}

export function atualizarBloqueioBancada() {
  const aviso = document.getElementById("avisoAgendamentoPendente");
  const bloco = document.getElementById("blocoBancada");
  if (!aviso || !bloco) return;
  const agendado = isAgendamentoColetaConfirmado();
  const recebido = document.getElementById("aparelhoRecebido");
  recebido.disabled = !agendado;
  document.getElementById("ajudaRecebimentoBancada").textContent = !agendado
    ? "Confirme primeiro o agendamento da coleta."
    : "Escolha Sim somente após receber o aparelho para liberar fotos, checklist e diagnóstico.";
  const liberada = isBancadaLiberada();
  aviso.querySelector("strong").textContent = agendado
    ? "Aguardando recebimento do aparelho"
    : "Aguardando confirmação do agendamento";
  aviso.classList.toggle("hidden", liberada);
  bloco.classList.toggle("bloqueado", !liberada);
  bloco.inert = !liberada;
  if (!liberada) {
    let txt = agendado
      ? "Ao receber o aparelho, marque a confirmação acima para liberar a bancada."
      : "Confirme o horário com o cliente antes de iniciar o check-in de bancada.";
    const conf = radioValor("confirmacaoAgendamento");
    if (
      conf === "Não" &&
      document.getElementById("dataHoraColetaTecnico").value
    ) {
      const clienteConf = radioValor("clienteConfirmouAgendamento");
      if (clienteConf === "Propor")
        txt =
          "Escolha a nova data no calendário e reenvie a proposta ao cliente.";
      else if (clienteConf !== "Sim")
        txt =
          "Envie a nova proposta de data via WhatsApp e aguarde a confirmação do cliente.";
    } else if (conf === "Não")
      txt = "Selecione a nova data proposta para o cliente.";
    document.getElementById("avisoAgendamentoPendenteTexto").textContent = txt;
  }
}

export function temComodatoDisponibilizado() {
  return (
    radioValor("comodato").startsWith("Sim") &&
    radioValor("disponibilidadeComodato") === "Sim"
  );
}

export function resumoDisponibilidadeComodato() {
  if (ehPCAtual()) return "";
  if (!radioValor("comodato").startsWith("Sim"))
    return "O cliente informou que não precisa de aparelho em comodato.";
  const disponibilidade = radioValor("disponibilidadeComodato");
  if (disponibilidade === "Não")
    return "No momento, não há aparelho de comodato disponível. O atendimento seguirá sem aparelho reserva.";
  if (disponibilidade !== "Sim")
    return "A disponibilidade do aparelho de comodato ainda será confirmada.";
  const marca = document.getElementById("comodatoMarca").value.trim();
  const modelo = document.getElementById("comodatoModelo").value.trim();
  const cor = document.getElementById("comodatoCor").value.trim();
  const obs = document.getElementById("comodatoObservacao").value.trim();
  let texto = `Há aparelho de comodato disponível${marca || modelo ? `: *${`${marca} ${modelo}`.trim()}${cor ? ` (${cor})` : ""}*` : ""}.`;
  if (obs) texto += `\nEstado / Obs.: *${obs}*`;
  return texto;
}

export function resumoAgendamentoColeta() {
  const conf = radioValor("confirmacaoAgendamento"),
    preferida =
      formatarDataHoraLocal(
        document.getElementById("dataHoraRetirada").value.trim(),
      ) || "a combinar";
  let texto = `Proposta inicial do cliente: *${preferida}*.\nResposta da assistência: *${conf === "Sim" ? "Aceita" : conf === "Não" ? "Recusada" : "Aguardando análise"}*.`;
  if (conf === "Sim")
    return (
      texto + "\nHorário solicitado confirmado entre cliente e assistência."
    );
  const nova = document.getElementById("dataHoraColetaTecnico").value.trim();
  if (conf !== "Não" || !nova)
    return (
      texto +
      "\nAgendamento pendente: a assistência ainda precisa combinar o horário."
    );
  const origem = document.getElementById("origemDataColeta").value,
    resposta = radioValor("clienteConfirmouAgendamento"),
    destinatario = origem === "Cliente" ? "assistência" : "cliente";
  texto += `\nNova proposta ${origem === "Cliente" ? "do cliente" : "da assistência"}: *${formatarDataHoraLocal(nova)}*.\nResposta ${destinatario === "cliente" ? "do cliente" : "da assistência"}: *${resposta === "Sim" ? "Aceita" : resposta === "Não" || resposta === "Propor" ? "Recusada" : "Aguardando resposta"}*.`;
  if (resposta === "Sim")
    texto += "\nNovo horário confirmado entre cliente e assistência.";
  else if (["Não", "Propor"].includes(resposta))
    texto +=
      resposta === "Propor"
        ? "\nProposta recusada; registre a nova data sugerida pelo cliente antes de confirmar."
        : "\nProposta recusada; precisamos combinar outra data. Agendamento não confirmado.";
  else if (origem === "Cliente")
    texto +=
      "\nRegistramos a data sugerida por você; ela não está confirmada enquanto não houver aceite da assistência.";
  else
    texto +=
      "\nAgendamento não confirmado. Aguardamos sua resposta à proposta da assistência.";
  return texto;
}

export async function enviarConfirmacaoColeta() {
  if (sessao.obterEstado().enviando) return false;
  const coleta = document.getElementById("servicoEntrega").value === "Sim";
  if (!coleta && !radioValor("comodato").startsWith("Sim")) {
    await mostrarAlerta(
      "Selecione coleta ou solicitação de comodato na aba 1.",
      "Agendamento e comodato",
    );
    return false;
  }
  const wpp = getWhatsappCliente();
  if (!wpp) {
    await mostrarAlerta(
      "Telefone do cliente inválido ou ausente.",
      "Sem WhatsApp",
    );
    return false;
  }
  if (temComodatoDisponibilizado()) {
    const pendencias = pendenciasComodatoTecnico();
    if (pendencias.length) {
      await mostrarPendenciasDiagnostico(pendencias);
      return false;
    }
  }
  return executarEnvioWhatsApp(async (waWin) => {
    const statusColeta = coleta ? statusAtualDaColeta() : estado.statusOSAtual;
    const status =
      coleta &&
      [
        "Pré-Check-in Recebido",
        "Agendamento Pendente",
        "Em Diagnóstico",
        "Agendamento",
      ].includes(estado.statusOSAtual)
        ? statusColeta
        : estado.statusOSAtual;
    await salvarOS(status);
    const msg = `Oi, ${primeiroNomeCliente()}! Tudo bem?\n\nAtualização ${coleta ? (ehPCAtual() ? "da coleta" : "da coleta e do comodato") : "do comodato"} do seu *${modeloAparelho()}*.\n\n${secaoStatusAtendimento(status)}${coleta ? `\n\n*Agendamento de coleta*\n${resumoAgendamentoColeta()}` : ""}${ehPCAtual() ? "" : `\n\n*Comodato*\n${resumoDisponibilidadeComodato()}`}${temComodatoDisponibilizado() ? "\nFotos do aparelho em comodato nos links ao final (frente, verso e IMEI, quando anexado)." : ""}${coleta ? "\n\nPara concluir o agendamento, envie por esta conversa sua *localização fixa/atual* pelo WhatsApp. Não é necessário compartilhar a localização em tempo real." : ""}\n\nEquipe F5Tec`;
    const enviado = await enviarMensagemComFotos(
      wpp,
      formatarMensagemWhatsApp(msg),
      obterFotosComodatoEntrada(),
      waWin,
    );
    if (enviado) salvarRascunho();
    return enviado;
  });
}

export function resumoRespostaEntrega() {
  const origem = document.getElementById("origemAgendamentoEntrega").value;
  const resposta = document.getElementById("respostaAgendamentoEntrega").value;
  return `Proposta ${origem === "Cliente" ? "do cliente" : "da assistência"}. Resposta ${origem === "Cliente" ? "da assistência" : "do cliente"}: *${resposta === "Sim" ? "Aceita — horário confirmado" : resposta === "Não" ? "Recusada — combinar outra data" : "Aguardando resposta — não confirmado"}*.`;
}

export function atualizarRotuloRespostaEntrega() {
  document.getElementById("rotuloRespostaEntrega").textContent =
    document.getElementById("origemAgendamentoEntrega").value === "Cliente"
      ? "A assistência aceitou o horário proposto pelo cliente? *"
      : "O cliente aceitou o horário de entrega / retirada? *";
}

export function rotuloModalidadeEntrega(tipo) {
  return String(tipo || "").replace(/tele-busca/gi, "Tele-Busca");
}

export async function enviarConfirmacaoAgendamento() {
  const tipo = document.getElementById("tipoEntregaFinal").value;
  if (!tipo) {
    notificarCheckout(
      "Selecione primeiro como o cliente vai receber.",
      "Tipo pendente",
    );
    return;
  }
  const dataHora = document.getElementById("dataHoraAgendamento").value.trim();
  if (!dataHora) {
    notificarCheckout(
      "Selecione a data/horário do agendamento no calendário.",
      "Data pendente",
    );
    return;
  }
  const wpp = getWhatsappCliente();
  if (!wpp) {
    notificarCheckout(
      "Telefone do cliente inválido. Corrija na aba 1.",
      "Sem WhatsApp",
    );
    return;
  }
  if (document.getElementById("respostaAgendamentoEntrega").value === "Sim")
    atualizarStatusOS(
      tipo === "Tele-busca e Entrega"
        ? "Agendamento de Entrega"
        : "Check-out Concluído",
    );
  else if (estado.statusOSAtual === "Agendamento de Entrega")
    atualizarStatusOS("Check-out Concluído");
  const dataFmt = formatarDataHoraLocal(dataHora);
  let msg = `Oi, ${primeiroNomeCliente()}! Tudo bem? 👋\n\nAtualização do agendamento de entrega do seu *${modeloAparelho()}*.\n\n`;
  msg += `${secaoStatusAtendimento()}\n\n*Modalidade:* ${rotuloModalidadeEntrega(tipo)}\n*Data e horário:* ${dataFmt}\n${resumoRespostaEntrega()}\n`;
  if (tipo === "Tele-busca e Entrega")
    msg += `Endereço: ${respostaEmNegritoWhatsApp(document.getElementById("enderecoEntregaFinal").value)}\n`;
  if (temComodatoDisponibilizado())
    msg +=
      "\n*DEVOLUÇÃO DO COMODATO:* O aparelho reserva está com você. Devolva-o à assistência no momento de receber seu aparelho reparado.\n";
  if (tipo === "Tele-busca e Entrega")
    msg +=
      "\nPara concluir o agendamento, envie por esta conversa sua *localização fixa/atual* pelo WhatsApp. Não é necessário compartilhar a localização em tempo real.\n";
  if (
    document.getElementById("respostaAgendamentoEntrega").value === "Aguardando"
  )
    msg +=
      document.getElementById("origemAgendamentoEntrega").value === "Cliente"
        ? "\nA assistência ainda precisa confirmar sua proposta."
        : "\nPode confirmar para a gente? Responda *SIM* se estiver tudo certo.";
  msg += "\n\n_Equipe F5TEC_";
  await salvarOS(estado.statusOSAtual);
  salvarRascunho();
  abrirWhatsApp(
    `https://wa.me/${wpp}?text=${encodeURIComponent(formatarMensagemWhatsApp(msg))}`,
  );
}
