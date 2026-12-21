import { novoIdentificadorOperacional } from "../identificadores-operacionais.mjs?v=26";
import { reaisParaCentavos } from "../itens-orcamento.mjs?v=26";
import { itensHardwareDaOS, perfilDaOS } from "../atendimento-dados.mjs?v=26";
// workflow: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  CFG,
  fotosComodatoEntradaIds,
  fotosComodatoSaidaIds,
  fotosEntradaIds,
  fotosSaidaCapturaIds,
  hardwareAtual,
  ehPCAtual,
  parseNumeroDecimal,
  primeiroNomeCliente,
} from "./contexto.mjs?v=26";
import {
  fmtMoeda,
  formatarMensagemWhatsApp,
  mostrarAlerta,
  radioValor,
} from "./dialogos.mjs?v=26";
import {
  gerarResumoPagamento,
  obterDadosPagamento,
} from "./pagamento.mjs?v=26";
import { gerarResumoRegistrosOS } from "./registros.mjs?v=26";
import { atualizarEstadoEnvio } from "./envio-estado.mjs?v=26";
import { obterFotoSalva } from "./acesso-navegacao.mjs?v=27";
import { getHistorico, setHistorico } from "./historico-repositorio.mjs?v=26";
import { comTravaHistorico } from "./historico-atendimento.mjs?v=26";
import { secaoAparelho, secaoCliente } from "./mensagens.mjs?v=31.1";

import { salvarRascunho } from "./rascunho.mjs?v=26";
import { executarAcao } from "./historico-acoes.mjs?v=26";
import * as utilitarios from "../../utils.mjs?v=26";

// Registros antigos usam a última atualização do encerramento como referência.
// Fixamos essa referência somente ao gravar; leituras não migram o histórico.
export function dataEncerramentoOS(os) {
  return (
    os?.encerradoEm ||
    (["Concluído", "Cancelado", "Entregue", "Sem Reparo"].includes(os?.status)
      ? os?.atualizadoEm || os?.criadoEm
      : null)
  );
}

export function preservarEncerramentoOS(dados, anterior) {
  const encerramento =
    dataEncerramentoOS(anterior) || dataEncerramentoOS(dados);
  if (encerramento) dados.encerradoEm = encerramento;
}

export function campoWorkflow(id) {
  return document.getElementById(id);
}

export function dadosWorkflow() {
  const campos = [
    "decisaoTaxaDiagnostico",
    "referenciaAceite",
    "localidadeDeslocamento",
    "resolucaoAvaria",
    "motivoResolucaoAvaria",
  ];
  return {
    ...Object.fromEntries(
      campos.map((id) => [id, campoWorkflow(id)?.value ?? ""]),
    ),
    confirmacaoRecebimentoExplicita: true,
    aparelhoRecebido: campoWorkflow("aparelhoRecebido")?.checked ?? false,
    recebimentos: lerRecebimentos(),
  };
}

export function restaurarWorkflow(dados = {}) {
  for (const id of [
    "decisaoTaxaDiagnostico",
    "referenciaAceite",
    "localidadeDeslocamento",
    "resolucaoAvaria",
    "motivoResolucaoAvaria",
  ]) {
    const el = campoWorkflow(id);
    if (el) el.value = dados[id] || "";
  }
  document
    .querySelectorAll('[data-confirmacao="aparelhoRecebido"] input')
    .forEach((el) => (el.checked = false));
  for (const id of ["aparelhoRecebido"]) {
    const el = campoWorkflow(id);
    if (el) el.checked = dados[id] === true;
  }
  campoWorkflow("recebimentosJSON").value = JSON.stringify(
    dados.recebimentos || [],
  );
}

export function lerRecebimentos() {
  return utilitarios.validarRecebimentos(
    JSON.parse(campoWorkflow("recebimentosJSON").value || "[]"),
  );
}

export function centavos(valor) {
  return reaisParaCentavos(valor);
}

