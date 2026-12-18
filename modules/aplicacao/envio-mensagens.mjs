// envio-mensagens: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  hardwareAtual,
  ehPCAtual,
  normalizarWhatsapp,
  obterTermosCompletos,
  sessao,
  whatsappValido,
} from "./contexto.mjs?v=26";
import { getWhatsappCliente, mostrarAlerta } from "./dialogos.mjs?v=26";
import { atualizarStatusReparo } from "./status-reparo.mjs?v=26";
import {
  atualizarVisibilidadeChecklistFinalizacao,
  atualizarVisibilidadeEnviarLaudo,
  checklistSaidaCompleto,
} from "./diagnostico.mjs?v=26";
import {
  atualizarEstadoEnvio,
  mostrarPendenciasDiagnostico,
  obterPendenciasDiagnostico,
} from "./envio-estado.mjs?v=26";
import {
  abrirWhatsApp,
  obterFotoSalva,
  obterFotosEtapaAtual,
} from "./acesso-navegacao.mjs?v=26";
import { enviarMensagemComFotos } from "./fotos-interface.mjs?v=26";
import {
  getHistorico,
  marcarPreOrcamentoEnviado,
  setHistorico,
} from "./historico-repositorio.mjs?v=26";
import { salvarOS } from "./historico-atendimento.mjs?v=26";
import { atualizarStatusOS } from "./historico-interface.mjs?v=26";
import {
  gerarMensagemLaudoSaida,
  gerarMensagemTecnico,
} from "./mensagens.mjs?v=31.1";
import {
  obterServicosRealizados,
  obterSolucaoRecomendada,
} from "./escolhas-servicos.mjs?v=26";
import {
  concluirNaAbaHistorico,
  executarEnvioWhatsApp,
} from "./envio-formulario.mjs?v=26";
import { salvarRascunho } from "./rascunho.mjs?v=26";

export function atualizarEnvioTermos() {
  const area = document.getElementById("areaEnviarTermosCompletos");
  const os = estado.osSessaoNumero
    ? getHistorico().find((item) => item.numero === estado.osSessaoNumero)
    : null;
  const mostrar = sessao.obterEstado().modoAtual === "checkout";
  area.classList.toggle("hidden", !mostrar);
  document.getElementById("btnEnviarTermosCompletos").disabled =
    sessao.obterEstado().enviando;
  document.getElementById("destinatarioTermosCompletos").textContent = os
    ? `Termos em mensagem separada — OS ${os.numero} · ${os.cliente?.nome || "Cliente"}. Não altera o aceite registrado.`
    : "Abra uma OS para enviar os termos completos em mensagem separada.";
}

export function gerarMensagemTermosCompletos(os) {
  // Reenviar o texto registrado não pode reescrever o termo histórico.
  const termos = os.termosSnapshot?.texto || obterTermosCompletos();
  if (!termos)
    throw new Error(
      "O texto completo dos termos não está disponível. Recarregue a página.",
    );
  return `*TERMOS COMPLETOS DE SERVIÇO E GARANTIA — OS ${os.numero}*\n\n${termos}`;
}

export async function enviarTermosCompletosWhatsApp() {
  if (
    sessao.obterEstado().enviando ||
    sessao.obterEstado().modoAtual !== "checkout"
  )
    return false;
  const retorno = document.getElementById("retornoEnvioTermos");
  const informar = (texto) => {
    retorno.textContent = texto;
    retorno.classList.remove("hidden");
  };
  const os = estado.osSessaoNumero
    ? getHistorico().find((item) => item.numero === estado.osSessaoNumero)
    : null;
  if (!os) {
    informar("Abra a OS do cliente antes de enviar os termos.");
    return false;
  }
  const telefone = document.getElementById("telefone").value;
  if (!whatsappValido(telefone)) {
    informar(
      "Telefone do cliente inválido. Corrija o cadastro da OS antes de enviar os termos.",
    );
    return false;
  }
  const enviado = await executarEnvioWhatsApp(async () => {
    try {
      const texto = gerarMensagemTermosCompletos(os);
      const aberto = abrirWhatsApp(
        `https://wa.me/${normalizarWhatsapp(telefone)}?text=${encodeURIComponent(texto)}`,
      );
      informar(
        aberto
          ? "Termos completos preparados no WhatsApp. Confira o texto e confirme o envio na conversa."
          : "Não foi possível abrir o WhatsApp. Tente enviar os termos novamente.",
      );
      return Boolean(aberto);
    } catch (erro) {
      informar(`Não foi possível preparar os termos: ${erro.message}`);
      return false;
    }
  }, false);
  if (enviado) concluirNaAbaHistorico(os.numero);
  return enviado;
}

