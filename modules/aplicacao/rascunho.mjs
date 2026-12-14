import {
  limparComprovantePDF,
  atualizarSolicitacaoComprovantePDF,
} from "./comprovante-pdf.mjs?v=26";
// rascunho: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  CFG,
  ajustesChecklist,
  novaChaveFotosRascunho,
  saidaPorEscolha,
  sanitizarDados,
  sessao,
  validarHistorico,
} from "./contexto.mjs?v=26";
import { fmtData } from "./dialogos.mjs?v=26";
import { atualizarAreaComodatoDevolucao } from "./comodato.mjs?v=26";
import {
  atualizarBloqueioBancada,
  atualizarCamposEntregaFinal,
} from "./agendamento-entrega.mjs?v=26";
import {
  reconstruirAjustesChecklist,
  recuperarChecklistDeAjustesLegados,
  renderizarRegistrosOS,
} from "./registros.mjs?v=26";
import {
  atualizarPerfilAtendimento,
  atualizarCampoAcessorios,
  atualizarCamposEntrega,
} from "./checklists.mjs?v=26";
import {
  atualizarVisibilidadeChecklistFinalizacao,
  atualizarVisibilidadeEnviarLaudo,
  restaurarSaidaPorEscolha,
} from "./diagnostico.mjs?v=26";
import { atualizarEstadoEnvio } from "./envio-estado.mjs?v=26";
import { campoWorkflow } from "./workflow.mjs?v=26";
import { alternarModo } from "./acesso-navegacao.mjs?v=26";
import { restaurarFotosRascunho } from "./fotos-interface.mjs?v=26";
import {
  assinaturaRevisaoOS,
  atualizarVisibilidadeReenvioPreOrcamento,
  getHistorico,
} from "./historico-repositorio.mjs?v=26";
import {
  mostrarConflitoHistorico,
  sincronizarStatusEtapas,
} from "./historico-atendimento.mjs?v=26";
import { atualizarPrioridadesChecklist } from "./escolhas-servicos.mjs?v=26";
import { criarRepositorioRascunhos } from "../rascunhos.mjs?v=26";
import { criarCoordenadorRascunho } from "../rascunho-posse.mjs?v=26";
import * as formularioRascunho from "../rascunho-formulario.mjs?v=26";
import * as utilitarios from "../../utils.mjs?v=26";

export let repositorioRascunhos;

export let PREFIXO_RASCUNHOS;

export let CHAVE_SESSAO_RASCUNHO;

export let CHAVE_GERACAO_RASCUNHO;

export let coordenadorRascunho;

export const chaveRascunhoDaAba = () =>
  repositorioRascunhos.chaveDaAba(
    coordenadorRascunho.obterEstado().abaRascunho,
  );

export function adquirirPosseRascunho(candidata) {
  return coordenadorRascunho.adquirir(candidata);
}

export function prepararRascunhoDaAba() {
  return coordenadorRascunho.preparar({
    repositorio: repositorioRascunhos,
    parse: (raw) => JSON.parse(raw),
    temNovoLink: () =>
      new URLSearchParams(location.hash.slice(1)).has("d") ||
      new URLSearchParams(location.search).has("d"),
  });
}

export function outrosRascunhos() {
  return repositorioRascunhos.listarOutros(
    coordenadorRascunho.obterEstado().abaRascunho,
    (dados) =>
      `${dados.osSessaoNumero || "Sem OS"} · ${fmtData(dados.salvoEm)}`,
  );
}

export function atualizarOutrosRascunhos() {
  const area = document.getElementById("outrosRascunhos"),
    select = document.getElementById("rascunhoParaRecuperar");
  if (
    sessao.obterEstado().modoAtual !== "historico" ||
    !sessao.obterEstado().abasProtegidasDesbloqueadas
  ) {
    area.classList.add("hidden");
    return;
  }
  try {
    const itens = outrosRascunhos(),
      anterior = select.value;
    select.replaceChildren();
    for (const item of itens) {
      const opcao = document.createElement("option");
      opcao.value = item.chave;
      opcao.textContent = item.rotulo;
      select.appendChild(opcao);
    }
    if (itens.some((item) => item.chave === anterior)) select.value = anterior;
    area.classList.toggle("hidden", !itens.length);
  } catch {
    area.classList.add("hidden");
  }
}

