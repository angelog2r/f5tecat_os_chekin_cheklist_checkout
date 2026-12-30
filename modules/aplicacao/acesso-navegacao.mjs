import {
  MODOS_ATENDIMENTO,
  MODOS_SISTEMA,
  ABAS_GESTAO,
} from "../sessao.mjs?v=26";
// acesso-navegacao: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  CFG,
  fotosComodatoEntradaIds,
  fotosComodatoSaidaIds,
  fotosEntradaIds,
  fotosSaidaCapturaIds,
  hardwareAtual,
  sessao,
  sha256,
} from "./contexto.mjs?v=26";
import { mostrarAlerta, radioValor } from "./dialogos.mjs?v=26";
import {
  atualizarAreaComodatoDevolucao,
  obterFotoReutilizadaComodato,
  podeReutilizarFotosComodato,
  atualizarCamposComodato,
  atualizarVisibilidadeAgendamentoColeta,
} from "./comodato.mjs?v=26";
import { atualizarStatusReparo } from "./status-reparo.mjs?v=26";
import {
  atualizarBloqueioBancada,
  atualizarCamposEntregaFinal,
  atualizarRotuloRespostaEntrega,
  temComodatoDisponibilizado,
} from "./agendamento-entrega.mjs?v=26";
import { invalidarLaudoSaida } from "./orcamento.mjs?v=26";
import { atualizarCamposPagamento } from "./pagamento.mjs?v=26";
import { sincronizarPecasChecklist } from "./registros.mjs?v=26";
import {
  atualizarCamposAgendamento,
  atualizarResumoAgendamento,
} from "./calendario.mjs?v=26";
import {
  atualizarAndamentoTecnico,
  atualizarVisibilidadeChecklistFinalizacao,
  atualizarVisibilidadeEnviarLaudo,
  indicesNaoReparadosPorEscolha,
  prepararCheckoutPorEscolha,
  renderizarDiagnostico,
} from "./diagnostico.mjs?v=26";
import { atualizarEstadoEnvio } from "./envio-estado.mjs?v=26";
import { retomarOSDoLink } from "./links-atendimento.mjs?v=26";
import { getHistorico } from "./historico-repositorio.mjs?v=26";
import { cacheFotosBase64 } from "./fotos-processamento.mjs?v=26";
import { renderizarHistorico } from "./historico-interface.mjs?v=26";
import { agendarSalvamentoRascunho } from "./rascunho.mjs?v=26";

// Conveniência por aba, não autenticação de servidor nem proteção contra
// alguém com acesso ao perfil/DevTools. Não guardar senha/hash na sessão.
let abrirHomeAposSenha = false;
function definirPaginaMenu(ativa) {
  const autorizada = sessao.obterEstado().abasProtegidasDesbloqueadas;
  document.body.toggleAttribute(
    "data-menu-assistencia",
    Boolean(ativa && autorizada),
  );
  const retorno = document.getElementById("retornoMenuAssistencia");
  if (retorno) retorno.hidden = !autorizada || ativa;
}
export function abrirMenuAssistencia() {
  if (!sessao.obterEstado().abasProtegidasDesbloqueadas) return;
  definirPaginaMenu(true);
  const menu = document.getElementById("acessoTecnico");
  if (menu) menu.open = true;
  document
    .getElementById("tituloMenuAssistencia")
    ?.focus({ preventScroll: true });
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
}
function chaveSessaoAssistencia() {
  return `${CFG.storageKey}:assistencia:${location.pathname}`;
}
function guardarSessaoAssistencia() {
  const autorizada = sessao.obterEstado().abasProtegidasDesbloqueadas;
  if (!autorizada) definirPaginaMenu(false);
  // A autorização vale só nesta página: recarregar ou fechar exige a senha de novo.
  try {
    sessionStorage.removeItem(chaveSessaoAssistencia());
  } catch {
    /* Sem sessão persistente, a senha será solicitada após recarregar. */
  }
  const area = document.getElementById("conteudoAssistencia");
  if (area) {
    area.hidden = !autorizada;
    area.inert = !autorizada;
  }
  document.dispatchEvent(new Event("f5tec:acesso-local"));
  const entrar = document.getElementById("entrarAssistencia");
  if (entrar) entrar.hidden = autorizada;
}
// Sem senha válida nesta página, a área técnica volta recolhida.
function recolherAreaTecnicaSemAcesso() {
  if (sessao.obterEstado().abasProtegidasDesbloqueadas) return;
  const menu = document.getElementById("acessoTecnico");
  if (menu) menu.open = false;
}
// Após fechar o diálogo, o foco volta ao controle de origem. Se ele ficou
// oculto (dentro da área técnica recolhida), o foco vai para o resumo dela.
function devolverFocoAposFechar(alvo) {
  const menu = document.getElementById("acessoTecnico");
  // Dentro de <details> fechado o controle ainda tem retângulos, mas não recebe foco.
  const oculto = Boolean(menu && !menu.open && alvo && menu.contains(alvo));
  const destino =
    alvo?.isConnected && !oculto && alvo.getClientRects().length
      ? alvo
      : menu?.querySelector(":scope > summary");
  try {
    destino?.focus();
  } catch {
    /* Destino removido da página: não interromper o fechamento. */
  }
}
export let formAcesso;

