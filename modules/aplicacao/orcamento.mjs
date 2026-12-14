// orcamento: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import { sessao } from "./contexto.mjs?v=26";
import {
  getWhatsappCliente,
  mostrarAlerta,
  radioValor,
} from "./dialogos.mjs?v=26";
import { isBancadaLiberada } from "./agendamento-entrega.mjs?v=26";
import { obterDadosPagamento, validarTroco } from "./pagamento.mjs?v=26";
import {
  mostrarPendenciasDiagnostico,
  obterPendenciasDiagnostico,
} from "./envio-estado.mjs?v=26";
import {
  campoWorkflow,
  desistenciaAdministrativa,
  mensagemDesistencia,
  pendenciaDesistencia,
} from "./workflow.mjs?v=26";
import { abrirWhatsApp, alternarModo } from "./acesso-navegacao.mjs?v=26";
import { getHistorico, setHistorico } from "./historico-repositorio.mjs?v=26";
import { salvarOS } from "./historico-atendimento.mjs?v=26";
import { atualizarStatusOS } from "./historico-interface.mjs?v=26";
import {
  gerarMensagemAprovacao,
  gerarMensagemCancelamento,
  gerarMensagemOrcamento,
} from "./mensagens.mjs?v=26";

import { enviarDiagnosticoCliente } from "./envio-mensagens.mjs?v=26";
import { salvarRascunho } from "./rascunho.mjs?v=26";
import { guiaAtual } from "../ambiente.mjs?v=26";

export function invalidarLaudoSaida() {
  if (!estado.laudoSaidaEnviado && !estado.laudoSaidaSalvoLocal) return;
  estado.laudoSaidaSalvoLocal = false;
  estado.laudoSaidaEnviado = false;
  if (estado.osSessaoNumero && !estado.conflitoHistorico) {
    const historico = getHistorico(),
      os = historico.find((item) => item.numero === estado.osSessaoNumero);
    if (os?.checkout) {
      os.checkout.laudoSaidaEnviado = false;
      os.checkout.laudoSaidaSalvoLocal = false;
      setHistorico(historico);
    }
  }
}

export function invalidarAprovacaoFinanceira() {
  if (!estado.financeiroAprovado) return;
  estado.financeiroAprovado = false;
  invalidarLaudoSaida();
  document.getElementById("btnModoCheckout").disabled = true;
  if (estado.osSessaoNumero && !estado.conflitoHistorico) {
    const h = getHistorico(),
      os = h.find((item) => item.numero === estado.osSessaoNumero);
    if (os) {
      os.checkout = { ...os.checkout, financeiroAprovado: false };
      setHistorico(h);
    }
  }
  if (
    [
      "Em Manutenção",
      "Concluído",
      "Entregue",
      "Check-out Concluído",
      "Agendamento de Entrega",
    ].includes(estado.statusOSAtual)
  )
    atualizarStatusOS("Em Orçamento");
}

export function primeiroPreOrcamento() {
  return (
    !estado.preOrcamentoEnviado &&
    !estado.preOrcamentoSalvoLocal &&
    ["Pendente", "Não informado", ""].includes(radioValor("statusReparo"))
  );
}

export function rotuloAcaoOrcamento() {
  if (primeiroPreOrcamento())
    return "Enviar pré-orçamento para análise do cliente";
  if (estado.financeiroAprovado) return "Continuar para o checkout";
  const resposta = radioValor("statusReparo");
  if (resposta === "Reprovado") return "Voltar para editar o pré-orçamento";
  if (resposta === "Aprovado")
    return "Confirmar aprovação do cliente e liberar checkout";
  if (resposta === "Cancelamento")
    return "Enviar cancelamento e liberar devolução";
  return "Confirmar escolhas e enviar orçamento final ao cliente";
}

export function statusTecnicoAtualizado() {
  return (
    desistenciaAdministrativa() ||
    (isBancadaLiberada() &&
      (!radioValor("comodato").startsWith("Sim") ||
        ["Sim", "Não"].includes(radioValor("disponibilidadeComodato"))))
  );
}

export function orcamentoProntoParaEnvio() {
  const d = obterDadosPagamento();
  const distancia = document.getElementById("inputDistancia");
  const distanciaValida =
    !document.getElementById("chkTaxaDeslocamento").checked ||
    (["km", "local"].includes(campoWorkflow("localidadeDeslocamento").value) &&
      (campoWorkflow("localidadeDeslocamento").value === "local" ||
        (Number(distancia.value) > 0 && distancia.checkValidity())));
  return Boolean(
    !document.querySelector(".registro-edicao [aria-invalid=true]") &&
    statusTecnicoAtualizado() &&
    document.getElementById("statusReparo").value &&
    distanciaValida &&
    d.forma &&
    d.definido &&
    (d.total > 0 ||
      (radioValor("statusReparo") === "Cancelamento" && d.total === 0)) &&
    (d.forma !== "Cartão de Crédito" || d.taxaValida) &&
    validarTroco(d.totalFinal) &&
    Number.isFinite(d.totalFinal),
  );
}

