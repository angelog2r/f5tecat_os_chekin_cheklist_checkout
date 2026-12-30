/* Teczinho — mascote de acompanhamento. Toque/clique curto abre a ajuda
   contextual; arrasto move o mascote sem acionar o balão. */

const MOMENTOS = {
  chegada: {
    fala: "Oi! Eu sou o Teczinho. Me conta o que aconteceu com teu aparelho",
    pose: "acenando",
  },
  triagem: {
    fala: "Recebi tudo por aqui! Já vamos olhar teu aparelho.",
    pose: "acenando",
  },
  diagnostico: {
    fala: "Teu aparelho tá no diagnóstico. Assim que fechar, te mostro tudo por aqui.",
    pose: "pensando",
  },
  orcamento: {
    fala: "Confere os valores com calma. Peça pelo preço que eu paguei, sem margem escondida.",
    pose: "pensando",
  },
  reparo: {
    fala: "Escolhe a forma que funciona melhor para ti; dá para revisar antes de aprovar.",
    pose: "pensando",
  },
  entrega: {
    fala: "Pronto! Teu aparelho tá de volta, com garantia de 90 dias.",
    pose: "comemorando",
  },
  encerrado: {
    fala: "Pronto! Seu aparelho foi entregue. Obrigado por confiar na F5 Tec.",
    pose: "comemorando",
  },
  duvida: {
    fala: "Poxa, este atendimento mudou de rumo. Qualquer coisa, chama a gente na conversa!",
    pose: "pensando",
  },
};

const URL_ATIVOS = new URL("../assets/teczinho/", import.meta.url);
const POSES = {
  acenando: new URL("teczinho-acenando.png?v=31.0", URL_ATIVOS).href,
  pensando: new URL("teczinho-pensando.png?v=31.0", URL_ATIVOS).href,
  comemorando: new URL("teczinho-comemorando.png?v=31.0", URL_ATIVOS).href,
};
const POSICAO_SESSAO = "f5tec:teczinho:posicao:v1";
const POSICAO_AUTOMATICA_SESSAO = "f5tec:teczinho:posicao-automatica:v1";
const VIEWPORT_SESSAO = "f5tec:teczinho:viewport:v1";
const DISTANCIA_ARRASTO = 8;
const TEMPO_ARRASTO = 500;