export let cancelarSenha;

export function sincronizarConfirmacoesSimNao() {
  for (const [seletor, legado] of [
    ["confirmacaoComodatoRecolhido", "chkComodatoRecolhido"],
    ["confirmacaoAparelhoTestado", "chkAparelhoTestado"],
  ]) {
    const select = document.getElementById(seletor),
      check = document.getElementById(legado);
    if (check.checked) select.value = "Sim";
    else if (select.value === "Sim") select.value = "";
  }
  document.querySelectorAll("[data-confirmacao]").forEach((group) => {
    const alvo = document.getElementById(group.dataset.confirmacao);
    const valor =
      alvo.type === "checkbox"
        ? alvo.checked
          ? "Sim"
          : group.querySelector("input:checked")?.value === "Não"
            ? "Não"
            : ""
        : alvo.value;
    group.querySelectorAll("input").forEach((radio) => {
      radio.checked = radio.value === valor;
      if (radio.disabled !== alvo.disabled) radio.disabled = alvo.disabled;
    });
  });
}

export function resumoFinalJaEnviado() {
  return (
    estado.resumoFinalEnviado ||
    Boolean(
      estado.osSessaoNumero &&
      getHistorico().find((o) => o.numero === estado.osSessaoNumero)?.checkout
        ?.resumoFinalEnviado,
    )
  );
}

export function sincronizarMenuEtapas() {
  const menu = document.getElementById("menuEtapas");
  if (!menu) return;
  menu.value = sessao.obterEstado().modoAtual;
  for (const option of menu.options)
    option.disabled = Boolean(
      document.querySelector(`.mode-btn[data-modo="${option.value}"]`)
        ?.disabled,
    );
}

