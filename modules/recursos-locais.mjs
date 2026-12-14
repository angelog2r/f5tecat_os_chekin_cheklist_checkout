// Contratos e estoque locais. Não conhece DOM, fotos, provedores ou credenciais.
import { dataCivilValida } from "./operacao-os.mjs?v=26";

const id = (v) => typeof v === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(v);
const numero = (v) => typeof v === "string" && /^\d{4}-\d{4,10}$/.test(v);
const texto =
  (n, obrigatorio = false) =>
  (v) =>
    typeof v === "string" && v.length <= n && (!obrigatorio || !!v.trim());
const inteiro = (v) => Number.isSafeInteger(v) && v >= 0 && v <= 999999999;
const positivo = (v) => inteiro(v) && v > 0;
const instante = (v) =>
  typeof v === "string" &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(v) &&
  dataCivilValida(v.slice(0, 10)) &&
  Number.isFinite(Date.parse(v));
const estrito = (v, esquema) =>
  !!v &&
  typeof v === "object" &&
  !Array.isArray(v) &&
  Object.keys(v).every((k) => Object.hasOwn(esquema, k)) &&
  Object.entries(esquema).every(([k, teste]) => teste(v[k]));
const itemContrato = {
  id,
  categoria: (v) => ["Peça", "Serviço"].includes(v),
  descricao: texto(200, true),
  quantidade: positivo,
  valorCentavos: inteiro,
};
export const CAMPOS_RECURSOS = {
  contratos: {
    id,
    clienteId: id,
    aparelhoId: id,
    titulo: texto(200, true),
    inicio: dataCivilValida,
    periodicidadeMeses: (v) => [1, 3, 6, 12].includes(v),
    ativo: (v) => typeof v === "boolean",
    itens: (v) =>
      Array.isArray(v) &&
      v.length > 0 &&
      v.length <= 100 &&
      new Set(v.map((i) => i?.id)).size === v.length &&
      v.every(
        (i) =>
          estrito(i, itemContrato) &&
          Number.isSafeInteger(i.quantidade * i.valorCentavos),
      ),
  },
  geracoes: {
    id,
    contratoId: id,
    periodo: dataCivilValida,
    numero,
    em: instante,
  },
  produtos: {
    id,
    descricao: texto(200, true),
    custoCentavos: inteiro,
    precoCentavos: inteiro,
    minimo: inteiro,
    ativo: (v) => typeof v === "boolean",
  },
  pecasEstoque: {
    id,
    numero,
    itemId: texto(200, true),
    produtoId: id,
    suspenso: (v) => typeof v === "boolean",
  },
  movimentosEstoque: {
    id,
    produtoId: id,
    numero: (v) => v === "" || numero(v),
    itemId: texto(200),
    delta: (v) =>
      Number.isSafeInteger(v) && v !== 0 && Math.abs(v) <= 999999999,
    custoCentavos: inteiro,
    tipo: (v) => ["Entrada", "Ajuste", "Consumo", "Devolução"].includes(v),
    em: instante,
    motivo: texto(1000, true),
    estornoDe: (v) => v === "" || id(v),
  },
};
export const colecoesRecursos = Object.freeze(Object.keys(CAMPOS_RECURSOS));
export function recursosVazios() {
  return Object.fromEntries(colecoesRecursos.map((k) => [k, []]));
}
export function validarReferenciasRecursos(g) {
  for (const c of g.contratos)
    if (
      !g.aparelhos.some(
        (a) => a.id === c.aparelhoId && a.clienteId === c.clienteId,
      )
    )
      throw new Error("Contrato exige aparelho vinculado ao cliente.");
  const periodos = new Set();
  const numerosGerados = new Set();
  for (const r of g.geracoes) {
    const k = r.contratoId + ":" + r.periodo;
    if (!g.contratos.some((c) => c.id === r.contratoId) || periodos.has(k))
      throw new Error("Período recorrente inválido ou duplicado.");
    const c = g.contratos.find((c) => c.id === r.contratoId);
    const [a, m] = r.periodo.split("-").map(Number);
    const [inicioAno, inicioMes] = c.inicio.split("-").map(Number);
    const meses = (a - inicioAno) * 12 + m - inicioMes;
    if (
      meses < 0 ||
      meses % c.periodicidadeMeses ||
      dataPeriodo(c, meses / c.periodicidadeMeses) !== r.periodo
    )
      throw new Error("Período fora da periodicidade do contrato.");
    periodos.add(k);
    numerosGerados.add(r.numero);
  }
  const linhas = new Set();
  for (const v of g.pecasEstoque) {
    const k = JSON.stringify([v.numero, v.itemId]);
    if (!g.produtos.some((p) => p.id === v.produtoId) || linhas.has(k))
      throw new Error("Peça da OS vinculada a estoque inválido/duplicado.");
    linhas.add(k);
  }
  const vistos = new Map(),
    estornos = new Set(),
    saldos = new Map();
  for (const m of g.movimentosEstoque) {
    if (!g.produtos.some((p) => p.id === m.produtoId))
      throw new Error("Movimento de produto ausente.");
    if (
      (m.tipo === "Entrada" && m.delta < 0) ||
      (m.tipo === "Consumo" && m.delta > 0) ||
      (m.tipo === "Devolução" && m.delta < 0)
    )
      throw new Error("Sinal do movimento de estoque inválido.");
    if (
      ["Consumo", "Devolução"].includes(m.tipo) &&
      !g.pecasEstoque.some(
        (v) =>
          v.numero === m.numero &&
          v.itemId === m.itemId &&
          v.produtoId === m.produtoId,
      )
    )
      throw new Error("Movimento sem vínculo à peça da OS.");
    if (
      ["Entrada", "Ajuste"].includes(m.tipo) &&
      (m.numero || m.itemId || m.estornoDe)
    )
      throw new Error("Movimento manual não altera consumo da OS.");
    if (m.tipo === "Devolução") {
      const origem = vistos.get(m.estornoDe);
      if (
        !origem ||
        origem.tipo !== "Consumo" ||
        estornos.has(origem.id) ||
        origem.produtoId !== m.produtoId ||
        origem.numero !== m.numero ||
        origem.itemId !== m.itemId ||
        origem.delta !== -m.delta ||
        origem.custoCentavos !== m.custoCentavos
      )
        throw new Error("Estorno inválido ou repetido.");
      estornos.add(origem.id);
    } else if (m.estornoDe) throw new Error("Referência de estorno inválida.");
    const saldo = (saldos.get(m.produtoId) || 0) + m.delta;
    if (
      !inteiro(saldo) ||
      !Number.isSafeInteger(Math.abs(m.delta) * m.custoCentavos)
    )
      throw new Error("Estoque insuficiente ou saldo acima do limite seguro.");
    saldos.set(m.produtoId, saldo);
    vistos.set(m.id, m);
  }
}
export function saldoProduto(g, produtoId) {
  return g.movimentosEstoque
    .filter((m) => m.produtoId === produtoId)
    .reduce((s, m) => s + m.delta, 0);
}
export function resumoProduto(g, p) {
  const saldo = saldoProduto(g, p.id),
    margemCentavos = p.precoCentavos - p.custoCentavos;
  return {
    saldo,
    minimo: p.minimo,
    baixo: saldo <= p.minimo,
    margemCentavos,
    margemPercentual: p.precoCentavos
      ? (margemCentavos / p.precoCentavos) * 100
      : null,
  };
}
export function custosOS(g, numeroOS) {
  const movimentos = g.movimentosEstoque.filter((m) => m.numero === numeroOS);
  const custoCentavos = movimentos.reduce(
    (s, m) => s - m.delta * m.custoCentavos,
    0,
  );
  if (!Number.isSafeInteger(custoCentavos))
    throw new Error("Custo da OS acima do limite seguro.");
  return custoCentavos;
}
export function adicionarMovimentoManual(g, entrada) {
  const novo = { ...entrada, numero: "", itemId: "", estornoDe: "" };
  if (!["Entrada", "Ajuste"].includes(novo.tipo))
    throw new Error("Use entrada ou ajuste manual com motivo.");
  return { ...g, movimentosEstoque: [...g.movimentosEstoque, novo] };
}
function consumosAtivos(g, v) {
  const devolvidos = new Set(
    g.movimentosEstoque
      .filter((m) => m.tipo === "Devolução")
      .map((m) => m.estornoDe),
  );
  return g.movimentosEstoque.filter(
    (m) =>
      m.tipo === "Consumo" &&
      m.numero === v.numero &&
      m.itemId === v.itemId &&
      m.produtoId === v.produtoId &&
      !devolvidos.has(m.id),
  );
}
export function devolverConsumo(g, vinculoId, motivo, em, novoId) {
  const v = g.pecasEstoque.find((v) => v.id === vinculoId);
  if (!v || !texto(1000, true)(motivo))
    throw new Error("Informe vínculo e motivo da devolução física das peças.");
  const origens = consumosAtivos(g, v);
  if (!origens.length) throw new Error("Não há consumo ativo para devolver.");
  return {
    ...g,
    pecasEstoque: g.pecasEstoque.map((p) =>
      p.id === v.id ? { ...p, suspenso: true } : p,
    ),
    movimentosEstoque: [
      ...g.movimentosEstoque,
      ...origens.map((m) => ({
        ...m,
        id: novoId(),
        tipo: "Devolução",
        delta: -m.delta,
        em,
        motivo,
        estornoDe: m.id,
      })),
    ],
  };
}
// Executado na gravação da OS ou ao vincular uma peça. Não consome no orçamento,
// não devolve só por cancelar/excluir e não transforma custo em pagamento.
export function sincronizarConsumos(g, ordens, em, novoId) {
  let copia = g;
  for (const v of g.pecasEstoque) {
    if (v.suspenso) continue;
    const os = ordens.find((o) => o.numero === v.numero);
    if (
      !os ||
      !os.checkout?.financeiroAprovado ||
      ![
        "Em Manutenção",
        "Check-out Concluído",
        "Agendamento de Entrega",
        "Concluído",
        "Entregue",
      ].includes(os.status)
    )
      continue;
    const item = os.registros?.find((r) => String(r.id) === v.itemId);
    const consumida = consumosAtivos(copia, v).reduce((s, m) => s - m.delta, 0);
    const quantidade =
      item?.selecionado !== false && item?.categoria === "Peça"
        ? item.quantidade
        : 0;
    if (!inteiro(quantidade))
      throw new Error("Quantidade da peça inválida para estoque.");
    if (quantidade < consumida)
      throw new Error(
        `OS ${v.numero}: devolva o consumo da peça no estoque antes de reduzir ou remover a linha.`,
      );
    if (quantidade === consumida) continue;
    const produto = g.produtos.find((p) => p.id === v.produtoId);
    if (!produto?.ativo)
      throw new Error("Produto inativo: reative antes de nova baixa.");
    const delta = consumida - quantidade;
    if (saldoProduto(copia, produto.id) + delta < 0)
      throw new Error(
        `Estoque insuficiente para ${produto.descricao}. Nenhuma OS ou baixa foi salva.`,
      );
    copia = {
      ...copia,
      movimentosEstoque: [
        ...copia.movimentosEstoque,
        {
          id: novoId(),
          produtoId: produto.id,
          numero: os.numero,
          itemId: v.itemId,
          delta,
          custoCentavos: produto.custoCentavos,
          tipo: "Consumo",
          em,
          motivo: "Baixa automática na execução da OS",
          estornoDe: "",
        },
      ],
    };
  }
  return copia;
}
function dataPeriodo(contrato, indice) {
  const [ano, mes, dia] = contrato.inicio.split("-").map(Number);
  const absoluto = ano * 12 + mes - 1 + indice * contrato.periodicidadeMeses;
  const a = Math.floor(absoluto / 12),
    m = absoluto % 12;
  if (a > 9999) return null;
  const ultimo = new Date(Date.UTC(a, m + 1, 0)).getUTCDate();
  return `${a}-${String(m + 1).padStart(2, "0")}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
}
export function periodosPendentes(g, hoje) {
  if (!dataCivilValida(hoje)) throw new Error("Data de geração inválida.");
  const gerados = new Set(
    g.geracoes.map((r) => r.contratoId + ":" + r.periodo),
  );
  const pendentes = [];
  for (const c of g.contratos.filter((c) => c.ativo)) {
    for (let i = 0; i < 12000; i++) {
      const periodo = dataPeriodo(c, i);
      if (!periodo || periodo > hoje) break;
      if (!gerados.has(c.id + ":" + periodo))
        pendentes.push({ contrato: c, periodo });
      if (pendentes.length > 24)
        throw new Error(
          "Há mais de 24 períodos pendentes. Ajuste o início dos contratos sem geração antes de gerar; nada foi criado.",
        );
    }
  }
  return pendentes;
}
export function gerarRecorrencias(
  g,
  ordens,
  clientes,
  { hoje, em, novoId, proximoNumero },
) {
  let historico = [...ordens],
    dados = { ...g, geracoes: [...g.geracoes], vinculos: [...g.vinculos] };
  const criadas = [];
  for (const { contrato: c, periodo } of periodosPendentes(g, hoje)) {
    const cliente = clientes.find((a) => a.id === c.clienteId),
      aparelho = g.aparelhos.find(
        (a) => a.id === c.aparelhoId && a.clienteId === c.clienteId,
      );
    if (!cliente || !aparelho)
      throw new Error(
        "Contrato sem cliente/aparelho cadastrado. Nenhum período gerado.",
      );
    const numeroOS = proximoNumero(historico);
    const os = {
      numero: numeroOS,
      status: "Agendamento Pendente",
      criadoEm: em,
      atualizadoEm: em,
      cliente: {
        nome: cliente.nome,
        cpf: cliente.cpf,
        telefone: cliente.telefone,
        telefoneAdicional: cliente.telefoneAdicional,
      },
      aparelho: {
        tipo: aparelho.tipo,
        marca: aparelho.marca,
        modelo: aparelho.modelo,
        cor: aparelho.cor,
        defeito: `Atendimento recorrente: ${c.titulo} — período ${periodo}`,
      },
      registros: c.itens.map((i) => ({
        id: "contrato_" + i.id,
        categoria: i.categoria,
        descricao: i.descricao,
        quantidade: i.quantidade,
        valor: i.valorCentavos / 100,
        selecionado: true,
      })),
      workflow: {
        confirmacaoRecebimentoExplicita: true,
        aparelhoRecebido: false,
      },
      checkout: {
        financeiroAprovado: false,
        laudoSaidaEnviado: false,
        resumoFinalEnviado: false,
      },
      diagnostico: { statusReparo: "Pendente" },
      operacao: { prazo: periodo, eventosEtapa: [], paradas: [] },
    };
    historico.push(os);
    criadas.push(numeroOS);
    dados.geracoes.push({
      id: novoId(),
      contratoId: c.id,
      periodo,
      numero: numeroOS,
      em,
    });
    dados.vinculos.push({
      numero: numeroOS,
      clienteId: c.clienteId,
      aparelhoId: c.aparelhoId,
    });
  }
  return { dados, historico, criadas };
}
