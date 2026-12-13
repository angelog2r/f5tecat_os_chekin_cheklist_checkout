import { criarClienteNuvem } from "./nuvem-api.mjs?v=26";
export function iniciarPortal(root) {
  const d = root.document,
    el = (id) => d.getElementById("portal" + id);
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
    texto("Status", "Situação: " + (r.status || "não informada"));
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
    el("Dados").hidden = false;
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
