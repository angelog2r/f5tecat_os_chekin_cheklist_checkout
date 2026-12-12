// status-reparo: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=12";
import { ajustesChecklist, hardwareAtual, sessao } from "./contexto.mjs?v=12";
import { radioValor } from "./dialogos.mjs?v=12";
import {
  adicionarTaxaDiagnostico,
  reconstruirAjustesChecklist,
  renderizarRegistrosOS,
  toggleTaxaDeslocamento,
} from "./registros.mjs?v=12";
import { atualizarEstadoEnvio } from "./envio-estado.mjs?v=12";
import { campoWorkflow } from "./workflow.mjs?v=12";
import { atualizarStatusOS } from "./historico-interface.mjs?v=12";

export function atualizarStatusReparo() {
  const s = radioValor("statusReparo");
  const cancelamento = s === "Cancelamento";
  document
    .getElementById("avisoCheckoutReprovado")
    .classList.toggle("hidden", !cancelamento);
  document.querySelector("#btnEnviarLaudoSaida span").textContent = cancelamento
    ? "Enviar relatório de saída sem reparo e taxas"
    : "Enviar relatório de reparo e testes e pagamento";
  document.getElementById("laudoCheckoutNormal").innerHTML = cancelamento
    ? "<strong>Relatório de Saída sem Reparo:</strong> Aparelho devolvido sem reparo. Confira o estado de saída e o checklist antes de fechar a OS."
    : "<strong>Relatório de Reparo e Testes:</strong> Aparelho testado e pronto. Confira o checklist de finalização abaixo antes de fechar a OS.";
  document
    .getElementById("avisoReprovadoModo")
    .classList.toggle("hidden", s !== "Reprovado");
  document
    .getElementById("areaComprovanteReprovado")
    .classList.toggle("hidden", !cancelamento);
  if (
    cancelamento &&
    !document.getElementById("servicosRealizados").value.trim()
  ) {
    document.getElementById("servicosRealizados").value =
      "Nenhum serviço realizado (cancelamento).";
  } else if (
    !cancelamento &&
    document.getElementById("servicosRealizados").value.trim() ===
      "Nenhum serviço realizado (cancelamento)."
  ) {
    document.getElementById("servicosRealizados").value = "";
  }
  const blocoTaxas = document.getElementById("blocoTaxasReprovado");
  const usaDeslocamento = document.getElementById(
    "chkTaxaDeslocamento",
  ).checked;
  document.getElementById("inputDistancia").required =
    cancelamento && usaDeslocamento;
  document
    .getElementById("campoDistanciaDeslocamento")
    .classList.toggle("hidden", !usaDeslocamento);
  if (cancelamento) {
    const reparos = estado.registrosOS.filter(
      (r) => !String(r.id).startsWith("taxa_"),
    );
    if (reparos.length) {
      estado.registrosCancelados = [
        ...new Map(
          [...estado.registrosCancelados, ...reparos].map((r) => [
            r.id,
            { ...r },
          ]),
        ).values(),
      ];
      estado.registrosOS = estado.registrosOS.filter((r) =>
        ["taxa_Taxa de Diagnóstico", "taxa_Taxa de Deslocamento"].includes(
          r.id,
        ),
      );
      hardwareAtual().forEach((_, i) => {
        if (radioValor(`hw_${i}`) === "Defeito")
          ajustesChecklist[`hw_${i}`] = {
            ...(ajustesChecklist[`hw_${i}`] || {}),
            removido: true,
          };
      });
      estado.moDispensada = true;
      renderizarRegistrosOS();
    }
    document.getElementById("avisoReprovado").classList.remove("hidden");
    blocoTaxas.classList.remove("hidden");
    const chk = document.getElementById("chkTaxaDiagnostico");
    const decisao = campoWorkflow("decisaoTaxaDiagnostico");
    if (!decisao.value) decisao.value = "cobrar";
    if (chk.checked !== (decisao.value === "cobrar")) {
      chk.checked = decisao.value === "cobrar";
      adicionarTaxaDiagnostico();
    }
  } else {
    if (estado.registrosCancelados.length) {
      const restaurados = estado.registrosCancelados;
      estado.registrosCancelados = [];
      estado.registrosOS.push(
        ...restaurados.filter(
          (r) => !estado.registrosOS.some((atual) => atual.id === r.id),
        ),
      );
      reconstruirAjustesChecklist();
      renderizarRegistrosOS();
    }
    document.getElementById("avisoReprovado").classList.add("hidden");
    blocoTaxas.classList.add("hidden");
    const chk = document.getElementById("chkTaxaDiagnostico");
    if (chk.checked) {
      chk.checked = false;
      adicionarTaxaDiagnostico();
    }
    const chkD = document.getElementById("chkTaxaDeslocamento");
    if (chkD.checked) {
      chkD.checked = false;
      toggleTaxaDeslocamento();
    }
  }
  if (
    sessao.obterEstado().modoAtual === "os" &&
    cancelamento &&
    !["Concluído", "Entregue"].includes(estado.statusOSAtual)
  )
    atualizarStatusOS("Reprovado");
  if (
    sessao.obterEstado().modoAtual === "os" &&
    ![
      "Aprovado",
      "Aguardando Peça",
      "Em Manutenção",
      "Check-out Concluído",
      "Agendamento de Entrega",
      "Entregue",
      "Concluído",
      "Sem Reparo",
      "Cancelado",
      "Orçamento Final Enviado",
    ].includes(estado.statusOSAtual)
  ) {
    if (s === "Cancelamento") atualizarStatusOS("Reprovado");
    else if (
      (s === "Reprovado" || s === "Pendente") &&
      estado.preOrcamentoEnviado
    )
      atualizarStatusOS("Em Orçamento");
  }
  atualizarEstadoEnvio();
}
