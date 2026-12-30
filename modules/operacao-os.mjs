// Operação local: projeção compatível dos status, sem migração na leitura.
export const ETAPAS_OS = Object.freeze([
  "Recebido",
  "Em análise",
  "Aguardando aprovação",
  "Aguardando peça",
  "Em reparo",
  "Pronto",
  "Entregue",
]);
const ENCERRADOS = ["Concluído", "Entregue", "Cancelado", "Sem Reparo"];
const POR_STATUS = Object.freeze({
  "Pré-Check-in Recebido": "Pré-check-in",
  "Agendamento Pendente": "Agendamento",
  Agendamento: "Agendamento",
  "Recebido na Bancada": "Recebido",
  "Em Diagnóstico": "Em análise",
  "Laudo Preliminar Concluído": "Em análise",
  "Em Orçamento": "Aguardando aprovação",
  "Orçamento Final Enviado": "Aguardando aprovação",
  Aprovado: "Aprovado — aguardando execução",
  Reprovado: "Devolução sem reparo",
  "Aguardando Peça": "Aguardando peça",
  "Em Manutenção": "Em reparo",
  "Check-out Concluído": "Pronto",
  "Agendamento de Entrega": "Pronto",
  Concluído: "Pronto",
  Entregue: "Entregue",
  Cancelado: "Cancelado",
  "Sem Reparo": "Sem reparo",
});
// Colunas do Quadro na ordem do fluxo, cobrindo todos os status reais;
// "Outros estados / legados" fica só para status desconhecido.
export const ETAPAS_QUADRO = Object.freeze([
  "Pré-check-in",
  "Agendamento",
  "Aguardando recebimento",
  "Recebido",
  "Em análise",
  "Aguardando aprovação",
  "Aprovado — aguardando execução",
  "Aguardando peça",
  "Em reparo",
  "Pronto",
  "Devolução sem reparo",
  "Sem reparo",
  "Cancelado",
  "Entregue",
]);
// Etapa do quadro -> status canônico (CFG.statusOS). "Aguardando recebimento"
// é derivada do workflow (confirmação sem posse), não é um status: fica fora.
export const STATUS_POR_ETAPA_QUADRO = Object.freeze({
  "Pré-check-in": "Pré-Check-in Recebido",
  Agendamento: "Agendamento Pendente",
  Recebido: "Recebido na Bancada",
  "Em análise": "Em Diagnóstico",
  "Aguardando aprovação": "Em Orçamento",
  "Aprovado — aguardando execução": "Aprovado",
  "Aguardando peça": "Aguardando Peça",
  "Em reparo": "Em Manutenção",
  Pronto: "Check-out Concluído",
  "Devolução sem reparo": "Reprovado",
  "Sem reparo": "Sem Reparo",
  Cancelado: "Cancelado",
  Entregue: "Entregue",
});
export const operacaoEncerrada = (os) => ENCERRADOS.includes(os?.status);
export function etapaOperacional(os) {
  const etapa = Object.hasOwn(POR_STATUS, os?.status)
    ? POR_STATUS[os.status]
    : "Não informada";
  // A seleção de um status não confirma posse. Legados sem a confirmação
  // explícita continuam legíveis; não reconstruímos um recebimento histórico.
  if (
    os?.workflow?.confirmacaoRecebimentoExplicita &&
    !os.workflow.aparelhoRecebido &&
    ETAPAS_OS.includes(etapa) &&
    etapa !== "Entregue"
  )
    return "Aguardando recebimento";
  return etapa;
}
export function dataCivilValida(valor) {
  if (typeof valor !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(valor))
    return false;
  const data = new Date(`${valor}T00:00:00Z`);
  return (
    Number.isFinite(+data) &&
    data.toISOString().slice(0, 10) === valor &&
    valor >= "1900-01-01" &&
    valor <= "9999-12-31"
  );
}
const instanteValido = (valor) =>
  typeof valor === "string" &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(
    valor,
  ) &&
  dataCivilValida(valor.slice(0, 10)) &&
  Number.isFinite(Date.parse(valor));
const objeto = (valor) =>
  valor !== null && typeof valor === "object" && !Array.isArray(valor);