export function alternarModo(modo, senhaOk) {
  if (!MODOS_SISTEMA.includes(modo)) return;
  if (
    MODOS_SISTEMA.includes(modo) &&
    modo !== "cliente" &&
    !sessao.obterEstado().abasProtegidasDesbloqueadas &&
    !senhaOk
  ) {
    estado.ultimoFocoAntesDialog = document.activeElement?.matches(
      "#entrarAssistencia",
    )
      ? document.activeElement
      : document.querySelector("#acessoTecnico > summary");
    sessao.solicitarModoProtegido(modo);
    document.getElementById("senhaAbas").value = "";
    document.getElementById("erroSenhaAbas").classList.add("hidden");
    document.getElementById("erroSenhaAbas").hidden = true;
    document.getElementById("senhaAbas").removeAttribute("aria-invalid");
    document.getElementById("dialogAcessoProtegido").showModal();
    document.getElementById("senhaAbas").focus();
    sincronizarMenuEtapas();
    return;
  }
  if (estado.referenciaLinkPendente && modo !== "cliente" && !retomarOSDoLink())
    return;
  if (senhaOk && modo !== "cliente") sessao.definirAcessoDesbloqueado(true);

  if (!MODOS_SISTEMA.includes(modo)) return;
  definirPaginaMenu(false);
  document.body.dataset.modoAtivo = modo;
  sessao.definirModo(modo);
  document.body.toggleAttribute(
    "data-acesso-tecnico",
    sessao.obterEstado().abasProtegidasDesbloqueadas,
  );
  guardarSessaoAssistencia();
  if (
    modo === "os" &&
    !estado.preOrcamentoEnviado &&
    !document.getElementById("statusReparo").value
  )
    document.getElementById("statusReparo").value = "Pendente";
  const acessoTecnico = document.getElementById("acessoTecnico");
  if (acessoTecnico)
    acessoTecnico.open = sessao.obterEstado().abasProtegidasDesbloqueadas;
  estado.validacaoIniciada = false;
  const botoes = Object.fromEntries(
    [...document.querySelectorAll(".mode-btn[data-modo]")].map((b) => [
      b.dataset.modo,
      b,
    ]),
  );
  document.getElementById("formOS").hidden = !MODOS_ATENDIMENTO.includes(modo);
  for (const painel of document.querySelectorAll("[data-aba-funcao]")) {
    const ativa = painel.dataset.abaFuncao.split(" ").includes(modo);
    painel.classList.toggle("hidden", !ativa);
    painel.inert = !ativa;
    if (ativa) painel.setAttribute("aria-labelledby", botoes[modo].id);
    for (const detalhe of painel.querySelectorAll("details[data-aba-direta]"))
      detalhe.open = ativa;
  }
  document.dispatchEvent(
    new CustomEvent("f5tec:aba-funcao", {
      detail: { modo, gestao: ABAS_GESTAO[modo] || null },
    }),
  );
  Object.values(botoes).forEach((b) => {
    b.classList.remove("active");
    b.setAttribute("aria-selected", "false");
    b.tabIndex = -1;
  });
  if (botoes[modo]) {
    botoes[modo].classList.add("active");
    botoes[modo].setAttribute("aria-selected", "true");
    botoes[modo].tabIndex = 0;
  }
  document
    .getElementById("painelCliente")
    .classList.toggle("hidden", modo !== "cliente");
  document
    .getElementById("avisoPrivacidadeCliente")
    .classList.toggle("hidden", modo !== "cliente");
  ["blocoDadosOS", "blocoTriagem", "blocoTermos"].forEach((id) =>
    document.getElementById(id).classList.toggle("hidden", modo !== "cliente"),
  );
  document
    .getElementById("blocoTecnico")
    .classList.toggle("hidden", modo !== "tecnico");
  document.getElementById("blocoOS").classList.toggle("hidden", modo !== "os");
  document
    .getElementById("statusReparoField")
    .classList.toggle("hidden", modo !== "os");
  document
    .getElementById("blocoCheckout")
    .classList.toggle("hidden", modo !== "checkout");
  document
    .getElementById("blocoHistorico")
    .classList.toggle("hidden", modo !== "historico");
  atualizarVisibilidadeAgendamentoColeta();
  atualizarResumoAgendamento();
  atualizarCamposAgendamento();
  if (modo === "tecnico") {
    const m = document.getElementById("marca").value.trim() || "—",
      mo = document.getElementById("modelo").value.trim() || "—",
      cor = document.getElementById("cor").value.trim(),
      def = document.getElementById("defeito").value.trim() || "—",
      cont = document.getElementById("tituloAparelhoConteudo");
    cont.replaceChildren();
    const l1 = document.createElement("div");
    l1.className = "aparelho-resumo-modelo";
    l1.textContent = `${m} ${mo}${cor ? ` (${cor})` : ""}`;
    const l2 = document.createElement("div");
    l2.className = "aparelho-resumo-defeito";
    const s = document.createElement("strong");
    s.textContent = "Defeito: ";
    l2.appendChild(s);
    l2.appendChild(document.createTextNode(def));
    cont.append(l1, l2);
  }
  if (modo === "checkout") prepararCheckoutPorEscolha();
  if (modo === "historico") renderizarHistorico();
  atualizarRotuloRespostaEntrega();
  atualizarCamposPagamento();
  atualizarStatusReparo();
  atualizarCamposComodato();
  atualizarBloqueioBancada();
  atualizarEstadoEnvio();
  if (modo === "checkout") {
    atualizarCamposEntregaFinal();
    atualizarVisibilidadeEnviarLaudo();
    atualizarVisibilidadeChecklistFinalizacao();
    atualizarAreaComodatoDevolucao();
  }
  const painelAtivo = document.getElementById(
    {
      cliente: "painelCliente",
      tecnico: "blocoTecnico",
      os: "blocoOS",
      checkout: "blocoCheckout",
      historico: "blocoHistorico",
    }[modo] || botoes[modo]?.getAttribute("aria-controls"),
  );
  painelAtivo?.focus({ preventScroll: true });
  sincronizarMenuEtapas();
  document.dispatchEvent(new Event("darktech:modo"));
  // Toda troca de aba começa no topo, inclusive sem o guia e no histórico.
  window.scrollTo({ top: 0, left: 0, behavior: "instant" });
}

