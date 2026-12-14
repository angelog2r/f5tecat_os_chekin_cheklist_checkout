import { descricoesUnicas } from "../itens-orcamento.mjs?v=26";
// Escolhas/prioridades e serviços de domínio, separados da redação das mensagens.
import { estado } from "./estado.mjs?v=26";
import { CFG, hardwareAtual } from "./contexto.mjs?v=26";
import {
  fmtMoeda,
  radioValor,
  registrosSelecionados,
} from "./dialogos.mjs?v=26";
import { invalidarLaudoSaida } from "./orcamento.mjs?v=26";
import { obterDadosPagamento } from "./pagamento.mjs?v=26";

export function atualizarPrioridadesChecklist() {
  hardwareAtual().forEach((_, i) => {
    const defeito = radioValor(`hw_${i}`) === "Defeito",
      campo = document.getElementById(`prioridade_hw_${i}`);
    campo.disabled = !defeito;
    if (!defeito) campo.checked = false;
    document
      .getElementById(`linhaPrioridade_hw_${i}`)
      .classList.toggle("hidden", !defeito);
  });
}

export function coletarPrioridadesChecklist() {
  return hardwareAtual()
    .map((_, i) => `hw_${i}`)
    .filter(
      (chave) =>
        radioValor(chave) === "Defeito" &&
        document.getElementById(`prioridade_${chave}`).checked,
    );
}

export function restaurarPrioridadesChecklist(chaves) {
  hardwareAtual().forEach((_, i) => {
    document.getElementById(`prioridade_hw_${i}`).checked =
      Array.isArray(chaves) && chaves.includes(`hw_${i}`);
  });
  atualizarPrioridadesChecklist();
}

export function obterSolucaoRecomendada() {
  const obs = document.getElementById("preOrcamentoObs")?.value?.trim() || "",
    temMO =
      estado.registrosOS.some((r) => r.id === "checklist_mao_de_obra") ||
      hardwareAtual().some((_, i) => radioValor(`hw_${i}`) === "Defeito");
  const prioridade = coletarPrioridadesChecklist()
    .map((chave) => hardwareAtual()[Number(chave.slice(3))])
    .join(", ");
  const servicos = estado.registrosOS
      .filter(
        (r) =>
          r.categoria === "Serviço" &&
          r.id !== "checklist_mao_de_obra" &&
          !r.descricao.startsWith("Taxa"),
      )
      .map((r) => r.descricao),
    partes = [];
  if (temMO) partes.push(CFG.solucaoManutencaoCompleta);
  if (servicos.length)
    partes.push(
      descricoesUnicas(
        servicos.filter(
          (s) =>
            !temMO ||
            descricoesUnicas([CFG.solucaoManutencaoCompleta, s]).length > 1,
        ),
      ).join(", "),
    );
  if (prioridade) partes.push(`PRIORIDADE: ${prioridade}`);
  if (obs) partes.push(`Observações: ${obs}`);
  return partes.join(" ");
}

export function sugerirServicosAutorizados() {
  if (radioValor("statusReparo") === "Cancelamento")
    return "Nenhum serviço realizado (cancelamento).";
  const itens = registrosSelecionados().filter(
    (r) => !String(r.id).startsWith("taxa_") && !/^Taxa\b/i.test(r.descricao),
  );
  const temPecas = itens.some((r) => r.categoria === "Peça");
  return [
    ...descricoesUnicas(
      itens
        .filter(
          (r) =>
            !(
              temPecas &&
              (r.id === "checklist_mao_de_obra" ||
                /^Mão de obra/i.test(r.descricao))
            ),
        )
        .map((r) =>
          r.categoria === "Peça" ? `Troca de ${r.descricao}` : r.descricao,
        ),
    ),
  ].join("; ");
}

export function atualizarServicosAutomaticos(forcar = false) {
  const campo = document.getElementById("servicosRealizados");
  // Edições antigas ou programáticas não são substituídas silenciosamente.
  if (
    !forcar &&
    (estado.servicosManuais ||
      (campo.value.trim() && campo.value !== estado.ultimoServicoAutomatico))
  )
    return;
  const sugestao = sugerirServicosAutorizados();
  if (campo.value !== sugestao) invalidarLaudoSaida();
  campo.value = sugestao;
  estado.ultimoServicoAutomatico = sugestao;
  estado.servicosManuais = false;
}

export function obterServicosRealizados(os = null) {
  const atual = document.getElementById("servicosRealizados")?.value.trim();
  return atual || os?.checkout?.servicosRealizados?.trim() || "";
}

export function atualizarResumoEscolhasCliente() {
  const selecionados = registrosSelecionados().filter(
    (r) => !String(r.id).startsWith("taxa_"),
  );
  const adiados = estado.registrosOS.filter((r) => r.selecionado === false);
  const pagamento = obterDadosPagamento();
  document.getElementById("resumoEscolhasCliente").textContent = [
    `Escolhidos pelo cliente: ${selecionados.length ? selecionados.map((r) => r.descricao).join(", ") : "Nenhum item de reparo selecionado"}.`,
    `Deixados para depois: ${adiados.length ? adiados.map((r) => r.descricao).join(", ") : "Nenhum"}.`,
    `Pagamento: ${pagamento.forma || "Selecione a forma de pagamento abaixo"}${pagamento.forma === "Cartão de Crédito" ? ` (${pagamento.parcelas}x)` : ""}.`,
    `Total do orçamento final: ${fmtMoeda(pagamento.definido && (pagamento.forma !== "Cartão de Crédito" || pagamento.taxaValida) ? pagamento.totalFinal : NaN)}.`,
    "A aprovação dos valores finais continua sendo confirmada separadamente.",
  ].join("\n");
}

export function coletarEscolhasCliente() {
  return {
    analisouDiagnostico: document.getElementById("clienteAnalisouDiagnostico")
      .checked,
    observacao: document.getElementById("escolhasClienteObs").value.trim(),
    formaPagamento: document.getElementById("formaPagamento").value,
    itensSelecionados: registrosSelecionados().map((r) => String(r.id)),
    itensAdiados: estado.registrosOS
      .filter((r) => r.selecionado === false)
      .map((r) => String(r.id)),
  };
}
