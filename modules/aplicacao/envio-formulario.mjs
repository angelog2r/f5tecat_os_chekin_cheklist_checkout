import {
  prepararComprovanteSolicitado,
  pendenciaFormatoComprovantePDF,
} from "./comprovante-pdf.mjs?v=26";
// envio-formulario: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import { NUMERO_CLIENTE, sessao, validarCPF } from "./contexto.mjs?v=26";
import {
  getWhatsappCliente,
  mostrarAlerta,
  radioValor,
} from "./dialogos.mjs?v=26";
import {
  atualizarBloqueioBancada,
  isBancadaLiberada,
} from "./agendamento-entrega.mjs?v=26";
import {
  processarOrcamentoCliente,
  voltarEdicaoOrcamento,
} from "./orcamento.mjs?v=26";
import { irParaPrimeiraPendencia } from "./diagnostico.mjs?v=26";
import { atualizarEstadoEnvio } from "./envio-estado.mjs?v=26";
import {
  desistenciaAdministrativa,
  registrarAceiteLocal,
} from "./workflow.mjs?v=26";
import {
  abrirWhatsApp,
  alternarModo,
  obterFotosAtendimentoPorCategoria,
  reservarJanelaWhatsApp,
  resumoFinalJaEnviado,
} from "./acesso-navegacao.mjs?v=26";
import { gerarLinkCheckin } from "./links-atendimento.mjs?v=26";
import { enviarMensagemComFotos } from "./fotos-interface.mjs?v=26";
import {
  getHistorico,
  atualizarVisibilidadeReenvioPreOrcamento,
} from "./historico-repositorio.mjs?v=26";
import { salvarOS } from "./historico-atendimento.mjs?v=26";
import {
  gerarMensagemCheckin,
  gerarMensagemCheckout,
} from "./mensagens.mjs?v=31.1";

import {
  atualizarEnvioTermos,
  enviarLaudoSaidaAntecipado,
  notificarCheckout,
} from "./envio-mensagens.mjs?v=26";
import { agendarSalvamentoRascunho, salvarRascunho } from "./rascunho.mjs?v=26";
import { guiaAtual } from "../ambiente.mjs?v=26";

export async function executarEnvioWhatsApp(acao, reservar = true) {
  if (!sessao.iniciarEnvio()) return false;
  let waWin = null;
  const modoInicial = sessao.obterEstado().modoAtual;
  const areas = [
    document.getElementById("formOS"),
    document.querySelector(".mode-switch"),
  ].filter(Boolean);
  const estadosInert = areas.map((el) => el.inert);
  areas.forEach((el) => {
    el.inert = true;
  });
  const botoes = [
    document.getElementById("btnEnviarTermosCompletos"),
    document.querySelector(".btn-submit"),
    document.getElementById("btnReenviarPreOrcamento"),
    document.getElementById("btnEnviarLaudoSaida"),
    document.getElementById("btnEnviarConfirmacaoColeta"),
  ].filter(Boolean);
  botoes.forEach((btn) => {
    btn.disabled = true;
    btn.setAttribute("aria-busy", "true");
  });
  document.getElementById("textoBotaoEnvio").textContent =
    "Preparando envio...";
  try {
    waWin = reservar ? reservarJanelaWhatsApp() : null;
    return await acao(waWin);
  } catch (e) {
    if (waWin && !waWin.closed) waWin.close();
    if (sessao.obterEstado().modoAtual === "checkout")
      notificarCheckout("Não foi possível concluir: " + e.message);
    else
      await mostrarAlerta(
        "Não foi possível concluir: " + e.message,
        "Envio não concluído",
      );
    return false;
  } finally {
    sessao.finalizarEnvio();
    botoes.forEach((btn) => {
      btn.disabled = false;
      btn.removeAttribute("aria-busy");
    });
    atualizarVisibilidadeReenvioPreOrcamento();
    areas.forEach((el, i) => {
      el.inert = estadosInert[i];
    });
    atualizarEstadoEnvio();
    if (
      modoInicial !== sessao.obterEstado().modoAtual &&
      sessao.obterEstado().modoAtual === "checkout"
    ) {
      document.getElementById("blocoCheckout").focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "instant" });
    } else if (
      !document.querySelector("dialog[open]") &&
      document.activeElement === document.body
    ) {
      (modoInicial === sessao.obterEstado().modoAtual
        ? document.querySelector(".btn-submit")
        : document.getElementById("menuEtapas") ||
          document.querySelector('.mode-btn[aria-selected="true"]')
      )?.focus();
    }
  }
}

