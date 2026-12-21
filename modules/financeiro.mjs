import { totalItemOS, reaisParaCentavos } from "./itens-orcamento.mjs?v=26";
// Financeiro em centavos: aprovação, quitação do cliente e crédito da operadora são eventos distintos.
// Arredonda o percentual em centavos sem multiplicação de ponto flutuante.
// As taxas chegam como números decimais configurados; não altera taxas históricas.
export function calcularTaxaCentavos(total, percentual) {
  if (!Number.isSafeInteger(total) || total < 0)
    throw new Error("Total em centavos inválido.");
  const pct = Number(percentual);
  if (!(pct > 0) || !Number.isFinite(pct)) return 0;
  const [mantissa, expoente = "0"] = String(pct).toLowerCase().split("e");
  const [inteira, fracao = ""] = mantissa.split(".");
  const digitos = BigInt(inteira + fracao);
  const escala = fracao.length - Number(expoente);
  let numerador = BigInt(total) * digitos;
  let denominador = 100n;
  if (escala > 0) denominador *= 10n ** BigInt(escala);
  else if (escala < 0) numerador *= 10n ** BigInt(-escala);
  const resultado = (numerador + denominador / 2n) / denominador;
  if (resultado > BigInt(Number.MAX_SAFE_INTEGER))
    throw new Error("Taxa em centavos excede o limite seguro.");
  return Number(resultado);
}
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
function validarTransacaoOS(valor) {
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
function validarCorrecao(c) {
  if (
    !c ||
    typeof c.id !== "string" ||
    !/^[a-zA-Z0-9_-]{1,100}$/.test(c.id) ||
    typeof c.motivo !== "string" ||
    c.motivo.trim().length < 5 ||
    c.motivo.length > 1000 ||
    typeof c.registradoEm !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T/.test(c.registradoEm) ||
    !Number.isFinite(Date.parse(c.registradoEm))
  )
    throw new Error("Correção financeira inválida; informe o motivo.");
  return { id: c.id, motivo: c.motivo.trim(), registradoEm: c.registradoEm };
}
export function validarFinanceiroOS(valor, os) {
  if (valor == null) return undefined;
  if (
    valor.versao !== 1 ||
    (!valor.quitacao &&
      !valor.correcoes?.length &&
      !valor.conciliacoesLegadas?.length) ||
    (valor.repasse && !valor.quitacao)
  )
    throw new Error("Registro financeiro inválido.");
  const copia = valor.quitacao ? validarTransacaoOS(valor) : { versao: 1 };
  if (valor.correcoes !== undefined) {
    if (!Array.isArray(valor.correcoes) || valor.correcoes.length > 100)
      throw new Error("Histórico de correções inválido.");
    const ids = new Set(copia.quitacao ? [copia.quitacao.id] : []);
    copia.correcoes = valor.correcoes.map((c) => {
      const registro = validarCorrecao(c),
        anterior = validarTransacaoOS(c.anterior);
      if (
        !anterior ||
        ids.has(registro.id) ||
        ids.has(anterior.quitacao.id) ||
        registro.id === anterior.quitacao.id
      )
        throw new Error("Correção duplicada ou sem original.");
      ids.add(registro.id);
      ids.add(anterior.quitacao.id);
      return { ...registro, anterior };
    });
  }
  if (valor.conciliacoesLegadas !== undefined) {
    if (
      !Array.isArray(valor.conciliacoesLegadas) ||
      valor.conciliacoesLegadas.length > 500
    )
      throw new Error("Conciliação legada inválida.");
    const ids = new Set();
    copia.conciliacoesLegadas = valor.conciliacoesLegadas.map((r) => {
      if (
        !r ||
        typeof r.recebimentoId !== "string" ||
        !/^[a-zA-Z0-9_-]{1,100}$/.test(r.recebimentoId) ||
        ids.has(r.recebimentoId) ||
        !dinheiro(r.centavos) ||
        r.centavos === 0
      )
        throw new Error("Conciliação legada inválida.");
      ids.add(r.recebimentoId);
      dataFinanceira(r.data);
      if (os) {
        const original = (os.workflow?.recebimentos || []).find(
          (l) => l.id === r.recebimentoId,
        );
        const dataOriginal = original
          ? dataLocalRecebimento(original.data)
          : "";
        if (
          !original ||
          original.forma !== "Cartão de Crédito" ||
          original.centavos <= 0 ||
          r.centavos > original.centavos ||
          r.data < dataOriginal
        )
          throw new Error(
            "Repasse legado não corresponde ao recebimento original ou supera seu saldo.",
          );
      }
      return {
        recebimentoId: r.recebimentoId,
        data: r.data,
        centavos: r.centavos,
      };
    });
  }
  return copia;
}
// Corrige somente ESCRITURAÇÃO ERRADA. Não representa devolução de dinheiro,
// chargeback nem cancelamento real de venda; esses exigem registrar os fluxos efetivos.
export function corrigirQuitacaoOS(os, entrada) {
  const f = validarFinanceiroOS(os.financeiro),
    correcao = validarCorrecao(entrada);
  if (f?.correcoes?.some((c) => c.id === correcao.id)) return f;
  if (!f?.quitacao) throw new Error("Não há quitação ativa para corrigir.");
  const anterior = validarTransacaoOS(f);
  return validarFinanceiroOS({
    versao: 1,
    ...(f.conciliacoesLegadas
      ? { conciliacoesLegadas: f.conciliacoesLegadas }
      : {}),
    correcoes: [...(f.correcoes || []), { ...correcao, anterior }],
  });
}
export function saldoClienteOS(os) {
  const total = os?.pagamento?.total;
  const totalCentavos =
    typeof total === "number" && Number.isFinite(total) && total >= 0
      ? reaisParaCentavos(total)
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
  const financeiro = validarFinanceiroOS(os.financeiro, os);
  pagoCentavos += financeiro?.quitacao?.centavos || 0;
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
      return validarFinanceiroOS(os.financeiro, os);
    throw new Error("Já há uma quitação registrada. Não será duplicada.");
  }
  if (
    os.financeiro?.correcoes?.some((c) => c.anterior.quitacao.id === entrada.id)
  )
    throw new Error(
      "Identificador de quitação já corrigido; recarregue antes de registrar novamente.",
    );
  const saldo = saldoClienteOS(os);
  if (saldo.faltaCentavos === null || saldo.faltaCentavos === 0)
    throw new Error("OS sem saldo conhecido a quitar.");
  const financeiro = {
    versao: 1,
    ...(os.financeiro?.conciliacoesLegadas
      ? { conciliacoesLegadas: os.financeiro.conciliacoesLegadas }
      : {}),
    ...(os.financeiro?.correcoes ? { correcoes: os.financeiro.correcoes } : {}),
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
  const financeiro = validarFinanceiroOS(os.financeiro, os);
  if (!financeiro?.quitacao)
    throw new Error("Não há quitação de cartão registrada.");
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
    let correcao;
    if (l.correcao !== undefined) {
      correcao = validarCorrecao(l.correcao);
      if (ids.has(correcao.id)) throw new Error("Correção manual duplicada.");
      ids.add(correcao.id);
    }
    dataFinanceira(l.data);

    return {
      id: l.id,
      ...(correcao ? { correcao } : {}),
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
export function aptaParaCobranca(os) {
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
  const [ano, m] = mes.split("-").map(Number);
  const fim = new Date(Date.UTC(ano, m, 1)).toISOString().slice(0, 10);
  return calcularFinanceiroFaixa(ordens, manuais, {
    inicio: `${mes}-01`,
    fim,
  });
}

// Período por faixa [inicio, fim): segue a seleção dia/semana/mês/ano.
export function calcularFinanceiroFaixa(ordens, manuais, faixa) {
  if (
    !faixa ||
    typeof faixa.inicio !== "string" ||
    typeof faixa.fim !== "string" ||
    faixa.inicio >= faixa.fim
  )
    throw new Error("Período inválido.");
  const dentro = (data) => data >= faixa.inicio && data < faixa.fim;
  const lancamentos = validarLancamentos(manuais)
    .filter((l) => !l.correcao)
    .map((l) => ({
      ...l,
      origem: "manual",
    }));
  const pendentes = [],
    repasses = [];
  for (const os of ordens) {
    const saldo = saldoClienteOS(os),
      f = validarFinanceiroOS(os.financeiro, os);
    if (aptaParaCobranca(os) && saldo.faltaCentavos > 0)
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
    for (const r of f?.conciliacoesLegadas || [])
      lancamentos.push({
        id: `${os.numero}-legado-repasse-${r.recebimentoId}`,
        tipo: "receita",
        centavos: r.centavos,
        data: r.data,
        forma: "Cartão de Crédito",
        categoria: "Repasse legado conciliado explicitamente",
        vinculo: os.numero,
        observacao: "Valor líquido conferido; não descontar taxa novamente.",
        origem: "legado",
      });
    if (!f?.quitacao) continue;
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
  const periodo = lancamentos.filter((l) => dentro(l.data));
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
    os.financeiro?.quitacao?.data ? dentro(os.financeiro.quitacao.data) : false,
  );
  const totaisQuitados = quitadas.map((os) => os.financeiro.quitacao.centavos);
  const ticketQuitacoesCentavos = totaisQuitados.length
    ? Math.round(
        totaisQuitados.reduce((a, b) => {
          if (!Number.isSafeInteger(a + b))
            throw new Error("Limite de precisão do ticket excedido.");
          return a + b;
        }, 0) / totaisQuitados.length,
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
      anterior.centavos += reaisParaCentavos(totalItemOS(item));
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

// Conservar também eventos legados estornados: saldo zero não apaga o histórico.
export function possuiMovimentacaoFinanceira(os) {
  return Boolean(os?.financeiro || os?.workflow?.recebimentos?.length);
}
export function clienteFaltaPagar(os) {
  return aptaParaCobranca(os) && saldoClienteOS(os).faltaCentavos > 0;
}

export function corrigirLancamentoManual(lista, id, entrada) {
  const validos = validarLancamentos(lista),
    correcao = validarCorrecao(entrada);
  const original = validos.find((l) => l.id === id);
  if (!original) throw new Error("Lançamento não encontrado.");
  if (original.correcao) {
    if (original.correcao.id === correcao.id) return validos;
    throw new Error("Lançamento já corrigido. O original não será apagado.");
  }
  return validarLancamentos(
    validos.map((l) => (l.id === id ? { ...l, correcao } : l)),
  );
}

function dataLocalRecebimento(valor) {
  const d = new Date(valor);
  if (!Number.isFinite(+d))
    throw new Error("Data de recebimento legado inválida.");
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function registrarRepasseLegadoOS(os, entrada) {
  const f = validarFinanceiroOS(os.financeiro, os) || { versao: 1 };
  const anterior = f.conciliacoesLegadas?.find(
    (r) => r.recebimentoId === entrada.recebimentoId,
  );
  if (anterior) {
    if (
      anterior.data === entrada.data &&
      anterior.centavos === entrada.centavos
    )
      return f;
    throw new Error("Recebimento legado já conciliado; não será sobrescrito.");
  }
  const original = (os.workflow?.recebimentos || []).find(
    (r) => r.id === entrada.recebimentoId,
  );
  const estornos = (os.workflow?.recebimentos || [])
    .filter((r) => r.estornoDe === entrada.recebimentoId)
    .reduce((a, r) => a + r.centavos, 0);
  if (original && entrada.centavos > original.centavos + estornos)
    throw new Error(
      "O crédito informado supera o saldo remanescente do recebimento legado.",
    );
  return validarFinanceiroOS(
    { ...f, conciliacoesLegadas: [...(f.conciliacoesLegadas || []), entrada] },
    os,
  );
}