export function validarOperacaoOS(operacao) {
  if (operacao == null) return;
  const erro = () => {
    throw new Error("Controle operacional da OS inválido.");
  };
  if (!objeto(operacao)) erro();
  if (
    operacao.prazo != null &&
    operacao.prazo !== "" &&
    !dataCivilValida(operacao.prazo)
  )
    erro();
  const eventos = operacao.eventosEtapa ?? [];
  const paradas = operacao.paradas ?? [];
  if (
    !Array.isArray(eventos) ||
    eventos.length > 2000 ||
    !Array.isArray(paradas) ||
    paradas.length > 500
  )
    erro();
  let ultima = -Infinity;
  for (const evento of eventos) {
    if (
      !objeto(evento) ||
      !instanteValido(evento.em) ||
      !Object.hasOwn(POR_STATUS, evento.status) ||
      (evento.etapa !== etapaOperacional({ status: evento.status }) &&
        evento.etapa !== "Aguardando recebimento")
    )
      erro();
    if (Date.parse(evento.em) < ultima) erro();
    ultima = Date.parse(evento.em);
  }
  let fimAnterior = -Infinity;
  for (const [i, parada] of paradas.entries()) {
    if (
      !objeto(parada) ||
      typeof parada.motivo !== "string" ||
      !parada.motivo.trim() ||
      parada.motivo.length > 500 ||
      !instanteValido(parada.inicio)
    )
      erro();
    const inicio = Date.parse(parada.inicio);
    if (inicio < fimAnterior) erro();
    if (parada.fim != null) {
      if (
        !instanteValido(parada.fim) ||
        Date.parse(parada.fim) < inicio ||
        !["Retomada", "Encerramento da OS"].includes(parada.fimPor)
      )
        erro();
      fimAnterior = Date.parse(parada.fim);
    } else {
      if (i !== paradas.length - 1 || parada.fimPor != null) erro();
      fimAnterior = Infinity;
    }
  }
}
function copiaOperacao(os) {
  validarOperacaoOS(os?.operacao);
  return {
    ...os?.operacao,
    eventosEtapa: (os?.operacao?.eventosEtapa || []).map((item) => ({
      ...item,
    })),
    paradas: (os?.operacao?.paradas || []).map((item) => ({ ...item })),
  };
}
// Executado apenas em gravações reais de fluxo/status, nunca ao ler/importar.
export function registrarEtapaOperacional(
  dados,
  anterior,
  agora = new Date().toISOString(),
) {
  const operacao = copiaOperacao(anterior);
  if (
    !anterior ||
    dados.status !== anterior.status ||
    etapaOperacional(dados) !== etapaOperacional(anterior)
  ) {
    operacao.eventosEtapa.push({
      etapa: etapaOperacional(dados),
      status: dados.status,
      em: agora,
    });
  }
  const ativa = operacao.paradas.at(-1);
  if (operacaoEncerrada(dados) && ativa && !ativa.fim) {
    ativa.fim = agora;
    ativa.fimPor = "Encerramento da OS";
  }
  validarOperacaoOS(operacao);
  dados.operacao = operacao;
}
export function alterarOperacaoOS(
  os,
  acao,
  valor,
  agora = new Date().toISOString(),
) {
  if (operacaoEncerrada(os))
    throw new Error(
      "OS encerrada: reabra pelo fluxo antes de alterar a operação.",
    );
  if (!instanteValido(agora)) throw new Error("Data operacional inválida.");
  const operacao = copiaOperacao(os);
  const ativa = operacao.paradas.at(-1);
  if (acao === "prazo") {
    if (valor !== "" && !dataCivilValida(valor))
      throw new Error("Informe uma data de prazo válida.");
    if ((operacao.prazo || "") === valor) return null;
    operacao.prazo = valor;
  } else if (acao === "parar") {
    if (ativa && !ativa.fim) return null;
    if (typeof valor !== "string" || !valor.trim() || valor.length > 500)
      throw new Error("Informe o motivo da parada (até 500 caracteres).");
    operacao.paradas.push({ motivo: valor.trim(), inicio: agora });
  } else if (acao === "retomar") {
    if (!ativa || ativa.fim) return null;
    ativa.fim = agora;
    ativa.fimPor = "Retomada";
  } else throw new Error("Ação operacional inválida.");
  validarOperacaoOS(operacao);
  return operacao;
}
function diaLocal(data) {
  const d = new Date(data);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const dias = (inicio, fim) =>
  Math.max(
    0,
    Math.round(
      (Date.parse(`${fim}T00:00:00Z`) - Date.parse(`${inicio}T00:00:00Z`)) /
        86400000,
    ),
  );
export function resumoOperacional(os, agora = new Date()) {
  const hoje = diaLocal(agora);
  const paradas = os?.operacao?.paradas || [];
  const ultima = paradas.at(-1);
  const ativa = ultima && !ultima.fim ? ultima : null;
  const prazo = os?.operacao?.prazo || "";
  return {
    etapa: etapaOperacional(os),
    prazo,
    atrasoDias: prazo && !operacaoEncerrada(os) ? dias(prazo, hoje) : 0,
    parada: ativa,
    diasParada: ativa ? dias(diaLocal(ativa.inicio), hoje) : 0,
    diasParadosTotal: paradas.reduce(
      (total, item) =>
        total + dias(diaLocal(item.inicio), diaLocal(item.fim || agora)),
      0,
    ),
  };
}