export async function enviarWhatsApp(event) {
  if (event) event.preventDefault();
  if (
    sessao.obterEstado().enviando ||
    (sessao.obterEstado().modoAtual === "checkout" && resumoFinalJaEnviado())
  )
    return false;
  if (
    sessao.obterEstado().modoAtual === "os" &&
    radioValor("statusReparo") === "Reprovado"
  ) {
    voltarEdicaoOrcamento();
    return;
  }
  if (sessao.obterEstado().modoAtual === "tecnico") {
    if (!isBancadaLiberada()) {
      atualizarBloqueioBancada();
      document
        .querySelector(
          '[data-confirmacao="aparelhoRecebido"] input:not(:disabled)',
        )
        ?.focus();
      return;
    }
    alternarModo("os");
    return;
  }
  if (
    sessao.obterEstado().modoAtual === "checkout" &&
    !desistenciaAdministrativa() &&
    !estado.laudoSaidaEnviado
  )
    return enviarLaudoSaidaAntecipado();

  if (
    sessao.obterEstado().modoAtual === "checkout" &&
    pendenciaFormatoComprovantePDF()
  ) {
    const campo = document.getElementById("formatoComprovantePDF");
    guiaAtual()?.revelar(campo);
    campo.focus();
    notificarCheckout(
      "Escolha A4 ou 58 mm para o comprovante solicitado, ou registre Não se não houve solicitação.",
    );
    return false;
  }
  const pronto = atualizarEstadoEnvio();
  if (
    !pronto &&
    sessao.obterEstado().modoAtual === "checkout" &&
    estado.laudoSaidaEnviado &&
    document.getElementById("respostaAgendamentoEntrega").value !== "Sim"
  ) {
    estado.validacaoIniciada = true;
    atualizarEstadoEnvio();
    const campo = document.querySelector(
      '[data-confirmacao="respostaAgendamentoEntrega"] input',
    );
    guiaAtual()?.revelar(campo);
    campo.scrollIntoView({ block: "center", behavior: "auto" });
    campo.focus({ preventScroll: true });
    notificarCheckout(
      "Registre a resposta real do cliente ao horário de entrega / retirada. O resumo será liberado após o aceite e as conferências finais.",
    );
    return false;
  }
  if (!pronto) {
    estado.validacaoIniciada = true;
    atualizarEstadoEnvio();
    irParaPrimeiraPendencia();
    return;
  }

  if (sessao.obterEstado().modoAtual === "cliente") {
    if (!validarCPF(document.getElementById("cpf").value)) {
      await mostrarAlerta(
        "CPF inválido. Confira os dígitos informados.",
        "Verifique",
      );
      document.getElementById("cpf").focus();
      return;
    }
    if (!document.getElementById("aceiteTermos").checked) {
      await mostrarAlerta("É preciso aceitar os Termos de Serviço.", "Termos");
      return;
    }
  }

  const modosCliente = ["tecnico", "os", "checkout"],
    numeroDestino = modosCliente.includes(sessao.obterEstado().modoAtual)
      ? getWhatsappCliente()
      : NUMERO_CLIENTE;
  if (modosCliente.includes(sessao.obterEstado().modoAtual) && !numeroDestino) {
    await mostrarAlerta(
      "Telefone do cliente inválido. Corrija na aba 1 (Triagem e Check-in).",
      "WhatsApp do cliente",
    );
    return;
  }

  return executarEnvioWhatsApp(
    async (waWin) => {
      if (sessao.obterEstado().modoAtual === "cliente") {
        const statusInicial = "Pré-Check-in Recebido";
        registrarAceiteLocal();
        await salvarOS(statusInicial);
        const link = gerarLinkCheckin("tecnico");
        const msg = gerarMensagemCheckin(link);
        const url = `https://wa.me/${numeroDestino}?text=${encodeURIComponent(msg)}`;
        abrirWhatsApp(url, waWin, true);
      } else if (sessao.obterEstado().modoAtual === "os") {
        await processarOrcamentoCliente(waWin);
      } else if (sessao.obterEstado().modoAtual === "checkout") {
        const statusAnterior = estado.statusOSAtual;
        const numero = await salvarOS(statusAnterior);
        const encerramentoISO = new Date().toISOString();
        const msg = gerarMensagemCheckout(numero, encerramentoISO);
        const gruposFotos = desistenciaAdministrativa()
          ? []
          : obterFotosAtendimentoPorCategoria();
        const fotos = gruposFotos.flatMap((grupo) => grupo.arquivos);
        const categorias = gruposFotos.flatMap((grupo) =>
          grupo.arquivos.map(() => grupo.titulo),
        );
        const enviado = await enviarMensagemComFotos(
          numeroDestino,
          msg,
          fotos,
          waWin,
          categorias,
        );
        if (!enviado) {
          notificarCheckout(
            "O compartilhamento foi cancelado. O checkout continua pendente de envio.",
          );
          return;
        }
        estado.laudoSaidaEnviado = true;
        estado.resumoFinalEnviado = true;
        salvarRascunho();
        // Não oferecer outro disparo se a abertura já ocorreu e a gravação falhar.
        document.getElementById("linkWhatsAppCheckout").classList.add("hidden");
        await salvarOS(
          desistenciaAdministrativa() ||
            radioValor("statusReparo") === "Cancelamento"
            ? "Cancelado"
            : "Concluído",
          encerramentoISO,
        );
        notificarCheckout(
          "Histórico do atendimento preparado no WhatsApp. Atendimento encerrado no sistema.",
        );
        atualizarEnvioTermos();
        agendarSalvamentoRascunho();
        await prepararComprovanteSolicitado(numero);
      }
    },
    sessao.obterEstado().modoAtual !== "checkout" &&
      !(
        sessao.obterEstado().modoAtual === "os" &&
        (estado.financeiroAprovado || radioValor("statusReparo") === "Aprovado")
      ),
  );
}

export function concluirNaAbaHistorico(numero) {
  estado.filtroHistoricoAtual = "Todos";
  document.getElementById("buscaHistorico").value = "";
  alternarModo("historico", true);
  const os = getHistorico().find((o) => o.numero === numero);
  document.getElementById("btnPDFEncerramento").textContent =
    os?.checkout?.solicitacaoPDF === "Sim" &&
    ["a4", "58mm"].includes(os.checkout.formatoComprovantePDF)
      ? `Preparar novamente comprovante PDF solicitado (${os.checkout.formatoComprovantePDF === "a4" ? "A4" : "58 mm"})`
      : "Preparar PDF / escolher formato";
  const resumo = document.getElementById("resumoEncerramentoPDF");
  resumo.dataset.numero = numero;
  resumo.classList.remove("hidden");
  resumo.focus();
  resumo.scrollIntoView({ block: "center" });
  agendarSalvamentoRascunho();
}