export function addPonto(num, btn) {
  if (!estado.sequenciaPadrao.includes(num)) {
    estado.sequenciaPadrao.push(num);
    btn.classList.add("selected");
    btn.setAttribute("aria-pressed", "true");
    document.getElementById("senha").value =
      "Padrão: " + estado.sequenciaPadrao.join(" -> ");
    document
      .getElementById("senha")
      .dispatchEvent(new Event("input", { bubbles: true }));
  }
}

export function limparPadrao() {
  estado.sequenciaPadrao = [];
  document.querySelectorAll(".dot-btn").forEach((b) => {
    b.classList.remove("selected");
    b.setAttribute("aria-pressed", "false");
  });
  document.getElementById("senha").value = "";
  document
    .getElementById("senha")
    .dispatchEvent(new Event("input", { bubbles: true }));
}

export function marcarChecklistEmLote(prefixo, escolherValor) {
  let alterou = false;
  hardwareAtual().forEach((item, i) => {
    const nome = `${prefixo}_${i}`,
      valor = escolherValor(item, i, radioValor(nome));
    if (!valor) return;
    const alvo = document.querySelector(
      `input[name="${nome}"][value="${valor}"]`,
    );
    if (alvo && !alvo.checked) {
      alvo.checked = true;
      alterou = true;
    }
  });
  if (!alterou) return;
  if (prefixo === "hw") sincronizarPecasChecklist();
  else invalidarLaudoSaida();
  renderizarDiagnostico();
  atualizarAndamentoTecnico();
  atualizarEstadoEnvio();
  agendarSalvamentoRascunho();
}

export function marcarTodosOK(prefixo) {
  const adiados = prefixo === "out" ? indicesNaoReparadosPorEscolha() : [];
  marcarChecklistEmLote(prefixo, (item, i, atual) =>
    adiados.includes(i) && atual !== "Não informado"
      ? atual
      : adiados.includes(i)
        ? "Defeito"
        : item === "Botão Assistente"
          ? "Não Testado"
          : "OK",
  );
}

export function marcarTodosNaoTestados(prefixo) {
  marcarChecklistEmLote(prefixo, (item) =>
    [
      "Aro",
      "Tampa",
      "Lentes da câmera",
      "Carcaça",
      "Dobradiças (notebook)",
    ].includes(item)
      ? null
      : "Não Testado",
  );
}

export function reservarJanelaWhatsApp() {
  const janela = window.open("about:blank", "_blank");
  if (janela) janela.opener = null;
  return janela;
}

export function abrirWhatsApp(
  url,
  janela = null,
  _navegarNaJanelaAtual = false,
) {
  const destino = new URL(url);
  if (destino.protocol !== "https:" || destino.hostname !== "wa.me")
    throw new Error("Destino de compartilhamento inválido.");
  if (sessao.obterEstado().modoAtual === "checkout") {
    const link = document.getElementById("linkWhatsAppCheckout");
    link.href = url;
    link.classList.remove("hidden");
  }
  if (janela && !janela.closed) {
    janela.location.href = url;
    return true;
  }
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.classList.add("hidden");
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return true;
}

export function idsFotosOS(etapa, incluirComodato = true) {
  const ids =
    etapa === "checkin" ? [...fotosEntradaIds] : [...fotosSaidaCapturaIds];
  if (incluirComodato && temComodatoDisponibilizado()) {
    ids.push(
      ...(etapa === "checkin"
        ? fotosComodatoEntradaIds
        : fotosComodatoSaidaIds),
    );
  }
  return ids;
}

