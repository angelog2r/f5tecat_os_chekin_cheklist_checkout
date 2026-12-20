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
const DISTANCIA_ARRASTO = 8;
const TEMPO_ARRASTO = 500;

export function iniciarTeczinho(doc, opcoes = {}) {
  const win = doc.defaultView;
  const momentoInicial = MOMENTOS[opcoes.momento] ? opcoes.momento : "chegada";
  const raiz = doc.createElement("aside");
  raiz.className = "teczinho";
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

  const fala = doc.createElement("p");
  fala.className = "teczinho-fala";
  fala.id = "teczinhoFala";
  fala.setAttribute("role", "status");
  fala.textContent = "Ajuda?";

  avatar.append(foto);
  raiz.append(avatar, fala);
  doc.body.append(raiz);
  const stylesheet = [...doc.styleSheets].find((sheet) => {
    try {
      return new URL(sheet.href, win.location.href).pathname.endsWith(
        "/teczinho.css",
      );
    } catch {
      return false;
    }
  });
  let positionRuleIndex = -1;
  let posicaoAtual = null;

  function definirMomento(nome, inicial = false) {
    const m = MOMENTOS[nome] || MOMENTOS.chegada;
    foto.src = POSES[m.pose] || POSES.acenando;
    if (!inicial) fala.textContent = m.fala;
  }

  function aplicarPosicao(left, top) {
    const maxLeft = Math.max(0, win.innerWidth - raiz.offsetWidth);
    const maxTop = Math.max(0, win.innerHeight - raiz.offsetHeight);
    const x = Math.round(Math.min(maxLeft, Math.max(0, left)));
    const y = Math.round(Math.min(maxTop, Math.max(0, top)));
    posicaoAtual = { x, y };
    raiz.dataset.moved = "";
    raiz.dataset.x = String(x);
    raiz.dataset.y = String(y);
    if (stylesheet) {
      try {
        if (positionRuleIndex >= 0) stylesheet.deleteRule(positionRuleIndex);
        positionRuleIndex = stylesheet.insertRule(
          `#teczinho[data-moved] { left: ${x}px; top: ${y}px; right: auto; bottom: auto; }`,
          stylesheet.cssRules.length,
        );
      } catch {
        /* Sem edição CSSOM, o Teczinho continua acessível no canto original. */
      }
    }
    try {
      win.sessionStorage.setItem(POSICAO_SESSAO, JSON.stringify(posicaoAtual));
    } catch {
      /* A posição continua em memória durante esta página. */
    }
    return posicaoAtual;
  }

  try {
    const salvo = JSON.parse(
      win.sessionStorage.getItem(POSICAO_SESSAO) || "null",
    );
    if (salvo && Number.isFinite(salvo.x) && Number.isFinite(salvo.y))
      aplicarPosicao(salvo.x, salvo.y);
  } catch {
    /* O mascote continua utilizável sem armazenamento de sessão. */
  }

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
        win.sessionStorage.setItem(
          POSICAO_SESSAO,
          JSON.stringify(posicaoAtual),
        );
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
  }
  avatar.addEventListener("pointerdown", iniciarGesto);
  avatar.addEventListener("mousedown", iniciarGesto);
  doc.addEventListener("pointermove", moverGesto);
  doc.addEventListener("pointerup", finalizarGesto);
  doc.addEventListener("mousemove", moverGesto);
  doc.addEventListener("mouseup", finalizarGesto);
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
  });
  win.addEventListener("resize", () => {
    if (posicaoAtual) aplicarPosicao(posicaoAtual.x, posicaoAtual.y);
  });

  definirMomento(momentoInicial, true);
  return { definirMomento, elemento: raiz };
}
