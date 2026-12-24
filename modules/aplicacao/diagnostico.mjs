import { itensHardwareDaOS } from "../atendimento-dados.mjs?v=26";
// diagnostico: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  ehPCAtual,
  fotosEntradaIds,
  hardwareAtual,
  saidaPorEscolha,
  sessao,
} from "./contexto.mjs?v=26";
import { getWhatsappCliente, radioValor } from "./dialogos.mjs?v=26";
import {
  isBancadaLiberada,
  temComodatoDisponibilizado,
} from "./agendamento-entrega.mjs?v=26";
import { invalidarLaudoSaida } from "./orcamento.mjs?v=26";
import { desistenciaAdministrativa } from "./workflow.mjs?v=26";
import { obterFotoSalva } from "./acesso-navegacao.mjs?v=27";
import { atualizarStatusOS } from "./historico-interface.mjs?v=26";
import {
  obterServicosRealizados,
  obterSolucaoRecomendada,
} from "./escolhas-servicos.mjs?v=26";
import { guiaAtual } from "../ambiente.mjs?v=26";

export function indicesNaoReparadosPorEscolha(os = null) {
  const registros = os ? os.registros || [] : estado.registrosOS;
  const cancelado = os
    ? os.diagnostico?.statusReparo === "Cancelamento"
    : radioValor("statusReparo") === "Cancelamento";
  return (os ? itensHardwareDaOS(os) : hardwareAtual())
    .map((item, i) => ({ item, i }))
    .filter(({ item, i }) => {
      const entrada = os
        ? os.checklist?.hw?.[`hw_${i}`]
        : radioValor(`hw_${i}`);
      return (
        entrada === "Defeito" &&
        (cancelado ||
          registros.some(
            (r) =>
              r.categoria === "Peça" &&
              r.selecionado === false &&
              (r.chave === `hw_${i}` ||
                r.id === `checklist_hw_${i}` ||
                r.descricao === item),
          ))
      );
    })
    .map(({ i }) => i);
}

export function defeitosMantidosPorEscolha(os = null) {
  return indicesNaoReparadosPorEscolha(os)
    .filter(
      (i) =>
        (os ? os.checklist?.out?.[`out_${i}`] : radioValor(`out_${i}`)) ===
        "Defeito",
    )
    .map((i) => (os ? itensHardwareDaOS(os) : hardwareAtual())[i]);
}

export function atualizarAvisoDefeitosPorEscolha() {
  const aviso = document.getElementById("avisoDefeitosPorEscolha");
  const itens = indicesNaoReparadosPorEscolha().map((i) => hardwareAtual()[i]);
  aviso.classList.toggle("hidden", !itens.length);
  aviso.textContent = itens.length
    ? `Não reparados por escolha do cliente: ${itens.join(", ")}. Os resultados de saída ainda vazios foram preenchidos como Defeito. Confira os testes reais; respostas já registradas não são sobrescritas.`
    : "";
}

export function restaurarSaidaPorEscolha(nomes) {
  saidaPorEscolha.clear();
  if (Array.isArray(nomes))
    nomes.forEach((nome) => {
      if (
        typeof nome === "string" &&
        /^out_\d+$/.test(nome) &&
        Number(nome.slice(4)) < hardwareAtual().length
      )
        saidaPorEscolha.add(nome);
    });
}

export function prepararCheckoutPorEscolha() {
  const indices = new Set(indicesNaoReparadosPorEscolha());
  let alterou = false;
  for (const nome of saidaPorEscolha) {
    if (!indices.has(Number(nome.slice(4)))) {
      const automatico = document.querySelector(
        `input[name="${nome}"][value="Defeito"]`,
      );
      if (automatico?.checked) {
        automatico.checked = false;
        alterou = true;
      }
      saidaPorEscolha.delete(nome);
    }
  }
  indices.forEach((i) => {
    const nome = `out_${i}`;
    if (!document.querySelector(`input[name="${nome}"]:checked`)) {
      document.querySelector(`input[name="${nome}"][value="Defeito"]`).checked =
        true;
      saidaPorEscolha.add(nome);
      alterou = true;
    }
  });
  if (alterou) invalidarLaudoSaida();
  atualizarAvisoDefeitosPorEscolha();
}

export function checklistSaidaCompleto() {
  const fotosOk = ["fotoSaida1", "fotoSaida2", "fotoSaida7"].every(
    (id) =>
      document.getElementById(id)?.files.length > 0 ||
      obterFotoSalva("checkout", id) != null,
  );
  const bancadaOk = hardwareAtual().every((_, i) =>
    document.querySelector(`input[name="out_${i}"]:checked`),
  );
  return fotosOk && bancadaOk;
}

