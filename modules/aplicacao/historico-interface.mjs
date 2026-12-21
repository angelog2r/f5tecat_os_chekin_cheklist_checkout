import { calcularAlertasOS } from "../alertas-os.mjs?v=26";
import { baixarJSON } from "./backup.mjs?v=26";
import { calcularPainelOS, valorRegistradoOS } from "../painel-os.mjs?v=26";
import { renderizarPainelHistorico } from "./painel-interface.mjs?v=26";
import { criarControlesOperacao } from "./operacao-interface.mjs?v=26";
import { registrarEtapaOperacional } from "../operacao-os.mjs?v=26";
import { detalhesEntradaAparelho } from "../atendimento-dados.mjs?v=26";
import { preservarEncerramentoOS } from "./workflow.mjs?v=26";
import { abrirEdicaoCadastro } from "./cadastro-editor.mjs?v=26";
// historico-interface: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  STATUS_OS,
  STORAGE_KEY,
  normalizarTexto,
  sessao,
} from "./contexto.mjs?v=26";
import { fmtData, fmtMoeda } from "./dialogos.mjs?v=26";
import {
  assinaturaRevisaoOS,
  fonteHistorico,
  getHistorico,
  setHistorico,
} from "./historico-repositorio.mjs?v=26";
import {
  mostrarConflitoHistorico,
  renderizarFiltroStatus,
  sincronizarStatusEtapas,
} from "./historico-atendimento.mjs?v=26";
import { rotuloStatusOS } from "./mensagens.mjs?v=31.1";

import { abrirMenuPDF } from "./pdf-editor.mjs?v=26";
import {
  alterarStatusOS,
  excluirOS,
  executarAcao,
} from "./historico-acoes.mjs?v=26";
import { carregarOSNoFormulario } from "./restauracao-atendimento.mjs?v=26";

export function configurarStatusWorkflow() {
  sincronizarStatusEtapas(estado.statusOSAtual);
}

export function atualizarStatusOS(status) {
  if (!STATUS_OS.some((item) => item.key === status))
    throw new Error(`Status de OS inválido: ${status}`);
  estado.statusOSAtual = status;
  sincronizarStatusEtapas(status);
  if (!estado.osSessaoNumero || estado.conflitoHistorico) return;
  const historico = getHistorico(),
    indice = historico.findIndex((os) => os.numero === estado.osSessaoNumero);
  if (indice < 0 || historico[indice].status === status) return;
  const anterior = { ...historico[indice] };
  historico[indice].status = status;
  historico[indice].atualizadoEm = new Date().toISOString();
  registrarEtapaOperacional(
    historico[indice],
    anterior,
    historico[indice].atualizadoEm,
  );
  preservarEncerramentoOS(historico[indice], anterior);
  setHistorico(historico);
  if (sessao.obterEstado().modoAtual === "historico") renderizarHistorico();
}

export const TAMANHO_PAGINA_HISTORICO = 30;

export let visaoHistorico;

export function indiceHistorico() {
  const fonte = fonteHistorico();
  if (fonte !== visaoHistorico.fonte) {
    // Índice, ordem e assinaturas somente quando o snapshot validado mudar.
    const ordenados = [...fonte.parsed]
      .sort((a, b) => (b.criadoEm || "").localeCompare(a.criadoEm || ""))
      .map((os) => ({
        os,
        assinatura: assinaturaRevisaoOS(os),
        buscaKey: normalizarTexto(
          [
            os.numero,
            os.cliente?.nome,
            os.cliente?.telefone,
            os.aparelho?.marca,
            os.aparelho?.modelo,
            os.aparelho?.defeito,
            os.aparelho?.identificacao,
          ].join(" "),
        ).toLocaleLowerCase("pt-BR"),
      }));
    const porStatus = new Map(),
      atuais = new Map();
    ordenados.forEach((item) => {
      if (!porStatus.has(item.os.status)) porStatus.set(item.os.status, []);
      porStatus.get(item.os.status).push(item);
      atuais.set(item.os.numero, item.assinatura);
    });
    for (const [numero, salvo] of visaoHistorico.cards)
      if (atuais.get(numero) !== salvo.assinatura)
        visaoHistorico.cards.delete(numero);
    Object.assign(visaoHistorico, { fonte, ordenados, porStatus });
  }
  return visaoHistorico;
}

export function carregarMaisHistorico() {
  visaoHistorico.limite += TAMANHO_PAGINA_HISTORICO;
  renderizarHistorico();
}

export function definirFiltrosPainel(etapa, situacao) {
  visaoHistorico.etapa = etapa;
  visaoHistorico.situacao = situacao;
  renderizarHistorico();
}

