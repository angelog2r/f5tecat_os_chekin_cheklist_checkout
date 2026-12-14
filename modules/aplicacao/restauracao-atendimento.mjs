import { camposEntradaAparelho } from "../atendimento-dados.mjs?v=26";
import {
  limparComprovantePDF,
  atualizarSolicitacaoComprovantePDF,
} from "./comprovante-pdf.mjs?v=26";
import { atualizarPerfilAtendimento } from "./checklists.mjs?v=26";
// restauracao-atendimento: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  CFG,
  fotosEntradaIds,
  itensTriagem,
  parseNumeroDecimal,
} from "./contexto.mjs?v=26";
import { mostrarAlerta } from "./dialogos.mjs?v=26";
import {
  atualizarAreaComodatoDevolucao,
  atualizarCamposComodato,
} from "./comodato.mjs?v=26";
import { atualizarStatusReparo } from "./status-reparo.mjs?v=26";
import {
  atualizarBloqueioBancada,
  atualizarCamposEntregaFinal,
} from "./agendamento-entrega.mjs?v=26";
import { atualizarCamposPagamento, toggleTroco } from "./pagamento.mjs?v=26";
import {
  reconstruirAjustesChecklist,
  renderizarRegistrosOS,
} from "./registros.mjs?v=26";
import {
  atualizarCampoAcessorios,
  atualizarCamposEntrega,
} from "./checklists.mjs?v=26";
import {
  atualizarDiaSemanaAgendamento,
  atualizarDiaSemanaColeta,
  atualizarDiaSemanaRetirada,
  atualizarResumoAgendamento,
} from "./calendario.mjs?v=26";
import {
  atualizarVisibilidadeChecklistFinalizacao,
  atualizarVisibilidadeEnviarLaudo,
  restaurarSaidaPorEscolha,
} from "./diagnostico.mjs?v=26";
import {
  campoWorkflow,
  fotoDaOS,
  restaurarWorkflow,
} from "./workflow.mjs?v=26";
import { alternarModo } from "./acesso-navegacao.mjs?v=26";
import { descartarFotosRascunho } from "./fotos-interface.mjs?v=26";
import {
  assinaturaRevisaoOS,
  atualizarVisibilidadeReenvioPreOrcamento,
  getHistorico,
} from "./historico-repositorio.mjs?v=26";
import { sincronizarStatusEtapas } from "./historico-atendimento.mjs?v=26";
import { restaurarPrioridadesChecklist } from "./escolhas-servicos.mjs?v=26";
import { salvarRascunho } from "./rascunho.mjs?v=26";