export function iniciarTeczinho(doc, opcoes = {}) {
  const win = doc.defaultView;
  // Algumas páginas sensíveis não devem escrever nada no armazenamento.
  const armazenamento = {
    getItem: (chave) =>
      opcoes.semPersistencia ? null : win.sessionStorage.getItem(chave),
    setItem: (chave, valor) => {
      if (!opcoes.semPersistencia) win.sessionStorage.setItem(chave, valor);
    },
    removeItem: (chave) => {
      if (!opcoes.semPersistencia) win.sessionStorage.removeItem(chave);
    },
  };
  const momentoInicial = MOMENTOS[opcoes.momento] ? opcoes.momento : "chegada";
  const raiz = doc.createElement("aside");
  raiz.className = "teczinho teczinho-silencioso";
  raiz.id = "teczinho";
  raiz.setAttribute("aria-label", "Teczinho, ajudante da F5 Tec");

  const avatar = doc.createElement("button");
  avatar.type = "button";
  avatar.className = "teczinho-avatar";
  avatar.id = "teczinhoAvatar";
  avatar.setAttribute("aria-expanded", "false");
  avatar.setAttribute("aria-controls", "flowHelp teczinhoFala");
  avatar.setAttribute(
    "aria-label",
    "Ajuda desta etapa. Arraste para mover o Teczinho.",
  );
  avatar.title = "Ajuda? Arraste para mover o Teczinho";

  const foto = doc.createElement("img");
  foto.className = "teczinho-foto";
  foto.id = "teczinhoFoto";
  foto.alt = "";
  foto.width = 55;
  foto.height = 70;
  // Sem arrasto nativo da imagem: ele tomava o gesto do mascote no computador.
  foto.draggable = false;

  const fala = doc.createElement("p");
  fala.className = "teczinho-fala";
  fala.id = "teczinhoFala";
  fala.setAttribute("role", "status");
  fala.textContent = "Ajuda?";

  avatar.append(foto);
  avatar.addEventListener("dragstart", (event) => event.preventDefault());
  raiz.append(avatar, fala);
  doc.body.append(raiz);
  // Um diálogo modal pertence à top layer: o mascote precisa acompanhá-lo
  // para ser alcançável, sem interferir na abertura ou no fechamento.
  const abertura = doc.getElementById("bootScreen");
  const acompanharAbertura = () => {
    const destino = abertura?.open ? abertura : doc.body;
    if (raiz.parentElement !== destino) destino.append(raiz);
  };
  if (abertura && win.MutationObserver) {
    new win.MutationObserver(acompanharAbertura).observe(abertura, {
      attributes: true,
      attributeFilter: ["open"],
    });
    acompanharAbertura();
  }
  const stylesheet = [...doc.styleSheets].find((sheet) => {
    try {
      return new URL(sheet.href, win.location.href).pathname.endsWith(
        "/teczinho.css",
      );
    } catch {
      return false;
    }
  });
  let posicaoAtual = null;
  let restaurouPosicao = false;
  let posicaoAutomatica = false;
  let ancoragemInicialAtiva = true;
  const MARGEM_VISIVEL = 4;

  // Área útil da tela, sem a barra de rolagem: a posição fixa é medida a partir
  // dela. Com innerWidth, o avatar encostava (e ficava sob) a barra.
  function larguraVisivel() {
    return doc.documentElement?.clientWidth || win.innerWidth;
  }

  function alturaVisivel() {
    return doc.documentElement?.clientHeight || win.innerHeight;
  }

  function limitesVisiveis() {
    const rect = raiz.getBoundingClientRect();
    const largura = rect.width || raiz.offsetWidth;
    const altura = rect.height || raiz.offsetHeight;
    const maxLeft = Math.max(0, larguraVisivel() - largura);
    const maxTop = Math.max(0, alturaVisivel() - altura);
    const margemX = Math.min(MARGEM_VISIVEL, maxLeft);
    const margemY = Math.min(MARGEM_VISIVEL, maxTop);
    return {
      minLeft: margemX,
      maxLeft: Math.max(margemX, maxLeft - margemX),
      minTop: margemY,
      maxTop: Math.max(margemY, maxTop - margemY),
    };
  }

  function ajustarPosicaoParaViewport(left) {
    try {
      const salvo = JSON.parse(armazenamento.getItem(POSICAO_SESSAO));
      const viewport = JSON.parse(armazenamento.getItem(VIEWPORT_SESSAO));
      const largura = raiz.getBoundingClientRect().width;
      if (
        viewport &&
        Number.isFinite(viewport.width) &&
        viewport.width > 0 &&
        viewport.width !== larguraVisivel() &&
        viewport.width - (left + largura) <= MARGEM_VISIVEL * 3
      )
        return larguraVisivel() - largura - MARGEM_VISIVEL;
      // Arquivos antigos armazenam apenas x/y; continuam aceitos sem migração.
      if (salvo && typeof salvo.x === "number") return left;
    } catch {
      /* Posição malformada é corrigida pelo clamp abaixo. */
    }
    return left;
  }

  function definirMomento(nome, inicial = false) {
    const m = MOMENTOS[nome] || MOMENTOS.chegada;
    foto.src = POSES[m.pose] || POSES.acenando;
    if (!inicial) fala.textContent = m.fala;
  }

  // Clamp puro (sem efeitos): garante avatar + balão inteiros na viewport,
  // medindo o widget no estado atual (com ou sem o balão visível).
  function limitar(left, top) {
    const limites = limitesVisiveis();
    return {
      x: Math.round(Math.min(limites.maxLeft, Math.max(limites.minLeft, left))),
      y: Math.round(Math.min(limites.maxTop, Math.max(limites.minTop, top))),
    };
  }

  function aplicarPosicao(left, top) {
    if (!Number.isFinite(left) || !Number.isFinite(top)) return null;
    const { x, y } = limitar(left, top);
    // Balão-quadrinho: se o widget está na metade direita, o balão fica à
    // esquerda do avatar (rabinho voltado para o avatar); senão, à direita.
    raiz.dataset.balao = x >= larguraVisivel() / 2 ? "esquerda" : "direita";
    const mudou =
      !posicaoAtual ||
      posicaoAtual.x !== x ||
      posicaoAtual.y !== y ||
      !raiz.hasAttribute("data-moved");
    posicaoAtual = { x, y };
    raiz.dataset.moved = "";
    raiz.dataset.x = String(x);
    raiz.dataset.y = String(y);
    if (mudou && stylesheet) {
      try {
        const selector = "#teczinho[data-moved]";
        const previousIndex = [...stylesheet.cssRules].findIndex(
          (rule) => rule.selectorText === selector,
        );
        if (previousIndex >= 0) stylesheet.deleteRule(previousIndex);
        stylesheet.insertRule(
          `${selector} { left: ${x}px; top: ${y}px; right: auto; bottom: auto; }`,
          stylesheet.cssRules.length,
        );
      } catch {
        /* Sem edição CSSOM, o Teczinho continua acessível no canto original. */
      }
    }
    try {
      armazenamento.setItem(POSICAO_SESSAO, JSON.stringify(posicaoAtual));
      armazenamento.setItem(
        POSICAO_AUTOMATICA_SESSAO,
        String(posicaoAutomatica),
      );
      armazenamento.setItem(
        VIEWPORT_SESSAO,
        JSON.stringify({ width: larguraVisivel(), height: alturaVisivel() }),
      );
    } catch {
      /* A posição continua em memória durante esta página. */
    }
    return posicaoAtual;
  }

  try {
    const valorSalvo = armazenamento.getItem(POSICAO_SESSAO);
    if (valorSalvo) {
      const salvo = JSON.parse(valorSalvo);
      if (
        salvo &&
        typeof salvo.x === "number" &&
        Number.isFinite(salvo.x) &&
        typeof salvo.y === "number" &&
        Number.isFinite(salvo.y)
      ) {
        posicaoAutomatica =
          armazenamento.getItem(POSICAO_AUTOMATICA_SESSAO) === "true";
        restaurouPosicao = !posicaoAutomatica;
        ancoragemInicialAtiva = posicaoAutomatica;
        aplicarPosicao(ajustarPosicaoParaViewport(salvo.x), salvo.y);
      } else {
        armazenamento.removeItem(POSICAO_SESSAO);
        raiz.removeAttribute("data-moved");
      }
    }
  } catch {
    try {
      armazenamento.removeItem(POSICAO_SESSAO);
    } catch {
      /* O mascote continua utilizável sem armazenamento de sessão. */
    }
    raiz.removeAttribute("data-moved");
  }

  // Posição escolhida pelo usuário (arrasto, inclusive restaurada da sessão):
  // nenhum reposicionamento automático a altera.
  let fixadaPeloUsuario = false;
  function posicaoFixadaPeloUsuario() {
    return fixadaPeloUsuario || restaurouPosicao;
  }

  // O balão é o .teczinho-fala dentro do mesmo #teczinho fixo: arrastar o
  // avatar move avatar + balão juntos, sem reposição por CSSOM.
  function balaoVisivel() {
    return (
      !raiz.classList.contains("teczinho-silencioso") &&
      !raiz.classList.contains("teczinho-inativo") &&
      raiz.getClientRects().length > 0
    );
  }

  // Títulos, campos, botões e similares pesam 1; cabeçalho e logotipo pesam
  // pouco: o balão pode ficar sobre eles, mas nunca sobre um controle ou título.
  const PESO_LEVE = "header, img";
  function obstaculosDoBalao() {
    return [
      ...doc.querySelectorAll(
        "header, img, h1, h2, h3, button, input, select, textarea, summary, label, a[href]",
      ),
    ]
      .filter(
        (alvo) => alvo.getClientRects().length && !alvo.closest("#teczinho"),
      )
      .map((alvo) => ({
        r: alvo.getBoundingClientRect(),
        peso: alvo.matches(PESO_LEVE) ? 0.1 : 1,
      }))
      .filter(({ r }) => r.width && r.height && r.bottom >= 0 && r.right >= 0);
  }

  function contarSobreposicoes(rect, obstaculos) {
    let total = 0;
    for (const { r, peso } of obstaculos)
      if (
        rect.left < r.right &&
        r.left < rect.right &&
        rect.top < r.bottom &&
        r.top < rect.bottom
      )
        total += peso;
    return total;
  }

  // Ao abrir o balão, procura a altura mais próxima da posição atual em que
  // avatar + balão ficam dentro da tela sem cobrir títulos, campos ou botões.
  // Passos de 8 px: com passos maiores, a faixa livre entre o título e o
  // cartão (no celular) era pulada. Os retângulos são medidos sem mover o
  // widget; só a posição escolhida é aplicada.
  function posicionarBalaoSeguro() {
    if (!balaoVisivel() || !posicaoAtual) return;
    if (posicaoFixadaPeloUsuario()) return;
    const anterior = { ...posicaoAtual };
    const { width, height } = raiz.getBoundingClientRect();
    const obstaculos = obstaculosDoBalao();
    const limites = limitesVisiveis();
    // Procura em toda a área útil: o menor encaixe sem cobrir título, campo ou
    // botão; em empate, a posição mais próxima da escolhida pelo usuário.
    let melhor = null;
    for (let y = limites.minTop; y <= limites.maxTop + 0.5; y += 8) {
      for (let x = limites.minLeft; x <= limites.maxLeft + 0.5; x += 8) {
        const rect = {
          left: x,
          top: y,
          right: x + width,
          bottom: y + height,
        };
        const sobreposicoes = contarSobreposicoes(rect, obstaculos);
        const distancia = Math.abs(x - anterior.x) + Math.abs(y - anterior.y);
        const custo = sobreposicoes * 1e6 + distancia;
        if (!melhor || custo < melhor.custo)
          melhor = { x: Math.round(x), y: Math.round(y), custo };
      }
    }
    if (melhor) aplicarPosicao(melhor.x, melhor.y);
  }

  function posicionarAjudaContextual() {
    if (!balaoVisivel() || !posicaoAtual) return;
    aplicarPosicao(posicaoAtual.x, posicaoAtual.y);
  }

  let posicaoAntesDoBalao = null;
  doc.addEventListener("teczinho:balao-abrir", () => {
    // O balão acabou de ser exibido: a largura do widget mudou. Guarda a
    // posição sem balão (para voltar ao fechar) e re-limita com ele visível.
    if (posicaoAtual && !posicaoAntesDoBalao)
      posicaoAntesDoBalao = { ...posicaoAtual };
    if (posicaoAtual) aplicarPosicao(posicaoAtual.x, posicaoAtual.y);
    posicionarBalaoSeguro();
  });
  doc.addEventListener("teczinho:balao-fechar", () => {
    // Sem o balão, o widget volta à posição do avatar, sem salto lateral.
    if (posicaoAntesDoBalao) {
      aplicarPosicao(posicaoAntesDoBalao.x, posicaoAntesDoBalao.y);
      posicaoAntesDoBalao = null;
      return;
    }
    // O balão abriu por padrão antes do alinhamento inicial (não havia posição
    // guardada): sem arraste do usuário, volta à posição de repouso no título.
    if (!restaurouPosicao) posicionarInicialNoTitulo(true);
  });

  function posicionarInicialNoTitulo(forcar = false) {
    if (restaurouPosicao || (posicaoAtual && !forcar && !ancoragemInicialAtiva))
      return;
    // Com a ajuda aberta, o balão define a própria posição (ver
    // posicionarBalaoSeguro): nenhuma reancoragem no título enquanto ela está
    // aberta, nem por redimensionamento ou mudança de página.
    if (posicaoAntesDoBalao) return;
    if (
      doc.body.hasAttribute("data-acesso-tecnico") &&
      !doc.body.hasAttribute("data-menu-assistencia") &&
      !doc.body.hasAttribute("data-guided")
    ) {
      const botaoMenu = doc.getElementById("voltarMenuAssistencia");
      const cabecalho = doc.getElementById("retornoMenuAssistencia");
      if (
        botaoMenu?.getClientRects().length &&
        cabecalho?.getClientRects().length
      ) {
        const menu = botaoMenu.getBoundingClientRect();
        const barra = cabecalho.getBoundingClientRect();
        const box = raiz.getBoundingClientRect();
        posicaoAutomatica = true;
        aplicarPosicao(
          menu.left - box.width - 12,
          barra.top + (barra.height - box.height) / 2,
        );
        return;
      }
    }
    const titulo = doc.body.hasAttribute("data-menu-assistencia")
      ? doc.getElementById("tituloMenuAssistencia")
      : doc.body.hasAttribute("data-guided")
        ? doc.getElementById("flowTitle")
        : doc.querySelector("main h1");
    if (
      !titulo ||
      !titulo.textContent.trim() ||
      !titulo.getClientRects().length
    )
      return;
    const tituloRect = titulo.getBoundingClientRect();
    const box = raiz.getBoundingClientRect();
    const x = Math.max(
      MARGEM_VISIVEL,
      larguraVisivel() - box.width - MARGEM_VISIVEL,
    );
    const y = tituloRect.top;
    posicaoAutomatica = true;
    aplicarPosicao(x, y);
  }
  let observadorInicial;
  if (!restaurouPosicao && win.MutationObserver) {
    observadorInicial = new win.MutationObserver(posicionarInicialNoTitulo);
    observadorInicial.observe(doc.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden", "data-menu-assistencia", "data-guided"],
      characterData: true,
    });
  }
  const agendarPosicionamento = win.requestAnimationFrame || ((cb) => cb());
  let posicionamentoLayoutAgendado = false;
  const posicionarAposLayout = () => {
    if (posicionamentoLayoutAgendado) return;
    posicionamentoLayoutAgendado = true;
    agendarPosicionamento(() =>
      agendarPosicionamento(() => {
        posicionamentoLayoutAgendado = false;
        posicionarInicialNoTitulo(true);
      }),
    );
  };
  agendarPosicionamento(posicionarInicialNoTitulo);
  posicionarAposLayout();
  win.document.fonts?.ready?.then(posicionarAposLayout);
  win.addEventListener("load", posicionarAposLayout, { once: true });
  doc.addEventListener("darktech:modo", () => {
    if (ancoragemInicialAtiva && !restaurouPosicao) posicionarAposLayout();
  });
  if (!restaurouPosicao && win.ResizeObserver) {
    const tituloInicial = doc.getElementById("flowTitle");
    const cabecalhoInicial = doc.querySelector(".flow-header");
    if (tituloInicial || cabecalhoInicial) {
      const observadorLayout = new win.ResizeObserver(() => {
        if (ancoragemInicialAtiva) posicionarAposLayout();
      });
      if (tituloInicial) observadorLayout.observe(tituloInicial);
      if (cabecalhoInicial) observadorLayout.observe(cabecalhoInicial);
      const marcaInicial = doc.querySelector(".tech-header");
      if (marcaInicial) observadorLayout.observe(marcaInicial);
    }
  }
  doc.addEventListener(
    "teczinho:posicionar-no-titulo",
    () => posicionarInicialNoTitulo(true),
    { once: true },
  );
  doc
    .getElementById("bootScreen")
    ?.addEventListener("close", () => posicionarInicialNoTitulo(true), {
      once: true,
    });

  let gesto = null;
  let toqueProcessado = false;
  function iniciarGesto(event) {
    if (event.button !== undefined && event.button !== 0) return;
    if (event.type === "mousedown" && gesto) return;
    gesto = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      left: raiz.getBoundingClientRect().left,
      top: raiz.getBoundingClientRect().top,
      startedAt: Date.now(),
      moved: false,
    };
    toqueProcessado = false;
    try {
      avatar.setPointerCapture?.(event.pointerId);
    } catch {
      /* Alguns navegadores não permitem captura em eventos sintetizados. */
    }
  }
  function moverGesto(event) {
    if (
      !gesto ||
      (gesto.pointerId != null &&
        event.pointerId != null &&
        event.pointerId !== gesto.pointerId)
    )
      return;
    const dx = event.clientX - gesto.startX;
    const dy = event.clientY - gesto.startY;
    if (Math.hypot(dx, dy) >= DISTANCIA_ARRASTO) gesto.moved = true;
    if (!gesto.moved) return;
    ancoragemInicialAtiva = false;
    restaurouPosicao = true;
    posicaoAutomatica = false;
    event.preventDefault();
    aplicarPosicao(gesto.left + dx, gesto.top + dy);
    raiz.classList.add("teczinho-arrastando");
  }
  function finalizarGesto(event) {
    if (
      !gesto ||
      (gesto.pointerId != null &&
        event.pointerId != null &&
        event.pointerId !== gesto.pointerId)
    )
      return;
    const atual = gesto;
    gesto = null;
    raiz.classList.remove("teczinho-arrastando");
    if (atual.moved) {
      try {
        armazenamento.setItem(POSICAO_SESSAO, JSON.stringify(posicaoAtual));
      } catch {
        /* A posição permanece durante a página mesmo sem sessionStorage. */
      }
      toqueProcessado = true;
      // Arrastar fixa a posição escolhida: o balão não é reposicionado sozinho
      // depois de solto (ver posicaoFixadaPeloUsuario).
      fixadaPeloUsuario = true;
      return;
    }
    if (Date.now() - atual.startedAt >= TEMPO_ARRASTO) {
      toqueProcessado = true;
      return;
    }
    toqueProcessado = true;
    avatar.setAttribute("aria-expanded", "true");
    raiz.classList.add("teczinho-silencioso");
    doc.dispatchEvent(new win.CustomEvent("teczinho:ajuda", { bubbles: true }));
    agendarPosicionamento(posicionarAjudaContextual);
    if (posicaoAtual) aplicarPosicao(posicaoAtual.x, posicaoAtual.y);
  }
  avatar.addEventListener("keydown", (event) => {
    const direcoes = {
      ArrowLeft: [-16, 0],
      ArrowRight: [16, 0],
      ArrowUp: [0, -16],
      ArrowDown: [0, 16],
    };
    const direcao = direcoes[event.key];
    if (!direcao) return;
    event.preventDefault();
    const box = raiz.getBoundingClientRect();
    ancoragemInicialAtiva = false;
    restaurouPosicao = true;
    posicaoAutomatica = false;
    aplicarPosicao(box.left + direcao[0], box.top + direcao[1]);
  });
  // Clicar no balão aberto esconde a fala (mesmo gesto de alternar do avatar).
  fala.addEventListener("click", () => {
    doc.dispatchEvent(new win.CustomEvent("teczinho:ajuda", { bubbles: true }));
  });
  avatar.addEventListener("pointerdown", iniciarGesto);
  doc.addEventListener("pointermove", moverGesto);
  doc.addEventListener("pointerup", finalizarGesto);
  // O mouse sintético emitido após um toque não pode abrir e fechar a ajuda.
  if (!win.PointerEvent) {
    avatar.addEventListener("mousedown", iniciarGesto);
    doc.addEventListener("mousemove", moverGesto);
    doc.addEventListener("mouseup", finalizarGesto);
  }
  doc.addEventListener("pointercancel", () => {
    gesto = null;
    raiz.classList.remove("teczinho-arrastando");
  });
  avatar.addEventListener("click", (event) => {
    // O pointerup processa mouse/toque; click(detail=0) preserva teclado.
    if (event.detail !== 0 || toqueProcessado) {
      toqueProcessado = false;
      return;
    }
    avatar.setAttribute("aria-expanded", "true");
    raiz.classList.add("teczinho-silencioso");
    doc.dispatchEvent(new win.CustomEvent("teczinho:ajuda", { bubbles: true }));
    agendarPosicionamento(posicionarAjudaContextual);
    if (posicaoAtual) aplicarPosicao(posicaoAtual.x, posicaoAtual.y);
  });

  let reajusteAgendado = false;
  function programarReajuste() {
    if (reajusteAgendado) return;
    reajusteAgendado = true;
    const agendar = win.requestAnimationFrame || ((callback) => callback());
    agendar(() => {
      reajusteAgendado = false;
      if (ancoragemInicialAtiva && !restaurouPosicao)
        posicionarInicialNoTitulo(true);
      else if (posicaoAtual && raiz.getClientRects().length)
        aplicarPosicao(
          ajustarPosicaoParaViewport(posicaoAtual.x),
          posicaoAtual.y,
        );
      posicionarAjudaContextual();
    });
  }
  win.addEventListener("resize", programarReajuste);
  win.visualViewport?.addEventListener("resize", programarReajuste);
  // Com o balão aberto, o conteúdo por baixo muda (checklist que surge, texto
  // que cresce, rolagem). Reescolhe a posição sem cobrir botões ou campos.
  let reposicionamentoAgendado = false;
  function reposicionarSeBalaoAberto() {
    if (reposicionamentoAgendado || !balaoVisivel() || !posicaoAtual) return;
    if (posicaoFixadaPeloUsuario()) return;
    reposicionamentoAgendado = true;
    const agendar = win.requestAnimationFrame || ((callback) => callback());
    agendar(() => {
      reposicionamentoAgendado = false;
      if (balaoVisivel() && posicaoAtual && !gesto) posicionarBalaoSeguro();
    });
  }
  win.addEventListener("scroll", reposicionarSeBalaoAberto, {
    passive: true,
    capture: true,
  });
  if (win.MutationObserver) {
    new win.MutationObserver(reposicionarSeBalaoAberto).observe(doc.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: [
        "hidden",
        "class",
        "data-menu-assistencia",
        "data-guided",
      ],
    });
  }
  if (win.ResizeObserver) {
    const observador = new win.ResizeObserver(programarReajuste);
    observador.observe(raiz);
  }

  definirMomento(momentoInicial, true);
  return { definirMomento, elemento: raiz };
}

// Páginas informativas utilizam a mesma ajuda sem interferir nos formulários.
if (typeof document !== "undefined" && document.body?.dataset.ajudaTeczinho) {
  const assistente = iniciarTeczinho(document, { semPersistencia: true });
  let aberto = false;
  const avatar = assistente.elemento.querySelector(".teczinho-avatar");
  const atualizar = () => {
    assistente.elemento.classList.toggle("teczinho-silencioso", !aberto);
    avatar.setAttribute("aria-expanded", String(aberto));
  };
  document.addEventListener("teczinho:ajuda", () => {
    aberto = !aberto;
    document.getElementById("teczinhoFala").textContent =
      document.body.dataset.ajudaTeczinho;
    atualizar();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && aberto) {
      aberto = false;
      atualizar();
      event.preventDefault();
    }
  });
}
