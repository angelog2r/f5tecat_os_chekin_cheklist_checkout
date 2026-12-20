/* Teczinho — mascote de acompanhamento. Presente só na área do cliente.
   Falas curtas por momento; pose muda com a emoção; toque no avatar
   silencia a fala. Sem estilos inline: o visual fica em teczinho.css. */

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

export function iniciarTeczinho(doc, opcoes = {}) {
  const momentoInicial = MOMENTOS[opcoes.momento] ? opcoes.momento : "chegada";
  const raiz = doc.createElement("aside");
  raiz.className = "teczinho";
  raiz.id = "teczinho";
  raiz.setAttribute("aria-label", "Teczinho, ajudante da F5 Tec");

  const avatar = doc.createElement("button");
  avatar.type = "button";
  avatar.className = "teczinho-avatar";
  avatar.id = "teczinhoAvatar";
  avatar.setAttribute("aria-expanded", "true");
  avatar.setAttribute("aria-controls", "teczinhoFala");
  avatar.title = "Tocar para esconder ou mostrar a fala do Teczinho";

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

  avatar.append(foto);
  raiz.append(avatar, fala);
  doc.body.append(raiz);

  function definirMomento(nome) {
    const m = MOMENTOS[nome] || MOMENTOS.chegada;
    foto.src = POSES[m.pose] || POSES.acenando;
    fala.textContent = m.fala;
    raiz.classList.remove("teczinho-silencioso");
    avatar.setAttribute("aria-expanded", "true");
  }

  avatar.addEventListener("click", () => {
    const mudo = raiz.classList.toggle("teczinho-silencioso");
    avatar.setAttribute("aria-expanded", String(!mudo));
  });

  definirMomento(momentoInicial);
  return { definirMomento, elemento: raiz };
}
