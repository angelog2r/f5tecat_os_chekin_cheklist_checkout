import { criarClienteNuvem } from "./nuvem-api.mjs?v=26";
import { iniciarTeczinho } from "./teczinho.mjs?v=31.0";

/* Estados do acompanhamento em linguagem do cliente: ponto da linha do
   tempo, texto do momento, fala do Teczinho e ação principal do momento. */
const ESTADOS_PORTAL = {
  "Check-in": {
    ponto: 1,
    estado: "Recebemos seu aparelho e fizemos o check-in.",
    momento: "triagem",
    acao: ["ver detalhes do atendimento", "dados"],
  },
  "Em Diagnóstico": {
    ponto: 2,
    estado: "Seu aparelho está no diagnóstico.",
    momento: "diagnostico",
    acao: ["ver detalhes do atendimento", "dados"],
  },
  "Em Orçamento": {
    ponto: 3,
    estado: "Seu orçamento está pronto para você.",
    momento: "orcamento",
    acao: ["ver laudo e orçamento", "orcamento"],
  },
  "Orçamento Final Enviado": {
    ponto: 3,
    estado: "Seu orçamento está pronto para você.",
    momento: "orcamento",
    acao: ["ver laudo e orçamento", "orcamento"],
  },
  "Aguardando Aprovação": {
    ponto: 3,
    estado: "Seu orçamento está pronto para você.",
    momento: "orcamento",
    acao: ["ver laudo e orçamento", "orcamento"],
  },
  Aprovado: {
    ponto: 4,
    estado: "Seu aparelho está no reparo.",
    momento: "reparo",
    acao: ["escolher pagamento", "orcamento"],
  },
  "Em Reparo": {
    ponto: 4,
    estado: "Seu aparelho está no reparo.",
    momento: "reparo",
    acao: ["escolher pagamento", "orcamento"],
  },
  "Pronto para Entrega": {
    ponto: 5,
    estado: "Seu aparelho está pronto para a entrega.",
    momento: "entrega",
    acao: ["confirmar coleta", "comentar"],
  },
  Entregue: {
    ponto: 5,
    estado: "Pronto! Seu aparelho foi entregue.",
    momento: "encerrado",
    acao: ["avaliar atendimento", "avaliar"],
  },
  Concluído: {
    ponto: 5,
    estado: "Atendimento concluído. Obrigado por confiar na F5 Tec.",
    momento: "encerrado",
    acao: ["avaliar atendimento", "avaliar"],
  },
  Cancelado: {
    ponto: 0,
    estado: "Este atendimento foi cancelado.",
    momento: "duvida",
    acao: ["falar com a assistência", "comentar"],
  },
  "Sem Reparo": {
    ponto: 2,
    estado: "O diagnóstico apontou que não há reparo para este aparelho.",
    momento: "duvida",
    acao: ["falar com a assistência", "comentar"],
  },
};