export function limparFiltrosHistorico() {
  estado.filtroHistoricoAtual = "Todos";
  document.getElementById("filtroStatus").value = "Todos";
  document.getElementById("buscaHistorico").value = "";
  definirFiltrosPainel("Todas", "Todas");
}

export function renderizarHistorico() {
  renderizarFiltroStatus();
  const cont = document.getElementById("listaHistorico"),
    mais = document.getElementById("btnCarregarMaisHistorico");
  const indice = indiceHistorico();
  const aviso = document.getElementById("avisosOperacao");
  if (aviso) {
    const alertas = calcularAlertasOS(indice.ordenados.map((i) => i.os)),
      lista = document.getElementById("avisosOperacaoLista");
    document.getElementById("avisosOperacaoResumo").textContent =
      `Avisos internos: ${alertas.atrasadas} OS atrasadas · ${alertas.paradas} OS com parada ativa (base inteira deste cache, sem aplicar busca/filtros). Atualizados ao abrir/atualizar o histórico.`;
    lista.replaceChildren();
    for (const a of alertas.itens.slice(0, 50)) {
      const li = document.createElement("li");
      li.textContent = `${a.numero} · ${a.etapa}${a.atrasoDias > 0 ? ` · atraso ${a.atrasoDias} dia(s)` : ""}${a.parada ? ` · parada ${a.diasParada} dia(s): ${a.motivo}` : ""}`;
      lista.append(li);
    }
    if (alertas.itens.length > 50) {
      const li = document.createElement("li");
      li.textContent =
        "Exibindo os 50 primeiros avisos; use os filtros para conferir todas as OS.";
      lista.append(li);
    }
  }
  const termo = normalizarTexto(
    document.getElementById("buscaHistorico")?.value || "",
  ).toLocaleLowerCase("pt-BR");
  const filtrosPainel = JSON.stringify([
    indice.etapa || "Todas",
    indice.situacao || "Todas",
  ]);
  if (
    indice.filtro !== estado.filtroHistoricoAtual ||
    indice.termo !== termo ||
    indice.filtrosPainel !== filtrosPainel
  )
    indice.limite = TAMANHO_PAGINA_HISTORICO;
  indice.filtrosPainel = filtrosPainel;
  indice.filtro = estado.filtroHistoricoAtual;
  indice.termo = termo;
  let fs =
    estado.filtroHistoricoAtual === "Todos"
      ? indice.ordenados
      : indice.porStatus.get(estado.filtroHistoricoAtual) || [];
  if (termo) fs = fs.filter((item) => item.buscaKey.includes(termo));
  const chavePainel = JSON.stringify([
    estado.filtroHistoricoAtual,
    termo,
    filtrosPainel,
    new Date().toDateString(),
  ]);
  if (
    indice.painelCache?.fonte !== indice.fonte ||
    indice.painelCache?.chave !== chavePainel
  ) {
    const painel = calcularPainelOS(
      fs.map((item) => item.os),
      { etapa: indice.etapa, situacao: indice.situacao },
    );
    const selecionadas = new Set(painel.filtradas.map((os) => os.numero));
    indice.painelCache = {
      fonte: indice.fonte,
      chave: chavePainel,
      painel,
      filtradas: fs.filter((item) => selecionadas.has(item.os.numero)),
    };
  }
  renderizarPainelHistorico(indice.painelCache.painel, indice.limite, {
    selecionar: definirFiltrosPainel,
    limpar: limparFiltrosHistorico,
  });
  fs = indice.painelCache.filtradas;
  mais.classList.toggle("hidden", fs.length <= indice.limite);
  if (!fs.length) {
    const texto = termo ? "Nenhuma OS encontrada." : "Nenhuma OS neste filtro.";
    if (
      cont.children.length !== 1 ||
      !cont.firstElementChild.classList.contains("historico-vazio") ||
      cont.firstElementChild.textContent !== texto
    ) {
      const d = document.createElement("div");
      d.className = "historico-vazio";
      d.textContent = texto;
      cont.replaceChildren(d);
    }
    return;
  }
  const nos = fs.slice(0, indice.limite).map((item) => {
    let salvo = indice.cards.get(item.os.numero);
    const dia = new Date().toDateString();
    if (!salvo || salvo.assinatura !== item.assinatura || salvo.dia !== dia) {
      salvo = { assinatura: item.assinatura, dia, card: criarCardOS(item.os) };
      indice.cards.set(item.os.numero, salvo);
    }
    return salvo.card;
  });
  // Reutiliza nós inalterados (incluindo foco/detalhes); carregar mais só acrescenta o bloco.
  const desejados = new Set(nos);
  for (const filho of [...cont.children])
    if (!desejados.has(filho)) filho.remove();
  nos.forEach((no, i) => {
    if (cont.children[i] !== no)
      cont.insertBefore(no, cont.children[i] || null);
  });
}

