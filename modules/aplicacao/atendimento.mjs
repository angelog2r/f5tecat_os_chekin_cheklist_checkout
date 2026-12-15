import { restaurarSessaoAssistencia } from "./acesso-navegacao.mjs?v=26";
import {
  limparComprovantePDF,
  atualizarSolicitacaoComprovantePDF,
} from "./comprovante-pdf.mjs?v=26";
// atendimento: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  CFG,
  ajustesChecklist,
  saidaPorEscolha,
  sessao,
} from "./contexto.mjs?v=26";
import { confirmarAcao } from "./dialogos.mjs?v=26";
import { atualizarAreaComodatoDevolucao } from "./comodato.mjs?v=26";
import {
  atualizarBloqueioBancada,
  atualizarCamposEntregaFinal,
} from "./agendamento-entrega.mjs?v=26";
import {
  atualizarCamposPagamento,
  popularParcelas,
} from "./pagamento.mjs?v=26";
import { renderizarRegistrosOS } from "./registros.mjs?v=26";
import {
  atualizarPerfilAtendimento,
  atualizarCampoAcessorios,
  atualizarCamposEntrega,
} from "./checklists.mjs?v=26";
import { atualizarMinimoDataCalendario } from "./calendario.mjs?v=26";
import {
  atualizarVisibilidadeChecklistFinalizacao,
  atualizarVisibilidadeEnviarLaudo,
} from "./diagnostico.mjs?v=26";
import { atualizarEstadoEnvio } from "./envio-estado.mjs?v=26";
import { restaurarWorkflow } from "./workflow.mjs?v=26";
import { alternarModo } from "./acesso-navegacao.mjs?v=26";
import { carregarDadosDaURL } from "./links-atendimento.mjs?v=26";
import {
  configurarPreviewsFotos,
  descartarFotosRascunho,
  restaurarFotosRascunho,
} from "./fotos-interface.mjs?v=26";
import { atualizarVisibilidadeReenvioPreOrcamento } from "./historico-repositorio.mjs?v=26";
import { sincronizarStatusEtapas } from "./historico-atendimento.mjs?v=26";
import { configurarStatusWorkflow } from "./historico-interface.mjs?v=26";
import { atualizarPrioridadesChecklist } from "./escolhas-servicos.mjs?v=26";
import {
  carregarRascunho,
  prepararRascunhoDaAba,
  removerRascunhoDaAba,
  salvarRascunho,
} from "./rascunho.mjs?v=26";

export async function resetarAtendimento() {
  if (
    sessao.obterEstado().modoAtual !== "cliente" ||
    sessao.obterEstado().enviando
  )
    return;
  const ok = await confirmarAcao(
    "Reiniciar todos os dados do atendimento atual?",
    "Novo Atendimento",
    "Sim, reiniciar",
    "Cancelar",
  );
  if (!ok) return;
  reiniciarFormulario();
}