export function atualizarAndamentoTecnico() {
  if (
    sessao.obterEstado().modoAtual !== "tecnico" ||
    !isBancadaLiberada() ||
    ![
      "Pré-Check-in Recebido",
      "Agendamento Pendente",
      "Agendamento",
      "Recebido na Bancada",
      "Em Diagnóstico",
      "Laudo Preliminar Concluído",
    ].includes(estado.statusOSAtual)
  )
    return;
  const marcou = hardwareAtual().some((_, i) =>
    document.querySelector(`input[name="hw_${i}"]:checked`),
  );
  const temFoto = fotosEntradaIds.some(
    (id) =>
      document.getElementById(id)?.files.length ||
      obterFotoSalva("checkin", id),
  );
  if (!marcou && !temFoto) return;
  const checklistCompleto = hardwareAtual().every((_, i) =>
    document.querySelector(`input[name="hw_${i}"]:checked`),
  );
  const fotosCompletas = ["fotoEntrada1", "fotoEntrada2"].every(
    (id) =>
      document.getElementById(id).files.length || obterFotoSalva("checkin", id),
  );
  atualizarStatusOS(
    checklistCompleto && fotosCompletas
      ? "Laudo Preliminar Concluído"
      : "Em Diagnóstico",
  );
}

export function atualizarVisibilidadeEnviarLaudo() {
  const bloco = document.getElementById("avisoEnviarLaudoSaida");
  if (!bloco) return;
  if (desistenciaAdministrativa()) {
    bloco.classList.add("hidden");
    return;
  }
  // O envio é a etapa anterior à escolha/agendamento da entrega: nunca escondê-lo
  // por faltar uma foto, resposta de teste, pagamento ou dados da próxima etapa.
  bloco.classList.remove("hidden");
  const btn = document.getElementById("btnEnviarLaudoSaida");
  btn.disabled = sessao.obterEstado().enviando;
  btn.querySelector("span").textContent = estado.laudoSaidaEnviado
    ? "Reenviar checklist de saída e combinar entrega"
    : radioValor("statusReparo") === "Cancelamento"
      ? "Enviar checklist de saída sem reparo e taxas"
      : "Enviar checklist de saída, pagamento e combinar entrega";
  const pendencias = [];
  if (!estado.financeiroAprovado)
    pendencias.push("aprovação financeira na aba 3");
  [
    ["fotoSaida1", "foto de frente"],
    ["fotoSaida2", "foto de verso"],
    ["fotoSaida7", ehPCAtual() ? "foto da etiqueta / serial" : "foto do IMEI"],
  ].forEach(([id, nome]) => {
    if (
      !document.getElementById(id).files.length &&
      !obterFotoSalva("checkout", id)
    )
      pendencias.push(nome);
  });
  const testesPendentes = hardwareAtual().filter(
    (_, i) => !document.querySelector(`input[name="out_${i}"]:checked`),
  ).length;
  if (testesPendentes)
    pendencias.push(`${testesPendentes} resultado(s) do checklist`);
  if (!obterServicosRealizados()) pendencias.push("serviços realizados");
  if (!getWhatsappCliente()) pendencias.push("telefone do cliente");
  document.getElementById("pendenciasEnvioLaudoSaida").textContent =
    estado.laudoSaidaEnviado
      ? "Mensagem já preparada. Você pode reenviá-la aqui sem escolher entrega ou retirada. Após a resposta do cliente, registre a opção abaixo e confirme o agendamento."
      : pendencias.length
        ? `Antes de enviar, confira: ${pendencias.join("; ")}. O agendamento da entrega será combinado depois deste envio.`
        : "Checklist pronto. Envie o laudo, os valores combinados e pergunte como o cliente prefere receber o aparelho. Não é necessário preencher a entrega antes deste envio.";
}

export function atualizarVisibilidadeChecklistFinalizacao() {
  const bloco = document.getElementById("campoChecklistFinalizacao");
  if (!bloco) return;
  if (desistenciaAdministrativa()) {
    bloco.classList.add("hidden");
    return;
  }
  const tipo = document.getElementById("tipoEntregaFinal").value,
    tipoOk = tipo === "Retirada na loja" || tipo === "Tele-busca e Entrega";
  const agendado =
      Boolean(document.getElementById("dataHoraAgendamento").value) &&
      document.getElementById("respostaAgendamentoEntrega").value === "Sim",
    completo = checklistSaidaCompleto(),
    valido =
      (estado.laudoSaidaEnviado || estado.laudoSaidaSalvoLocal) &&
      completo &&
      tipoOk &&
      agendado;
  bloco.classList.toggle("hidden", !valido);
  const chkAp = document.getElementById("chkAparelhoTestado"),
    chkPg = document.getElementById("chkPagamentoRecebido"),
    chkCom = document.getElementById("chkComodatoRecolhido");
  if (chkAp)
    chkAp.required = valido && radioValor("statusReparo") !== "Cancelamento";
  if (chkPg) {
    chkPg.required = false;
    chkPg.disabled = true;
  }
  if (chkCom) {
    const precisaCom = temComodatoDisponibilizado();
    chkCom.required = valido && precisaCom;
  }
}

