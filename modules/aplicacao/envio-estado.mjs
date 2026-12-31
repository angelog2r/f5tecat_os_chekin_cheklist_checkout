// envio-estado: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import { hardwareAtual, triagemAtual, sessao } from "./contexto.mjs?v=26";
import {
  getWhatsappCliente,
  mostrarAlerta,
  radioValor,
} from "./dialogos.mjs?v=26";
import { atualizarAreaComodatoDevolucao } from "./comodato.mjs?v=26";
import {
  isAgendamentoColetaConfirmado,
  isBancadaLiberada,
  temComodatoDisponibilizado,
} from "./agendamento-entrega.mjs?v=26";
import {
  orcamentoProntoParaEnvio,
  primeiroPreOrcamento,
  rotuloAcaoOrcamento,
  statusTecnicoAtualizado,
} from "./orcamento.mjs?v=26";
import { revalidarCamposCliente, validarTroco } from "./pagamento.mjs?v=26";
import { itensSemPreco } from "./registros.mjs?v=26";
import {
  atualizarAvisoDefeitosPorEscolha,
  atualizarIndicadoresPendencia,
  atualizarVisibilidadeChecklistFinalizacao,
  atualizarVisibilidadeEnviarLaudo,
  checklistSaidaCompleto,
  formularioValidoVisivel,
  renderizarDiagnostico,
} from "./diagnostico.mjs?v=26";
import {
  conferenciaSaidaConfirmada,
  atualizarControlesWorkflow,
  avariaResolvida,
  dadosWorkflow,
  desistenciaAdministrativa,
  pendenciaDesistencia,
} from "./workflow.mjs?v=26";
import {
  alternarModo,
  obterFotoSalva,
  resumoFinalJaEnviado,
  sincronizarConfirmacoesSimNao,
  sincronizarMenuEtapas,
} from "./acesso-navegacao.mjs?v=27";
import {
  atualizarServicosAutomaticos,
  obterServicosRealizados,
} from "./escolhas-servicos.mjs?v=26";
import { atualizarEnvioTermos } from "./envio-mensagens.mjs?v=26";
import { atualizarOutrosRascunhos } from "./rascunho.mjs?v=26";

export function obterPendenciasDiagnostico() {
  const pendencias = [];
  if (!isBancadaLiberada()) {
    if (isAgendamentoColetaConfirmado())
      pendencias.push({
        texto: "Confirme o recebimento físico do aparelho na bancada (aba 2).",
        modo: "tecnico",
        seletor: "#aparelhoRecebido",
      });
    const novaData = radioValor("confirmacaoAgendamento") === "Não";
    if (!isAgendamentoColetaConfirmado())
      pendencias.push({
        texto: novaData
          ? "Confirme a nova data de coleta e a resposta do cliente (aba 2)."
          : "Confirme o agendamento de coleta (aba 2).",
        modo: "tecnico",
        seletor: novaData
          ? document.getElementById("dataHoraColetaTecnico").value
            ? 'input[name="clienteConfirmouAgendamento"]'
            : "#abrirCalendarioColetaTecnico"
          : 'input[name="confirmacaoAgendamento"]',
      });
  }
  [
    ["fotoEntrada1", "frente"],
    ["fotoEntrada2", "verso"],
  ].forEach(([id, nome]) => {
    if (
      !document.getElementById(id).files.length &&
      !obterFotoSalva("checkin", id)
    )
      pendencias.push({
        texto: `Aparelho do cliente: anexe a foto de ${nome} (aba 2).`,
        modo: "tecnico",
        seletor: `#${id}`,
      });
  });
  hardwareAtual().forEach((item, i) => {
    if (!document.querySelector(`input[name="hw_${i}"]:checked`))
      pendencias.push({
        texto: `Checklist: informe o resultado de “${item}” (aba 2).`,
        modo: "tecnico",
        seletor: `input[name="hw_${i}"]`,
      });
  });
  itensSemPreco().forEach((item) =>
    pendencias.push({
      texto: `Informe o valor de “${item.descricao}” (aba 3).`,
      modo: "os",
      seletor: `[data-registro-id="${CSS.escape(String(item.id))}"] .registro-valor-input`,
    }),
  );
  return pendencias;
}