export async function enviarDiagnosticoCliente(
  numeroDestino,
  waWin,
  reenvio = false,
) {
  const statusAnterior = estado.statusOSAtual;
  const numero = await salvarOS(
    [
      "Pré-Check-in Recebido",
      "Agendamento Pendente",
      "Recebido na Bancada",
      "Em Diagnóstico",
      "Agendamento",
      "Laudo Preliminar Concluído",
    ].includes(statusAnterior)
      ? "Em Orçamento"
      : statusAnterior,
  );
  const os = getHistorico().find((item) => item.numero === numero);
  // O primeiro registro continua imutável no histórico; o reenvio usa a revisão atual.
  const original = reenvio
    ? {
        registrosOriginais: os.registros,
        solucaoRecomendada: obterSolucaoRecomendada(),
      }
    : null;
  const enviado = await enviarMensagemComFotos(
    numeroDestino,
    gerarMensagemTecnico(numero, original),
    obterFotosEtapaAtual("checkin", false),
    waWin,
  );
  if (!enviado) {
    await salvarOS(statusAnterior);
    return false;
  }
  marcarPreOrcamentoEnviado(numero);
  atualizarStatusReparo();
  return true;
}

export async function reenviarPreOrcamento() {
  if (sessao.obterEstado().enviando) return false;
  if (!getWhatsappCliente()) {
    await mostrarAlerta(
      "Corrija o telefone do cliente na aba 1.",
      "Telefone inválido",
    );
    return;
  }
  const pendencias = obterPendenciasDiagnostico();
  if (pendencias.length) {
    await mostrarPendenciasDiagnostico(pendencias);
    return false;
  }
  return executarEnvioWhatsApp((waWin) =>
    enviarDiagnosticoCliente(
      getWhatsappCliente(),
      waWin,
      estado.preOrcamentoEnviado,
    ),
  );
}

export function notificarCheckout(mensagem) {
  const retorno = document.getElementById("retornoEnvioCheckout");
  retorno.textContent = mensagem;
  retorno.classList.remove("hidden");
}

export async function enviarLaudoSaidaAntecipado() {
  if (sessao.obterEstado().enviando) return false;
  if (!estado.financeiroAprovado) {
    notificarCheckout(
      "Confirme a aprovação financeira na aba 3 antes de enviar o laudo de saída.",
      "Aprovação pendente",
    );
    return;
  }
  if (!checklistSaidaCompleto()) {
    const fotosFaltantes = [
      ["fotoSaida1", "frente"],
      ["fotoSaida2", "verso"],
      ["fotoSaida7", ehPCAtual() ? "etiqueta / serial" : "IMEI"],
    ].filter(
      ([id]) =>
        !document.getElementById(id).files.length &&
        !obterFotoSalva("checkout", id),
    );
    const testeFaltante = hardwareAtual().findIndex(
      (_, i) => !document.querySelector(`input[name="out_${i}"]:checked`),
    );
    const pendencias = [];
    if (fotosFaltantes.length)
      pendencias.push(
        `foto(s) de ${fotosFaltantes.map(([, nome]) => nome).join(", ")}`,
      );
    if (testeFaltante >= 0) pendencias.push("resultados do checklist");
    notificarCheckout(
      `Antes de enviar, preencha: ${pendencias.join(" e ")}. Não é necessário escolher entrega ou retirada nesta etapa.`,
    );
    const campo = fotosFaltantes.length
      ? document.getElementById(fotosFaltantes[0][0])
      : document.querySelector(`input[name="out_${testeFaltante}"]`);
    campo?.focus({ preventScroll: true });
    campo?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }
  if (!obterServicosRealizados()) {
    notificarCheckout(
      "Registre os serviços realmente realizados pela assistência antes de enviar o Laudo.",
      "Serviços realizados",
    );
    document.getElementById("servicosRealizados").focus();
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
  return executarEnvioWhatsApp(async (waWin) => {
    const status = estado.osSessaoNumero
      ? getHistorico().find((o) => o.numero === estado.osSessaoNumero)
          ?.status || "Em Manutenção"
      : "Em Manutenção";
    const numero = await salvarOS(status),
      msg = gerarMensagemLaudoSaida(numero);
    const enviado = await enviarMensagemComFotos(
      wpp,
      msg,
      obterFotosEtapaAtual("checkout", false),
      waWin,
    );
    if (!enviado) {
      notificarCheckout(
        "O compartilhamento foi cancelado. O laudo continua pendente de envio.",
        "Envio cancelado",
      );
      return;
    }
    estado.laudoSaidaEnviado = true;
    if (status !== "Agendamento de Entrega")
      atualizarStatusOS("Check-out Concluído");
    const h = getHistorico(),
      idx = h.findIndex((o) => o.numero === numero);
    if (idx >= 0) {
      h[idx].checkout = { ...(h[idx].checkout || {}), laudoSaidaEnviado: true };
      setHistorico(h);
    }
    salvarRascunho();
    atualizarVisibilidadeEnviarLaudo();
    atualizarVisibilidadeChecklistFinalizacao();
    atualizarEstadoEnvio();
    notificarCheckout(
      document.getElementById("statusReparo").value === "Cancelamento"
        ? "Relatório de Saída sem Reparo preparado para envio ao cliente."
        : "Relatório de Reparo e Testes e resumo do pagamento preparados para envio. Aguarde a resposta do cliente com a forma de recebimento.",
    );
    document.dispatchEvent(new Event("f5tec:saida-compartilhada"));
    document.dispatchEvent(new Event("f5tec:salvar-agora"));
  }, false);
}