export function atualizarIndicadoresPendencia(mostrar) {
  const pend = [];
  const sel =
    sessao.obterEstado().modoAtual === "os"
      ? "#blocoDadosOS .field, #blocoOS .field, #statusReparoField"
      : sessao.obterEstado().modoAtual === "checkout"
        ? "#blocoCheckout .field, #blocoCheckout .checkbox-row"
        : "#formOS .field, #formOS .checkbox-row";
  const nomeDe = (alvo) =>
    (alvo?.textContent || alvo?.getAttribute("aria-label") || "Campo")
      .trim()
      .replace(/\s+/g, " ");
  const rotuloDe = (container, ctrl, padrao) =>
    Array.from(container.querySelectorAll("label")).find(
      (l) => l.htmlFor === ctrl.id,
    ) ||
    ctrl.closest("label") ||
    ctrl.closest(".checkbox-row") ||
    padrao;
  const marcar = (ctrl, alvo) => {
    if (mostrar) ctrl.setAttribute("aria-invalid", "true");
    else ctrl.removeAttribute("aria-invalid");
    alvo.classList.toggle("controle-pendente", mostrar);
    pend.push({ campo: alvo, nome: nomeDe(alvo) });
  };
  const limpar = (ctrl, alvo) => {
    ctrl.removeAttribute("aria-invalid");
    alvo?.classList.remove("controle-pendente");
  };
  const calendarios = [
    ["dataHoraRetirada", "abrirCalendarioRetirada"],
    ["dataHoraColetaTecnico", "abrirCalendarioColetaTecnico"],
    ["dataHoraAgendamento", "abrirCalendarioAgendamento"],
  ];
  document.querySelectorAll(sel).forEach((c) => {
    const visivel = guiaAtual()
        ? guiaAtual().visivelNoNegocio(c)
        : c.getClientRects().length > 0,
      direto = (el) => el.closest(".field, .checkbox-row") === c;
    const limparFilhos = () => {
      c.querySelector("legend, .radio-group")?.classList.remove(
        "controle-pendente",
      );
      c.querySelectorAll("input, select, textarea, button").forEach((el) => {
        if (!direto(el)) return;
        const alvo =
          el.type === "radio"
            ? el.closest(".radio-pill") || el
            : rotuloDe(c, el, el);
        el.removeAttribute("aria-invalid");
        alvo?.classList.remove("controle-pendente");
      });
    };
    if (!visivel) {
      limparFilhos();
      return;
    }
    const radios = Array.from(c.querySelectorAll('input[type="radio"]')).filter(
      direto,
    );
    if (radios.length) {
      const sem = !radios.some((r) => r.checked),
        obrigatorio = ![
          "disponibilidadeComodato",
          "solicitacaoComprovantePDF",
        ].includes(c.id),
        alvoGrupo =
          c.querySelector("legend") ||
          c.querySelector(".radio-group") ||
          radios[0];
      if (sem && obrigatorio) {
        alvoGrupo.classList.toggle("controle-pendente", mostrar);
        radios.forEach((r) => {
          if (mostrar) r.setAttribute("aria-invalid", "true");
          else r.removeAttribute("aria-invalid");
          (r.closest(".radio-pill") || r).classList.toggle(
            "controle-pendente",
            mostrar,
          );
        });
        pend.push({ campo: alvoGrupo, nome: nomeDe(alvoGrupo) });
      } else {
        alvoGrupo.classList.remove("controle-pendente");
        radios.forEach((r) => limpar(r, r.closest(".radio-pill") || r));
      }
    }
    c.querySelectorAll('input:not([type="radio"]), select, textarea').forEach(
      (ctrl) => {
        if (!direto(ctrl) || !ctrl.willValidate || ctrl.closest("[hidden]"))
          return;
        if (
          ctrl.id === "dataHoraRetirada" ||
          ctrl.id === "dataHoraColetaTecnico" ||
          ctrl.id === "dataHoraAgendamento"
        )
          return;
        if (
          ctrl.type === "file" &&
          obterFotoSalva(
            sessao.obterEstado().modoAtual === "checkout"
              ? "checkout"
              : "checkin",
            ctrl.id,
          )
        ) {
          limpar(ctrl, rotuloDe(c, ctrl, ctrl));
          return;
        }
        const alvo = rotuloDe(c, ctrl, ctrl);
        if (!ctrl.checkValidity()) marcar(ctrl, alvo);
        else limpar(ctrl, alvo);
      },
    );
    calendarios.forEach(([inputId, btnId]) => {
      const campo = document.getElementById(inputId),
        botao = document.getElementById(btnId);
      if (!botao || !direto(botao)) return;
      const obrigatorio = (campo?.required || false) && !campo?.value,
        alvo = rotuloDe(c, botao, botao);
      // Erro marcado pelo fluxo guiado (aria-invalid + flowFeedback) é do
      // fluxo: esta rotina não pode apagá-lo enquanto o campo seguir vazio;
      // o fluxo o limpa no input/change do controle.
      const erroDoFluxo =
        botao.getAttribute("aria-invalid") === "true" &&
        (botao.getAttribute("aria-describedby") || "")
          .split(/\s+/)
          .includes("flowFeedback");
      if (erroDoFluxo && !campo?.value) {
        marcar(botao, alvo);
        botao.setAttribute("aria-invalid", "true");
      } else if (obrigatorio) marcar(botao, alvo);
      else limpar(botao, alvo);
    });
  });
  if (
    sessao.obterEstado().modoAtual === "checkout" &&
    (estado.laudoSaidaEnviado || estado.laudoSaidaSalvoLocal) &&
    !desistenciaAdministrativa() &&
    document.getElementById("respostaAgendamentoEntrega").value !== "Sim"
  ) {
    const grupo = document.querySelector(
      '[data-confirmacao="respostaAgendamentoEntrega"]',
    );
    const alvo = document.getElementById("rotuloRespostaEntrega");
    alvo.classList.toggle("controle-pendente", mostrar);
    grupo.querySelectorAll("input").forEach((el) => {
      if (mostrar) el.setAttribute("aria-invalid", "true");
      else el.removeAttribute("aria-invalid");
    });
    if (!pend.some((p) => p.campo === alvo))
      pend.push({
        campo: alvo,
        nome: "Registre o aceite da entrega / retirada.",
      });
  }
  const res = document.getElementById("validationSummary");
  res.classList.toggle("hidden", !mostrar || pend.length === 0);
  if (mostrar && pend.length > 0)
    document.getElementById("validationMessage").textContent =
      `⚠ Faltam ${pend.length} item(ns). Próximo: ${pend[0].nome}`;
  return pend;
}

