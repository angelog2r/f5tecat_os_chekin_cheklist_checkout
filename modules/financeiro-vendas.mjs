// Vendas derivadas automaticamente da OS e da revenda. Sem DOM nem storage.
// Modelo do Angelo: peça, serviço terceirizado e frete são custo repassado
// pelo preço real pago; a mão de obra dele é o lucro. Vendido ≠ recebido.
import { centavosItemOS } from "./itens-orcamento.mjs?v=26";
import {
  proximoDiaUtil,
  aptaParaCobranca,
  calcularTaxaCentavos,
} from "./financeiro.mjs?v=26";

// Mesma regra de dataEncerramentoOS (aplicacao/workflow.mjs), sem importar DOM.
function dataEncerramentoFallback(os) {
  return (
    os?.encerradoEm ||
    (["Concluído", "Cancelado", "Entregue", "Sem Reparo"].includes(os?.status)
      ? os?.atualizadoEm || os?.criadoEm
      : null)
  );
}

const dataLocal = (isoOuData) => {
  const d = new Date(isoOuData);
  if (!Number.isFinite(+d)) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Natureza financeira do item: custo repassado ou lucro de mão de obra. */
export function naturezaItem(item) {
  if (!item || typeof item !== "object") throw new Error("Item inválido.");
  if (item.categoria === "Peça") return "custo";
  if (item.custoRepassado === true) return "custo";
  if (item.custoRepassado === false) return "lucro";
  // Itens legados sem a marca: frete/terceirizado reconhecidos pela descrição.
  return /frete|terceirizad/i.test(String(item.descricao || ""))
    ? "custo"
    : "lucro";
}

function itensAutorizados(os) {
  return (os?.registros || []).filter((r) => r.selecionado !== false);
}

export function resumoItens(itens) {
  let custoRepassadoCentavos = 0,
    lucroMaoDeObraCentavos = 0;
  for (const item of itens) {
    const c = centavosItemOS(item);
    if (naturezaItem(item) === "custo") custoRepassadoCentavos += c;
    else lucroMaoDeObraCentavos += c;
  }
  return {
    custoRepassadoCentavos,
    lucroMaoDeObraCentavos,
    totalCentavos: custoRepassadoCentavos + lucroMaoDeObraCentavos,
  };
}

/**
 * Data/hora do fechamento do orçamento final. Nova OS: venda.dataVenda.
 * OS antigas usam as datas que já têm registradas (sem lançamento retroativo).
 */
export function dataVendaOS(os) {
  if (os?.venda?.dataVenda) return os.venda.dataVenda;
  const quitacao = os?.financeiro?.quitacao?.data;
  if (quitacao) return `${quitacao}T12:00:00.000Z`;
  const primeiro = (os?.workflow?.recebimentos || [])
    .map((r) => r.data)
    .filter(Boolean)
    .sort()[0];
  if (primeiro) return primeiro;
  const encerramento = dataEncerramentoFallback(os);
  if (encerramento) return encerramento;
  return os?.atualizadoEm || os?.criadoEm || null;
}

function formaConhecida(os) {
  return (
    os?.venda?.forma ||
    os?.financeiro?.quitacao?.forma ||
    os?.pagamento?.forma ||
    (os?.workflow?.recebimentos || []).find((r) => r.centavos > 0)?.forma ||
    ""
  );
}

/**
 * A venda existe quando o orçamento final fechou (aprovado) — ou, em OS
 * antigas, quando já nasce apta para cobrança/quitada. Sem duplicar valores.
 */
export function vendaDeOS(os) {
  if (!os) return null;
  const temVenda = Boolean(os.venda?.dataVenda) || aptaParaCobranca(os);
  if (!temVenda) return null;
  const itens = os.venda?.itens?.length ? os.venda.itens : itensAutorizados(os);
  const resumo = resumoItens(itens);
  return {
    origem: "os",
    numero: os.numero,
    cliente: os.cliente?.nome || "Não informado",
    dataVenda: dataVendaOS(os),
    forma: os.venda?.forma || formaConhecida(os),
    parcelas:
      os.venda?.forma === "Cartão de Crédito"
        ? Math.min(Math.max(os.venda.parcelas || 1, 1), 18)
        : 1,
    itens,
    ...resumo,
    snapshot: Boolean(os.venda?.dataVenda),
  };
}

// Taxa conhecida da maquininha sobre o total vendido, pela tabela de parcelas.
function taxaConhecidaCentavos(totalCentavos, parcelas, taxas = {}) {
  const pct = Number(taxas[parcelas] ?? taxas.padrao ?? 0);
  return calcularTaxaCentavos(totalCentavos, pct);
}

/**
 * Eventos de recebimento de uma venda: primeiro o que a OS já registrou
 * ("registro contrário já existente"); sem registro, Pix/dinheiro contam
 * como recebidos no fechamento e o cartão no repasse (líquido da taxa
 * conhecida da maquininha), sem lançamento manual.
 */
export function eventosRecebidosVenda(os, venda, taxas = {}) {
  if (!venda) return [];
  const eventos = [];
  const quitacao = os?.financeiro?.quitacao;
  const repasse = os?.financeiro?.repasse;
  for (const r of os?.workflow?.recebimentos || []) {
    if (r.centavos < 0 && r.forma !== "Cartão de Crédito") {
      // Estorno reduz o recebido no dia em que ocorreu, sem apagar o original.
      eventos.push({
        data: dataLocal(r.data),
        centavos: r.centavos,
        forma: r.forma,
        previsto: false,
      });
      continue;
    }
    if (r.centavos <= 0) continue; // Estorno de cartão exige conciliação explícita.
    if (r.forma === "Cartão de Crédito") {
      const conciliado = (os?.financeiro?.conciliacoesLegadas || []).find(
        (c) => c.recebimentoId === r.id,
      );
      if (!conciliado) continue; // Crédito em conta de legado não pode ser inventado.
      eventos.push({
        data: conciliado.data,
        centavos: conciliado.centavos,
        forma: "Cartão de Crédito",
        previsto: false,
      });
    } else {
      eventos.push({
        data: dataLocal(r.data),
        centavos: r.centavos,
        forma: r.forma,
        previsto: false,
      });
    }
  }
  if (repasse) {
    eventos.push({
      data: repasse.data,
      centavos: repasse.centavos,
      forma: "Cartão de Crédito",
      previsto: false,
    });
    return eventos;
  }
  if (quitacao) {
    if (quitacao.forma === "Cartão de Crédito") {
      eventos.push({
        data: quitacao.repassePrevisto || proximoDiaUtil(quitacao.data),
        centavos: quitacao.centavos - (quitacao.taxaOperadoraCentavos || 0),
        forma: "Cartão de Crédito",
        previsto: true,
      });
    } else {
      eventos.push({
        data: quitacao.data,
        centavos: quitacao.centavos,
        forma: quitacao.forma,
        previsto: false,
      });
    }
    return eventos;
  }
  if (eventos.length || (os?.workflow?.recebimentos || []).length)
    return eventos;
  // Nenhum registro contrário: regra do fechamento.
  const data = dataLocal(venda.dataVenda);
  if (venda.forma === "Cartão de Crédito") {
    eventos.push({
      data: proximoDiaUtil(data),
      centavos:
        venda.totalCentavos -
        taxaConhecidaCentavos(venda.totalCentavos, venda.parcelas, taxas),
      forma: "Cartão de Crédito",
      previsto: true,
    });
  } else {
    eventos.push({
      data,
      centavos: venda.totalCentavos,
      forma: venda.forma || "PIX",
      previsto: true,
    });
  }
  return eventos;
}

/** Faixa do período pela seleção dia/semana/mês/ano. */
export function faixaPeriodo(unidade, ancora) {
  if (!["dia", "semana", "mes", "ano"].includes(unidade))
    throw new Error("Período inválido.");
  const ancoraTexto = String(ancora || "");
  const base = /^\d{4}-\d{2}-\d{2}$/.test(ancoraTexto)
    ? `${ancoraTexto}T12:00:00`
    : `${ancoraTexto}-01T12:00:00`;
  const d = new Date(base);
  if (!Number.isFinite(+d)) throw new Error("Período inválido.");
  if (unidade === "mes") d.setDate(1);
  if (unidade === "ano") d.setMonth(0, 1);
  const inicio = new Date(d),
    fim = new Date(d);
  if (unidade === "dia") {
    fim.setDate(fim.getDate() + 1);
  } else if (unidade === "semana") {
    const diaSemana = (d.getDay() + 6) % 7; // segunda = 0
    inicio.setDate(inicio.getDate() - diaSemana);
    fim.setTime(inicio.getTime());
    fim.setDate(fim.getDate() + 7);
  } else if (unidade === "mes") {
    fim.setMonth(fim.getMonth() + 1);
  } else {
    fim.setFullYear(fim.getFullYear() + 1);
  }
  const chave = (dt) =>
    `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
  return {
    unidade,
    ancora: ancoraTexto,
    inicio: chave(inicio),
    fim: chave(fim),
  };
}

const dentro = (data, faixa) =>
  Boolean(data) && data >= faixa.inicio && data < faixa.fim;

function segundaDaSemana(data) {
  const d = new Date(`${data}T12:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function chaveBucket(data, unidade) {
  const [ano, mes] = data.split("-");
  if (unidade === "dia") return "dia";
  if (unidade === "semana") return data; // barras diárias na semana
  if (unidade === "mes") return segundaDaSemana(data); // barras semanais no mês
  return `${ano}-${mes}`; // barras mensais no ano
}

/**
 * Série de barras por dia/semana/mês/ano com a quebra custo repassado,
 * lucro de mão de obra e revenda (identificada à parte).
 */
export function serieGrafico(
  vendas,
  revendasVendidas,
  faixa,
  visao,
  taxas = {},
) {
  if (!["vendido", "recebido"].includes(visao))
    throw new Error("Visão inválida.");
  const mapa = new Map();
  const ponto = (chave) => {
    if (!mapa.has(chave))
      mapa.set(chave, {
        chave,
        custoRepassadoCentavos: 0,
        lucroMaoDeObraCentavos: 0,
        revendaCentavos: 0,
      });
    return mapa.get(chave);
  };
  for (const venda of vendas) {
    const eventos =
      visao === "vendido"
        ? [
            {
              data: dataLocal(venda.dataVenda),
              centavos: venda.custoRepassadoCentavos,
              bucket: "custoRepassadoCentavos",
            },
            {
              data: dataLocal(venda.dataVenda),
              centavos: venda.lucroMaoDeObraCentavos,
              bucket: "lucroMaoDeObraCentavos",
            },
          ]
        : eventosRecebidosVenda(venda.os, venda, taxas).map((e) => ({
            data: e.data,
            centavos: e.centavos,
          }));
    for (const ev of eventos) {
      if (!ev.data || !dentro(ev.data, faixa)) continue;
      const p = ponto(chaveBucket(ev.data, faixa.unidade));
      if (visao === "vendido") {
        p[ev.bucket] += ev.centavos;
      } else if (venda.totalCentavos > 0) {
        // Recebido mantém a identidade da venda: custo e lucro na proporção.
        const custo = Math.round(
          (ev.centavos * venda.custoRepassadoCentavos) / venda.totalCentavos,
        );
        p.custoRepassadoCentavos += custo;
        p.lucroMaoDeObraCentavos += ev.centavos - custo;
      } else {
        p.lucroMaoDeObraCentavos += ev.centavos;
      }
    }
  }
  for (const rev of revendasVendidas) {
    const eventos =
      visao === "vendido"
        ? [{ data: rev.venda.data, centavos: rev.venda.centavos }]
        : rev.eventosRecebimento.map((e) => ({
            data: e.data,
            centavos: e.centavos,
          }));
    for (const ev of eventos) {
      if (!ev.data || !dentro(ev.data, faixa)) continue;
      ponto(chaveBucket(ev.data, faixa.unidade)).revendaCentavos += ev.centavos;
    }
  }
  return [...mapa.values()]
    .map((p) => ({
      ...p,
      totalCentavos:
        p.custoRepassadoCentavos + p.lucroMaoDeObraCentavos + p.revendaCentavos,
    }))
    .sort((a, b) => (a.chave < b.chave ? -1 : 1));
}

export function resumoVendas(vendas, revendasVendidas, faixa) {
  let custoRepassadoCentavos = 0,
    lucroMaoDeObraCentavos = 0,
    revendaCentavos = 0,
    revendaLucroCentavos = 0,
    quantidade = 0;
  for (const v of vendas) {
    if (!dentro(dataLocal(v.dataVenda), faixa)) continue;
    quantidade += 1;
    custoRepassadoCentavos += v.custoRepassadoCentavos;
    lucroMaoDeObraCentavos += v.lucroMaoDeObraCentavos;
  }
  for (const r of revendasVendidas) {
    if (!dentro(r.venda.data, faixa)) continue;
    quantidade += 1;
    revendaCentavos += r.venda.centavos;
    revendaLucroCentavos += r.lucroCentavos;
  }
  return {
    quantidade,
    custoRepassadoCentavos,
    lucroMaoDeObraCentavos,
    revendaCentavos,
    revendaLucroCentavos,
    totalVendidoCentavos:
      custoRepassadoCentavos + lucroMaoDeObraCentavos + revendaCentavos,
  };
}

export function vendasDoHistorico(ordens) {
  return ordens
    .map((os) => {
      const venda = vendaDeOS(os);
      return venda ? { os, ...venda } : null;
    })
    .filter(Boolean);
}