export function recebidoCentavos(itens) {
  return itens.reduce((s, r) => s + r.centavos, 0);
}

export function saldoQuitado() {
  return (
    recebidoCentavos(lerRecebimentos()) >=
    centavos(obterDadosPagamento().totalFinal)
  );
}

export function registrarRecebimento(estornoId = null) {
  const btn = campoWorkflow("btnRegistrarRecebimento");
  if (btn.dataset.salvando === "true") return;
  const entrada = {
    valor: campoWorkflow("valorRecebimento").value,
    forma: campoWorkflow("formaRecebimento").value,
  };
  if (!navigator.locks?.request)
    return registrarRecebimentoLocal(estornoId, entrada);
  btn.dataset.salvando = "true";
  btn.disabled = true;
  return comTravaHistorico(() =>
    registrarRecebimentoLocal(estornoId, entrada),
  ).finally(() => {
    delete btn.dataset.salvando;
    btn.disabled = false;
  });
}

export function registrarRecebimentoLocal(estornoId, entrada) {
  const itens = lerRecebimentos(),
    original =
      estornoId && itens.find((r) => r.id === estornoId && r.centavos > 0);
  if (estornoId && (!original || itens.some((r) => r.estornoDe === estornoId)))
    return;
  const valor = original
    ? -original.centavos
    : centavos(parseNumeroDecimal(entrada.valor));
  if (!Number.isSafeInteger(valor) || valor === 0 || (!original && valor < 0)) {
    mostrarAlerta(
      "Informe um valor positivo com até duas casas decimais.",
      "Recebimento",
    );
    return;
  }
  if (
    !original &&
    Math.abs(parseNumeroDecimal(entrada.valor) * 100 - valor) > 0.00001
  ) {
    mostrarAlerta("Use no máximo duas casas decimais.", "Recebimento");
    return;
  }
  if (
    !original &&
    valor >
      Math.max(
        0,
        centavos(obterDadosPagamento().totalFinal) - recebidoCentavos(itens),
      )
  ) {
    mostrarAlerta(
      "O recebimento excede o saldo. Confira o valor antes de registrar.",
      "Recebimento",
    );
    return;
  }
  itens.push({
    id: novoIdentificadorOperacional(),
    centavos: valor,
    forma: original?.forma || entrada.forma,
    data: new Date().toISOString(),
    ...(original ? { estornoDe: original.id } : {}),
  });
  const validados = utilitarios.validarRecebimentos(itens);
  const h = getHistorico(),
    os = h.find((o) => o.numero === estado.osSessaoNumero);
  if (os) {
    if (
      ["Concluído", "Entregue", "Cancelado", "Sem Reparo"].includes(os.status)
    )
      throw new Error(
        "Reabra a OS no histórico antes de registrar ou estornar recebimentos.",
      );
    os.workflow = { ...os.workflow, recebimentos: validados };
    os.checkout = {
      ...os.checkout,
      pagamentoRecebido:
        recebidoCentavos(validados) >=
        centavos(obterDadosPagamento().totalFinal),
    };
    os.atualizadoEm = new Date().toISOString();
    setHistorico(h);
  }
  campoWorkflow("recebimentosJSON").value = JSON.stringify(validados);
  campoWorkflow("valorRecebimento").value = "";
  campoWorkflow("chkPagamentoRecebido").checked = saldoQuitado();
  atualizarEstadoEnvio();
  salvarRascunho();
}

export function desistenciaAdministrativa() {
  // Rota removida em 2026-12-04 (item 3): sem desistência sem recebimento para OS novas.
  // mensagemDesistencia()/pendenciaDesistencia() ficam só para leitura de OS antigas.
  return false;
}