export function voltarEdicaoOrcamento() {
  invalidarAprovacaoFinanceira();
  if (sessao.obterEstado().modoAtual !== "os") alternarModo("os", true);
  guiaAtual()?.atualizar();
  const campo =
    document.querySelector(
      "#listaPecas .registro-valor-input, #listaServicos .registro-valor-input",
    ) || document.getElementById("descricaoRegistro");
  guiaAtual()?.revelar(campo);
  campo?.scrollIntoView({ block: "center", behavior: "auto" });
  campo?.focus({ preventScroll: true });
}

export async function processarOrcamentoCliente(waWin) {
  if (radioValor("statusReparo") === "Reprovado") {
    if (waWin && !waWin.closed) waWin.close();
    voltarEdicaoOrcamento();
    return false;
  }
  if (
    !statusTecnicoAtualizado() ||
    !document.getElementById("statusReparo").value
  ) {
    if (waWin && !waWin.closed) waWin.close();
    await mostrarAlerta(
      "Confirme o agendamento, o recebimento físico do aparelho e a disponibilidade do comodato na aba 2. Selecione também a resposta do cliente ao orçamento na aba 3 antes de enviar/liberar a manutenção.",
      "Status pendente",
    );
    return false;
  }
  if (estado.financeiroAprovado) {
    alternarModo("checkout", true);
    return true;
  }
  if (primeiroPreOrcamento()) {
    const pendencias = obterPendenciasDiagnostico();
    if (pendencias.length) {
      if (waWin && !waWin.closed) waWin.close();
      await mostrarPendenciasDiagnostico(pendencias);
      return false;
    }
    return enviarDiagnosticoCliente(getWhatsappCliente(), waWin);
  }
  const resposta = radioValor("statusReparo"),
    cancelado = resposta === "Cancelamento",
    aprovado = resposta === "Aprovado";
  if (aprovado) {
    const statusAnterior = estado.statusOSAtual;
    estado.financeiroAprovado = true;
    try {
      // A numeração da mensagem é a efetivamente gravada sob a trava, nunca
      // uma previsão que outra aba possa consumir durante a captura de fotos.
      const numero = await salvarOS("Em Manutenção");
      if (
        !abrirWhatsApp(
          `https://wa.me/${getWhatsappCliente()}?text=${encodeURIComponent(gerarMensagemAprovacao(numero))}`,
        )
      ) {
        estado.financeiroAprovado = false;
        await salvarOS(statusAnterior);
        return false;
      }
      document.getElementById("btnModoCheckout").disabled = false;
      salvarRascunho();
      alternarModo("checkout", true);
      return true;
    } catch (erro) {
      estado.financeiroAprovado = false;
      document.getElementById("btnModoCheckout").disabled = true;
      throw erro;
    }
  }
  if (cancelado) {
    if (desistenciaAdministrativa()) {
      const erro = pendenciaDesistencia();
      if (erro) throw new Error(erro);
      estado.financeiroAprovado = true;
      try {
        const numero = await salvarOS("Reprovado");
        if (
          !abrirWhatsApp(
            `https://wa.me/${getWhatsappCliente()}?text=${encodeURIComponent(mensagemDesistencia(numero))}`,
            waWin,
            true,
          )
        ) {
          estado.financeiroAprovado = false;
          await salvarOS("Reprovado");
          return false;
        }
        document.getElementById("btnModoCheckout").disabled = false;
        alternarModo("checkout", true);
        salvarRascunho();
        return true;
      } catch (e) {
        estado.financeiroAprovado = false;
        throw e;
      }
    }
    estado.financeiroAprovado = true;
    try {
      const numero = await salvarOS("Reprovado");
      if (
        !abrirWhatsApp(
          `https://wa.me/${getWhatsappCliente()}?text=${encodeURIComponent(gerarMensagemCancelamento(numero))}`,
          waWin,
          true,
        )
      ) {
        estado.financeiroAprovado = false;
        await salvarOS("Reprovado");
        return false;
      }
      document.getElementById("btnModoCheckout").disabled = false;
      salvarRascunho();
      alternarModo("checkout", true);
      return true;
    } catch (erro) {
      estado.financeiroAprovado = false;
      document.getElementById("btnModoCheckout").disabled = true;
      throw erro;
    }
  }
  const statusAnterior = estado.statusOSAtual;
  const numero = await salvarOS("Orçamento Final Enviado");
  const aberto = abrirWhatsApp(
    `https://wa.me/${getWhatsappCliente()}?text=${encodeURIComponent(gerarMensagemOrcamento(numero))}`,
    waWin,
    true,
  );
  if (!aberto) await salvarOS(statusAnterior);
  return aberto;
}