export function popularStatusAgrupados(select, status) {
  select.replaceChildren();
  const grupos = new Map();
  STATUS_OS.forEach((item) => {
    if (!grupos.has(item.grupo)) {
      const grupo = document.createElement("optgroup");
      grupo.label = item.grupo;
      grupos.set(item.grupo, grupo);
      select.appendChild(grupo);
    }
    const option = document.createElement("option");
    option.value = item.key;
    option.textContent = rotuloStatusOS(item.key);
    option.defaultSelected = item.key === status;
    option.selected = item.key === status;
    grupos.get(item.grupo).appendChild(option);
  });
}

export function criarCardOS(os) {
  const c = os.cliente || {},
    a = os.aparelho || {},
    p = os.pagamento || {},
    d = os.diagnostico || {},
    co = os.comodato || {},
    regs = (os.registros || []).filter((r) => r.selecionado !== false);
  const card = document.createElement("div");
  card.className = "os-card";
  const header = document.createElement("div");
  header.className = "os-card-header";
  const nb = document.createElement("div");
  const numEl = document.createElement("div");
  numEl.className = "os-card-numero";
  numEl.textContent = `OS ${os.numero || "—"}`;
  const dataEl = document.createElement("div");
  dataEl.className = "os-card-data";
  dataEl.textContent = `Criada em ${fmtData(os.criadoEm)}`;
  nb.append(numEl, dataEl);
  const st = STATUS_OS.find((s) => s.key === os.status) || STATUS_OS[0],
    badge = document.createElement("span");
  badge.className = `os-status-badge status-${st.badge}`;
  badge.textContent = rotuloStatusOS(os.status || st.key);
  header.append(nb, badge);
  card.appendChild(header);
  const body = document.createElement("div");
  body.className = "os-card-body";
  const totalCentavos = valorRegistradoOS(os);
  const total = totalCentavos == null ? null : totalCentavos / 100;
  const nomeEl = document.createElement("strong");
  nomeEl.textContent = c.nome || "—";
  body.appendChild(nomeEl);
  body.appendChild(document.createElement("br"));
  body.appendChild(
    document.createTextNode(`${a.marca || ""} ${a.modelo || ""}`),
  );
  body.appendChild(document.createElement("br"));
  if (regs.length || p.total != null) {
    const totEl = document.createElement("span");
    totEl.className = "historico-total";
    totEl.textContent = `Total: ${total == null ? "Não informado" : fmtMoeda(total)}`;
    body.appendChild(totEl);
  }
  card.appendChild(body);
  const numeroId = String(os.numero || "");
  const detId = `detalhes_${/[^a-zA-Z0-9_-]/.test(numeroId) ? numeroId.replace(/[^a-zA-Z0-9_-]/g, "_") : numeroId}`;
  const detBtn = document.createElement("button");
  detBtn.type = "button";
  detBtn.className = "btn-detalhes";
  detBtn.textContent = "▼ Ver detalhes";
  detBtn.setAttribute("aria-expanded", "false");
  detBtn.setAttribute("aria-controls", detId);
  const det = document.createElement("div");
  det.className = "detalhes-os";
  det.id = detId;
  const addLinha = (label, valor) => {
    const div = document.createElement("div"),
      b = document.createElement("strong");
    b.textContent = `${label}:`;
    div.appendChild(b);
    div.appendChild(document.createTextNode(` ${valor}`));
    det.appendChild(div);
  };
  addLinha("CPF", c.cpf || "—");
  addLinha("Telefone", c.telefone || "—");
  addLinha("Defeito", a.defeito || "—");
  for (const [rotulo, valor] of detalhesEntradaAparelho(a))
    addLinha(rotulo, valor);
  addLinha(
    "Diagnóstico",
    `${d.statusReparo || "—"} · Defeitos: ${(d.defeitos || []).length} · Não testados: ${(d.naoTestados || []).length}`,
  );
  addLinha(
    "Pagamento",
    `${p.forma || "—"} · Total: ${total == null ? "Não informado" : fmtMoeda(total)}`,
  );
  if (co.solicitado)
    addLinha(
      "Comodato",
      `${co.disponivel ? "Sim" : "Sem disp."}${co.recolhido ? " (recolhido)" : ""}`,
    );
  detBtn.onclick = () => {
    const aberto = det.classList.toggle("aberto");
    detBtn.setAttribute("aria-expanded", String(aberto));
    detBtn.textContent = aberto ? "▲ Ocultar" : "▼ Ver detalhes";
  };
  card.append(detBtn, det);
  const sel = document.createElement("select");
  sel.className = "status-select";
  sel.setAttribute("aria-label", `Alterar status da OS ${os.numero || ""}`);
  popularStatusAgrupados(sel, os.status);
  sel.onchange = () =>
    executarAcao(() => {
      try {
        alterarStatusOS(os.numero, sel.value);
      } catch (erro) {
        // O card pode ser reutilizado pelo cache: restaure antes do alerta.
        sel.value =
          getHistorico().find((item) => item.numero === os.numero)?.status ||
          os.status;
        throw erro;
      }
    });
  card.appendChild(criarControlesOperacao(os));
  card.appendChild(sel);
  const actions = document.createElement("div");
  actions.className = "os-card-actions";
  const be = document.createElement("button");
  be.type = "button";
  be.className = "btn-os-edit";
  be.textContent = "✏️ Editar";
  be.onclick = () =>
    ["Concluído", "Cancelado", "Entregue", "Sem Reparo"].includes(os.status)
      ? abrirEdicaoCadastro(os.numero)
      : carregarOSNoFormulario(os.numero);
  actions.appendChild(be);
  if (os.evidencias) {
    const evidencia = document.createElement("button");
    evidencia.type = "button";
    evidencia.textContent = "📎 Evidências congeladas";
    evidencia.title =
      "Baixar respostas/checklists e fotos da primeira confirmação local; não reescreve o cadastro atual";
    evidencia.onclick = () =>
      baixarJSON(
        { numero: os.numero, evidencias: os.evidencias },
        `f5tec_evidencias_${os.numero}.json`,
      );
    actions.appendChild(evidencia);
  }

  const bp = document.createElement("button");
  bp.type = "button";
  bp.className = "btn-os-pdf";
  const orcamento = ["Em Orçamento", "Orçamento Final Enviado"].includes(
    os.status,
  );
  bp.textContent = orcamento ? "📄 PDF do orçamento" : "📄 PDF";
  // Entregar não revoga a conclusão nem o acesso ao comprovante da OS.
  bp.disabled = !orcamento && !["Concluído", "Entregue"].includes(os.status);
  bp.title = bp.disabled
    ? "Disponível no orçamento, na conclusão e após a entrega"
    : "Gerar PDF";
  bp.onclick = () => abrirMenuPDF(os.numero);
  actions.appendChild(bp);
  const bd = document.createElement("button");
  bd.type = "button";
  bd.className = "btn-os-delete";
  bd.textContent = "🗑️ Excluir";
  bd.onclick = () => executarAcao(() => excluirOS(os.numero));
  actions.appendChild(bd);
  card.appendChild(actions);
  return card;
}