export function pendenciaDesistencia(os = null) {
  const wf = os?.workflow || dadosWorkflow();
  if (!wf.desistenciaSemRecebimento) return "";
  const hw = os
    ? os.checklist?.hw || {}
    : Object.fromEntries(
        hardwareAtual().map((_, i) => [`hw_${i}`, radioValor(`hw_${i}`)]),
      );
  const fotoEntrada = os
    ? fotosEntradaIds.some((id) => fotoDaOS(os, "checkin", id))
    : fotosEntradaIds.some(
        (id) => campoWorkflow(id).files.length || obterFotoSalva("checkin", id),
      );
  const disponibilizado = wf.comodatoEntregue;
  if (
    wf.aparelhoRecebido ||
    Object.values(hw).some((v) =>
      ["OK", "Defeito", "Não Testado"].includes(v),
    ) ||
    fotoEntrada ||
    disponibilizado
  )
    return "Há vistoria, fotos de entrada ou comodato disponibilizado. Use a devolução física, não a desistência sem recebimento.";
  const registros = os ? os.registros || [] : estado.registrosOS;
  if (registros.some((r) => r.id !== "taxa_Taxa de Deslocamento"))
    return "Na desistência sem recebimento, mantenha somente deslocamento efetivamente realizado ou isente as taxas.";
  return "";
}

export function fotoDaOS(os, etapa, id) {
  const ids =
    etapa === "checkin"
      ? [...fotosEntradaIds, ...fotosComodatoEntradaIds]
      : [...fotosSaidaCapturaIds, ...fotosComodatoSaidaIds];
  const mapa = os.fotos?.indices?.[etapa];
  const indice = mapa ? mapa[id] : ids.indexOf(id);
  return indice >= 0 && Boolean(os.fotos?.[etapa]?.[indice]);
}

export function avariaResolvida(wf, estado) {
  const ocorrencia =
    ["Defeito", "Não Liga", "Não Testado"].includes(estado) ||
    ["pendente", "resolvida"].includes(wf.resolucaoAvaria);
  return (
    !ocorrencia ||
    (wf.resolucaoAvaria === "resolvida" &&
      Boolean(wf.motivoResolucaoAvaria?.trim()))
  );
}

// Resposta Não é válida para devolução sem reparo, nunca equivale a "funciona".
export function conferenciaSaidaConfirmada(checkout, statusReparo) {
  const resposta = checkout.confirmacaoAparelhoTestado;
  if (resposta === "Não") return statusReparo === "Cancelamento";
  if (resposta === "Sim") return true;
  // Compatibilidade apenas com registros antigos que já confirmavam Sim.
  return checkout.aparelhoTestado === true;
}