export async function mostrarPendenciasDiagnostico(pendencias) {
  await mostrarAlerta(
    "Revise os itens abaixo:\n\n" +
      pendencias.map((p) => "• " + p.texto).join("\n"),
    "Pendências do diagnóstico",
  );
  const primeira = pendencias[0];
  alternarModo(primeira.modo);
  const campo = document.querySelector(primeira.seletor);
  if (campo) {
    campo.setAttribute("aria-invalid", "true");
    campo.scrollIntoView({
      block: "center",
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
    campo.focus({ preventScroll: true });
  }
}

export function atualizarEstadoEnvio() {
  sincronizarMenuEtapas();
  sincronizarConfirmacoesSimNao();
  atualizarOutrosRascunhos();
  revalidarCamposCliente();
  validarTroco();
  atualizarControlesWorkflow();
  atualizarEnvioTermos();
  const btn = document.querySelector(".btn-submit"),
    txt = document.getElementById("textoBotaoEnvio");
  if (sessao.obterEstado().enviando) {
    btn.disabled = true;
    return false;
  }
  btn.disabled = false;
  if (sessao.obterEstado().modoAtual === "cliente") {
    const triagemOk = triagemAtual().every((i) =>
        document.querySelector(`input[name="${i.id}"]:checked`),
      ),
      pronto =
        Boolean(document.getElementById("senha").value.trim()) &&
        formularioValidoVisivel() &&
        triagemOk;
    atualizarIndicadoresPendencia(estado.validacaoIniciada);
    btn.classList.toggle("awaiting-completion", !pronto);
    btn.setAttribute("aria-disabled", String(!pronto));
    // Desabilitado de fato até ficar pronto; o texto explica o que falta.
    btn.disabled = !pronto;
    txt.textContent = pronto ? "Revisar respostas" : "Verificar Preenchimento";
    return pronto;
  }
  if (sessao.obterEstado().modoAtual === "tecnico") {
    atualizarIndicadoresPendencia(false);
    renderizarDiagnostico();
    btn.classList.remove("awaiting-completion");
    btn.setAttribute("aria-disabled", "false");
    const liberada = isBancadaLiberada();
    btn.setAttribute("aria-disabled", String(!liberada));
    btn.classList.toggle("awaiting-completion", !liberada);
    txt.textContent = liberada
      ? "Preencher ou revisar valores do pré-orçamento"
      : "Continuar";
    return liberada; // Ação principal navega; o botão dedicado da aba 2 envia o diagnóstico.
  }
  if (sessao.obterEstado().modoAtual === "os") {
    if (primeiroPreOrcamento()) {
      const pronto =
        Boolean(getWhatsappCliente()) &&
        obterPendenciasDiagnostico().length === 0;
      btn.classList.toggle("awaiting-completion", !pronto);
      btn.setAttribute("aria-disabled", String(!pronto));
      txt.textContent = pronto
        ? rotuloAcaoOrcamento()
        : "Confira fotos, testes e valores para enviar o pré-orçamento";
      return pronto;
    }
    if (radioValor("statusReparo") === "Reprovado") {
      btn.classList.remove("awaiting-completion");
      btn.setAttribute("aria-disabled", "false");
      txt.textContent = rotuloAcaoOrcamento();
      return true;
    }
    if (!getWhatsappCliente()) {
      btn.classList.add("awaiting-completion");
      btn.setAttribute("aria-disabled", "true");
      txt.textContent = "Corrija o telefone do cliente (aba 1)";
      return false;
    }
    const pend = atualizarIndicadoresPendencia(estado.validacaoIniciada),
      pronto =
        pend.length === 0 &&
        (estado.financeiroAprovado || orcamentoProntoParaEnvio());
    btn.classList.toggle("awaiting-completion", !pronto);
    btn.setAttribute("aria-disabled", String(!pronto));
    txt.textContent = !statusTecnicoAtualizado()
      ? "Confirme recebimento / agendamento / comodato na aba 2"
      : !document.getElementById("statusReparo").value
        ? "Selecione a resposta do cliente ao orçamento"
        : pronto
          ? rotuloAcaoOrcamento()
          : "Verificar dados do orçamento";
    return pronto;
  }
  if (sessao.obterEstado().modoAtual === "checkout") {
    if (resumoFinalJaEnviado()) {
      btn.disabled = true;
      btn.setAttribute("aria-disabled", "true");
      btn.classList.remove("awaiting-completion");
      txt.textContent = "Resumo final já preparado no WhatsApp";
      return false;
    }
    if (desistenciaAdministrativa()) {
      const erro = pendenciaDesistencia();
      const pronto =
        !erro && estado.financeiroAprovado && Boolean(getWhatsappCliente());
      btn.setAttribute("aria-disabled", String(!pronto));
      btn.classList.toggle("awaiting-completion", !pronto);
      txt.textContent =
        erro ||
        (pronto
          ? "Encerrar desistência e enviar comprovante"
          : "Revise a autorização e o telefone do cliente");
      return pronto;
    }
    atualizarServicosAutomaticos();
    atualizarAvisoDefeitosPorEscolha();
    atualizarAreaComodatoDevolucao();
    if (!getWhatsappCliente()) {
      btn.classList.add("awaiting-completion");
      btn.setAttribute("aria-disabled", "true");
      txt.textContent = "Corrija o telefone do cliente (aba 1)";
      return false;
    }
    atualizarVisibilidadeEnviarLaudo();
    atualizarVisibilidadeChecklistFinalizacao();
    if (!estado.laudoSaidaEnviado && !estado.laudoSaidaSalvoLocal) {
      const pronto =
        checklistSaidaCompleto() &&
        estado.financeiroAprovado &&
        Boolean(obterServicosRealizados());
      atualizarIndicadoresPendencia(false);
      btn.classList.toggle("awaiting-completion", !pronto);
      btn.setAttribute("aria-disabled", String(!pronto));
      txt.textContent = pronto
        ? "Enviar laudo do checklist de saída ao cliente"
        : "Verificar checklist para enviar laudo de saída";
      return pronto;
    }
    const chkAp = conferenciaSaidaConfirmada(
        {
          confirmacaoAparelhoTestado: document.getElementById(
            "confirmacaoAparelhoTestado",
          ).value,
          aparelhoTestado:
            document.getElementById("chkAparelhoTestado")?.checked,
        },
        radioValor("statusReparo"),
      ),
      chkCom = document.getElementById("chkComodatoRecolhido"),
      precisaComodato = temComodatoDisponibilizado(),
      chkComOk = !precisaComodato || chkCom?.checked;
    const pend = atualizarIndicadoresPendencia(estado.validacaoIniciada),
      pronto =
        Boolean(
          document.getElementById("tipoEntregaFinal").value &&
          document.getElementById("dataHoraAgendamento").value,
        ) &&
        document.getElementById("respostaAgendamentoEntrega").value === "Sim" &&
        checklistSaidaCompleto() &&
        chkAp &&
        avariaResolvida(
          dadosWorkflow(),
          radioValor("comodatoEstadoDevolucao"),
        ) &&
        chkComOk &&
        pend.length === 0 &&
        estado.financeiroAprovado &&
        Boolean(obterServicosRealizados());
    btn.classList.toggle("awaiting-completion", !pronto);
    // A pendência é uma ação de navegação utilizável, não um botão desativado.
    btn.setAttribute(
      "aria-disabled",
      document.getElementById("respostaAgendamentoEntrega").value !== "Sim"
        ? "false"
        : String(!pronto),
    );
    txt.textContent = !avariaResolvida(
      dadosWorkflow(),
      radioValor("comodatoEstadoDevolucao"),
    )
      ? "Resolva a ocorrência do comodato antes de encerrar"
      : document.getElementById("respostaAgendamentoEntrega").value !== "Sim"
        ? "Registre o aceite da entrega / retirada"
        : pronto
          ? "Finalizar OS e enviar resumo final"
          : "Verificar Checklist de Saída";
    return pronto;
  }
  if (sessao.obterEstado().modoAtual === "historico") {
    btn.classList.add("awaiting-completion");
    btn.disabled = true;
    btn.setAttribute("aria-disabled", "true");
    txt.textContent = "Histórico de Ordens";
    return false;
  }
  return false;
}