export function reiniciarFormulario() {
  limparComprovantePDF();
  clearTimeout(estado.salvandoRascunhoId);
  clearTimeout(estado.ocultarAvisoRascunhoId);
  clearTimeout(estado.debounceEnvioId);
  estado.conflitoHistorico = false;
  estado.revisaoOSSessao = null;
  estado.rascunhoInvalido = false;
  descartarFotosRascunho();
  document.getElementById("formOS").reset();
  atualizarSolicitacaoComprovantePDF();
  atualizarPerfilAtendimento({ restaurar: true });
  document.getElementById("avisoTrocaPerfil").classList.add("hidden");
  restaurarWorkflow();
  estado.registrosOS = [];
  estado.proximoRegistroId = 1;
  Object.keys(ajustesChecklist).forEach((k) => delete ajustesChecklist[k]);
  estado.moDispensada = false;
  estado.sequenciaPadrao = [];
  document.querySelectorAll(".dot-btn").forEach((b) => {
    b.classList.remove("selected");
    b.setAttribute("aria-pressed", "false");
  });
  document.querySelectorAll(".foto-preview").forEach((p) => p.remove());
  const enderecoFinal = document.getElementById("enderecoEntregaFinal");
  if (enderecoFinal) enderecoFinal.disabled = false;
  const blocoBancada = document.getElementById("blocoBancada");
  if (blocoBancada) blocoBancada.inert = false;
  document.getElementById("btnModoCheckout").disabled = true;
  document.getElementById("retornoEnvioTermos").classList.add("hidden");
  document.getElementById("retornoEnvioCheckout").classList.add("hidden");
  document.getElementById("linkWhatsAppCheckout").classList.add("hidden");
  estado.ultimoServicoAutomatico = "";
  estado.servicosManuais = false;
  atualizarPrioridadesChecklist();
  document.getElementById("resumoEncerramentoPDF").classList.add("hidden");
  saidaPorEscolha.clear();
  estado.registrosCancelados = [];
  estado.osSessaoNumero = null;
  estado.financeiroAprovado = false;
  estado.preOrcamentoEnviado = false;
  estado.preOrcamentoSalvoLocal = false;
  estado.laudoSaidaEnviado = false;
  estado.laudoSaidaSalvoLocal = false;
  estado.resumoFinalEnviado = false;
  estado.referenciaLinkPendente = null;
  estado.statusOSAtual = "Pré-Check-in Recebido";
  estado.validacaoIniciada = false;
  sessao.definirAcessoDesbloqueado(false);
  sessao.finalizarEnvio();
  sincronizarStatusEtapas(estado.statusOSAtual);
  try {
    removerRascunhoDaAba();
  } catch {
    /* Reinício visual continua se o storage estiver indisponível. */
  }
  const aviso = document.getElementById("avisoRascunho");
  if (aviso) aviso.classList.add("hidden");
  atualizarCampoAcessorios();
  atualizarCamposEntrega();
  atualizarCamposEntregaFinal();
  atualizarCamposPagamento();
  renderizarRegistrosOS();
  atualizarBloqueioBancada();
  atualizarVisibilidadeEnviarLaudo();
  atualizarVisibilidadeChecklistFinalizacao();
  atualizarAreaComodatoDevolucao();
  atualizarVisibilidadeReenvioPreOrcamento();
  alternarModo("cliente", true);
  document.dispatchEvent(new Event("darktech:reiniciar"));
  atualizarEstadoEnvio();
  window.scrollTo({
    top: 0,
    behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
  });
}

export async function inicializarAtendimento() {
  try {
    const ano = document.getElementById("anoAtual");
    if (ano) ano.textContent = String(new Date().getFullYear());
    const versao = document.getElementById("versaoSistema");
    if (versao) versao.textContent = CFG.versao || "—";
    const linkPriv = document.getElementById("linkPoliticaPrivacidade");
    if (linkPriv && CFG.politicaPrivacidade) {
      linkPriv.href = CFG.politicaPrivacidade;
      linkPriv.hidden = false;
    }
    const preparandoRascunho = prepararRascunhoDaAba();
    if (preparandoRascunho) await preparandoRascunho;
    configurarPreviewsFotos();
    atualizarMinimoDataCalendario();
    popularParcelas();
    configurarStatusWorkflow();
    window.F5TECBoot?.checkpoint(2);
    if (
      new URLSearchParams(window.location.search).has("d") ||
      new URLSearchParams(window.location.hash.slice(1)).has("d")
    )
      carregarDadosDaURL();
    else if (carregarRascunho()) {
      await restaurarFotosRascunho();
      setTimeout(() => {
        const aviso = document.getElementById("avisoRascunho");
        if (aviso) setTimeout(() => aviso.classList.add("hidden"), 4000);
      }, 100);
    }
    restaurarSessaoAssistencia();
    window.F5TECBoot?.checkpoint(3);
    atualizarBloqueioBancada();
    atualizarEstadoEnvio();
    atualizarVisibilidadeEnviarLaudo();
    atualizarVisibilidadeChecklistFinalizacao();
    atualizarAreaComodatoDevolucao();
    atualizarVisibilidadeReenvioPreOrcamento();
    document
      .getElementById("btnNovoAtendimento")
      ?.classList.toggle(
        "hidden",
        sessao.obterEstado().modoAtual !== "cliente",
      );
    window.addEventListener("beforeunload", (e) => {
      if (
        !salvarRascunho() ||
        !document
          .getElementById("salvarOSLocalAviso")
          .classList.contains("hidden")
      ) {
        e.preventDefault();
        e.returnValue = "";
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") salvarRascunho();
    });
    window.addEventListener("pagehide", salvarRascunho);
    document.dispatchEvent(new Event("f5tec:atendimento-pronto"));
    window.F5TECBoot?.ready();
  } catch {
    window.F5TECBoot?.fail();
    console.error("Erro na inicialização. Código: INICIALIZACAO_FALHOU.");
    const errEl = document.createElement("p");
    errEl.setAttribute("role", "alert");
    errEl.className = "app-startup-error";
    errEl.textContent = "Erro ao inicializar o sistema. Recarregue a página.";
    document.body.prepend(errEl);
  }
}