export function iniciarPortal(root) {
  const d = root.document,
    el = (id) => d.getElementById("portal" + id);
  const teczinho = iniciarTeczinho(d);
  let portalHelpOpen = false;
  d.addEventListener("teczinho:ajuda", () => {
    portalHelpOpen = !portalHelpOpen;
    const avatar = teczinho.elemento.querySelector(".teczinho-avatar");
    avatar?.setAttribute("aria-expanded", String(portalHelpOpen));
    teczinho.elemento.classList.toggle("teczinho-silencioso", !portalHelpOpen);
    if (portalHelpOpen)
      d.getElementById("teczinhoFala").textContent =
        "Aqui você acompanha o atendimento, confere o orçamento e envia sua resposta.";
  });
  d.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !portalHelpOpen) return;
    portalHelpOpen = false;
    teczinho.elemento.classList.add("teczinho-silencioso");
    teczinho.elemento
      .querySelector(".teczinho-avatar")
      ?.setAttribute("aria-expanded", "false");
    event.preventDefault();
  });
  const alvosAcao = {
    dados: () => el("Dados"),
    orcamento: () =>
      el("Orcamento").hidden ? el("Pagamento") : el("Orcamento"),
    comentar: () => el("Comentar"),
    avaliar: () => (el("Avaliar").hidden ? el("Dados") : el("Avaliar")),
  };
  let alvoAcaoMomento = "dados";
  el("AcaoMomento").addEventListener("click", () => {
    const alvo = (alvosAcao[alvoAcaoMomento] || alvosAcao.dados)();
    alvo?.scrollIntoView({
      behavior: root.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
    const foco = alvo?.querySelector?.("input, select, textarea, button, a");
    if (foco) foco.focus({ preventScroll: true });
  });
  let api,
    token,
    os = null,
    ocupado = false;
  const aviso = (s) => {
    el("Aviso").textContent = s;
  };
  const texto = (id, s) => {
    el(id).textContent = s || "";
  };
  const moeda = (v) =>
    Number.isFinite(v)
      ? v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      : "valor indisponível";
  function lista(id, itens, formatar) {
    const destino = el(id);
    destino.replaceChildren();
    for (const item of itens) {
      const li = d.createElement("li");
      li.textContent = formatar(item);
      destino.append(li);
    }
  }
  function renderizar(r) {
    if (
      !r ||
      typeof r.numero !== "string" ||
      !Number.isSafeInteger(r.revisao) ||
      r.revisao < 1 ||
      !Array.isArray(r.itens) ||
      !Array.isArray(r.comentarios)
    )
      throw new Error("Resposta do acompanhamento inválida.");
    os = r;
    texto("Numero", "OS " + r.numero);
    texto("Status", r.status || "não informada");
    texto(
      "Aparelho",
      [r.aparelho?.tipo, r.aparelho?.marca, r.aparelho?.modelo, r.aparelho?.cor]
        .filter(Boolean)
        .join(" · "),
    );
    const valores = Object.hasOwn(r, "total") && Number.isFinite(r.total);
    lista(
      "Itens",
      r.itens,
      (i) =>
        `${i.descricao || "Item"} · quantidade ${i.quantidade ?? 1}${valores ? ` · unitário ${moeda(i.valor)} · desconto no total da linha ${moeda(i.desconto ?? 0)}` : ""}`,
    );
    texto(
      "Total",
      valores
        ? "Total informado do orçamento: " + moeda(r.total)
        : "Os valores não foram disponibilizados neste link. Solicite à assistência o orçamento com valores para responder.",
    );
    texto(
      "Termos",
      r.termos?.texto
        ? `${r.termos.versao || ""} · registro ${r.termos.capturadoEm || "não informado"}\n${r.termos.texto}`
        : "Sem snapshot de termos disponível. Consulte a assistência.",
    );
    const respondida = r.resposta?.revisao === r.revisao;
    texto(
      "Resposta",
      r.resposta
        ? `Resposta registrada: ${r.resposta.decisao} · ${r.resposta.nome} · revisão ${r.resposta.revisao}${respondida ? "" : " (versão anterior; não aprova a versão atual)"}`
        : "Ainda sem resposta registrada neste link.",
    );
    el("Orcamento").hidden =
      !valores ||
      respondida ||
      !["Em Orçamento", "Orçamento Final Enviado"].includes(r.status);
    lista(
      "Comentarios",
      r.comentarios,
      (c) =>
        `${c.autor === "cliente" ? "Cliente" : "Equipe"} · ${c.data || ""}\n${c.texto || ""}`,
    );
    texto(
      "AvaliacaoAtual",
      r.avaliacao
        ? `Avaliação registrada: ${r.avaliacao.nota}/5 · ${r.avaliacao.texto || ""}`
        : "",
    );
    el("Avaliar").hidden =
      Boolean(r.avaliacao) ||
      !["Concluído", "Entregue", "Cancelado", "Sem Reparo"].includes(r.status);
    renderizarMomento(r);
    renderizarFotos(r);
    el("Dados").hidden = false;
  }
  function renderizarMomento(r) {
    const e = ESTADOS_PORTAL[r.status] || {
      ponto: 1,
      estado: "Acompanhe aqui o andamento do seu atendimento.",
      momento: "triagem",
      acao: ["ver detalhes do atendimento", "dados"],
    };
    texto("EstadoAtual", e.estado);
    for (const ponto of d.querySelectorAll("#portalLinhaTempo .ponto-tempo")) {
      const n = Number(ponto.dataset.ponto);
      ponto.classList.toggle("concluida", e.ponto > 0 && n < e.ponto);
      ponto.classList.toggle("atual", n === e.ponto);
    }
    el("AcaoMomento").textContent = e.acao[0];
    alvoAcaoMomento = e.acao[1];
    teczinho.definirMomento(e.momento);
  }
  function renderizarFotos(r) {
    const fotos = Array.isArray(r.fotos) ? r.fotos : [];
    const lista = el("ListaFotos");
    lista.replaceChildren();
    for (const foto of fotos) {
      const url = typeof foto === "string" ? foto : foto?.url;
      if (typeof url !== "string" || !url) continue;
      const li = d.createElement("li");
      const img = d.createElement("img");
      img.src = url;
      img.alt =
        (typeof foto === "object" && foto?.legenda) || "Foto do atendimento";
      li.append(img);
      lista.append(li);
    }
    el("FotosNota").hidden = fotos.length > 0;
  }
  async function carregar() {
    if (!api || !token)
      throw new Error(
        "Link incompleto. Solicite um novo endereço à assistência.",
      );
    renderizar(await api.rpc("f5_portal", { p_token: token }));
  }
  async function executar(acao) {
    if (ocupado) return;
    ocupado = true;
    for (const b of d.querySelectorAll("button")) b.disabled = true;
    try {
      await acao();
    } catch (e) {
      aviso(e.message);
      el("Orcamento").hidden = true;
      if (e.codigo === "42501") {
        os = null;
        el("Dados").hidden = true;
      }
    } finally {
      ocupado = false;
      for (const b of d.querySelectorAll("button")) b.disabled = false;
    }
  }
  el("Atualizar").addEventListener("click", () =>
    executar(async () => {
      el("Dados").hidden = true;
      await carregar();
      aviso(
        "Acompanhamento atualizado. Resposta de orçamento não é pagamento.",
      );
    }),
  );
  el("Orcamento").addEventListener("submit", (e) => {
    e.preventDefault();
    executar(async () => {
      if (!os || !el("Concordo").checked)
        throw new Error("Confira e confirme o orçamento antes de responder.");
      await api.rpc("f5_responder_orcamento", {
        p_token: token,
        p_revisao: os.revisao,
        p_decisao: el("Decisao").value,
        p_nome: el("Nome").value.trim(),
      });
      el("Concordo").checked = false;
      await carregar();
      aviso(
        "Resposta registrada. Nenhum pagamento foi criado por essa resposta.",
      );
    });
  });
  el("Comentar").addEventListener("submit", (e) => {
    e.preventDefault();
    executar(async () => {
      await api.rpc("f5_comentar_portal", {
        p_token: token,
        p_texto: el("Texto").value.trim(),
      });
      el("Texto").value = "";
      await carregar();
      aviso("Mensagem registrada na conversa desta OS.");
    });
  });
  el("Avaliar").addEventListener("submit", (e) => {
    e.preventDefault();
    executar(async () => {
      await api.rpc("f5_avaliar", {
        p_token: token,
        p_nota: Number(el("Nota").value),
        p_texto: el("AvaliacaoTexto").value.trim(),
      });
      await carregar();
      aviso("Avaliação registrada.");
    });
  });
  return executar(async () => {
    const p = new URLSearchParams(root.location.hash.slice(1));
    token = p.get("token");
    if (!/^[a-f0-9]{64}$/.test(token || ""))
      throw new Error(
        "Link inválido. Solicite um novo endereço à assistência.",
      );
    api = criarClienteNuvem({
      url: p.get("projeto"),
      chave: p.get("chave"),
      fetch: root.fetch.bind(root),
    });
    await carregar();
    aviso(
      "Link privado conferido. Esta página mostra somente as informações liberadas para esta OS.",
    );
  });
}
if (
  typeof window !== "undefined" &&
  window.document.getElementById("portalAviso")
)
  iniciarPortal(window);
