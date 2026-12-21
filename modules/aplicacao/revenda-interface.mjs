// Revenda de aparelhos: compra, custos, teto de venda e lucro. Persistência
// local própria (base local é a verdade; nada aqui trava sem nuvem).
import { CFG } from "./contexto.mjs?v=26";
import { exigirSemRecuperacaoPendente } from "../transacao-local.mjs?v=26";
import {
  validarRevendas,
  custoTotalCentavos,
  estaVendida,
  lucroRevenda,
  TIPOS_CUSTO_REVENDA,
} from "../revenda.mjs?v=26";

// Identificadores de registros não dependem do relógio nem de Math.random.
export function idRevenda(root, prefixo) {
  if (root.crypto?.randomUUID) return `${prefixo}-${root.crypto.randomUUID()}`;
  if (!root.crypto?.getRandomValues)
    throw new Error(
      "Este navegador não permite gerar identificadores seguros.",
    );
  const bytes = root.crypto.getRandomValues(new Uint8Array(16));
  return `${prefixo}-${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

// Converte o texto diretamente para centavos; evita multiplicar float monetário.
// Mantém as formas BR com milhar e decimal, ou decimal com ponto.
export function parseMoedaCentavos(valor) {
  const texto = String(valor ?? "").trim();
  if (
    texto.length > 32 ||
    !/^(?:\d+(?:[.,]\d+)?|\d{1,3}(?:\.\d{3})+,\d+)$/.test(texto)
  )
    return NaN;
  const normalizado = texto.includes(",")
    ? texto.replace(/\./g, "").replace(",", ".")
    : texto;
  const [inteiro, fracao = ""] = normalizado.split(".");
  const centavos =
    BigInt(inteiro) * 100n +
    BigInt((fracao + "00").slice(0, 2)) +
    (fracao.length > 2 && fracao[2] >= "5" ? 1n : 0n);
  return centavos <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(centavos) : NaN;
}
const parseMoeda = parseMoedaCentavos;
const moeda = (c) =>
  (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function lerRevendasLocal(root) {
  const chave = CFG.storageKey + "_revendas_v1";
  const raw = root.localStorage.getItem(chave);
  if (raw && raw.length > 2000000)
    throw new Error("Base de revendas acima do limite.");
  const dados = raw ? JSON.parse(raw) : { formato: 1, itens: [] };
  if (dados.formato !== 1) throw new Error("Formato de revendas desconhecido.");
  return validarRevendas(dados.itens);
}

export function prepararRevenda(root, { aoMudar } = {}) {
  const d = root.document,
    area = d.getElementById("revendaLocal");
  if (!area) return;
  const chave = CFG.storageKey + "_revendas_v1";
  const el = (id) => d.getElementById(id);
  let editandoId = null,
    edicaoEsperada = null,
    vendaEsperada = null,
    custosEdicao = [],
    ocupado = false;

  const ler = () => lerRevendasLocal(root);
  const salvar = (lista) => {
    root.localStorage.setItem(
      chave,
      JSON.stringify({ formato: 1, itens: validarRevendas(lista) }),
    );
  };
  async function comTravaRevendas(acao) {
    if (!root.navigator.locks?.request)
      throw new Error(
        "Alterações na revenda exigem navegador com Web Locks em HTTPS. Nenhum dado foi alterado.",
      );
    return root.navigator.locks.request(CFG.storageKey, () => {
      if (
        root.localStorage.getItem(CFG.storageKey + ":restauracao-completa") !==
        null
      )
        throw new Error(
          "Há uma restauração interrompida. Recarregue para recuperá-la antes de alterar a revenda.",
        );
      exigirSemRecuperacaoPendente(root.localStorage, CFG.storageKey);
      return acao();
    });
  }
  function exigirRevendaInalterada(atual, esperado) {
    if (!atual || JSON.stringify(atual) !== esperado)
      throw new Error(
        "A revenda mudou em outra aba. Atualize e confira antes de continuar; o formulário foi preservado.",
      );
  }
  function aviso(texto) {
    el("RevAviso").textContent = texto;
  }
  async function executar(acao) {
    if (ocupado) return;
    ocupado = true;
    try {
      await acao();
      render();
      aoMudar?.();
    } catch (e) {
      aviso(e.message);
    } finally {
      ocupado = false;
    }
  }

  function limparFormulario() {
    editandoId = null;
    edicaoEsperada = null;
    custosEdicao = [];
    for (const id of [
      "RevNome",
      "RevCompraData",
      "RevCompraValor",
      "RevMercado",
      "RevPretendido",
      "RevObs",
    ])
      el(id).value = "";
    el("RevCustoTipo").value = "peca";
    el("RevCustoDesc").value = "";
    el("RevCustoValor").value = "";
    el("RevCustoData").value = "";
    renderCustos();
  }

  function renderCustos() {
    const lista = el("RevCustos");
    lista.replaceChildren();
    for (const c of custosEdicao) {
      const li = d.createElement("li");
      li.textContent = `${{ peca: "Peça", terceirizado: "Terceirizado", frete: "Frete" }[c.tipo]} · ${c.descricao} · ${moeda(c.centavos)} · ${c.data}`;
      const remover = d.createElement("button");
      remover.type = "button";
      remover.textContent = "Remover custo";
      remover.addEventListener("click", () => {
        custosEdicao = custosEdicao.filter((x) => x.id !== c.id);
        renderCustos();
      });
      li.append(remover);
      lista.append(li);
    }
  }

  function coletarFormulario() {
    const nome = el("RevNome").value.trim();
    const compra = {
      data: el("RevCompraData").value,
      centavos: parseMoeda(el("RevCompraValor").value),
    };
    if (
      !nome ||
      !compra.data ||
      !Number.isSafeInteger(compra.centavos) ||
      compra.centavos === 0
    )
      throw new Error("Informe aparelho, data e valor da compra.");
    const revenda = {
      id: editandoId || idRevenda(root, "rev"),
      nome,
      compra,
      custos: custosEdicao,
    };
    const mercado = parseMoeda(el("RevMercado").value);
    if (Number.isSafeInteger(mercado) && mercado > 0)
      revenda.mercadoCentavos = mercado;
    const pretendido = parseMoeda(el("RevPretendido").value);
    if (Number.isSafeInteger(pretendido) && pretendido > 0)
      revenda.pretendidoCentavos = pretendido;
    const obs = el("RevObs").value.trim();
    if (obs) revenda.observacao = obs;
    return revenda;
  }

  function linhaAcoes(r, ul) {
    const li = d.createElement("li");
    li.className = "revenda-item";
    const resumo = d.createElement("div");
    resumo.textContent = estaVendida(r)
      ? `${r.nome} — vendida em ${r.venda.data} por ${moeda(r.venda.centavos)} (${r.venda.forma}). Lucro: ${moeda(lucroRevenda(r))}. Custo total: ${moeda(custoTotalCentavos(r))}.`
      : `${r.nome} — comprada em ${r.compra.data}. Custo acumulado: ${moeda(custoTotalCentavos(r))}${r.mercadoCentavos ? ` · mercado: ${moeda(r.mercadoCentavos)}` : ""}${r.pretendidoCentavos ? ` · teto pretendido: ${moeda(r.pretendidoCentavos)}` : ""}.`;
    li.append(resumo);
    const editar = d.createElement("button");
    editar.type = "button";
    editar.textContent = "Editar";
    editar.addEventListener("click", () => {
      editandoId = r.id;
      edicaoEsperada = JSON.stringify(r);
      custosEdicao = r.custos.map((c) => ({ ...c }));
      el("RevNome").value = r.nome;
      el("RevCompraData").value = r.compra.data;
      el("RevCompraValor").value = (r.compra.centavos / 100)
        .toFixed(2)
        .replace(".", ",");
      el("RevMercado").value = r.mercadoCentavos
        ? (r.mercadoCentavos / 100).toFixed(2).replace(".", ",")
        : "";
      el("RevPretendido").value = r.pretendidoCentavos
        ? (r.pretendidoCentavos / 100).toFixed(2).replace(".", ",")
        : "";
      el("RevObs").value = r.observacao || "";
      renderCustos();
      aviso(`Editando ${r.nome}.`);
    });
    const excluir = d.createElement("button");
    excluir.type = "button";
    excluir.textContent = "Excluir";
    excluir.addEventListener("click", () =>
      executar(async () => {
        await comTravaRevendas(() => {
          const lista = ler();
          exigirRevendaInalterada(
            lista.find((x) => x.id === r.id),
            JSON.stringify(r),
          );
          salvar(lista.filter((x) => x.id !== r.id));
        });
        if (editandoId === r.id) limparFormulario();
        aviso("Aparelho removido.");
      }),
    );
    li.append(editar, excluir);
    if (!estaVendida(r)) {
      const vender = d.createElement("button");
      vender.type = "button";
      vender.textContent = "Registrar venda";
      vender.addEventListener("click", () => {
        el("RevVendaId").value = r.id;
        vendaEsperada = JSON.stringify(r);
        el("RevVendaForm").hidden = false;
        el("RevVendaNome").textContent = r.nome;
        el("RevVendaData").value = "";
        el("RevVendaValor").value = "";
        el("RevVendaRecebData").value = "";
        el("RevVendaRecebValor").value = "";
      });
      li.append(vender);
    }
    ul.append(li);
  }

  function render() {
    const lista = ler();
    const estoque = d.getElementById("RevEstoque"),
      vendidas = d.getElementById("RevVendidas");
    estoque.replaceChildren();
    vendidas.replaceChildren();
    for (const r of lista) linhaAcoes(r, estaVendida(r) ? vendidas : estoque);
    if (!estoque.children.length) {
      const vazio = d.createElement("li");
      vazio.textContent = "Nenhum aparelho em estoque.";
      estoque.append(vazio);
    }
    if (!vendidas.children.length) {
      const vazio = d.createElement("li");
      vazio.textContent = "Nenhuma revenda vendida ainda.";
      vendidas.append(vazio);
    }
    if (!editandoId && !el("RevNome").value) renderCustos();
  }

  el("RevCustoAdicionar").addEventListener("click", () => {
    const tipo = el("RevCustoTipo").value,
      descricao = el("RevCustoDesc").value.trim(),
      centavos = parseMoeda(el("RevCustoValor").value),
      data = el("RevCustoData").value;
    if (
      !TIPOS_CUSTO_REVENDA.includes(tipo) ||
      !descricao ||
      !data ||
      !Number.isSafeInteger(centavos) ||
      centavos === 0
    ) {
      aviso("Preencha tipo, descrição, valor e data do custo.");
      return;
    }
    custosEdicao.push({
      id: idRevenda(root, "c"),
      tipo,
      descricao,
      centavos,
      data,
    });
    el("RevCustoDesc").value = "";
    el("RevCustoValor").value = "";
    renderCustos();
    aviso("Custo adicionado ao formulário.");
  });
  el("RevSalvar").addEventListener("click", () =>
    executar(async () => {
      const revenda = coletarFormulario();
      const esperado = edicaoEsperada;
      await comTravaRevendas(() => {
        const lista = ler();
        const atual = lista.find((r) => r.id === revenda.id);
        if (esperado !== null) {
          exigirRevendaInalterada(atual, esperado);
          if (atual.venda) revenda.venda = atual.venda;
        } else if (atual) {
          throw new Error(
            "Identificação de revenda já existente. Tente novamente.",
          );
        }
        salvar([...lista.filter((r) => r.id !== revenda.id), revenda]);
      });
      limparFormulario();
      aviso("Aparelho registrado.");
    }),
  );
  el("RevVendaSalvar").addEventListener("click", () =>
    executar(async () => {
      const id = el("RevVendaId").value;
      const esperado = vendaEsperada;
      const centavos = parseMoeda(el("RevVendaValor").value);
      if (
        !el("RevVendaData").value ||
        !Number.isSafeInteger(centavos) ||
        centavos === 0
      )
        throw new Error("Informe data e valor da venda.");
      const venda = {
        data: el("RevVendaData").value,
        forma: el("RevVendaForma").value,
        centavos,
        parcelas: Number(el("RevVendaParcelas").value) || 1,
      };
      const recData = el("RevVendaRecebData").value,
        recValor = parseMoeda(el("RevVendaRecebValor").value);
      if (recData && Number.isSafeInteger(recValor) && recValor > 0)
        venda.recebimento = { data: recData, centavos: recValor };
      const lucro = await comTravaRevendas(() => {
        const lista = ler();
        const r = lista.find((x) => x.id === id);
        exigirRevendaInalterada(r, esperado);
        if (estaVendida(r)) throw new Error("Esta revenda já foi vendida.");
        r.venda = venda;
        salvar(lista);
        return lucroRevenda(r);
      });
      vendaEsperada = null;
      el("RevVendaForm").hidden = true;
      aviso(`Venda registrada. Lucro: ${moeda(lucro)}.`);
    }),
  );
  render();
}