export function obterFotoSalva(etapa, inputId) {
  if (
    etapa === "checkout" &&
    document.getElementById(`reutilizar_${inputId}`)?.checked
  )
    return obterFotoReutilizadaComodato(inputId);
  if (!estado.osSessaoNumero) return null;
  const os = getHistorico().find(
    (item) => item.numero === estado.osSessaoNumero,
  );
  if (
    etapa === "checkout" &&
    os?.comodato?.devolucao?.fotosReutilizadas?.includes(inputId) &&
    (!podeReutilizarFotosComodato() ||
      !document.getElementById(`reutilizar_${inputId}`)?.checked)
  )
    return null;
  const fotos = os?.fotos?.[etapa] || [],
    indiceSalvo = os?.fotos?.indices?.[etapa]?.[inputId];
  if (Number.isInteger(indiceSalvo)) return fotos[indiceSalvo] || null;
  if (
    os?.fotos?.indices?.[etapa] &&
    Object.keys(os.fotos.indices[etapa]).length
  )
    return null;
  if (inputId.startsWith("comodato")) return null;
  const idsBase = etapa === "checkin" ? fotosEntradaIds : fotosSaidaCapturaIds;
  const indiceBase = idsBase.indexOf(inputId);
  return indiceBase < 0 ? null : fotos[indiceBase] || null;
}

export function arquivoDeFotoSalva(dataUrl, inputId) {
  const partes = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([\s\S]+)$/.exec(
    dataUrl || "",
  );
  if (!partes) return null;
  const binario = atob(partes[2]),
    bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return new File([bytes], `${inputId}.jpg`, { type: partes[1] });
}

export function obterFotosComodatoEntrada() {
  if (!temComodatoDisponibilizado()) return [];
  return fotosComodatoEntradaIds
    .map((id) => {
      const atual = document.getElementById(id)?.files?.[0];
      return atual
        ? arquivoDeFotoSalva(cacheFotosBase64.get(atual), id) || atual
        : arquivoDeFotoSalva(obterFotoSalva("checkin", id), id);
    })
    .filter(Boolean);
}

export function obterFotosAtendimentoPorCategoria() {
  const os = estado.osSessaoNumero
    ? getHistorico().find((item) => item.numero === estado.osSessaoNumero)
    : null;
  const definicoes = [
    {
      titulo: "APARELHO DO CLIENTE — ENTRADA",
      etapa: "checkin",
      ids: fotosEntradaIds,
    },
    {
      titulo: "COMODATO — ENTREGA AO CLIENTE",
      etapa: "checkin",
      ids: fotosComodatoEntradaIds,
    },
    {
      titulo: "APARELHO DO CLIENTE — SAÍDA",
      etapa: "checkout",
      ids: fotosSaidaCapturaIds,
    },
    {
      titulo: "COMODATO — DEVOLUÇÃO À ASSISTÊNCIA",
      etapa: "checkout",
      ids: fotosComodatoSaidaIds,
    },
  ];
  const usados = { checkin: new Set(), checkout: new Set() };
  const grupos = definicoes.map(({ titulo, etapa, ids }) => {
    const arquivos = [];
    const mapa = os?.fotos?.indices?.[etapa];
    for (const id of ids) {
      const indice =
        mapa && Object.keys(mapa).length
          ? mapa[id]
          : id.startsWith("comodato")
            ? undefined
            : (etapa === "checkin"
                ? fotosEntradaIds
                : fotosSaidaCapturaIds
              ).indexOf(id);
      const salvo =
        Number.isInteger(indice) && indice >= 0
          ? os?.fotos?.[etapa]?.[indice]
          : null;
      if (salvo) usados[etapa].add(indice);
      const atual = document.getElementById(id)?.files?.[0];
      const arquivo = atual
        ? arquivoDeFotoSalva(cacheFotosBase64.get(atual), id) || atual
        : arquivoDeFotoSalva(obterFotoSalva(etapa, id), id);
      if (salvo && !arquivo)
        throw new Error(
          "Uma foto salva não pôde ser preparada. Revise as fotos antes de encerrar.",
        );
      if (arquivo) arquivos.push(arquivo);
    }
    return { titulo, arquivos };
  });
  // Backups antigos podem ter fotos sem mapa de campo. Não omitir nem atribuir
  // uma categoria de aparelho/comodato que não é possível comprovar.
  for (const etapa of ["checkin", "checkout"]) {
    const arquivos = [];
    (os?.fotos?.[etapa] || []).forEach((base64, indice) => {
      if (!usados[etapa].has(indice)) {
        const arquivo = arquivoDeFotoSalva(
          base64,
          `${etapa}-adicional-${indice + 1}`,
        );
        if (!arquivo)
          throw new Error(
            "Uma foto salva não pôde ser preparada. Revise as fotos antes de encerrar.",
          );
        arquivos.push(arquivo);
      }
    });
    if (arquivos.length)
      grupos.push({
        titulo: `${etapa === "checkin" ? "ENTRADA" : "SAÍDA"} — FOTOS ADICIONAIS SEM IDENTIFICAÇÃO`,
        arquivos,
      });
  }
  return grupos.filter((grupo) => grupo.arquivos.length);
}