export async function recuperarOutroRascunho() {
  if (
    sessao.obterEstado().enviando ||
    sessao.obterEstado().modoAtual !== "historico" ||
    !sessao.obterEstado().abasProtegidasDesbloqueadas
  )
    return;
  const chave = document.getElementById("rascunhoParaRecuperar").value;
  if (!outrosRascunhos().some((item) => item.chave === chave)) return;
  const raw = repositorioRascunhos.lerRaw(chave);
  if (!salvarRascunho())
    throw new Error(
      "Não foi possível preservar o atendimento atual. Libere espaço antes de recuperar outro rascunho.",
    );
  // Mantém a cópia atual e a fonte para recuperação; a edição passa a outra cópia.
  const posseAnterior = coordenadorRascunho.obterEstado();
  const preparando = adquirirPosseRascunho(novaChaveFotosRascunho());
  if (preparando) await preparando;
  if (!carregarRascunho(raw, true)) {
    coordenadorRascunho.restaurarPosse(posseAnterior);
    return;
  }
  await restaurarFotosRascunho();
  salvarRascunho();
  alternarModo("cliente", true);
  atualizarEstadoEnvio();
  atualizarOutrosRascunhos();
}

export function removerRascunhoDaAba() {
  repositorioRascunhos.removerDaAba(
    coordenadorRascunho.obterEstado().abaRascunho,
  );
}

export function salvarRascunho() {
  if (estado.carregandoRascunho || estado.rascunhoInvalido) return false;
  const dados = {
    abaRascunho: coordenadorRascunho.obterEstado().abaRascunho,
    posseRascunho: coordenadorRascunho.obterEstado().posseRascunho,
    confirmacaoRecebimentoExplicita: true,
    fields: {},
    radios: {},
    checks: {},
    chaveFotosRascunho: estado.chaveFotosRascunho,
    revisaoOSSessao: estado.revisaoOSSessao,
    conflitoHistorico: estado.conflitoHistorico,
    registrosOS: estado.registrosOS,
    registrosCancelados: estado.registrosCancelados,
    ultimoServicoAutomatico: estado.ultimoServicoAutomatico,
    servicosManuais: estado.servicosManuais,
    saidaPorEscolha: [...saidaPorEscolha],
    proximoRegistroId: estado.proximoRegistroId,
    moDispensada: estado.moDispensada,
    ajustesChecklist,
    osSessaoNumero: estado.osSessaoNumero,
    financeiroAprovado: estado.financeiroAprovado,
    preOrcamentoEnviado: estado.preOrcamentoEnviado,
    preOrcamentoSalvoLocal: estado.preOrcamentoSalvoLocal,
    laudoSaidaEnviado: estado.laudoSaidaEnviado,
    laudoSaidaSalvoLocal: estado.laudoSaidaSalvoLocal,
    resumoFinalEnviado: estado.resumoFinalEnviado,
    statusOSAtual: estado.statusOSAtual,
    modoAtual: sessao.obterEstado().modoAtual,
    salvoEm: new Date().toISOString(),
  };
  Object.assign(dados, formularioRascunho.coletarCamposRascunho(document));
  try {
    repositorioRascunhos.gravar(
      dados,
      coordenadorRascunho.obterEstado().abaRascunho,
      coordenadorRascunho.obterEstado().geracaoRascunho,
    );
    return true;
  } catch (erro) {
    if (erro.codigo === "RASCUNHO_GERACAO_ALTERADA")
      avisarFalhaRascunho(erro.message);
    return false;
  }
}

export function avisarFalhaRascunho(
  mensagem = "Rascunho inválido ou indisponível. O original foi preservado; recupere uma cópia antes de continuar.",
) {
  estado.rascunhoInvalido = true;
  const aviso = document.getElementById("avisoRascunho");
  aviso.textContent = mensagem;
  aviso.classList.add("text-danger");
  aviso.classList.remove("hidden");
}