export function pendenciasEncerramento(os) {
  const p = [],
    wf = os.workflow || {},
    c = os.checkout || {};
  if (
    c.solicitacaoPDF === "Sim" &&
    !["a4", "58mm"].includes(c.formatoComprovantePDF)
  )
    p.push("Escolha A4 ou 58 mm para o comprovante solicitado.");
  if (!c.financeiroAprovado) p.push("Aprovação financeira pendente.");
  // Recebimentos/parcelamento são administrados na maquininha, banco ou caixa, não neste encerramento.
  if (wf.desistenciaSemRecebimento) {
    if (os.diagnostico?.statusReparo !== "Cancelamento")
      p.push("Selecione Cancelado para desistência sem recebimento.");
    const erro = pendenciaDesistencia(os);
    if (erro) p.push(erro);
    return p;
  }
  if (wf.confirmacaoRecebimentoExplicita && !wf.aparelhoRecebido)
    p.push("Confirme o recebimento físico na bancada.");
  if (
    !(c.laudoSaidaEnviado || c.laudoSaidaSalvoLocal) ||
    !conferenciaSaidaConfirmada(c, os.diagnostico?.statusReparo) ||
    !c.servicosRealizados?.trim()
  )
    p.push("Conclua laudo e conferência de saída.");
  if (
    !["Retirada na loja", "Tele-busca e Entrega"].includes(
      c.tipoEntregaFinal,
    ) ||
    !c.dataHoraAgendamento ||
    c.respostaAgendamentoEntrega !== "Sim"
  )
    p.push("Confirme o agendamento de entrega / retirada.");
  if (
    c.tipoEntregaFinal === "Tele-busca e Entrega" &&
    !c.enderecoEntregaFinal?.trim()
  )
    p.push("Informe o endereço de entrega.");
  if (
    !itensHardwareDaOS(os).every((_, i) =>
      ["OK", "Defeito", "Não Testado"].includes(
        os.checklist?.out?.[`out_${i}`],
      ),
    )
  )
    p.push("Complete o checklist de saída.");
  if (
    !["fotoSaida1", "fotoSaida2", "fotoSaida7"].every((id) =>
      fotoDaOS(os, "checkout", id),
    )
  )
    p.push(
      perfilDaOS(os) === "pc"
        ? "Anexe frente, verso e etiqueta / serial de saída."
        : "Anexe frente, verso e IMEI de saída.",
    );
  if (
    perfilDaOS(os) !== "pc" &&
    (os.comodato?.disponivel || os.comodato?.disponibilidade === "Sim")
  ) {
    if (
      os.comodato.devolucao?.fotosReutilizadas?.length &&
      (os.comodato.devolucao.estado !== "OK" || wf.resolucaoAvaria)
    )
      p.push(
        "Registre fotos novas do comodato com avarias ou estado não confirmado.",
      );
    if (
      !os.comodato.recolhido ||
      !["comodatoDevFrente", "comodatoDevVerso", "comodatoDevIMEI"].every(
        (id) => fotoDaOS(os, "checkout", id),
      )
    )
      p.push("Conclua recolhimento e fotos do comodato.");
    if (
      !["OK", "Liga", "Defeito", "Não Liga", "Não Testado"].includes(
        os.comodato.devolucao?.estado,
      ) ||
      !avariaResolvida(wf, os.comodato.devolucao?.estado)
    )
      p.push("Resolva e documente a ocorrência do comodato.");
  }
  return p;
}

export function validarTransicaoOS(os, destino, origem = "historico") {
  if (["Concluído", "Entregue", "Sem Reparo", "Cancelado"].includes(destino)) {
    const p = pendenciasEncerramento(os);
    if (p.length) throw new Error(p.join("\n"));
  }
  if (
    origem === "historico" &&
    [
      "Aprovado",
      "Em Manutenção",
      "Aguardando Peça",
      "Check-out Concluído",
      "Agendamento de Entrega",
    ].includes(destino) &&
    !os.checkout?.financeiroAprovado
  )
    throw new Error("Registre a aprovação na aba 3 antes de avançar a OS.");
}

export function comodatoLiberado(os) {
  if (
    os.status === "Cancelado" &&
    os.workflow?.desistenciaSemRecebimento &&
    !pendenciaDesistencia(os)
  )
    return true;
  return (
    ["Concluído", "Entregue"].includes(os.status) &&
    os.comodato?.recolhido &&
    ["OK", "Liga", "Defeito", "Não Liga", "Não Testado"].includes(
      os.comodato?.devolucao?.estado,
    ) &&
    avariaResolvida(os.workflow || {}, os.comodato?.devolucao?.estado)
  );
}

export function validarAceiteReferencia(valor) {
  try {
    const r = JSON.parse(valor);
    if (
      !r ||
      !/^[a-zA-Z0-9-]{1,80}$/.test(r.id) ||
      typeof r.versao !== "string" ||
      r.versao.length > 30 ||
      typeof r.data !== "string" ||
      !Number.isFinite(Date.parse(r.data))
    )
      return null;
    return {
      id: r.id,
      versao: r.versao,
      data: r.data,
      origem:
        r.origem === "cliente-neste-navegador"
          ? r.origem
          : "declaracao-via-link",
    };
  } catch {
    return null;
  }
}

