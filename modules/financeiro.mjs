import { totalItemOS } from "./itens-orcamento.mjs?v=14";
// Financeiro em centavos: aprovação, quitação do cliente e crédito da operadora são eventos distintos.
const FORMAS = ["PIX", "Dinheiro", "Cartão de Crédito"];
export function dataFinanceira(valor) {
  if (
    typeof valor !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(valor) ||
    !Number.isFinite(Date.parse(valor + "T12:00:00Z")) ||
    new Date(valor + "T12:00:00Z").toISOString().slice(0, 10) !== valor
  )
    throw new Error("Data financeira inválida.");
  return valor;
}
const dinheiro = (v) => Number.isSafeInteger(v) && v >= 0;
export function proximoDiaUtil(data) {
  const d = new Date(dataFinanceira(data) + "T12:00:00Z");
  do {
    d.setUTCDate(d.getUTCDate() + 1);
  } while ([0, 6].includes(d.getUTCDay()));
  return d.toISOString().slice(0, 10);
}
export function validarFinanceiroOS(valor) {
  if (valor == null) return undefined;
  if (!valor || valor.versao !== 1 || !valor.quitacao)
    throw new Error("Registro financeiro inválido.");
  const q = valor.quitacao;
  if (
    typeof q.id !== "string" ||
    !/^[a-zA-Z0-9_-]{1,100}$/.test(q.id) ||
    !FORMAS.includes(q.forma) ||
    !dinheiro(q.centavos) ||
    q.centavos === 0 ||
    !Number.isInteger(q.parcelas) ||
    q.parcelas < 1 ||
    q.parcelas > 18 ||
    (q.forma !== "Cartão de Crédito" && q.parcelas !== 1) ||
    !dinheiro(q.taxaOperadoraCentavos) ||
    q.taxaOperadoraCentavos > q.centavos ||
    (q.forma !== "Cartão de Crédito" && q.taxaOperadoraCentavos !== 0)
  )
    throw new Error("Quitação financeira inválida.");
  dataFinanceira(q.data);
  const copia = {
    versao: 1,
    quitacao: {
      id: q.id,
      forma: q.forma,
      centavos: q.centavos,
      data: q.data,
      parcelas: q.parcelas,
      taxaOperadoraCentavos: q.taxaOperadoraCentavos,
    },
  };
  if (q.forma === "Cartão de Crédito") {
    if (q.repassePrevisto !== proximoDiaUtil(q.data))
      throw new Error("Previsão de repasse inválida.");
    copia.quitacao.repassePrevisto = q.repassePrevisto;
  }
  if (valor.repasse != null) {
    const r = valor.repasse;
    if (
      q.forma !== "Cartão de Crédito" ||
      !dinheiro(r.centavos) ||
      r.centavos > q.centavos ||
      dataFinanceira(r.data) < q.data
    )
      throw new Error("Repasse efetivo inválido.");
    copia.repasse = { data: r.data, centavos: r.centavos };
  }
  return copia;
}
export function saldoClienteOS(os) {
  const total = os?.pagamento?.total;
  const totalCentavos =
    typeof total === "number" && Number.isFinite(total) && total >= 0
      ? Math.round(total * 100)
      : null;
  if (totalCentavos === null || !Number.isSafeInteger(totalCentavos))
    return { totalCentavos: null, pagoCentavos: 0, faltaCentavos: null };
  let pagoCentavos = 0;
  for (const r of os.workflow?.recebimentos || []) {
    if (
      !Number.isSafeInteger(r.centavos) ||
      !Number.isSafeInteger(pagoCentavos + r.centavos)
    )
      throw new Error("Recebimento legado inválido.");
    pagoCentavos += r.centavos;
  }
  const financeiro = validarFinanceiroOS(os.financeiro);
  pagoCentavos += financeiro?.quitacao.centavos || 0;
  if (!Number.isSafeInteger(pagoCentavos) || pagoCentavos < 0)
    throw new Error("Saldo financeiro inválido.");
  return {
    totalCentavos,
    pagoCentavos,
    faltaCentavos: Math.max(0, totalCentavos - pagoCentavos),
  };
}
export function registrarQuitacaoOS(os, entrada) {
  if (os.financeiro?.quitacao) {
    if (os.financeiro.quitacao.id === entrada.id)
      return validarFinanceiroOS(os.financeiro);
    throw new Error("Já há uma quitação registrada. Não será duplicada.");
  }
  const saldo = saldoClienteOS(os);
  if (saldo.faltaCentavos === null || saldo.faltaCentavos === 0)
    throw new Error("OS sem saldo conhecido a quitar.");
  const financeiro = {
    versao: 1,
    quitacao: {
      id: entrada.id,
      centavos: saldo.faltaCentavos,
      forma: entrada.forma,
      data: entrada.data,
      parcelas: entrada.forma === "Cartão de Crédito" ? entrada.parcelas : 1,
      taxaOperadoraCentavos:
        entrada.forma === "Cartão de Crédito"
          ? entrada.taxaOperadoraCentavos
          : 0,
    },
  };
  if (entrada.forma === "Cartão de Crédito")
    financeiro.quitacao.repassePrevisto = proximoDiaUtil(entrada.data);
  return validarFinanceiroOS(financeiro);
}
export function registrarRepasseOS(os, repasse) {
  const financeiro = validarFinanceiroOS(os.financeiro);
  if (!financeiro) throw new Error("Não há quitação de cartão registrada.");
  if (financeiro.repasse) {
    if (JSON.stringify(financeiro.repasse) === JSON.stringify(repasse))
      return financeiro;
    throw new Error(
      "Repasse já registrado; não será duplicado ou sobrescrito.",
    );
  }
  return validarFinanceiroOS({ ...financeiro, repasse });
}
export function validarLancamentos(lista) {
  if (!Array.isArray(lista) || lista.length > 5000)
    throw new Error("Lista financeira inválida.");
  const ids = new Set();
  return lista.map((l) => {
    if (
      !l ||
      typeof l.id !== "string" ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(l.id) ||
      ids.has(l.id) ||
      !["receita", "despesa"].includes(l.tipo) ||
      !dinheiro(l.centavos) ||
      l.centavos === 0 ||
      !FORMAS.includes(l.forma) ||
      typeof l.categoria !== "string" ||
      !l.categoria.trim() ||
      l.categoria.length > 100 ||
      typeof l.observacao !== "string" ||
      l.observacao.length > 1000 ||
      typeof l.vinculo !== "string" ||
      l.vinculo.length > 100
    )
      throw new Error("Lançamento manual inválido.");
    ids.add(l.id);
    dataFinanceira(l.data);

    return {
      id: l.id,
      tipo: l.tipo,
      centavos: l.centavos,
      forma: l.forma,
      categoria: l.categoria.trim(),
      observacao: l.observacao,
      vinculo: l.vinculo,
      data: l.data,
    };
  });
}
function apta(os) {
  return (
    os.checkout?.financeiroAprovado === true ||
    [
      "Aprovado",
      "Aguardando Peça",
      "Em Manutenção",
      "Check-out Concluído",
      "Agendamento de Entrega",
      "Entregue",
      "Concluído",
      "Cancelado",
      "Sem Reparo",
    ].includes(os.status) ||
    (os.workflow?.recebimentos || []).length > 0
  );
}
export function calcularFinanceiro(ordens, manuais, mes) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes))
    throw new Error("Período inválido.");
  const lancamentos = validarLancamentos(manuais).map((l) => ({
    ...l,
    origem: "manual",
  }));
  const pendentes = [],
    repasses = [];
  for (const os of ordens) {
    const saldo = saldoClienteOS(os),
      f = validarFinanceiroOS(os.financeiro);
    if (apta(os) && saldo.faltaCentavos > 0)
      pendentes.push({
        numero: os.numero,
        cliente: os.cliente?.nome || "Não informado",
        ...saldo,
      });
    for (const r of os.workflow?.recebimentos || []) {
      if (r.forma === "Cartão de Crédito") continue; // Crédito em conta de legado não pode ser inventado.
      const d = new Date(r.data);
      const data = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      lancamentos.push({
        id: `${os.numero}-${r.id}`,
        tipo: r.centavos >= 0 ? "receita" : "despesa",
        centavos: Math.abs(r.centavos),
        data,
        forma: r.forma,
        categoria:
          r.centavos >= 0 ? "Recebimento legado de OS" : "Estorno legado de OS",
        vinculo: os.numero,
        observacao: "",
        origem: "legado",
      });
    }
    if (!f) continue;
    if (f.quitacao.forma !== "Cartão de Crédito")
      lancamentos.push({
        id: f.quitacao.id,
        tipo: "receita",
        centavos: f.quitacao.centavos,
        data: f.quitacao.data,
        forma: f.quitacao.forma,
        categoria: "Quitação de OS",
        vinculo: os.numero,
        observacao: "",
        origem: "os",
      });
    else if (f.repasse)
      lancamentos.push({
        id: f.quitacao.id + "-repasse",
        tipo: "receita",
        centavos: f.repasse.centavos,
        data: f.repasse.data,
        forma: "Cartão de Crédito",
        categoria: "Repasse líquido de cartão",
        vinculo: os.numero,
        observacao: "Taxa já descontada do repasse, não subtrair de novo.",
        origem: "os",
      });
    else
      repasses.push({
        numero: os.numero,
        data: f.quitacao.repassePrevisto,
        centavos: f.quitacao.centavos - f.quitacao.taxaOperadoraCentavos,
      });
  }
  const periodo = lancamentos.filter((l) => l.data.startsWith(mes));
  const somar = (tipo) =>
    periodo
      .filter((l) => l.tipo === tipo)
      .reduce((s, l) => {
        if (!Number.isSafeInteger(s + l.centavos))
          throw new Error("Limite de precisão financeira excedido.");
        return s + l.centavos;
      }, 0);
  const recebidoCentavos = somar("receita"),
    despesasCentavos = somar("despesa");
  const formas = FORMAS.map((forma) => ({
    forma,
    recebidoCentavos: periodo
      .filter((l) => l.tipo === "receita" && l.forma === forma)
      .reduce((s, l) => s + l.centavos, 0),
  }));
  const quitadas = ordens.filter((os) =>
    os.financeiro?.quitacao?.data.startsWith(mes),
  );
  const totaisQuitados = quitadas.map((os) => os.financeiro.quitacao.centavos);
  const ticketQuitacoesCentavos = totaisQuitados.length
    ? Math.round(
        totaisQuitados.reduce((a, b) => a + b, 0) / totaisQuitados.length,
      )
    : null;
  if (
    ticketQuitacoesCentavos !== null &&
    !Number.isSafeInteger(ticketQuitacoesCentavos)
  )
    throw new Error("Limite de precisão do ticket excedido.");
  const ranking = new Map();
  for (const os of quitadas)
    for (const item of os.registros || []) {
      if (item.selecionado === false || String(item.id).startsWith("taxa_"))
        continue;
      const chave = `${item.categoria}: ${item.descricao}`;
      const anterior = ranking.get(chave) || {
        descricao: chave,
        quantidade: 0,
        centavos: 0,
      };
      anterior.quantidade += item.quantidade;
      anterior.centavos += Math.round(totalItemOS(item) * 100);
      if (
        !Number.isSafeInteger(anterior.quantidade) ||
        !Number.isSafeInteger(anterior.centavos)
      )
        throw new Error("Limite de precisão do ranking excedido.");
      ranking.set(chave, anterior);
    }
  return {
    formas,
    ticketQuitacoesCentavos,
    ranking: [...ranking.values()].sort((a, b) => b.centavos - a.centavos),
    recebidoCentavos,
    despesasCentavos,
    saldoCentavos: recebidoCentavos - despesasCentavos,
    pendentes,
    repasses,
    lancamentos: periodo,
  };
}