export function agendarSalvamentoRascunho() {
  if (estado.carregandoRascunho) return;
  if (estado.salvandoRascunhoId) clearTimeout(estado.salvandoRascunhoId);
  estado.salvandoRascunhoId = setTimeout(() => {
    const salvo = salvarRascunho();
    estado.salvandoRascunhoId = null;
    const aviso = document.getElementById("avisoRascunho");
    if (aviso) {
      aviso.textContent = salvo
        ? "✓ Rascunho salvo automaticamente"
        : "Rascunho não salvo: verifique espaço e permissões do navegador.";
      aviso.classList.toggle("text-danger", !salvo);
      aviso.classList.remove("hidden");
      if (estado.ocultarAvisoRascunhoId)
        clearTimeout(estado.ocultarAvisoRascunhoId);
      estado.ocultarAvisoRascunhoId = setTimeout(
        () => aviso.classList.add("hidden"),
        2000,
      );
    }
  }, 1500);
}

export function carregarRascunho(raw, limparFormulario = false) {
  let dados;
  try {
    dados = sanitizarDados(
      JSON.parse(
        raw ??
          repositorioRascunhos.lerParaRestaurar(
            coordenadorRascunho.obterEstado().origemRascunho,
            coordenadorRascunho.obterEstado().abaRascunho,
          ),
      ),
    );
  } catch {
    avisarFalhaRascunho();
    return false;
  }
  if (!dados) return false;
  estado.carregandoRascunho = true;
  try {
    const { registrosValidados, canceladosValidados } =
      formularioRascunho.validarConteudoRascunho(dados, {
        validarHistorico: (historico) => validarHistorico(historico),
        validarRecebimentos: (recebimentos) =>
          utilitarios.validarRecebimentos(recebimentos),
        parse: (raw) => JSON.parse(raw),
      });
    if (limparFormulario) {
      document.getElementById("formOS").reset();
      document.querySelectorAll(".foto-preview").forEach((el) => el.remove());
    }
    limparComprovantePDF();
    estado.rascunhoInvalido = false;
    estado.clonarFotosAoRestaurar =
      dados.abaRascunho !== coordenadorRascunho.obterEstado().abaRascunho;
    if (
      typeof dados.chaveFotosRascunho === "string" &&
      /^[a-zA-Z0-9-]{1,80}$/.test(dados.chaveFotosRascunho)
    )
      estado.chaveFotosRascunho = dados.chaveFotosRascunho;
    formularioRascunho.restaurarCamposRascunho(
      document,
      dados,
      (valor) => CSS.escape(valor),
      () =>
        atualizarPerfilAtendimento({
          restaurar: true,
          perfil: dados.fields?.perfilChecklist,
        }),
    );
    if (
      !dados.confirmacaoRecebimentoExplicita &&
      Object.entries(dados.radios || {}).some(
        ([n, v]) =>
          n.startsWith("hw_") && ["OK", "Defeito", "Não Testado"].includes(v),
      )
    )
      campoWorkflow("aparelhoRecebido").checked = true;
    estado.registrosOS = registrosValidados;
    estado.proximoRegistroId =
      Math.max(
        0,
        ...estado.registrosOS
          .filter((r) => typeof r.id === "number")
          .map((r) => r.id),
      ) + 1;
    estado.registrosCancelados = canceladosValidados;
    restaurarSaidaPorEscolha(dados.saidaPorEscolha);
    estado.ultimoServicoAutomatico =
      typeof dados.ultimoServicoAutomatico === "string"
        ? dados.ultimoServicoAutomatico
        : "";
    estado.servicosManuais =
      typeof dados.servicosManuais === "boolean"
        ? dados.servicosManuais
        : Boolean(document.getElementById("servicosRealizados").value.trim());
    atualizarPrioridadesChecklist();
    recuperarChecklistDeAjustesLegados(dados.ajustesChecklist);
    reconstruirAjustesChecklist();
    estado.moDispensada = Boolean(dados.moDispensada);
    estado.sequenciaPadrao = [];
    estado.sequenciaPadrao.forEach((n) => {
      const btn = document.querySelector(
        `.dot-btn[data-ponto="${CSS.escape(String(n))}"]`,
      );
      if (btn) btn.classList.add("selected");
    });
    estado.osSessaoNumero =
      typeof dados.osSessaoNumero === "string" ? dados.osSessaoNumero : null;
    estado.financeiroAprovado = Boolean(dados.financeiroAprovado);
    estado.preOrcamentoEnviado = Boolean(dados.preOrcamentoEnviado);
    estado.preOrcamentoSalvoLocal = Boolean(dados.preOrcamentoSalvoLocal);
    estado.laudoSaidaEnviado = Boolean(dados.laudoSaidaEnviado);
    estado.laudoSaidaSalvoLocal = Boolean(dados.laudoSaidaSalvoLocal);
    estado.resumoFinalEnviado = Boolean(dados.resumoFinalEnviado);
    estado.statusOSAtual =
      (estado.osSessaoNumero &&
        getHistorico().find((os) => os.numero === estado.osSessaoNumero)
          ?.status) ||
      dados.statusOSAtual ||
      "Em Diagnóstico";
    sincronizarStatusEtapas(estado.statusOSAtual);
    const atual = estado.osSessaoNumero
      ? getHistorico().find((o) => o.numero === estado.osSessaoNumero)
      : null;
    estado.revisaoOSSessao =
      typeof dados.revisaoOSSessao === "string"
        ? dados.revisaoOSSessao
        : assinaturaRevisaoOS(atual);
    estado.conflitoHistorico =
      Boolean(dados.conflitoHistorico) ||
      (Boolean(estado.osSessaoNumero) &&
        assinaturaRevisaoOS(atual) !== estado.revisaoOSSessao);
    if (estado.conflitoHistorico) {
      estado.financeiroAprovado = false;
      estado.laudoSaidaEnviado = false;
      estado.laudoSaidaSalvoLocal = false;
      mostrarConflitoHistorico();
    }
    atualizarSolicitacaoComprovantePDF();
    atualizarCampoAcessorios();
    atualizarCamposEntrega();
    atualizarCamposEntregaFinal();
    renderizarRegistrosOS();
    if (estado.financeiroAprovado)
      document.getElementById("btnModoCheckout").disabled = false;
    atualizarBloqueioBancada();
    atualizarVisibilidadeEnviarLaudo();
    atualizarVisibilidadeChecklistFinalizacao();
    atualizarAreaComodatoDevolucao();
    atualizarVisibilidadeReenvioPreOrcamento();
    const aviso = document.getElementById("avisoRascunho");
    if (aviso) {
      aviso.textContent = `✓ Rascunho recuperado (${new Date(dados.salvoEm).toLocaleString("pt-BR")})`;
      aviso.classList.remove("hidden");
    }
  } catch {
    avisarFalhaRascunho();
    return false;
  } finally {
    estado.carregandoRascunho = false;
  }
  return true;
}