export function obterFotosEtapaAtual(
  etapa = sessao.obterEstado().modoAtual === "tecnico" ? "checkin" : "checkout",
  incluirComodato = true,
) {
  // Um anexo novo substitui apenas sua posição, não todas as fotos salvas.
  return idsFotosOS(etapa, incluirComodato)
    .map((id) => {
      const atual = document.getElementById(id)?.files?.[0];
      if (atual)
        return arquivoDeFotoSalva(cacheFotosBase64.get(atual), id) || atual;
      return arquivoDeFotoSalva(obterFotoSalva(etapa, id), id);
    })
    .filter(Boolean);
}

export function prepararAcessoNavegacao() {
  // A home é apenas navegação: não muda aprovações, dados nem a etapa da OS.
  document
    .getElementById("voltarMenuAssistencia")
    ?.addEventListener("click", abrirMenuAssistencia);
  document
    .getElementById("acessoTecnico")
    ?.addEventListener("toggle", (event) => {
      if (
        !event.currentTarget.open &&
        document.body.hasAttribute("data-menu-assistencia")
      )
        definirPaginaMenu(false);
    });
  document
    .getElementById("entrarAssistencia")
    ?.addEventListener("click", () => {
      abrirHomeAposSenha = true;
      alternarModo("tecnico");
    });
  document.addEventListener(
    "click",
    (event) => {
      const summary =
        event.target instanceof Element
          ? event.target.closest("#acessoTecnico > summary")
          : null;
      if (!summary) return;
      const menu = document.getElementById("acessoTecnico");
      if (!sessao.obterEstado().abasProtegidasDesbloqueadas) {
        // Controla o disclosure no capture para que listeners do fluxo não
        // cancelem nem revertam o estado nativo ao fim da ativação.
        event.preventDefault();
        event.stopImmediatePropagation();
        if (menu) {
          const abrir = !menu.open;
          queueMicrotask(() => {
            menu.open = abrir;
          });
        }
        return;
      }
      // A página do menu é estável: o cabeçalho não a recolhe nem sai dela.
      event.preventDefault();
      event.stopImmediatePropagation();
      abrirMenuAssistencia();
    },
    true,
  );
  document.getElementById("sairAssistencia")?.addEventListener("click", () => {
    sessao.definirAcessoDesbloqueado(false);
    guardarSessaoAssistencia();
    alternarModo("cliente");
  });
  // Navegação lateral recolhível: o trilho fixo do desktop dobra para um
  // fio de ícones, liberando a largura do conteúdo sem perder o acesso.
  const btnRecolherNav = document.getElementById("btnRecolherNav");
  if (btnRecolherNav) {
    const sincronizarRecolhimento = () => {
      const recolhido = document.body.hasAttribute("data-nav-recolhido");
      btnRecolherNav.setAttribute("aria-expanded", String(!recolhido));
      btnRecolherNav.textContent = recolhido
        ? "Expandir navegação"
        : "Recolher navegação";
    };
    sincronizarRecolhimento();
    btnRecolherNav.addEventListener("click", () => {
      document.body.toggleAttribute("data-nav-recolhido");
      sincronizarRecolhimento();
    });
  }
  document.addEventListener("darktech:reiniciar", guardarSessaoAssistencia);
  // A mudança de posição não retira o bloqueio das ferramentas locais.
  for (const area of document.querySelectorAll(
    "#conteudoAssistencia, [data-aba-funcao]",
  )) {
    area.addEventListener(
      "click",
      (event) => {
        if (!sessao.obterEstado().abasProtegidasDesbloqueadas) {
          event.preventDefault();
          event.stopImmediatePropagation();
        }
      },
      true,
    );
  }
  const senhaInput = document.getElementById("senhaAbas");
  if (senhaInput)
    senhaInput.addEventListener("input", () => {
      // Digitar limpa o erro na hora: ele só volta após uma tentativa real.
      const erro = document.getElementById("erroSenhaAbas");
      erro.classList.add("hidden");
      erro.hidden = true;
      senhaInput.removeAttribute("aria-invalid");
    });
  formAcesso = document.getElementById("formAcessoProtegido");
  if (formAcesso)
    formAcesso.addEventListener("submit", async (e) => {
      e.preventDefault();
      const senha = document.getElementById("senhaAbas"),
        erro = document.getElementById("erroSenhaAbas");
      // Submissão vazia não é tentativa: sem erro falso e sem conferir nada.
      if (!senha.value.trim()) return;
      let hash;
      try {
        hash = await sha256(senha.value);
      } catch (_) {
        await mostrarAlerta(
          "Este navegador não suporta validação segura. Use HTTPS.",
          "Erro",
        );
        return;
      }
      if (!hash || hash !== CFG.senhaAbasHash) {
        erro.hidden = false;
        erro.classList.remove("hidden");
        senha.setAttribute("aria-invalid", "true");
        senha.select();
        return;
      }
      const m = sessao.consumirModoProtegido();
      formAcesso.reset();
      document.getElementById("dialogAcessoProtegido").close();
      erro.hidden = true;
      erro.classList.add("hidden");
      const abrirHome = abrirHomeAposSenha;
      abrirHomeAposSenha = false;
      if (m) alternarModo(m, true);
      if (estado.ultimoFocoAntesDialog?.focus)
        try {
          estado.ultimoFocoAntesDialog.focus();
        } catch {
          /* Foco anterior pode ter sido removido; não interromper o fechamento. */
        }
      estado.ultimoFocoAntesDialog = null;
      if (m && abrirHome) abrirMenuAssistencia();
    });
  cancelarSenha = document.getElementById("cancelarSenha");
  if (cancelarSenha)
    cancelarSenha.addEventListener("click", () => {
      abrirHomeAposSenha = false;
      const focoAnterior = estado.ultimoFocoAntesDialog;
      sessao.cancelarModoProtegido();
      recolherAreaTecnicaSemAcesso();
      document.getElementById("formAcessoProtegido").reset();
      document.getElementById("dialogAcessoProtegido").close();
      document.getElementById("erroSenhaAbas").classList.add("hidden");
      document.getElementById("erroSenhaAbas").hidden = true;
      // Adiado: enquanto o diálogo modal está ativo, o foco fora dele é ignorado.
      setTimeout(() => devolverFocoAposFechar(focoAnterior), 0);
      estado.ultimoFocoAntesDialog = null;
    });
  document
    .getElementById("dialogAcessoProtegido")
    .addEventListener("close", () => {
      abrirHomeAposSenha = false;
      sessao.cancelarModoProtegido();
      recolherAreaTecnicaSemAcesso();
      formAcesso.reset();
      document.getElementById("erroSenhaAbas").classList.add("hidden");
      document.getElementById("erroSenhaAbas").hidden = true;
      document.getElementById("senhaAbas").removeAttribute("aria-invalid");
      if (estado.ultimoFocoAntesDialog?.isConnected)
        estado.ultimoFocoAntesDialog.focus();
      estado.ultimoFocoAntesDialog = null;
    });
  document.getElementById("dialogoEditarPDF").addEventListener("close", () => {
    estado.osEmEdicaoPDF = null;
    estado.revisaoEdicaoPDF = null;
    if (estado.ultimoFocoAntesPDF?.isConnected)
      estado.ultimoFocoAntesPDF.focus();
    estado.ultimoFocoAntesPDF = null;
  });
  for (const [seletor, legado] of [
    ["confirmacaoComodatoRecolhido", "chkComodatoRecolhido"],
    ["confirmacaoAparelhoTestado", "chkAparelhoTestado"],
  ]) {
    document.getElementById(seletor)?.addEventListener("change", (event) => {
      const check = document.getElementById(legado);
      check.checked = event.target.value === "Sim";
      check.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
  document.querySelectorAll("[data-confirmacao]").forEach((group) => {
    group.addEventListener("change", (event) => {
      if (!event.target.matches('input[type="radio"]')) return;
      const alvo = document.getElementById(group.dataset.confirmacao);
      if (alvo.disabled) return;
      if (alvo.type === "checkbox") alvo.checked = event.target.value === "Sim";
      else alvo.value = event.target.value;
      alvo.dispatchEvent(new Event("change", { bubbles: true }));
    });
  });
  document.getElementById("menuEtapas")?.addEventListener("change", (event) => {
    // Seleção por teclado, toque ou tecnologia assistiva tem o mesmo retorno de foco.
    event.target.focus({ preventScroll: true });
    const destino = event.target.value;
    const botao = document.querySelector(`.mode-btn[data-modo="${destino}"]`);
    if (botao && !botao.disabled) alternarModo(destino);
    sincronizarMenuEtapas();
  });
}

// Configurações locais: tema, empresa em uso e atalho Ctrl+K. Não toca em
// senhas nem em configurações da nuvem. O tema é preferência local deste
// navegador/perfil; a empresa reflete apenas a base local isolada.
let temaConfiguracao = "escuro";
function aplicarTemaConfiguracao(valor) {
  temaConfiguracao = valor === "claro" ? "claro" : "escuro";
  document.documentElement.dataset.tema = temaConfiguracao;
}
function preencherEmpresaConfiguracao() {
  const seletor = document.getElementById("seletorEmpresa");
  if (!seletor) return;
  const locais = ["F5 Tec", "Base local", "Homologação"];
  seletor.replaceChildren();
  for (const n of locais) {
    const o = document.createElement("option");
    o.value = n;
    o.textContent = n;
    if (n === "F5 Tec") o.selected = true;
    seletor.append(o);
  }
}
function mostrarPainelConfiguracoes() {
  const panel = document.getElementById("abaConfiguracoes");
  if (!panel) return;
  preencherEmpresaConfiguracao();
  const selTema = document.getElementById("seletorTema");
  if (selTema) {
    selTema.value = temaConfiguracao;
    selTema.addEventListener("change", () => {
      aplicarTemaConfiguracao(selTema.value);
    });
  }
  const selEmpresa = document.getElementById("seletorEmpresa");
  if (selEmpresa) {
    selEmpresa.addEventListener("change", () => {
      const note = document.getElementById("nuvemSombraAviso");
      if (note && note.textContent && !note.hidden) return;
    });
  }
}
export function prepararConfiguracoes() {
  aplicarTemaConfiguracao(document.documentElement.dataset.tema || "escuro");
  // Ctrl+K: foca o seletor de funções do menu técnico.
  document.addEventListener("keydown", (ev) => {
    if (!(ev.ctrlKey || ev.metaKey) || ev.key.toLowerCase() !== "k") return;
    ev.preventDefault();
    const tablist = document.querySelector(".technical-menu-tabs");
    if (!tablist) return;
    const primeiro = tablist.querySelector(".mode-btn[data-modo]");
    primeiro?.focus();
  });
  document.addEventListener("change", (ev) => {
    if (ev.target.id === "seletorTema")
      aplicarTemaConfiguracao(ev.target.value);
  });
  // Exibe o painel quando a aba Configurações é ativada.
  const observar = new MutationObserver(() => {
    const panel = document.getElementById("abaConfiguracoes");
    if (panel && !panel.hidden && panel.offsetParent !== null)
      mostrarPainelConfiguracoes();
  });
  observar.observe(document.body, {
    attributes: true,
    attributeFilter: ["data-modo-ativo"],
  });
}
