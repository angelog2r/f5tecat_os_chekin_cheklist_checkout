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

  // Minimizar explícito: o × recolhe o balão pelo mesmo gesto do avatar
  // (evento teczinho:ajuda), sem precisar tocar no personagem.
  const fechar = doc.createElement("button");
  fechar.type = "button";
  fechar.className = "teczinho-fechar";
  fechar.id = "teczinhoFechar";
  fechar.setAttribute("aria-label", "Fechar a ajuda do Teczinho");
  fechar.title = "Fechar ajuda";
  // Sem texto no botão: o glifo vem do CSS (::before) e não polui o
  // textContent da fala, lido por leitores de tela e testes.
  fechar.addEventListener("click", (event) => {
    event.stopPropagation();
    doc.dispatchEvent(new win.CustomEvent("teczinho:ajuda", { bubbles: true }));
  });

  avatar.append(foto);
  avatar.addEventListener("dragstart", (event) => event.preventDefault());
  // O × mora dentro do balão: ancorado nele, nunca escapa da caixa do widget
  // (na ajuda inline a raiz é static e um botão absoluto fugiria dela).
  fala.append(fechar);
  raiz.append(avatar, fala);
  // O fluxo troca a fala por textContent (apaga os filhos): um observador
  // recoloca o × no balão sempre que ele é removido, sem custo quando fica.
  if (win.MutationObserver) {
    new win.MutationObserver(() => {
      if (fechar.parentElement !== fala) fala.append(fechar);
    }).observe(fala, { childList: true });
  }
  doc.body.append(raiz);
  // Um diálogo modal pertence à top layer: o mascote precisa acompanhá-lo
  // para ser alcançável, sem interferir na abertura ou no fechamento.
  const abertura = doc.getElementById("bootScreen");
  const acompanharAbertura = () => {
    const destino = abertura?.open ? abertura : doc.body;
    if (raiz.parentElement !== destino) destino.append(raiz);
    // Boas-vindas e Sobre (inclusive o Sobre reaberto) não mostram o
    // Teczinho: ele só aparece a partir do atendimento. Ao fechar, a classe
    // sai e o widget reaparece exatamente na posição guardada.
    raiz.classList.toggle("teczinho-na-abertura", Boolean(abertura?.open));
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
  // Área segura do aparelho (notch, barra de gestos): o avatar nasce e é
  // ancorado somando os insetos do sistema à margem mínima.
  let areasSegurasCache = null;
  function areasSeguras() {
    if (areasSegurasCache) return areasSegurasCache;
    if (!doc.body) {
      areasSegurasCache = { esquerda: 0, direita: 0, topo: 0, inferior: 0 };
      return areasSegurasCache;
    }
    const sonda = doc.createElement("span");
    sonda.className = "teczinho-sonda-area-segura";
    doc.body.appendChild(sonda);
    const cs = win.getComputedStyle(sonda);
    const px = (valor) => {
      const n = parseFloat(valor);
      return Number.isFinite(n) && n > 0 ? n : 0;
    };
    areasSegurasCache = {
      esquerda: px(cs.left),
      direita: px(cs.right),
      topo: px(cs.top),
      inferior: px(cs.bottom),
    };
    sonda.remove();
    return areasSegurasCache;
  }
  function margensSeguras() {
    const a = areasSeguras();
    return {
      esquerda: MARGEM_VISIVEL + a.esquerda,
      direita: MARGEM_VISIVEL + a.direita,
      topo: MARGEM_VISIVEL + a.topo,
      inferior: MARGEM_VISIVEL + a.inferior,
    };
  }

  // Área útil da tela, sem a barra de rolagem: a posição fixa é medida a partir
  // dela. Com innerWidth, o avatar encostava (e ficava sob) a barra.
  function larguraVisivel() {
    return doc.documentElement?.clientWidth || win.innerWidth;
  }

  function alturaVisivel() {
    return doc.documentElement?.clientHeight || win.innerHeight;
  }

  // A posição guardada é a do AVATAR: ele fica sempre encostado num canto
  // da tela e o balão cresce para dentro a partir dele, sem movê-lo.
  function dimensoesAvatar() {
    const rect = avatar.getBoundingClientRect();
    return {
      width: rect.width || avatar.offsetWidth || 0,
      height: rect.height || avatar.offsetHeight || 0,
    };
  }

  function limitesVisiveis() {
    const { width, height } = dimensoesAvatar();
    const m = margensSeguras();
    const maxLeft = Math.max(0, larguraVisivel() - width);
    const maxTop = Math.max(0, alturaVisivel() - height);
    const minLeft = Math.min(m.esquerda, maxLeft);
    const minTop = Math.min(m.topo, maxTop);
    return {
      minLeft,
      maxLeft: Math.max(minLeft, maxLeft - m.direita),
      minTop,
      maxTop: Math.max(minTop, maxTop - m.inferior),
    };
  }

  function ajustarPosicaoParaViewport(left) {
    try {
      const viewport = JSON.parse(armazenamento.getItem(VIEWPORT_SESSAO));
      const { width } = dimensoesAvatar();
      if (
        viewport &&
        Number.isFinite(viewport.width) &&
        viewport.width > 0 &&
        viewport.width !== larguraVisivel() &&
        viewport.width - (left + width) <= MARGEM_VISIVEL * 3
      )
        return larguraVisivel() - width - MARGEM_VISIVEL;
      // Arquivos antigos armazenam apenas x/y; continuam aceitos sem migração.
    } catch {
      /* Posição malformada é corrigida pelo canto abaixo. */
    }
    return left;
  }

  // Canto da tela de uma posição do avatar e coordenadas do avatar nesse
  // canto: soltar o arrasto, restaurar a sessão e redimensionar terminam
  // sempre aqui, encostados na borda.
  function cantoDe(left, top) {
    const { width, height } = dimensoesAvatar();
    const direita = left + width / 2 >= larguraVisivel() / 2;
    const inferior = top + height / 2 >= alturaVisivel() / 2;
    return `${inferior ? "inferior" : "superior"}-${direita ? "direita" : "esquerda"}`;
  }

  function posicaoNoCanto(left, top) {
    const { width, height } = dimensoesAvatar();
    const canto = cantoDe(left, top);
    const m = margensSeguras();
    return {
      canto,
      x: canto.endsWith("direita")
        ? Math.max(m.esquerda, larguraVisivel() - width - m.direita)
        : m.esquerda,
      y: canto.startsWith("inferior")
        ? Math.max(m.topo, alturaVisivel() - height - m.inferior)
        : m.topo,
    };
  }

  function definirMomento(nome, inicial = false) {
    const m = MOMENTOS[nome] || MOMENTOS.chegada;
    foto.src = POSES[m.pose] || POSES.acenando;
    if (!inicial) fala.textContent = m.fala;
  }

  // Clamp puro (sem efeitos): garante o avatar inteiro na viewport.
  function limitar(left, top) {
    const limites = limitesVisiveis();
    return {
      x: Math.round(Math.min(limites.maxLeft, Math.max(limites.minLeft, left))),
      y: Math.round(Math.min(limites.maxTop, Math.max(limites.minTop, top))),
    };
  }

  let posicaoCaixa = null;
  function aplicarPosicao(left, top) {
    if (!Number.isFinite(left) || !Number.isFinite(top)) return null;
    const { x, y } = limitar(left, top);
    // Balão-quadrinho para dentro: avatar na metade direita → balão à
    // esquerda dele (rabinho voltado para o avatar); senão, à direita.
    const { width } = dimensoesAvatar();
    raiz.dataset.balao =
      x + width / 2 >= larguraVisivel() / 2 ? "esquerda" : "direita";
    raiz.dataset.canto = cantoDe(x, y);
    posicaoAtual = { x, y };
    raiz.dataset.moved = "";
    raiz.dataset.x = String(x);
    raiz.dataset.y = String(y);
    // A posição aplicada à caixa é calculada para o avatar ficar exatamente
    // em (x, y) no estado atual (com ou sem balão): abrir ou fechar o balão
    // só desloca a caixa; o avatar ancorado nunca pula de lugar.
    const caixa = raiz.getBoundingClientRect();
    const avatarRect = avatar.getBoundingClientRect();
    // A caixa inteira (balão aberto inclusive) fica dentro da viewport:
    // nenhum corte lateral quando o balão é mais largo que o avatar.
    const caixaX = Math.round(
      Math.min(
        Math.max(x - (avatarRect.left - caixa.left), 0),
        Math.max(0, larguraVisivel() - caixa.width),
      ),
    );
    const caixaY = Math.round(
      Math.min(
        Math.max(y - (avatarRect.top - caixa.top), 0),
        Math.max(0, alturaVisivel() - caixa.height),
      ),
    );
    const mudouCaixa =
      !posicaoCaixa || posicaoCaixa.x !== caixaX || posicaoCaixa.y !== caixaY;
    if (mudouCaixa) posicaoCaixa = { x: caixaX, y: caixaY };
    if (mudouCaixa && stylesheet) {
      try {
        const selector = "#teczinho[data-moved]";
        const previousIndex = [...stylesheet.cssRules].findIndex(
          (rule) => rule.selectorText === selector,
        );
        if (previousIndex >= 0) stylesheet.deleteRule(previousIndex);
        stylesheet.insertRule(
          `${selector} { left: ${caixaX}px; top: ${caixaY}px; right: auto; bottom: auto; }`,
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
        // Restaurar é reancorar: o canto salvo mais próximo na tela atual.
        const restaurado = posicaoNoCanto(
          ajustarPosicaoParaViewport(salvo.x),
          salvo.y,
        );
        aplicarPosicao(restaurado.x, restaurado.y);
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

  // O balão é o .teczinho-fala dentro do mesmo #teczinho fixo: arrastar o
  // avatar move avatar + balão juntos, sem reposição por CSSOM.
  function balaoVisivel() {
    return (
      !raiz.classList.contains("teczinho-silencioso") &&
      !raiz.classList.contains("teczinho-inativo") &&
      raiz.getClientRects().length > 0
    );
  }

  function posicionarAjudaContextual() {
    if (!balaoVisivel() || !posicaoAtual) return;
    aplicarPosicao(posicaoAtual.x, posicaoAtual.y);
  }

  // Avatar ancorado no canto: abrir ou fechar o balão só desloca a caixa
  // para dentro; o avatar fica exatamente no canto, inclusive ao trocar
  // de etapa (o balão da nova etapa abre a partir do mesmo canto).
  doc.addEventListener("teczinho:balao-abrir", () => {
    if (posicaoAtual) aplicarPosicao(posicaoAtual.x, posicaoAtual.y);
  });
  doc.addEventListener("teczinho:balao-fechar", () => {
    if (posicaoAtual) aplicarPosicao(posicaoAtual.x, posicaoAtual.y);
  });

  // Sem posição escolhida, o Teczinho nasce ancorado no canto inferior
  // direito; com posição, reancora no canto dela (volta do Sobre, troca de
  // etapa e redimensionamento mantêm o canto, nunca o meio da tela).
  function posicionarNoCantoInicial(forcar = false) {
    if (posicaoAtual) {
      if (!forcar && !ancoragemInicialAtiva) return;
      const canto = posicaoNoCanto(posicaoAtual.x, posicaoAtual.y);
      aplicarPosicao(canto.x, canto.y);
      return;
    }
    if (restaurouPosicao) return;
    const { width, height } = dimensoesAvatar();
    const m = margensSeguras();
    posicaoAutomatica = true;
    aplicarPosicao(
      Math.max(m.esquerda, larguraVisivel() - width - m.direita),
      Math.max(m.topo, alturaVisivel() - height - m.inferior),
    );
  }
  let observadorInicial;
  if (!restaurouPosicao && win.MutationObserver) {
    observadorInicial = new win.MutationObserver(posicionarNoCantoInicial);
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
        posicionarNoCantoInicial(true);
      }),
    );
  };
  agendarPosicionamento(posicionarNoCantoInicial);
  posicionarAposLayout();
  win.document.fonts?.ready?.then(posicionarAposLayout);
  win.addEventListener("load", posicionarAposLayout, { once: true });
  doc.addEventListener("darktech:modo", () => {
    if (ancoragemInicialAtiva && !restaurouPosicao) posicionarAposLayout();
  });
  doc.addEventListener(
    "teczinho:posicionar-no-titulo",
    () => posicionarNoCantoInicial(true),
    { once: true },
  );
  doc
    .getElementById("bootScreen")
    ?.addEventListener("close", () => posicionarNoCantoInicial(true), {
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
      left: avatar.getBoundingClientRect().left,
      top: avatar.getBoundingClientRect().top,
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
      // Solto pelo usuário, termina ancorado no canto mais próximo: o
      // balão abre daí para dentro e o canto persiste entre etapas.
      if (posicaoAtual) {
        const canto = posicaoNoCanto(posicaoAtual.x, posicaoAtual.y);
        aplicarPosicao(canto.x, canto.y);
      }
      try {
        armazenamento.setItem(POSICAO_SESSAO, JSON.stringify(posicaoAtual));
      } catch {
        /* A posição permanece durante a página mesmo sem sessionStorage. */
      }
      toqueProcessado = true;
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
  // Pelo teclado, as setas movem o Teczinho entre os cantos da tela
  // (esquerda/direita trocam a lateral, cima/baixo trocam a fileira).
  avatar.addEventListener("keydown", (event) => {
    const direcoes = {
      ArrowLeft: "esquerda",
      ArrowRight: "direita",
      ArrowUp: "superior",
      ArrowDown: "inferior",
    };
    const direcao = direcoes[event.key];
    if (!direcao || !posicaoAtual) return;
    event.preventDefault();
    ancoragemInicialAtiva = false;
    restaurouPosicao = true;
    posicaoAutomatica = false;
    let [vertical, horizontal] = cantoDe(posicaoAtual.x, posicaoAtual.y).split(
      "-",
    );
    if (direcao === "esquerda" || direcao === "direita") horizontal = direcao;
    else vertical = direcao;
    const { width, height } = dimensoesAvatar();
    const m = margensSeguras();
    aplicarPosicao(
      horizontal === "direita"
        ? Math.max(m.esquerda, larguraVisivel() - width - m.direita)
        : m.esquerda,
      vertical === "inferior"
        ? Math.max(m.topo, alturaVisivel() - height - m.inferior)
        : m.topo,
    );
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
      if (posicaoAtual && raiz.getClientRects().length) {
        const canto = posicaoNoCanto(
          ajustarPosicaoParaViewport(posicaoAtual.x),
          posicaoAtual.y,
        );
        aplicarPosicao(canto.x, canto.y);
      }
      posicionarAjudaContextual();
    });
  }
  win.addEventListener("resize", () => {
    areasSegurasCache = null;
    programarReajuste();
  });
  win.visualViewport?.addEventListener("resize", programarReajuste);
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