export const formularioValidoVisivel = () =>
  Array.from(document.getElementById("formOS").elements).every((c) => {
    if (
      c.id === "dataHoraRetirada" ||
      c.id === "dataHoraColetaTecnico" ||
      c.id === "dataHoraAgendamento"
    )
      return true;
    if (
      c.type === "file" &&
      obterFotoSalva(
        sessao.obterEstado().modoAtual === "checkout" ? "checkout" : "checkin",
        c.id,
      )
    )
      return true;
    return (
      !c.willValidate ||
      !(guiaAtual()
        ? guiaAtual().visivelNoNegocio(c)
        : c.getClientRects().length > 0) ||
      c.checkValidity()
    );
  }) &&
  (document.getElementById("servicoEntrega").value !== "Sim" ||
    Boolean(document.getElementById("dataHoraRetirada").value)) &&
  (!document.getElementById("dataHoraColetaTecnico").required ||
    Boolean(document.getElementById("dataHoraColetaTecnico").value));

export function irParaPrimeiraPendencia() {
  const p = Array.from(
    document.querySelectorAll(
      '#formOS [aria-invalid="true"], #formOS .controle-pendente',
    ),
  ).find((c) =>
    guiaAtual()
      ? guiaAtual().visivelNoNegocio(c)
      : c.getClientRects().length > 0,
  );
  if (!p) return;
  guiaAtual()?.revelar(p);
  p.scrollIntoView({
    behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
    block: "center",
  });
  let foco = null;
  if (p.matches("input, select, textarea, button")) foco = p;
  else if (p.htmlFor) foco = document.getElementById(p.htmlFor);
  if (!foco && p.tagName === "LEGEND") {
    const fs = p.closest("fieldset");
    foco = fs?.querySelector(
      'input:not([type="hidden"]):not(:disabled), select, textarea, button',
    );
  }
  if (!foco)
    foco = p.querySelector(
      "input:not([type='hidden']), select, textarea, button",
    );
  foco?.focus();
}

