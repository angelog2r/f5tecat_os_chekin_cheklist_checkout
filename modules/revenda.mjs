// Revenda de aparelho comprado, consertado e vendido. Sem DOM nem storage.
// Lucro = preço de venda − compra − peças − terceirizado − frete. A mão de
// obra de manutenção do Angelo conta como lucro, nunca como custo.
import { proximoDiaUtil, calcularTaxaCentavos } from "./financeiro.mjs?v=26";

export const TIPOS_CUSTO_REVENDA = ["peca", "terceirizado", "frete"];
const FORMAS = ["PIX", "Dinheiro", "Cartão de Crédito"];
const id = (v) => typeof v === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(v);
const texto = (v, max) =>
  typeof v === "string" && v.length >= 1 && v.length <= max;
const centavosValido = (v) =>
  Number.isSafeInteger(v) && v >= 0 && v <= 999999999999;
const dataValida = (v) =>
  typeof v === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v + "T12:00:00Z")) &&
  new Date(v + "T12:00:00Z").toISOString().slice(0, 10) === v;

function validarCusto(c) {
  if (
    !c ||
    !id(c.id) ||
    !TIPOS_CUSTO_REVENDA.includes(c.tipo) ||
    !texto(c.descricao, 200) ||
    !centavosValido(c.centavos) ||
    c.centavos === 0 ||
    !dataValida(c.data)
  )
    throw new Error("Custo de revenda inválido.");
  return { ...c };
}

export function validarRevenda(r) {
  if (!r || typeof r !== "object" || Array.isArray(r))
    throw new Error("Revenda inválida.");
  if (!id(r.id) || !texto(r.nome, 200))
    throw new Error("Revenda inválida: identifique o aparelho.");
  if (
    !r.compra ||
    !dataValida(r.compra.data) ||
    !centavosValido(r.compra.centavos) ||
    r.compra.centavos === 0
  )
    throw new Error("Compra da revenda inválida.");
  const custos = Array.isArray(r.custos) ? r.custos.map(validarCusto) : [];
  if (custos.length > 200) throw new Error("Custos demais na revenda.");
  const ids = new Set([r.id]);
  for (const c of custos) {
    if (ids.has(c.id)) throw new Error("Custo de revenda duplicado.");
    ids.add(c.id);
  }
  const copia = {
    id: r.id,
    nome: r.nome.trim(),
    compra: { ...r.compra },
    custos,
  };
  for (const campo of ["mercadoCentavos", "pretendidoCentavos"]) {
    if (r[campo] != null) {
      if (!centavosValido(r[campo]) || r[campo] === 0)
        throw new Error("Valor de revenda inválido.");
      copia[campo] = r[campo];
    }
  }
  if (r.observacao != null) {
    if (typeof r.observacao !== "string" || r.observacao.length > 1000)
      throw new Error("Observação de revenda inválida.");
    copia.observacao = r.observacao;
  }
  if (r.venda != null) {
    const v = r.venda;
    if (
      !dataValida(v.data) ||
      !FORMAS.includes(v.forma) ||
      !centavosValido(v.centavos) ||
      v.centavos === 0 ||
      (v.parcelas != null &&
        (!Number.isInteger(v.parcelas) || v.parcelas < 1 || v.parcelas > 18)) ||
      (v.forma !== "Cartão de Crédito" &&
        v.parcelas != null &&
        v.parcelas !== 1)
    )
      throw new Error("Venda de revenda inválida.");
    copia.venda = {
      data: v.data,
      forma: v.forma,
      centavos: v.centavos,
      parcelas: v.forma === "Cartão de Crédito" ? v.parcelas || 1 : 1,
    };
    if (v.recebimento != null) {
      if (
        !dataValida(v.recebimento.data) ||
        !centavosValido(v.recebimento.centavos) ||
        v.recebimento.centavos === 0 ||
        v.recebimento.data < v.data
      )
        throw new Error("Recebimento de revenda inválido.");
      copia.venda.recebimento = { ...v.recebimento };
    }
  }
  return copia;
}

export function validarRevendas(lista) {
  if (!Array.isArray(lista) || lista.length > 2000)
    throw new Error("Lista de revendas inválida.");
  const ids = new Set();
  return lista.map((r) => {
    const copia = validarRevenda(r);
    if (ids.has(copia.id)) throw new Error("Revenda duplicada.");
    ids.add(copia.id);
    return copia;
  });
}

export function custoTotalCentavos(r) {
  return r.compra.centavos + r.custos.reduce((soma, c) => soma + c.centavos, 0);
}

export const estaVendida = (r) => Boolean(r.venda);

export function lucroRevenda(r) {
  if (!r.venda) return null;
  return r.venda.centavos - custoTotalCentavos(r);
}

/** Recebimento da revenda: o registrado; senão, regra do fechamento. */
export function eventosRecebimentoRevenda(r, taxas = {}) {
  if (!r.venda) return [];
  const v = r.venda;
  if (v.recebimento)
    return [
      {
        data: v.recebimento.data,
        centavos: v.recebimento.centavos,
        previsto: false,
      },
    ];
  if (v.forma === "Cartão de Crédito") {
    const pct = Number(taxas[v.parcelas] ?? taxas.padrao ?? 0);
    const taxa = calcularTaxaCentavos(v.centavos, pct);
    return [
      {
        data: proximoDiaUtil(v.data),
        centavos: v.centavos - taxa,
        previsto: true,
      },
    ];
  }
  return [{ data: v.data, centavos: v.centavos, previsto: false }];
}

/** Revendas vendidas com lucro e eventos de recebimento calculados. */
export function revendasVendidas(lista, taxas = {}) {
  return validarRevendas(lista)
    .filter(estaVendida)
    .map((r) => ({
      ...r,
      lucroCentavos: lucroRevenda(r),
      eventosRecebimento: eventosRecebimentoRevenda(r, taxas),
    }));
}

/** Estoque: comprado e ainda não vendido, com custo acumulado até agora. */
export function revendasEmEstoque(lista) {
  return validarRevendas(lista)
    .filter((r) => !estaVendida(r))
    .map((r) => ({ ...r, custoAcumuladoCentavos: custoTotalCentavos(r) }));
}