export function carregarOSNoFormulario(numero) {
  document.getElementById("retornoEnvioTermos").classList.add("hidden");
  document.getElementById("resumoEncerramentoPDF").classList.add("hidden");
  const os = getHistorico().find((o) => o.numero === numero);
  if (!os) {
    mostrarAlerta("OS não encontrada.", "Erro");
    return;
  }
  limparComprovantePDF();
  clearTimeout(estado.salvandoRascunhoId);
  clearTimeout(estado.debounceEnvioId);
  estado.conflitoHistorico = false;
  descartarFotosRascunho();
  document.getElementById("formOS").reset();
  restaurarWorkflow(os.workflow);
  // OS anterior a esta regra: evidência física existente não deve ficar retroativamente bloqueada.
  if (
    !os.workflow?.confirmacaoRecebimentoExplicita &&
    (Object.values(os.checklist?.hw || {}).some((v) =>
      ["OK", "Defeito", "Não Testado"].includes(v),
    ) ||
      fotosEntradaIds.some((id) => fotoDaOS(os, "checkin", id)))
  )
    campoWorkflow("aparelhoRecebido").checked = true;
  // Histórico antigo: preservar a decisão de taxa já gravada, inclusive isenção.
  if (!os.workflow)
    campoWorkflow("decisaoTaxaDiagnostico").value = os.registros?.some(
      (r) => r.id === "taxa_Taxa de Diagnóstico",
    )
      ? "cobrar"
      : "isentar";
  estado.sequenciaPadrao = [];
  document.querySelectorAll(".dot-btn").forEach((b) => {
    b.classList.remove("selected");
    b.setAttribute("aria-pressed", "false");
  });
  document.querySelectorAll(".foto-preview").forEach((p) => p.remove());
  document.getElementById("comodatoObsDevolucao").value = "";
  estado.registrosCancelados = (os.preOrcamento?.registrosCancelados || []).map(
    (r) => ({ ...r }),
  );
  estado.osSessaoNumero = numero;
  estado.revisaoOSSessao = assinaturaRevisaoOS(os);
  estado.statusOSAtual = os.status || "Em Diagnóstico";
  sincronizarStatusEtapas(estado.statusOSAtual);
  const comodatoSolicitado =
    os.comodato?.solicitado ??
    (os.comodato?.disponibilidade === "Sim" ||
      os.comodato?.disponivel === true);
  const radioComodato = document.querySelector(
    `input[name="comodato"][value="${comodatoSolicitado ? "Sim (Sujeito a disponibilidade)" : "Não"}"]`,
  );
  if (radioComodato) radioComodato.checked = true;
  const disponibilidade =
    os.comodato?.disponibilidade ||
    (comodatoSolicitado ? (os.comodato?.disponivel ? "Sim" : "Não") : "");
  if (disponibilidade === "Sim" || disponibilidade === "Não") {
    const radioDisponibilidade = document.querySelector(
      `input[name="disponibilidadeComodato"][value="${disponibilidade}"]`,
    );
    if (radioDisponibilidade) radioDisponibilidade.checked = true;
  }
  document.getElementById("cliente").value = os.cliente?.nome || "";
  document.getElementById("cpf").value = os.cliente?.cpf || "";
  document.getElementById("telefone").value = os.cliente?.telefone || "";
  document.getElementById("telefoneAdicional").value =
    os.cliente?.telefoneAdicional || "";
  for (const { id, chave } of camposEntradaAparelho)
    document.getElementById(id).value = os.aparelho?.[chave] || "";
  document.getElementById("marca").value = os.aparelho?.marca || "";
  document.getElementById("modelo").value = os.aparelho?.modelo || "";
  document.getElementById("cor").value = os.aparelho?.cor || "";
  document.getElementById("tipo").value = os.aparelho?.tipo || "";
  atualizarPerfilAtendimento({ restaurar: true, perfil: os.checklist?.perfil });
  restaurarSaidaPorEscolha(os.checkout?.saidaPorEscolha);
  document.getElementById("avisoTrocaPerfil").classList.add("hidden");
  document.getElementById("senha").value = os.aparelho?.senha || "";
  document.getElementById("defeito").value = os.aparelho?.defeito || "";
  document.getElementById("observacao").value = os.aparelho?.observacao || "";
  document.getElementById("possuiAcessorios").value =
    os.aparelho?.possuiAcessorios || "";
  atualizarCampoAcessorios();
  document.getElementById("acessorios").value = os.aparelho?.acessorios || "";
  document.getElementById("servicoEntrega").value = os.entrega?.servico || "";
  atualizarCamposEntrega();
  document.getElementById("enderecoEntrega").value = os.entrega?.endereco || "";
  document.getElementById("pontoReferencia").value =
    os.entrega?.referencia || "";
  document.getElementById("dataHoraRetirada").value =
    os.entrega?.dataHora || "";
  document.getElementById("dataHoraColetaTecnico").value =
    os.entrega?.dataHoraColetaTecnico || "";
  document.getElementById("origemDataColeta").value =
    os.entrega?.origemNovaData || "Assistência";
  atualizarDiaSemanaRetirada();
  atualizarDiaSemanaColeta();
  atualizarResumoAgendamento();
  document.getElementById("aceiteTermos").checked = Boolean(os.termosAceitos);
  const solicitacaoPDF = document.querySelector(
    `input[name="solicitacaoPDF"][value="${os.checkout?.solicitacaoPDF === "Sim" ? "Sim" : "Não"}"]`,
  );
  if (["Sim", "Não"].includes(os.checkout?.solicitacaoPDF))
    solicitacaoPDF.checked = true;
  document.getElementById("formatoComprovantePDF").value =
    os.checkout?.solicitacaoPDF === "Sim"
      ? os.checkout?.formatoComprovantePDF || ""
      : "";
  atualizarSolicitacaoComprovantePDF();
  document.getElementById("tipoEntregaFinal").value =
    os.checkout?.tipoEntregaFinal || "";
  document.getElementById("enderecoEntregaFinal").value =
    os.checkout?.enderecoEntregaFinal || "";
  document.getElementById("dataHoraAgendamento").value =
    os.checkout?.dataHoraAgendamento || "";
  atualizarDiaSemanaAgendamento();
  document.getElementById("chkAparelhoTestado").checked = Boolean(
    os.checkout?.aparelhoTestado,
  );
  document.getElementById("chkPagamentoRecebido").checked = Boolean(
    os.checkout?.pagamentoRecebido,
  );
  atualizarCamposEntregaFinal();
  document.getElementById("chkComodatoRecolhido").checked = Boolean(
    os.comodato?.recolhido,
  );
  for (const id of [
    "comodatoDevFrente",
    "comodatoDevVerso",
    "comodatoDevIMEI",
  ]) {
    document.getElementById(`reutilizar_${id}`).checked =
      os.comodato?.devolucao?.fotosReutilizadas?.includes(id) || false;
  }
  const estadoComodato = os.comodato?.devolucao?.estado || "";
  const estadoComodatoNormalizado =
    estadoComodato === "Não Teste" ? "Não Testado" : estadoComodato;
  const radioEstadoComodato = document.querySelector(
    `input[name="comodatoEstadoDevolucao"][value="${CSS.escape(estadoComodatoNormalizado)}"]`,
  );
  if (radioEstadoComodato) radioEstadoComodato.checked = true;
  else if (
    estadoComodato &&
    estadoComodato !== "Não informado" &&
    !os.comodato?.devolucao?.observacao
  )
    document.getElementById("comodatoObsDevolucao").value = estadoComodato;
  if (document.getElementById("comodatoObsDevolucao"))
    document.getElementById("comodatoObsDevolucao").value =
      os.comodato?.devolucao?.observacao ||
      document.getElementById("comodatoObsDevolucao").value;
  if (os.triagem)
    itensTriagem.forEach((i) => {
      const v = os.triagem[i.id];
      if (!v || v === "Não informado") return;
      const inp = document.querySelector(
        `input[name="${i.id}"][value="${CSS.escape(v)}"]`,
      );
      if (inp) inp.checked = true;
    });
  if (os.checklist?.hw)
    Object.entries(os.checklist.hw).forEach(([name, val]) => {
      if (!val || val === "Não informado") return;
      const inp = document.querySelector(
        `input[name="${CSS.escape(name)}"][value="${CSS.escape(val)}"]`,
      );
      if (inp) inp.checked = true;
    });
  if (os.checklist?.out)
    Object.entries(os.checklist.out).forEach(([name, val]) => {
      if (!val || val === "Não informado") return;
      const inp = document.querySelector(
        `input[name="${CSS.escape(name)}"][value="${CSS.escape(val)}"]`,
      );
      if (inp) inp.checked = true;
    });
  if (os.diagnostico?.statusReparo) {
    const statusReparo =
      os.diagnostico.statusReparo === "Negada"
        ? "Reprovado"
        : os.diagnostico.statusReparo;
    document.getElementById("statusReparo").value = statusReparo;
  }
  if (
    os.entrega?.agendamentoConfirmado &&
    os.entrega.agendamentoConfirmado !== "Não informado"
  ) {
    const inp = document.querySelector(
      `input[name="confirmacaoAgendamento"][value="${CSS.escape(os.entrega.agendamentoConfirmado)}"]`,
    );
    if (inp) inp.checked = true;
  }
  if (
    os.entrega?.clienteConfirmouAgendamento &&
    os.entrega.clienteConfirmouAgendamento !== "Não informado"
  ) {
    const inp = document.querySelector(
      `input[name="clienteConfirmouAgendamento"][value="${CSS.escape(os.entrega.clienteConfirmouAgendamento)}"]`,
    );
    if (inp) inp.checked = true;
  }
  document.getElementById("comodatoMarca").value = os.comodato?.marca || "";
  document.getElementById("comodatoModelo").value = os.comodato?.modelo || "";
  document.getElementById("comodatoCor").value = os.comodato?.cor || "";
  document.getElementById("comodatoObservacao").value =
    os.comodato?.observacao || "";
  document.getElementById("preOrcamentoObs").value =
    os.preOrcamento?.observacao || "";
  document.getElementById("servicosRealizados").value =
    os.checkout?.servicosRealizados || "";
  estado.registrosOS = Array.isArray(os.registros)
    ? os.registros.map((r) => ({ ...r }))
    : [];
  const taxaDeslocamentoSalva = estado.registrosOS.find(
    (r) => r.id === "taxa_Taxa de Deslocamento",
  );
  document.getElementById("chkTaxaDiagnostico").checked =
    estado.registrosOS.some((r) => r.id === "taxa_Taxa de Diagnóstico");
  document.getElementById("chkTaxaDeslocamento").checked = Boolean(
    taxaDeslocamentoSalva,
  );
  if (taxaDeslocamentoSalva) {
    if (!os.workflow?.localidadeDeslocamento)
      campoWorkflow("localidadeDeslocamento").value = /Arroio do Sal/.test(
        taxaDeslocamentoSalva.descricao,
      )
        ? "local"
        : "km";
    const distanciaNaDescricao = /\(([\d.,]+) km/.exec(
      taxaDeslocamentoSalva.descricao,
    );
    const distancia = distanciaNaDescricao
      ? parseNumeroDecimal(distanciaNaDescricao[1])
      : taxaDeslocamentoSalva.valor / (2 * CFG.valorKm);
    document.getElementById("inputDistancia").value = String(distancia);
  }
  document
    .getElementById("campoDistanciaDeslocamento")
    .classList.toggle("hidden", !taxaDeslocamentoSalva);
  document.getElementById("inputDistancia").required = Boolean(
    taxaDeslocamentoSalva,
  );
  estado.proximoRegistroId =
    Math.max(
      0,
      ...estado.registrosOS
        .filter((r) => typeof r.id === "number")
        .map((r) => r.id),
    ) + 1;
  reconstruirAjustesChecklist();
  if (os.pagamento?.forma) {
    document.getElementById("formaPagamento").value = os.pagamento.forma;
    if (os.pagamento.parcelas)
      document.getElementById("parcelasCartao").value = String(
        os.pagamento.parcelas,
      );
    if (os.pagamento.taxa != null && os.pagamento.taxa !== "")
      document.getElementById("taxaCartao").value = String(
        os.pagamento.taxa,
      ).replace(".", ",");
    document.getElementById("precisaTroco").value = os.pagamento.precisaTroco
      ? "Sim"
      : "Não";
    document.getElementById("valorTroco").value = os.pagamento.valorTroco || "";
    toggleTroco();
  }
  for (const id of [
    "confirmacaoAparelhoTestado",
    "confirmacaoComodatoRecolhido",
  ])
    document.getElementById(id).value = ["Sim", "Não"].includes(
      os.checkout?.[id],
    )
      ? os.checkout[id]
      : "";
  document.getElementById("clienteAnalisouDiagnostico").checked = Boolean(
    os.preOrcamento?.escolhasCliente?.analisouDiagnostico,
  );
  document.getElementById("escolhasClienteObs").value =
    os.preOrcamento?.escolhasCliente?.observacao || "";
  ["situacaoAcessorios", "observacaoAcessorios"].forEach(
    (id) => (document.getElementById(id).value = os.aparelho?.[id] || ""),
  );
  ["situacaoAcessoriosSaida", "observacaoAcessoriosSaida"].forEach(
    (id) => (document.getElementById(id).value = os.checkout?.[id] || ""),
  );
  document.getElementById("origemAgendamentoEntrega").value =
    os.checkout?.origemAgendamentoEntrega || "Assistência";
  document.getElementById("respostaAgendamentoEntrega").value =
    os.checkout?.respostaAgendamentoEntrega || "Aguardando";
  restaurarPrioridadesChecklist(os.preOrcamento?.prioridades);
  estado.ultimoServicoAutomatico = os.checkout?.servicosAutomaticos
    ? document.getElementById("servicosRealizados").value
    : "";
  estado.servicosManuais =
    !os.checkout?.servicosAutomaticos &&
    Boolean(document.getElementById("servicosRealizados").value.trim());
  estado.preOrcamentoEnviado = Boolean(os.preOrcamento?.enviado);
  estado.laudoSaidaSalvoLocal = Boolean(os.checkout?.laudoSaidaSalvoLocal);
  estado.preOrcamentoSalvoLocal = Boolean(os.preOrcamento?.salvoLocal);
  estado.laudoSaidaEnviado = Boolean(os.checkout?.laudoSaidaEnviado);
  estado.resumoFinalEnviado = Boolean(os.checkout?.resumoFinalEnviado);
  estado.financeiroAprovado =
    os.checkout?.financeiroAprovado ??
    (["Em Manutenção", "Agendamento de Entrega", "Concluído"].includes(
      os.status,
    ) ||
      estado.laudoSaidaEnviado);
  document.getElementById("btnModoCheckout").disabled =
    !estado.financeiroAprovado;
  renderizarRegistrosOS();
  atualizarCamposPagamento();
  atualizarStatusReparo();
  atualizarCamposComodato();
  atualizarBloqueioBancada();
  atualizarVisibilidadeEnviarLaudo();
  atualizarVisibilidadeChecklistFinalizacao();
  atualizarAreaComodatoDevolucao();
  atualizarVisibilidadeReenvioPreOrcamento();
  document.dispatchEvent(new Event("darktech:reiniciar"));
  alternarModo("tecnico", true);
  salvarRascunho();
  setTimeout(
    () =>
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)")
          .matches
          ? "auto"
          : "smooth",
      }),
    100,
  );
}