export function registrarAceiteLocal() {
  if (!campoWorkflow("aceiteTermos").checked) return;
  if (!validarAceiteReferencia(campoWorkflow("referenciaAceite").value))
    campoWorkflow("referenciaAceite").value = JSON.stringify({
      id: novoIdentificadorOperacional(),
      versao: CFG.versaoTermos || "2026-12-03",
      data: new Date().toISOString(),
      origem: "cliente-neste-navegador",
    });
}

export function textoEvidenciaAceite(os = null) {
  const r = validarAceiteReferencia(
    os
      ? os.workflow?.referenciaAceite
      : campoWorkflow("referenciaAceite").value,
  );
  if (r?.origem === "declaracao-via-link")
    return `Termos: declaração de aceite recebida pelo link (${r.versao}, ${r.data}; referência ${r.id}). Não é assinatura autenticada.`;
  if (os ? os.termosAceitos : campoWorkflow("aceiteTermos").checked)
    return r
      ? `Termos: aceite registrado neste navegador (${r.versao}, ${r.data}; referência ${r.id}).`
      : "Termos: aceite informado no cadastro (registro legado sem versão/data).";
  return "Termos: aceite ainda não registrado; solicite confirmação ao cliente.";
}

export function mensagemDesistencia(numero) {
  return formatarMensagemWhatsApp(
    `Oi, ${primeiroNomeCliente()}!\n\n*DESISTÊNCIA ANTES DO RECEBIMENTO — OS ${numero}*\n${secaoCliente()}\n\n${secaoAparelho()}\n\nO agendamento foi cancelado. Não recebemos o aparelho, não houve vistoria física, diagnóstico ou reparo${ehPCAtual() ? "." : ", nem entrega de comodato."}\n\n${gerarResumoRegistrosOS()}\n\n${gerarResumoPagamento()}\n\nNão há aparelho a devolver. ${textoEvidenciaAceite()}`,
  );
}

export function atualizarControlesWorkflow() {
  const admin = desistenciaAdministrativa();
  for (const id of [
    "campoServicosRealizados",
    "fotosSaida",
    "areaChecklistSaida",
    "modalidadeEntregaFinal",
  ])
    campoWorkflow(id)?.classList.toggle("hidden", admin);
  for (const id of [
    "avisoEnviarLaudoSaida",
    "campoChecklistFinalizacao",
    "camposEntregaFinal",
    "laudoCheckoutNormal",
    "avisoCheckoutReprovado",
  ]) {
    if (admin) campoWorkflow(id)?.classList.add("hidden");
  }
  const distanciaLocal =
    campoWorkflow("localidadeDeslocamento").value === "local";
  campoWorkflow("localidadeDeslocamento").required = campoWorkflow(
    "chkTaxaDeslocamento",
  ).checked;
  campoWorkflow("inputDistancia").required =
    campoWorkflow("chkTaxaDeslocamento").checked && !distanciaLocal;
  campoWorkflow("inputDistancia").disabled = distanciaLocal;
  const lista = campoWorkflow("listaRecebimentos");
  lista.replaceChildren();
  const itens = lerRecebimentos();
  for (const r of itens) {
    const linha = document.createElement("p");
    linha.textContent = `${r.data}: ${fmtMoeda(r.centavos / 100)} — ${r.forma}${r.estornoDe ? " (estorno)" : ""} `;
    if (r.centavos > 0 && !itens.some((e) => e.estornoDe === r.id)) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = "Estornar";
      b.onclick = () => executarAcao(() => registrarRecebimento(r.id));
      linha.appendChild(b);
    }
    lista.appendChild(linha);
  }
  const saldo =
    centavos(obterDadosPagamento().totalFinal) - recebidoCentavos(itens);
  campoWorkflow("evidenciaAceite").textContent = textoEvidenciaAceite();
  campoWorkflow("saldoAtendimento").textContent =
    `Recebido: ${fmtMoeda(recebidoCentavos(itens) / 100)} • ${saldo < 0 ? "Crédito a devolver" : "Saldo pendente"}: ${fmtMoeda(Math.abs(saldo) / 100)}`;
}