export function prepararRascunho() {
  repositorioRascunhos = criarRepositorioRascunhos({
    chave: CFG.rascunhoKey,
    armazenamento: {
      getItem: (chave) => localStorage.getItem(chave),
      setItem: (chave, raw) => localStorage.setItem(chave, raw),
      removeItem: (chave) => localStorage.removeItem(chave),
      key: (i) => localStorage.key(i),
      get length() {
        return localStorage.length;
      },
    },
    sessao: {
      getItem: (chave) => sessionStorage.getItem(chave),
      setItem: (chave, valor) => sessionStorage.setItem(chave, valor),
    },
    parse: (raw) => JSON.parse(raw),
    stringify: (dados) => JSON.stringify(dados),
    sanitizar: (dados) => sanitizarDados(dados),
  });
  PREFIXO_RASCUNHOS = repositorioRascunhos.chaves.prefixo;
  CHAVE_SESSAO_RASCUNHO = repositorioRascunhos.chaves.sessao;
  CHAVE_GERACAO_RASCUNHO = repositorioRascunhos.chaves.geracao;
  coordenadorRascunho = criarCoordenadorRascunho({
    prefixo: PREFIXO_RASCUNHOS,
    novaChave: novaChaveFotosRascunho,
    obterLocks: () => navigator.locks,
  });
  estado.clonarFotosAoRestaurar = false;
  estado.rascunhoInvalido = false;
}
