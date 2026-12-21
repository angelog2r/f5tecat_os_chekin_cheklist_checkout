import { clienteFaltaPagar } from "./financeiro.mjs?v=26";
import { totalItemOS, reaisParaCentavos } from "./itens-orcamento.mjs?v=26";
import {
  ETAPAS_OS,
  etapaOperacional,
  operacaoEncerrada,
  resumoOperacional,
} from "./operacao-os.mjs?v=26";

export const ETAPAS_PAINEL = Object.freeze([
  ...ETAPAS_OS,
  "Pré-check-in",
  "Agendamento",
  "Aguardando recebimento",
  "Aprovado — aguardando execução",
  "Devolução sem reparo",
  "Cancelado",
  "Sem reparo",
  "Não informada",
]);
export const SITUACOES_PAINEL = Object.freeze([
  Object.freeze({ valor: "Todas", rotulo: "Todas as situações" }),
  Object.freeze({ valor: "abertas", rotulo: "Em andamento" }),
  Object.freeze({ valor: "paradas", rotulo: "Com parada ativa" }),
  Object.freeze({ valor: "atrasadas", rotulo: "Com prazo atrasado" }),
  Object.freeze({ valor: "sem-prazo", rotulo: "Em andamento sem prazo" }),
  Object.freeze({ valor: "encerradas", rotulo: "Encerradas" }),
  Object.freeze({ valor: "sem-receber", rotulo: "Sem receber do cliente" }),
]);

// Valor registrado/orçado, nunca recebimento, dívida ou saldo de caixa.
// Zero explícito é válido. Sem total salvo, usa somente itens selecionados.
export function valorRegistradoOS(os) {
  const total = os?.pagamento?.total;
  if (typeof total === "number" && Number.isFinite(total) && total >= 0) {
    const centavos = reaisParaCentavos(total);
    return Number.isSafeInteger(centavos) ? centavos : null;
  }
  const itens = (os?.registros || []).filter(
    (item) => item.selecionado !== false,
  );
  if (!itens.length) return null;
  let soma = 0;
  for (const item of itens) {
    if (
      typeof item.valor !== "number" ||
      !Number.isFinite(item.valor) ||
      item.valor < 0 ||
      !Number.isInteger(item.quantidade) ||
      item.quantidade <= 0
    )
      return null;
    let centavos;
    try {
      centavos = reaisParaCentavos(totalItemOS(item));
    } catch {
      return null;
    }
    if (
      !Number.isSafeInteger(centavos) ||
      !Number.isSafeInteger(soma + centavos)
    )
      return null;
    soma += centavos;
  }
  return soma;
}
function somar(grupo, valor) {
  grupo.quantidade++;
  if (valor == null) grupo.semValor++;
  else if (grupo.centavos !== null) {
    const total = grupo.centavos + valor;
    grupo.centavos = Number.isSafeInteger(total) ? total : null;
  }
}
const grupoVazio = () => ({ quantidade: 0, centavos: 0, semValor: 0 });

// Busca e status são aplicados antes: contagens são facetas dessa base inteira,
// não apenas da página visível. Etapa/situação refinam a lista, não as facetas.
export function calcularPainelOS(
  ordens,
  { etapa = "Todas", situacao = "Todas", agora = new Date() } = {},
) {
  const etapaSelecionada = ETAPAS_PAINEL.includes(etapa) ? etapa : "Todas";
  const situacaoSelecionada = SITUACOES_PAINEL.some(
    (item) => item.valor === situacao,
  )
    ? situacao
    : "Todas";
  const totais = grupoVazio();
  const porEtapa = new Map(
    ETAPAS_PAINEL.map((nome) => [nome, { etapa: nome, ...grupoVazio() }]),
  );
  const situacoes = {
    abertas: 0,
    paradas: 0,
    atrasadas: 0,
    "sem-prazo": 0,
    encerradas: 0,
    "sem-receber": 0,
  };
  const filtradas = [];
  for (const os of ordens) {
    const resumo = resumoOperacional(os, agora);
    const encerrada = operacaoEncerrada(os);
    const flags = {
      abertas: !encerrada,
      paradas: Boolean(resumo.parada),
      atrasadas: resumo.atrasoDias > 0,
      "sem-prazo": !encerrada && !resumo.prazo,
      encerradas: encerrada,
      "sem-receber": clienteFaltaPagar(os),
    };
    const valor = valorRegistradoOS(os);
    somar(totais, valor);
    const nome = etapaOperacional(os);
    somar(porEtapa.get(nome) || porEtapa.get("Não informada"), valor);
    for (const [situacao, ativo] of Object.entries(flags))
      if (ativo) situacoes[situacao]++;
    if (
      (etapaSelecionada === "Todas" || nome === etapaSelecionada) &&
      (situacaoSelecionada === "Todas" || flags[situacaoSelecionada])
    )
      filtradas.push(os);
  }
  return {
    totais,
    situacoes,
    filtradas,
    etapa: etapaSelecionada,
    situacao: situacaoSelecionada,
    etapas: [...porEtapa.values()].filter(
      (grupo) =>
        ETAPAS_OS.includes(grupo.etapa) ||
        grupo.quantidade ||
        grupo.etapa === etapaSelecionada,
    ),
  };
}