export function gerarRelatorioDiagnostico(prefixo) {
  const def = [],
    nt = [],
    ok = [];
  hardwareAtual().forEach((n, i) => {
    const v = radioValor(prefixo + i);
    if (v === "Defeito") def.push(n);
    else if (v === "Não Testado") nt.push(n);
    else if (v === "OK") ok.push(n);
  });
  return { defeitos: def, naoTestados: nt, ok };
}

export function renderizarDiagnostico() {
  const area = document.getElementById("areaDiagnostico"),
    cont = document.getElementById("conteudoDiagnostico");
  if (!area || !cont) return;
  if (sessao.obterEstado().modoAtual !== "tecnico") {
    area.classList.add("hidden");
    return;
  }
  area.classList.remove("hidden");
  const d = gerarRelatorioDiagnostico("hw_");
  if (!d.defeitos.length && !d.naoTestados.length && !d.ok.length) {
    cont.innerHTML = `<div class="diagnostico-empty">Marque os itens do checklist acima para visualizar o Laudo Técnico.</div>`;
    return;
  }
  // O HTML é estático; todas as informações preenchidas entram como texto.
  cont.innerHTML = `<div class="diagnostico-header"><div class="diagnostico-heading">Laudo Técnico de Diagnóstico — F5Tec</div><div class="diagnostico-aparelho"><div><strong class="diagnostico-label">Aparelho:</strong> <span data-diagnostico="aparelho"></span></div><div><strong class="diagnostico-label">OS / Protocolo:</strong> <span data-diagnostico="os"></span></div><div><strong class="diagnostico-label">Reclamação:</strong> <span data-diagnostico="defeito"></span></div></div><div class="diagnostico-intro">Após abertura técnica e testes de bancada, identificamos o seguinte quadro:</div></div><div class="diagnostico-danger"><strong class="diagnostico-danger-heading">DIAGNÓSTICO CONSTATADO:</strong><ul class="diagnostico-danger-list"></ul></div><div class="diagnostico-warn"><strong class="diagnostico-warn-heading">ITENS NÃO TESTADOS:</strong><ul class="diagnostico-warn-list"></ul></div><div class="diagnostico-success"><strong class="diagnostico-success-heading">SOLUÇÃO RECOMENDADA:</strong><div class="diagnostico-success-content"></div></div><div class="diagnostico-summary"><strong class="diagnostico-summary-heading">RESUMO DO CHECKLIST</strong><br>Itens avaliados: <strong data-diagnostico="total"></strong> · Aprovados: <strong class="diagnostico-count-success"></strong> · Defeitos: <strong class="diagnostico-count-danger"></strong> · Não testados: <strong class="diagnostico-count-warn"></strong></div>`;
  const texto = (seletor, valor) => {
    cont.querySelector(seletor).textContent = String(valor);
  };
  const marca = document.getElementById("marca").value.trim() || "—";
  const modelo = document.getElementById("modelo").value.trim() || "—";
  const cor = document.getElementById("cor").value.trim();
  texto(
    '[data-diagnostico="aparelho"]',
    `${marca} ${modelo}${cor ? ` (${cor})` : ""}`,
  );
  texto(
    '[data-diagnostico="os"]',
    estado.osSessaoNumero || "(gerado no envio)",
  );
  texto(
    '[data-diagnostico="defeito"]',
    document.getElementById("defeito").value.trim() || "—",
  );
  const lista = (seletor, itens) => {
    const destino = cont.querySelector(seletor);
    for (const item of itens) {
      const li = document.createElement("li");
      li.textContent = item;
      destino.append(li);
    }
  };
  lista(
    ".diagnostico-danger-list",
    d.defeitos.length
      ? d.defeitos
      : ["Nenhum defeito funcional identificado nos itens testados."],
  );
  if (d.naoTestados.length) lista(".diagnostico-warn-list", d.naoTestados);
  else cont.querySelector(".diagnostico-warn").remove();
  texto(
    ".diagnostico-success-content",
    obterSolucaoRecomendada() || "A definir conforme aprovação do orçamento.",
  );
  texto(
    '[data-diagnostico="total"]',
    d.ok.length + d.defeitos.length + d.naoTestados.length,
  );
  texto(".diagnostico-count-success", d.ok.length);
  texto(".diagnostico-count-danger", d.defeitos.length);
  texto(".diagnostico-count-warn", d.naoTestados.length);
}
