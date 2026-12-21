import { confirmarAcao } from "./dialogos.mjs?v=26";
import { baixarTextoJSON } from "./backup.mjs?v=26";
import { CFG, normalizarTexto } from "./contexto.mjs?v=26";
import { exigirSemRecuperacaoPendente } from "../transacao-local.mjs?v=26";
import {
  criarRepositorioCatalogo,
  precoCatalogoCentavos,
  copiarItemCatalogo,
  validarCatalogo,
} from "../catalogo.mjs?v=26";

export function prepararCatalogo(root) {
  const d = root.document,
    area = d.getElementById("catalogoLocal");
  if (!area) return;
  const campo = (nome) => d.getElementById("catalogo" + nome);
  const chave = CFG.storageKey + "_catalogo_v1";
  const repo = criarRepositorioCatalogo({
    storage: {
      getItem: (k) => root.localStorage.getItem(k),
      setItem: (k, v) => root.localStorage.setItem(k, v),
    },
    chave,
  });
  let snapshot,
    editando = null;
  const aviso = (texto) => {
    campo("Aviso").textContent = texto;
  };
  const limpar = () => {
    editando = null;
    for (const nome of ["Descricao", "Preco", "Foto"]) campo(nome).value = "";
    campo("Categoria").value = "Serviço";
    campo("Salvar").textContent = "Cadastrar no catálogo";
    campo("Cancelar").hidden = true;
  };
  function carregar() {
    try {
      snapshot = repo.ler();
      campo("Salvar").disabled = false;
      render();
    } catch (erro) {
      snapshot = null;
      campo("Lista").replaceChildren();
      campo("Salvar").disabled = true;
      aviso(
        "Catálogo indisponível: " +
          erro.message +
          " Nenhum original foi sobrescrito.",
      );
    }
  }
  function botao(texto, acao) {
    const b = d.createElement("button");
    b.type = "button";
    b.textContent = texto;
    b.addEventListener("click", acao);
    return b;
  }
  async function comTravaCatalogo(acao) {
    if (!root.navigator.locks?.request)
      throw new Error(
        "Alterações no catálogo exigem navegador com Web Locks em HTTPS. Nenhum dado foi alterado.",
      );
    // Usa a mesma trava da restauração completa, que também escreve o catálogo.
    return root.navigator.locks.request(CFG.storageKey, () => {
      if (
        root.localStorage.getItem(CFG.storageKey + ":restauracao-completa") !==
        null
      )
        throw new Error(
          "Há uma restauração interrompida. Recarregue para recuperá-la antes de alterar o catálogo.",
        );
      exigirSemRecuperacaoPendente(root.localStorage, CFG.storageKey);
      return acao();
    });
  }
  async function gravar(itens) {
    const original = snapshot.original;
    try {
      snapshot = await comTravaCatalogo(() => repo.salvar(itens, original));
      limpar();
      render();
      aviso(
        "Catálogo salvo neste navegador. As OS existentes não foram alteradas.",
      );
    } catch (erro) {
      aviso(erro.message);
    }
  }
  function render() {
    const lista = campo("Lista");
    lista.replaceChildren();
    const termo = normalizarTexto(campo("Busca").value),
      situacao = campo("Situacao").value;
    const itens = snapshot.itens.filter(
      (item) =>
        normalizarTexto(item.descricao).includes(termo) &&
        (situacao === "todos" || item.ativo === (situacao === "ativos")),
    );
    campo("Contagem").textContent =
      `${itens.length} de ${snapshot.itens.length} itens. Limite: 500. Sem estoque.`;
    for (const item of itens.slice(0, 50)) {
      const linha = d.createElement("li"),
        titulo = d.createElement("strong"),
        detalhe = d.createElement("p"),
        acoes = d.createElement("div");
      acoes.className = "catalogo-acoes";
      titulo.textContent = item.descricao;
      detalhe.textContent = `${item.categoria} · ${(item.precoCentavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} · ${item.ativo ? "Ativo" : "Inativo"}`;
      if (item.ativo)
        acoes.append(
          botao("Usar no orçamento", () => {
            // Verifica novamente a origem; outra aba pode ter inativado/alterado o item.
            try {
              const atual = repo.ler();
              if (atual.original !== snapshot.original)
                throw new Error(
                  "O catálogo mudou. Recarregue e escolha novamente.",
                );
              const copia = copiarItemCatalogo(item);
              d.getElementById("btnModoOS").click();
              d.getElementById("categoriaRegistro").value = copia.categoria;
              d.getElementById("descricaoRegistro").value = copia.descricao;
              d.getElementById("quantidadeRegistro").value = "1";
              d.getElementById("descontoRegistro").value = "";
              d.getElementById("valorRegistro").value = copia.valor
                .toFixed(2)
                .replace(".", ",");
              d.getElementById("descricaoRegistro").focus();
              aviso(
                "Item copiado. Confira e pressione Adicionar para registrar na OS; aprovação e pagamento não foram alterados.",
              );
            } catch (erro) {
              aviso(erro.message);
            }
          }),
        );
      acoes.append(
        botao("Editar", () => {
          editando = item.id;
          campo("Categoria").value = item.categoria;
          campo("Descricao").value = item.descricao;
          campo("Preco").value = (item.precoCentavos / 100)
            .toFixed(2)
            .replace(".", ",");
          campo("Foto").value = item.foto;
          campo("Salvar").textContent = "Salvar edição do catálogo";
          campo("Cancelar").hidden = false;
          campo("Descricao").focus();
        }),
        botao(item.ativo ? "Inativar" : "Reativar", () =>
          gravar(
            snapshot.itens.map((r) =>
              r.id === item.id ? { ...r, ativo: !r.ativo } : r,
            ),
          ),
        ),
      );
      if (item.foto) {
        const link = d.createElement("a");
        link.href = item.foto;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Abrir foto (site externo)";
        acoes.append(link);
      }
      linha.append(titulo, detalhe, acoes);
      lista.append(linha);
    }
    if (itens.length > 50) {
      const nota = d.createElement("li");
      nota.textContent =
        "Exibindo os primeiros 50 resultados. Refine a busca para encontrar os demais.";
      lista.append(nota);
    }
  }
  campo("Salvar").addEventListener("click", () => {
    if (!snapshot) return;
    try {
      const anterior = snapshot.itens.find((r) => r.id === editando);
      const item = {
        id: editando || root.crypto.randomUUID(),
        categoria: campo("Categoria").value,
        descricao: campo("Descricao").value,
        precoCentavos: precoCatalogoCentavos(campo("Preco").value),
        foto: campo("Foto").value.trim(),
        ativo: anterior?.ativo ?? true,
      };
      gravar(
        anterior
          ? snapshot.itens.map((r) => (r.id === editando ? item : r))
          : [...snapshot.itens, item],
      );
    } catch (erro) {
      aviso(erro.message);
    }
  });
  campo("Cancelar").addEventListener("click", limpar);
  campo("Busca").addEventListener("input", () => {
    if (snapshot) render();
  });
  campo("Situacao").addEventListener("change", () => {
    if (snapshot) render();
  });
  campo("Recarregar").addEventListener("click", () => {
    limpar();
    carregar();
  });
  root.addEventListener("storage", (e) => {
    if ((e.key === chave || e.key === null) && area.isConnected) {
      // Não descarta uma edição em andamento: salvar detecta o conflito.
      aviso(
        "Catálogo alterado em outra aba. Recarregue antes de salvar ou escolher um item; copie sua edição se necessário.",
      );
    }
  });
  campo("Exportar").addEventListener("click", () => {
    try {
      const atual = repo.ler();
      baixarTextoJSON(
        JSON.stringify({ formato: 1, itens: atual.itens }, null, 2),
        "f5tec_catalogo.json",
      );
      aviso(
        "Exportação solicitada. Confira o arquivo na pasta de downloads; ele não contém as OS.",
      );
    } catch (erro) {
      aviso(erro.message);
    }
  });
  campo("Importar").addEventListener("click", () => campo("Arquivo").click());
  campo("Arquivo").addEventListener("change", async () => {
    const file = campo("Arquivo").files?.[0];
    campo("Arquivo").value = "";
    if (!file) return;
    try {
      if (file.size > 1500000)
        throw new Error("Arquivo do catálogo excede 1,5 MB.");
      const entrada = JSON.parse(await file.text());
      if (entrada?.formato !== 1)
        throw new Error("Formato do catálogo não reconhecido.");
      const itens = validarCatalogo(entrada.itens),
        antes = repo.ler();
      const ok = await confirmarAcao(
        `Substituir o catálogo por ${itens.length} itens? As OS não serão alteradas. Uma cópia do catálogo atual será baixada antes.`,
        "Importar catálogo",
        "Substituir",
        "Cancelar",
      );
      if (!ok) return;
      snapshot = await comTravaCatalogo(() => {
        if (repo.ler().original !== antes.original)
          throw new Error(
            "Catálogo alterado em outra aba; importação cancelada.",
          );
        if (antes.original !== null)
          baixarTextoJSON(
            antes.original,
            "f5tec_catalogo_antes_importacao.json",
          );
        return repo.salvar(itens, antes.original);
      });
      limpar();
      render();
      aviso("Catálogo importado. As OS existentes não foram alteradas.");
    } catch (erro) {
      aviso("Não foi possível importar: " + erro.message);
    }
  });
  d.getElementById("formOS")?.addEventListener("reset", () =>
    root.setTimeout(limpar, 0),
  );
  root.addEventListener("f5tec:bases-atualizadas", carregar);
  carregar();
}
