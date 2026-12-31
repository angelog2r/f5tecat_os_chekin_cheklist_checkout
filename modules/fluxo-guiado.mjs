/* Dark Tech: apresentação progressiva. Nunca altera respostas, permissões ou status. */
export function iniciarFluxoGuiado({
  root,
  obterEstado,
  obterFotoSalva,
  validarCPF,
}) {
  const { document, Node, MutationObserver } = root;
  const window = root;
  const queueMicrotask = root.queueMicrotask.bind(root);
  ("use strict");
  const form = document.getElementById("formOS");
  if (!form) return;
  // A senha nunca é persistida. Depois de recarregar, o aceite volta a ser
  // solicitado junto com ela, evitando uma confirmação visual incompleta.
  const aceiteInicial = document.getElementById("aceiteTermos");
  const senhaInicial = document.getElementById("senha");
  if (aceiteInicial?.checked && !senhaInicial?.value)
    aceiteInicial.checked = false;
  const panelIds = {
    cliente: "painelCliente",
    tecnico: "blocoTecnico",
    os: "blocoOS",
    checkout: "blocoCheckout",
  };
  const names = {
    cliente: "Triagem e check-in",
    tecnico: "Vistoria e diagnóstico",
    os: "Orçamento e aprovação",
    checkout: "Execução e check-out",
  };
  // Balão do Teczinho atrás da senha: um texto por painel, sempre trocado
  // ao abrir o painel (nada de frase genérica ou da etapa anterior).
  const AJUDA_PAINEL_TECNICO = {
    os: "Orçamento e aprovação: serviços, mão de obra e aceite do cliente antes da execução.",
    historico:
      "Histórico: todas as OS salvas neste navegador. Abra uma ficha para ver detalhes e status.",
    inicio: "Início: resumo do dia e atalhos do atendimento.",
    quadro:
      "Quadro: as OS por etapa, da pré-check-in à entrega. Abra a ficha para avançar cada uma.",
    lista: "Lista: as OS em linhas, com busca e filtros.",
    calendario: "Calendário: entregas e retiradas por data.",
    cadastros:
      "Clientes: contatos salvos; o mesmo telefone reúne o histórico da pessoa.",
    interna: "OS interna: ordens rápidas sem o atendimento completo.",
    lembretes: "Lembretes: avisos e pendências do dia.",
    contratos: "Contratos: modelos e contratos gerados.",
    estoque: "Estoque: peças e acessórios, com entrada e saída.",
    financeiro:
      "Financeiro: valores orçados e registrados; não é controle de recebimento.",
    catalogo: "Catálogo: serviços e preços usados no orçamento.",
    importacao:
      "Importações técnicas: entrada de dados em lote neste navegador.",
    assinatura: "Assinaturas: coleta e conferência das assinaturas.",
    backup: "Backup completo: exportar e restaurar os dados deste navegador.",
    recuperacao: "Base anterior: conferir e integrar dados da base anterior.",
    equipe: "Nuvem e equipe: conta da equipe e cache local.",
    configuracoes: "Configurações: tema, empresa em uso e atalhos do sistema.",
  };
  const states = new Map();
  const chavePosicao = `f5tec:guia-posicao:${root.location.pathname}`;
  let posicoes = {};
  try {
    posicoes = JSON.parse(root.sessionStorage.getItem(chavePosicao) || "{}");
  } catch {
    posicoes = {};
  }
  if (!posicoes || typeof posicoes !== "object" || Array.isArray(posicoes))
    posicoes = {};
  let scheduled = false,
    lastMode = null,
    lastUnit = null,
    techHelpOpen = false,
    abrirBalaoNestaEtapa = false,
    contextualSpeechAllowed = false;
  let activeHelpDetails = null;
  let activeTitleLabel = null;
  const $ = (id) => document.getElementById(id);
  const mode = () => obterEstado().modoAtual;
  const isBusy = () => obterEstado().enviando;

  // Ocultar uma pergunta pela apresentação NÃO a torna opcional no domínio.
  function visivelNoNegocio(el) {
    for (let p = el; p && p !== document; p = p.parentElement) {
      if (
        p.hidden ||
        p.classList.contains("hidden") ||
        p.inert ||
        p.style.display === "none"
      )
        return false;
    }
    return true;
  }
  // Campos condicionais com mais de uma pergunta ganham wrappers, sem mover
  // controles para fora dos seus containers de negócio ou modificar IDs/names.
  function recolherExplicacoes() {
    const critico = (el) =>
      el.closest(
        'dialog, #blocoTermos, #avisoPrivacidadeCliente, [role="alert"], [role="status"]',
      ) || el.matches('[role="alert"], [role="status"]');
    const recolher = (el) => {
      if (el.closest("details[data-help-details]") || critico(el)) return;
      const details = document.createElement("details");
      details.className = "inline-help";
      details.dataset.helpDetails = "";
      const summary = document.createElement("summary");
      const contexto =
        el.closest(".field")?.querySelector("label, legend") ||
        el.closest("section, fieldset")?.querySelector("h2, h3, legend");
      const nome = contexto?.textContent?.trim().replace(/\s*\*\s*$/, "");
      const rotulo = nome ? `Ajuda: ${nome}` : "Ajuda desta seção";
      // Duas explicações da mesma seção viram um só painel "Ajuda", sem repetir o rótulo.
      const escopo =
        el.closest("[data-aba-funcao], section, fieldset, form") ||
        document.body;
      const existente = [
        ...escopo.querySelectorAll("details[data-help-details]"),
      ].find(
        (d) => d.querySelector(":scope > summary")?.textContent === rotulo,
      );
      if (existente) {
        existente.append(el);
        return;
      }
      summary.textContent = rotulo;
      el.before(details);
      details.append(summary, el);
    };
    for (const note of form.querySelectorAll(".field-note"))
      if (note.textContent.trim().length >= 90) recolher(note);
    for (const paragraph of document.querySelectorAll(
      "[data-aba-funcao] p, #painelCliente p",
    ))
      if (
        paragraph.textContent.trim().length >= 90 &&
        !paragraph.closest(".field, dialog, #blocoTermos")
      )
        recolher(paragraph);
  }
  recolherExplicacoes();

  function separarCampos() {
    for (const container of form.querySelectorAll(".field")) {
      if (
        container.closest("dialog") ||
        container.matches("fieldset") ||
        container.querySelector('input[type="radio"]')
      )
        continue;
      const labels = [...container.children].filter((el) =>
        el.matches("label[for]"),
      );
      const nested = [...container.children].some((el) =>
        el.classList.contains("field"),
      );
      if (labels.length < 2 && !nested) continue;
      for (const label of labels) {
        if (label.parentElement !== container) continue;
        const wrapper = document.createElement("div");
        wrapper.className = "field flow-question";
        container.insertBefore(wrapper, label);
        let node = label;
        while (
          node &&
          !(
            node !== label &&
            node.nodeType === 1 &&
            (node.matches("label[for]") || node.classList.contains("field"))
          )
        ) {
          const next = node.nextSibling;
          wrapper.appendChild(node);
          node = next;
        }
      }
    }
  }
  separarCampos();

  const header = document.createElement("section");
  header.id = "flowHeader";
  header.className = "flow-header";
  header.setAttribute("aria-label", "Progresso do atendimento");
  header.dataset.flowUi = "";
  header.innerHTML =
    '<div class="flow-meta"><span id="flowStage"></span></div><div class="flow-heading"><div><p class="flow-kicker">UMA COISA DE CADA VEZ</p><h2 id="flowTitle" tabindex="-1"></h2></div></div>';
  form.before(header);
  const nav = document.createElement("nav");
  nav.id = "flowNavigation";
  nav.className = "flow-navigation";
  nav.setAttribute("aria-label", "Navegação entre perguntas");
  nav.dataset.flowUi = "";
  nav.innerHTML =
    '<p id="flowFeedback" role="status" aria-live="polite"></p><div class="flow-controls"><button type="button" id="flowBack">← Voltar</button><button type="button" id="flowNewService">Novo Atendimento</button><span id="flowHint">Suas respostas são mantidas ao voltar.</span><button type="button" id="flowNext">Continuar <span aria-hidden="true">→</span></button></div>';
  form.after(nav);
  nav.querySelector("#flowNewService").addEventListener("click", () => {
    // Reutiliza a confirmação e a limpeza central sem acionar o botão técnico oculto.
    document.dispatchEvent(new window.CustomEvent("f5tec:novo-atendimento"));
  });
  const help = document.createElement("p");
  help.id = "flowHelp";
  help.className = "field-note flow-tech-speech";
  help.setAttribute("role", "status");
  help.setAttribute("aria-live", "polite");
  help.dataset.flowUi = "";
  help.hidden = true;
  header.appendChild(help);
  const revisao = document.createElement("dialog");
  revisao.id = "flowRevisao";
  revisao.className = "flow-review";
  revisao.setAttribute("aria-labelledby", "flowRevisaoTitulo");
  const tituloRevisao = document.createElement("h2");
  tituloRevisao.id = "flowRevisaoTitulo";
  tituloRevisao.textContent = "Revise seus dados antes de enviar";
  const avisoRevisao = document.createElement("p");
  avisoRevisao.textContent =
    "Confira as respostas. A senha do aparelho não é exibida nesta revisão.";
  const listaRevisao = document.createElement("dl");
  listaRevisao.id = "flowRevisaoDados";
  const voltarRevisao = document.createElement("button");
  voltarRevisao.type = "button";
  voltarRevisao.textContent = "Voltar para corrigir";
  const enviarRevisao = document.createElement("button");
  enviarRevisao.type = "button";
  enviarRevisao.className = "btn-whatsapp";
  enviarRevisao.innerHTML =
    '<svg viewBox="0 0 16 16" width="24" height="24" aria-hidden="true"><path d="M13.601 2.326A7.85 7.85 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.9 7.9 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.9 7.9 0 0 0 13.6 2.326zM7.994 14.521a6.6 6.6 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.56 6.56 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592m3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.73.73 0 0 0-.529.247c-.182.198-.691.677-.691 1.654s.71 1.916.81 2.049c.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232"/></svg><span>Enviar pelo WhatsApp</span>';
  revisao.append(
    tituloRevisao,
    avisoRevisao,
    listaRevisao,
    voltarRevisao,
    enviarRevisao,
  );
  document.body.append(revisao);
  let envioAposRevisao = false;
  voltarRevisao.addEventListener("click", () => revisao.close());
  enviarRevisao.addEventListener("click", () => {
    revisao.close();
    envioAposRevisao = true;
    form.requestSubmit();
    envioAposRevisao = false;
  });
  function mostrarRevisao() {
    listaRevisao.replaceChildren();
    const painel = $("painelCliente");
    for (const el of painel.querySelectorAll("input, select, textarea")) {
      if (
        el.disabled ||
        !visivelNoNegocio(el) ||
        ["hidden", "file", "submit", "button"].includes(el.type)
      )
        continue;
      if (["radio", "checkbox"].includes(el.type) && !el.checked) continue;
      const valor =
        el.type === "password"
          ? el.value
            ? "Informada (oculta)"
            : ""
          : el.type === "checkbox"
            ? "Sim"
            : el.tagName === "SELECT"
              ? el.selectedOptions[0]?.textContent
              : el.value;
      if (!valor?.trim()) continue;
      const rotulo =
        (el.type === "radio"
          ? el.closest("fieldset")?.querySelector("legend")?.textContent?.trim()
          : "") ||
        el.labels?.[0]?.textContent?.trim() ||
        el.closest("fieldset")?.querySelector("legend")?.textContent?.trim() ||
        el.getAttribute("aria-label") ||
        el.name ||
        el.id;
      if (!rotulo) continue;
      const termo = document.createElement("dt");
      const resposta = document.createElement("dd");
      termo.textContent = rotulo;
      resposta.textContent = valor.trim();
      listaRevisao.append(termo, resposta);
    }
    revisao.showModal();
    // A revisão sempre nasce no topo: zera a rolagem do diálogo e dos
    // descendentes e foca sem rolar (o foco não arrasta a vista para o fim).
    revisao.scrollTop = 0;
    revisao.querySelectorAll("*").forEach((el) => {
      el.scrollTop = 0;
    });
    voltarRevisao.focus({ preventScroll: true });
    revisao.scrollTop = 0;
  }
  const techHelpButton = document.createElement("button");
  techHelpButton.type = "button";
  techHelpButton.id = "flowTechHelpButton";
  techHelpButton.className = "flow-help-button";
  techHelpButton.textContent = "?";
  techHelpButton.setAttribute("aria-label", "Ajuda desta etapa");
  techHelpButton.setAttribute("aria-expanded", "false");
  techHelpButton.setAttribute("aria-controls", "flowHelp");
  techHelpButton.hidden = true;
  header.querySelector(".flow-meta").appendChild(techHelpButton);
  const mascot = $("teczinho");
  // Nas telas técnicas sem guia, a fala entra no fluxo para não cobrir a página.
  function posicionarAjudaTecnica(aberta) {
    if (!mascot) return;
    if (aberta && !$("bootScreen")?.open) {
      const destino = document.body.hasAttribute("data-menu-assistencia")
        ? $("conteudoAssistencia")
        : $("main");
      if (destino) {
        mascot.dataset.inlineAjuda = "";
        destino.prepend(mascot);
      }
    } else if (mascot.hasAttribute("data-inline-ajuda")) {
      delete mascot.dataset.inlineAjuda;
      document.body.append(mascot);
    }
  }
  // O mascote permanece fora do cabeçalho, também disponível nas telas técnicas.
  // A ajuda contextual é exibida no balão-quadrinho do Teczinho (#teczinho),
  // para andar junto com ele ao arrastar; #flowHelp fica como fonte do texto.
  function atualizarAjuda() {
    help.hidden = true;
    if (activeHelpDetails)
      activeHelpDetails.hidden = techHelpOpen && Boolean(help.textContent);
    techHelpButton.setAttribute("aria-expanded", String(techHelpOpen));
    mascot
      ?.querySelector(".teczinho-avatar")
      ?.setAttribute("aria-expanded", String(techHelpOpen));
    if (techHelpOpen && help.textContent.trim()) {
      const fala = $("teczinhoFala");
      if (fala) fala.textContent = help.textContent;
      mascot?.classList.remove("teczinho-silencioso");
      document.dispatchEvent(
        new window.CustomEvent("teczinho:balao-abrir", { bubbles: true }),
      );
    } else {
      mascot?.classList.add("teczinho-silencioso");
      document.dispatchEvent(
        new window.CustomEvent("teczinho:balao-fechar", { bubbles: true }),
      );
    }
  }
  techHelpButton.addEventListener("click", () => {
    techHelpOpen = !techHelpOpen;
    atualizarAjuda();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !techHelpOpen) return;
    // Com um diálogo aberto (Sobre, acesso, revisão), o Esc é dele: não é
    // consumido aqui, para que o diálogo feche normalmente.
    if (document.querySelector("dialog[open]")) return;
    techHelpOpen = false;
    mascot?.classList.add("teczinho-silencioso");
    posicionarAjudaTecnica(false);
    atualizarAjuda();
    event.preventDefault();
  });
  document.addEventListener("teczinho:ajuda", () => {
    if (
      header.hidden ||
      document.body.hasAttribute("data-menu-assistencia") ||
      $("bootScreen")?.open
    ) {
      const mascote = $("teczinho");
      techHelpOpen = !techHelpOpen;
      mascote?.classList.toggle("teczinho-silencioso", !techHelpOpen);
      const aba = document.querySelector('.mode-btn[aria-selected="true"]');
      $("teczinhoFala").textContent = $("bootScreen")?.open
        ? "Quando estiver pronto, comece seu atendimento."
        : aba
          ? `Confira os dados de ${aba.textContent.trim()} antes de continuar.`
          : "Selecione uma seção para ver seus dados.";
      mascote
        ?.querySelector(".teczinho-avatar")
        ?.setAttribute("aria-expanded", String(techHelpOpen));
      posicionarAjudaTecnica(techHelpOpen);
      return;
    }
    techHelpOpen = !techHelpOpen;
    atualizarAjuda();
  });
  // Blocos por tarefa, sem mover controles para fora dos containers de negócio.
  const groups = new WeakMap();
  const field = (id) => $(id)?.closest(".field");
  const definitions = [
    {
      title: "Comodato · disponibilidade e identificação",
      nodes: () => [
        document
          .querySelector('input[name="disponibilidadeComodato"]')
          ?.closest("fieldset"),
        field("comodatoMarca"),
        field("comodatoModelo"),
        field("comodatoCor"),
        field("comodatoObservacao"),
      ],
    },
    {
      title: "Comodato · fotos",
      nodes: () => [$("comodatoFotoFrente")?.closest("fieldset")],
    },
    {
      title: "Proposta de agendamento e comodato · envio e resposta",
      nodes: () => [$("areaBotaoPropostaAgendamento")],
    },
    {
      title: "Recebimento do aparelho na bancada",
      nodes: () => [
        $("confirmacaoRecebimentoBancada"),
        $("tituloAparelhoCliente"),
      ],
    },
    { title: "Fotos de entrada", nodes: () => [$("fotosEntrada")] },
    { title: "Checklist de entrada", nodes: () => [$("areaChecklistTecnico")] },
    {
      title: "Pré-orçamento e observações",
      nodes: () => [$("areaPreOrcamento"), field("preOrcamentoObs")],
    },
    { title: "Fotos de saída", nodes: () => [$("fotosSaida")] },
    { title: "Checklist de saída", nodes: () => [$("areaChecklistSaida")] },
    {
      title: "Agendamento da entrega · proposta e resposta",
      nodes: () => [
        field("dataHoraAgendamento"),
        field("origemAgendamentoEntrega"),
        field("respostaAgendamentoEntrega"),
        $("btnEnviarConfirmacaoAgendamento"),
      ],
    },
    {
      title: "Ocorrência e resolução do comodato",
      nodes: () => [field("resolucaoAvaria"), field("motivoResolucaoAvaria")],
    },
    {
      title: "Recolhimento do comodato",
      nodes: () => [field("confirmacaoComodatoRecolhido")],
    },
    {
      title: "Fotos do comodato devolvido",
      nodes: () => [$("comodatoDevFrente")?.closest("fieldset")],
    },
  ];
  const members = (unit) => groups.get(unit)?.nodes || [unit];
  const controlsOf = (unit) => [
    ...new Set(
      members(unit).flatMap((el) =>
        el
          ? [
              ...(el.matches("input,select,textarea,button") ? [el] : []),
              ...el.querySelectorAll("input,select,textarea,button"),
            ]
          : [],
      ),
    ),
  ];
  const atomic =
    "#blocoTermos, #areaDiagnostico, #areaPreOrcamento, #escolhasCliente, #listaPecas, #listaServicos, .resumo-registros, #areaReenviarPreOrcamento, #avisoEnviarLaudoSaida, #areaComprovanteReprovado, #solicitacaoComprovantePDF";
  function questions(panel) {
    const items = new Set();
    for (const el of panel.querySelectorAll(atomic))
      if (!el.parentElement.closest(atomic)) items.add(el);
    for (const control of panel.querySelectorAll(
      "input, select, textarea, button",
    )) {
      if (
        control.closest("[data-flow-ui], [hidden], dialog") ||
        control.matches('input[type="hidden"], input[aria-hidden="true"]')
      )
        continue;
      if (control.closest(atomic)) continue;
      let unit;
      if (control.type === "radio") unit = control.closest("fieldset");
      else if (
        control.closest("fieldset")?.querySelector('input[type="radio"]')
      )
        unit = control.closest("fieldset");
      else if (control.type === "file") unit = control.parentElement;
      else if (control.type === "checkbox")
        unit = control.closest(".checkbox-row") || control.closest(".field");
      else if (control.tagName === "BUTTON") {
        // Ferramentas auxiliares (padrão, sugestão de serviços, calendário) ficam
        // junto à sua pergunta, não viram uma sequência de confirmações extras.
        if (control.closest(".pattern-helper"))
          unit = control.closest(".field");
        else if (
          control.classList.contains("date-picker-trigger") ||
          control.id === "btnUsarServicosAutorizados"
        )
          unit = control.closest(".field");
        else if (control.id === "btnNovoAtendimento") continue;
        else unit = control;
      } else unit = control.closest(".field") || control.parentElement;
      if (unit && panel.contains(unit)) items.add(unit);
    }
    const all = [...items].filter(
      (el) => ![...items].some((other) => other !== el && other.contains(el)),
    );
    let result = all.filter((el) => visivelNoNegocio(el));
    for (const definition of definitions) {
      const nodes = definition
        .nodes()
        .filter((el) => el && panel.contains(el) && visivelNoNegocio(el));
      const contained = result.filter((el) =>
        nodes.some((node) => node === el || node.contains(el)),
      );
      if (!contained.length) continue;
      const anchor = nodes[0];
      groups.set(anchor, { nodes, title: definition.title });
      result = result.filter((el) => !contained.includes(el));
      result.push(anchor);
    }
    result.sort((a, b) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    );
    // Conferir o estado antes de registrar eventual ocorrência/resolução.
    const estado = result.indexOf($("grupoEstadoComodatoDevolucao"));
    const ocorrencia = result.findIndex((el) =>
      controlsOf(el).some((c) => c.id === "resolucaoAvaria"),
    );
    if (estado >= 0 && ocorrencia >= 0 && estado > ocorrencia)
      result.splice(ocorrencia, 0, result.splice(estado, 1)[0]);
    return result;
  }

  function title(el) {
    if (groups.has(el)) return groups.get(el).title;
    if (el.id === "avisoEnviarLaudoSaida")
      return "Enviar laudo de saída e combinar a devolução";
    if (el.id === "blocoTermos") return "Leia e aceite os termos";
    const photo = el.querySelector('input[type="file"]');
    if (photo) {
      const phase = photo.id.startsWith("comodato")
        ? "Comodato"
        : photo.id.startsWith("fotoSaida")
          ? "Foto de saída"
          : "Foto de entrada";
      return `${phase} · ${photo.labels?.[0]?.textContent.trim() || "Selecione uma foto"}`;
    }
    if (el.id === "listaPecas") return "Confira as peças escolhidas";
    if (el.id === "listaServicos") return "Confira os serviços escolhidos";
    if (el.classList.contains("resumo-registros"))
      return el.querySelector("#totalComPagamento")
        ? "Confira os valores finais"
        : "Confira o total dos itens";
    return (
      el.querySelector("legend, label, h2, h3")?.textContent ||
      el.getAttribute("aria-label") ||
      el.textContent ||
      "Confira esta etapa"
    )
      .trim()
      .replace(/\s+/g, " ")
      .replace(/\s*\*\s*$/, "")
      .slice(0, 140);
  }
  function falaDaPergunta(unit, key) {
    if (!unit || key !== "cliente") return "";
    if (unit.id === "blocoTermos")
      return "Leia e aceite os termos tudinho e marque que concorda, para não dar confusão depois.";
    if (unit.closest("#perguntasTriagem")) {
      const pergunta = title(unit).trim();
      return pergunta
        ? `${pergunta} Me responde rapidinho pra gente seguir.`
        : "Responde esse checklist rapidinho para a gente fazer a entrada do aparelho (check-in).";
    }
    const ids = controlsOf(unit).map((control) => control.id);
    const falas = {
      cliente:
        "Qual é teu nome completo? Do jeitinho que tá no documento, pra garantia sair certinha.",
      cpf: "Teu CPF ajuda a validar a garantia certinho. Se preferir não informar, digita zero.",
      telefone:
        "Qual WhatsApp fica melhor pra gente falar contigo? Confere o DDD também.",
      telefoneAdicional:
        "Tem outro telefone pra contato? É opcional, mas pode ajudar se não te encontrarmos.",
      tipo: "Qual aparelho você trouxe hoje: celular, tablet ou computador?",
      marca:
        "Qual é a marca dele? Dá uma olhadinha na parte de trás ou na tela inicial.",
      modelo:
        "Qual é o modelo do teu celular? Na maioria tá escrito em letras miúdas na parte de trás, embaixo. Ou nas Configurações, em Sobre o aparelho.",
      cor: "Qual é a cor do aparelho? Ajuda a gente a identificar sem confusão.",
      defeito:
        "Me conta o que aconteceu com ele. Quanto mais detalhe, mais rápido eu acho o problema.",
      senha:
        "Qual é a senha que desbloqueia a tela? É só pra testar depois do conserto.",
      preOrcamentoObs:
        "Confere os valores com calma. Peça pelo preço que eu paguei, sem margem escondida.",
      formaPagamento:
        "Escolha a forma que funciona melhor para você; ainda dá para revisar antes de aprovar.",
      tipoEntregaFinal:
        "Pronto! Teu aparelho tá de volta, com garantia de 90 dias.",
      servicoEntrega:
        "Deseja Tele-Busca e Entrega? Se sim, eu busco o aparelho contigo e levo de volta; se não, você retira na loja.",
    };
    const id = ids.find((value) => falas[value]);
    if (id) return falas[id];
    if (unit.querySelector('input[type="file"]'))
      return "Manda fotos dele de frente e de trás. É a prova de como ele chegou aqui.";
    const label = title(unit)
      .replace(/[?.!]+$/, "")
      .toLocaleLowerCase("pt-BR");
    return `Me conta ${label}. Uma resposta curtinha já ajuda a gente a seguir.`;
  }
  function clearProjection() {
    form
      .querySelectorAll("[data-flow-off], [data-flow-current]")
      .forEach((el) => {
        el.removeAttribute("data-flow-off");
        el.removeAttribute("data-flow-current");
      });
  }
  const context =
    "#avisoAgendamentoPendente, #avisoComodatoCliente, #avisoDefeitosPorEscolha, #avisoCheckoutReprovado, #avisoComodatoIndisponivel, #avisoReprovado, #avisoReprovadoModo";
  function project(parent, unit, nodes = members(unit)) {
    for (const child of parent.children) {
      // Avisos críticos e o reinício confirmado nunca desaparecem no recorte.
      if (child.id === "btnNovoAtendimento" || child.matches(context)) continue;
      if (nodes.includes(child)) {
        if (child === unit) child.dataset.flowCurrent = "";
        continue;
      }
      if (
        nodes.some((node) => child.contains(node)) ||
        [...child.querySelectorAll(context)].some(visivelNoNegocio)
      )
        project(child, unit, nodes);
      else child.dataset.flowOff = "";
    }
  }
  function stateFor(key) {
    if (!states.has(key))
      states.set(key, {
        current: null,
        index: 0,
        ready: false,
        previous: null,
        pending: new Set(),
        detour: null,
      });
    return states.get(key);
  }
  function render(focus = false) {
    scheduled = false;
    const key = mode(),
      panel = $(panelIds[key]);
    if (isBusy()) {
      $("flowBack").disabled = true;
      $("flowNext").disabled = true;
      return;
    }
    clearProjection();
    if (!panel || key === "os") {
      if (lastMode !== key) {
        // Abas sem etapa também começam com o balão aberto, mas no fluxo da
        // página (não fixo sobre os controles da tela técnica).
        techHelpOpen = true;
        posicionarAjudaTecnica(true);
        const textoAjuda =
          AJUDA_PAINEL_TECNICO[key] ||
          "Selecione uma seção para ver seus dados.";
        $("flowHelp").textContent = textoAjuda;
        const fala = $("teczinhoFala");
        if (fala) fala.textContent = textoAjuda;
        mascot?.classList.remove("teczinho-silencioso");
        mascot
          ?.querySelector(".teczinho-avatar")
          ?.setAttribute("aria-expanded", "true");
        document.dispatchEvent(
          new window.CustomEvent("teczinho:balao-abrir", { bubbles: true }),
        );
      }
      $("teczinho")?.classList.remove("teczinho-inativo");
      header.hidden = true;
      nav.hidden = true;
      document.body.removeAttribute("data-guided");
      form
        .querySelectorAll("[data-flow-action-off]")
        .forEach((el) => el.removeAttribute("data-flow-action-off"));
      lastMode = key;
      lastUnit = null;
      return;
    }
    header.hidden = false;
    nav.hidden = false;
    document.body.dataset.guided = "";
    const state = stateFor(key),
      list = questions(panel);
    // Algumas dependências aparecem ANTES da escolha no DOM (ex.: taxas de
    // cancelamento). Enfileira-as antes de liberar a ação final.
    const boundary = list.indexOf(state.detour || state.current);
    if (state.previous && boundary >= 0) {
      for (const unit of list.slice(0, boundary))
        if (!state.previous.includes(unit)) state.pending.add(unit);
    }
    state.previous = list;
    for (const unit of state.pending)
      if (!list.includes(unit)) state.pending.delete(unit);
    if (state.current && !list.includes(state.current))
      state.current =
        list[Math.min(state.index, Math.max(0, list.length - 1))] || null;
    if (!state.current) {
      const salvo = posicoes[key];
      state.current =
        list[
          Number.isSafeInteger(salvo) && salvo >= 0 && salvo < list.length
            ? salvo
            : 0
        ] || null;
    }
    state.index = Math.max(0, list.indexOf(state.current));
    document.body.dataset.flowIndex = String(state.index);
    posicoes[key] = state.index;
    try {
      root.sessionStorage.setItem(chavePosicao, JSON.stringify(posicoes));
    } catch {
      /* Navegação continua sem persistência da posição. */
    }
    const active = state.current;
    const novoAtendimento = $("flowNewService");
    if (novoAtendimento) novoAtendimento.hidden = key !== "cliente";
    const mascote = $("teczinho");
    mascote?.classList.remove("teczinho-inativo");
    const falaMascote = $("teczinhoFala");
    if (falaMascote && contextualSpeechAllowed)
      falaMascote.textContent =
        falaDaPergunta(active, key) ||
        "Vamos por partes; se precisar, você pode voltar.";
    state.ready =
      !list.length ||
      (state.index === list.length - 1 && !state.pending.size && !state.detour);
    if (active) project(panel, active);
    // Cliente é um painel composto de cards; os outros já são um único card.
    for (const id of ["blocoDadosOS", "blocoTriagem", "blocoTermos"]) {
      if (key === "cliente" && $(id).contains(active))
        $(id).dataset.flowCard = "";
      else $(id).removeAttribute("data-flow-card");
    }
    if (lastMode !== key || lastUnit !== active) {
      // O balão começa aberto em cada etapa/aba (frase da etapa, flutuante e
      // arrastável). Clicar nele ou no Teczinho esconde; outro clique reabre.
      // A frase desta etapa é calculada logo abaixo (com a ajuda contextual).
      techHelpOpen = true;
      abrirBalaoNestaEtapa = true;
      posicionarAjudaTecnica(false);
      // Ao abrir a etapa de Termos, a caixa integral volta ao começo (§1).
      if (active?.closest?.("#blocoTermos")) {
        const caixaTermos = document.querySelector("#blocoTermos .terms-box");
        if (caixaTermos) caixaTermos.scrollTop = 0;
      }
    }
    const nextHelpDetails =
      active?.querySelector("details[data-help-details]") || null;
    if (
      activeHelpDetails &&
      activeHelpDetails !== nextHelpDetails &&
      activeHelpDetails.hidden
    )
      activeHelpDetails.hidden = false;
    activeHelpDetails = nextHelpDetails;
    const helpContent = activeHelpDetails
      ? [...activeHelpDetails.childNodes]
          .filter((node) => !node.matches?.("summary"))
          .map((node) => node.textContent.trim())
          .filter(Boolean)
          .join("\n\n")
      : "";
    const contextualHelp =
      helpContent ||
      falaDaPergunta(active, key) ||
      (active ? title(active) : "");
    if (abrirBalaoNestaEtapa) {
      abrirBalaoNestaEtapa = false;
      techHelpOpen = true;
      const fala = $("teczinhoFala");
      if (fala)
        fala.textContent = falaDaPergunta(active, key) || contextualHelp;
      mascot?.classList.remove("teczinho-silencioso");
      mascot
        ?.querySelector(".teczinho-avatar")
        ?.setAttribute("aria-expanded", "true");
      techHelpButton.setAttribute("aria-expanded", "true");
      document.dispatchEvent(
        new window.CustomEvent("teczinho:balao-abrir", { bubbles: true }),
      );
    }
    const hideInlineHelp = Boolean(helpContent) && techHelpOpen;
    if (activeHelpDetails && activeHelpDetails.hidden !== hideInlineHelp)
      activeHelpDetails.hidden = hideInlineHelp;
    $("flowHelp").textContent = contextualHelp;
    // No menu da assistência, a ajuda já aparece no próprio cabeçalho da aba:
    // o "?" da etapa não se repete nesses painéis.
    techHelpButton.hidden =
      (key === "cliente" && state.index === 0) ||
      !helpContent ||
      document.body.hasAttribute("data-menu-assistencia");
    techHelpButton.setAttribute(
      "aria-expanded",
      String(Boolean(helpContent) && techHelpOpen),
    );
    // #flowHelp é a fonte do texto; a exibição é o balão do Teczinho.
    $("flowHelp").hidden = true;
    mascot
      ?.querySelector(".teczinho-avatar")
      ?.setAttribute("aria-expanded", String(techHelpOpen));
    const privacy = $("avisoPrivacidadeCliente");
    if (privacy) {
      const primeiraPerguntaCliente = key === "cliente" && state.index === 0;
      if (privacy.hidden !== !primeiraPerguntaCliente)
        privacy.hidden = !primeiraPerguntaCliente;
      const privacyDetails = privacy.querySelector("details");
      if (
        privacyDetails?.open &&
        (!primeiraPerguntaCliente || lastMode !== key || lastUnit !== active)
      )
        privacyDetails.removeAttribute("open");
    }
    $("flowStage").textContent = names[key];
    const flowTitle = active ? title(active) : names[key];
    $("flowTitle").textContent = flowTitle;
    const nextTitleLabel =
      active?.querySelector("legend, label[for], h2, h3") || null;
    if (
      activeTitleLabel &&
      activeTitleLabel !== nextTitleLabel &&
      activeTitleLabel.classList.contains("flow-redundant-label")
    )
      activeTitleLabel.classList.remove("flow-redundant-label");
    activeTitleLabel = nextTitleLabel;
    const labelRepeatsHeading =
      activeTitleLabel?.textContent
        .trim()
        .replace(/\s+/g, " ")
        .replace(/\s*\*\s*$/, "") === flowTitle;
    if (
      activeTitleLabel &&
      activeTitleLabel.classList.contains("flow-redundant-label") !==
        labelRepeatsHeading
    )
      activeTitleLabel.classList.toggle(
        "flow-redundant-label",
        labelRepeatsHeading,
      );
    $("flowBack").disabled = isBusy() || state.index === 0;
    $("flowNext").hidden = state.ready;
    $("flowNext").disabled = isBusy();
    const controls = active
      ? controlsOf(active).filter((el) => el.matches("input,select,textarea"))
      : [];
    const optional =
      controls.length &&
      !controls.some((el) => el.required || el.type === "radio") &&
      !active.querySelector(".date-picker-trigger");
    $("flowHint").textContent = state.ready
      ? "Respostas preservadas automaticamente. Compartilhar é opcional."
      : optional
        ? "Opcional · preencha se precisar."
        : "Suas respostas são mantidas ao voltar.";
    for (const el of form.querySelectorAll(
      ".btn-submit, #areaEnviarTermosCompletos",
    ))
      el.toggleAttribute("data-flow-action-off", !state.ready);
    if (lastMode !== key || lastUnit !== active)
      $("flowFeedback").textContent = "";
    if (focus || lastMode !== key || lastUnit !== active) {
      // Foco no título não abre teclado virtual sem intenção do operador.
      if (!document.querySelector("dialog[open]")) {
        $("flowTitle").focus({ preventScroll: true });
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      }
    }
    lastMode = key;
    lastUnit = active;
  }
  function schedule() {
    if (!scheduled) {
      scheduled = true;
      queueMicrotask(() => render());
    }
  }
  function validQuestion(unit) {
    if (!unit) return null;
    const controls = controlsOf(unit).filter(visivelNoNegocio);
    const radios = controls.filter(
      (el) => el.matches('input[type="radio"]') && !el.disabled,
    );
    for (const name of new Set(radios.map((el) => el.name))) {
      const options = radios.filter((el) => el.name === name);
      if (!options.some((el) => el.checked))
        return {
          el: options[0],
          message: "Selecione uma opção para continuar.",
        };
    }
    for (const el of controls.filter((el) =>
      el.matches("input,select,textarea"),
    )) {
      if (el.disabled || !visivelNoNegocio(el)) continue;
      if (
        el.type === "file" &&
        typeof obterFotoSalva === "function" &&
        obterFotoSalva(mode() === "checkout" ? "checkout" : "checkin", el.id)
      )
        continue;
      if (el.willValidate && !el.checkValidity())
        return {
          el,
          message:
            el.id === "senha"
              ? "Informe a senha do aparelho ou desenhe o padrão abaixo. Se não houver bloqueio, escreva “Sem senha”."
              : el.validationMessage ||
                "Confira este campo antes de continuar.",
        };
      if (
        el.id === "cpf" &&
        el.value &&
        typeof validarCPF === "function" &&
        !validarCPF(el.value)
      )
        return { el, message: "CPF inválido. Confira os dígitos informados." };
    }
    const calendar = unit.querySelector(".date-picker-trigger");
    const date = unit.querySelector('input[type="datetime-local"]');
    if (calendar && date && (!date.value || !date.checkValidity()))
      return {
        el: calendar,
        message: "Selecione uma data e um horário válidos no calendário.",
      };
    return null;
  }
  function move(direction) {
    if (isBusy()) return;
    const panel = $(panelIds[mode()]);
    if (!panel) return;
    const state = stateFor(mode()),
      list = questions(panel);
    if (direction > 0) {
      const error = validQuestion(state.current);
      if (error) {
        $("flowFeedback").textContent = error.message;
        error.el.setAttribute("aria-invalid", "true");
        const descricoes = (error.el.getAttribute("aria-describedby") || "")
          .split(/\s+/)
          .filter(Boolean);
        if (!descricoes.includes("flowFeedback"))
          descricoes.push("flowFeedback");
        error.el.setAttribute("aria-describedby", descricoes.join(" "));
        error.el.focus();
        return;
      }
      state.pending.delete(state.current);
      const pending = list.find((unit) => state.pending.has(unit));
      if (pending) {
        state.detour ||= state.current;
        state.current = pending;
      } else if (state.detour) {
        state.current = list.includes(state.detour)
          ? state.detour
          : list[Math.min(state.index + 1, list.length - 1)];
        state.detour = null;
      } else if (state.index < list.length - 1) {
        state.current = list[state.index + 1];
        state.index++;
      }
    } else {
      state.current = list[Math.max(0, state.index - 1)];
      state.detour = null;
    }
    document.dispatchEvent(new Event("f5tec:salvar-agora"));
    contextualSpeechAllowed = true;
    render(true);
  }
  function revelar(el) {
    if (el?.id)
      el = form.querySelector(`[data-confirmacao="${el.id}"] input`) || el;
    const panel = $(panelIds[mode()]);
    if (!panel || !el || !panel.contains(el)) return false;
    const unit = questions(panel).find((item) =>
      members(item).some((node) => node === el || node.contains(el)),
    );
    if (!unit) return false;
    const state = stateFor(mode());
    state.current = unit;
    state.detour = null;
    contextualSpeechAllowed = true;
    render(true);
    return true;
  }
  $("flowBack").addEventListener("click", () => move(-1));
  $("flowNext").addEventListener("click", () => move(1));
  form.addEventListener("keydown", (event) => {
    if (
      event.key !== "Enter" ||
      event.isComposing ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey
    )
      return;
    if (
      !event.target.matches(
        'input:not([type="file"]):not([type="checkbox"]):not([type="radio"])',
      )
    )
      return;
    if (!header.hidden) {
      event.preventDefault();
      if (!stateFor(mode()).ready) move(1);
    }
  });
  form.addEventListener(
    "submit",
    (event) => {
      if (!header.hidden && !stateFor(mode()).ready) {
        event.preventDefault();
        event.stopImmediatePropagation();
        move(1);
      } else if (
        mode() === "cliente" &&
        !envioAposRevisao &&
        form.querySelector(".btn-submit")?.getAttribute("aria-disabled") ===
          "false"
      ) {
        event.preventDefault();
        event.stopImmediatePropagation();
        mostrarRevisao();
      }
    },
    true,
  );
  const limparErro = (event) => {
    const el = event.target;
    if (el?.getAttribute?.("aria-invalid") !== "true") return;
    $("flowFeedback").textContent = "";
    el.removeAttribute("aria-invalid");
    const descricoes = (el.getAttribute("aria-describedby") || "")
      .split(/\s+/)
      .filter((id) => id && id !== "flowFeedback");
    if (descricoes.length)
      el.setAttribute("aria-describedby", descricoes.join(" "));
    else el.removeAttribute("aria-describedby");
  };
  form.addEventListener("input", limparErro);
  form.addEventListener("change", limparErro);
  form.addEventListener("input", schedule);
  form.addEventListener("change", schedule);
  document.addEventListener("darktech:modo", () => render());
  document.addEventListener("f5tec:saida-compartilhada", () => {
    // Apenas o sucesso confirmado do adaptador de compartilhamento navega.
    // Não confirma modalidade, agenda, aceite nem quitação pelo cliente.
    if (mode() !== "checkout") return;
    setTimeout(() => {
      render();
      revelar($("tipoEntregaFinal"));
    }, 0);
  });
  document.addEventListener("darktech:reiniciar", () => {
    states.clear();
    posicoes = {};
    try {
      root.sessionStorage.removeItem(chavePosicao);
    } catch {
      /* indisponível */
    }
    render();
  });
  const observer = new MutationObserver((records) => {
    if (records.some((record) => !record.target.closest?.("[data-flow-ui]")))
      schedule();
  });
  observer.observe(form, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: [
      "class",
      "hidden",
      "disabled",
      "inert",
      "style",
      "required",
    ],
  });
  const api = Object.freeze({ atualizar: render, revelar, visivelNoNegocio });
  render();
  document.dispatchEvent(
    new window.CustomEvent("teczinho:posicionar-no-titulo"),
  );
  return api;
}