export function prepararHistoricoInterface() {
  const aviso = document.getElementById("avisoConcorrenciaSemTrava");
  if (aviso) aviso.hidden = Boolean(navigator.locks?.request);
  estado.renderHistoricoStorageId = null;
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    // clear() tem old/new nulos: ainda precisa limpar a lista e proteger a sessão.
    if (
      event.key !== null &&
      event.oldValue === event.newValue &&
      !estado.osSessaoNumero
    )
      return;
    if (estado.osSessaoNumero) {
      try {
        if (event.key === null)
          estado.conflitoHistorico =
            estado.conflitoHistorico || estado.revisaoOSSessao !== null;
        else {
          const antes = event.oldValue ? JSON.parse(event.oldValue) : [];
          const depois = event.newValue ? JSON.parse(event.newValue) : [];
          estado.conflitoHistorico =
            estado.conflitoHistorico ||
            assinaturaRevisaoOS(
              antes.find((o) => o.numero === estado.osSessaoNumero),
            ) !==
              assinaturaRevisaoOS(
                depois.find((o) => o.numero === estado.osSessaoNumero),
              );
        }
      } catch {
        estado.conflitoHistorico = true;
      }
    }
    if (estado.conflitoHistorico) mostrarConflitoHistorico();
    // Uma renderização por rajada; a verificação do conflito acima continua imediata.
    if (sessao.obterEstado().modoAtual === "historico") {
      clearTimeout(estado.renderHistoricoStorageId);
      estado.renderHistoricoStorageId = setTimeout(() => {
        estado.renderHistoricoStorageId = null;
        if (sessao.obterEstado().modoAtual === "historico")
          renderizarHistorico();
      }, 120);
    }
  });

  visaoHistorico = {
    fonte: null,
    ordenados: [],
    porStatus: new Map(),
    cards: new Map(),
    filtro: null,
    termo: null,
    limite: TAMANHO_PAGINA_HISTORICO,
  };
}
