import { totalItemOS, descricaoItemOS } from "../itens-orcamento.mjs?v=26";
import {
  camposEntradaAparelho,
  detalhesEntradaAparelho,
} from "../atendimento-dados.mjs?v=26";
import { fotosReutilizadasComodato } from "./comodato.mjs?v=26";
import {
  coletarPrioridadesChecklist,
  coletarEscolhasCliente,
  obterSolucaoRecomendada,
  obterServicosRealizados,
} from "./escolhas-servicos.mjs?v=26";
// mensagens: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  CFG,
  STATUS_OS,
  hardwareAtual,
  triagemAtual,
  modeloAparelho,
  nomeCompletoCliente,
  primeiroNomeCliente,
} from "./contexto.mjs?v=26";
import {
  fmtMoeda,
  formatarDataHoraLocal,
  formatarMensagemWhatsApp,
  radioValor,
  registrosSelecionados,
  respostaEmNegritoWhatsApp,
} from "./dialogos.mjs?v=26";
import {
  resumoAgendamentoColeta,
  resumoRespostaEntrega,
  rotuloModalidadeEntrega,
  temComodatoDisponibilizado,
} from "./agendamento-entrega.mjs?v=26";
import { gerarResumoPagamento } from "./pagamento.mjs?v=26";
import { fmtItemValor, gerarResumoRegistrosOS } from "./registros.mjs?v=26";
import {
  defeitosMantidosPorEscolha,
  gerarRelatorioDiagnostico,
} from "./diagnostico.mjs?v=26";
import {
  dataEncerramentoOS,
  campoWorkflow,
  desistenciaAdministrativa,
  mensagemDesistencia,
} from "./workflow.mjs?v=26";
import { getHistorico } from "./historico-repositorio.mjs?v=26";

export function obterCpfCliente() {
  const formCpf = document.getElementById("cpf").value.trim();
  if (formCpf) return formCpf;
  if (estado.osSessaoNumero) {
    const os = getHistorico().find((o) => o.numero === estado.osSessaoNumero);
    if (os?.cliente?.cpf) return os.cliente.cpf;
  }
  return "—";
}

export function saudacaoTecnico() {
  return `Oi, ${primeiroNomeCliente()}! 👋 Tudo bem?\n\nAqui é da F5 Tec. Seu *${modeloAparelho()}* chegou à nossa bancada. Já concluímos o checklist completo de entrada e já temos o Laudo de Diagnóstico Técnico do seu aparelho.\nVeja o que encontramos:`;
}

export function saudacaoOrcamento() {
  return `Oi, ${primeiroNomeCliente()}! 👋\n\nO orçamento final do seu *${modeloAparelho()}* está pronto! ✅\nEle foi preparado com base nos itens escolhidos por você e na forma de pagamento combinada.\nConfira os detalhes abaixo:`;
}

export function saudacaoLaudoSaida() {
  if (radioValor("statusReparo") === "Cancelamento")
    return `Oi, ${primeiroNomeCliente()}!\n\nO atendimento do seu *${modeloAparelho()}* foi cancelado. O aparelho será devolvido sem reparo.\n\nFinalizamos o checklist de saída. Segue o Relatório de Saída sem Reparo abaixo:`;
  return `Oi, ${primeiroNomeCliente()}!\n\nBoas notícias: seu *${modeloAparelho()}* está pronto!\n\nFinalizamos o checklist de saída. Segue o Relatório de Reparo e Testes abaixo:`;
}

export function saudacaoCheckoutFinal() {
  return radioValor("statusReparo") === "Cancelamento"
    ? `Oi, ${primeiroNomeCliente()}!\n\nO atendimento do seu *${modeloAparelho()}* foi encerrado sem reparo. Abaixo está o histórico do atendimento.`
    : `Oi, ${primeiroNomeCliente()}!\n\nSeu atendimento na F5 Tec foi concluído com sucesso.\nAbaixo está o histórico completo do atendimento.`;
}

export function secaoCliente() {
  return `*1. CLIENTE* 👤\n- Nome: *${nomeCompletoCliente() || "—"}*\n- CPF: *${obterCpfCliente()}*\n- Telefone: *${document.getElementById("telefone").value || "—"}*${document.getElementById("telefoneAdicional").value ? `\n- Tel. adicional: *${document.getElementById("telefoneAdicional").value}*` : ""}`;
}

export function rotuloStatusOS(status) {
  return STATUS_OS.find((item) => item.key === status)?.label || status;
}

export function secaoStatusAtendimento(status = estado.statusOSAtual) {
  return `*STATUS DO ATENDIMENTO: ${rotuloStatusOS(status)}*`;
}

export function secaoAparelho() {
  const observation = document.getElementById("observacao").value;
  const detalhes = detalhesEntradaAparelho({
    tipo: document.getElementById("tipo").value,
    ...Object.fromEntries(
      camposEntradaAparelho.map(({ id, chave }) => [
        chave,
        document.getElementById(id).value.trim(),
      ]),
    ),
  })
    .map(
      ([rotulo, valor]) => `\n- ${rotulo}: ${respostaEmNegritoWhatsApp(valor)}`,
    )
    .join("");
  return `*2. APARELHO* 📱\n- Modelo: ${respostaEmNegritoWhatsApp(`${document.getElementById("marca").value} ${document.getElementById("modelo").value}${document.getElementById("cor").value ? ` (${document.getElementById("cor").value})` : ""}`)}\n- Tipo: ${respostaEmNegritoWhatsApp(document.getElementById("tipo").value)}\n- Defeito: ${respostaEmNegritoWhatsApp(document.getElementById("defeito").value)}${observation.trim() ? `\n- Obs.: ${respostaEmNegritoWhatsApp(observation)}` : ""}${detalhes}`;
}

export function secaoTriagem() {
  return (
    "*3. CHECKLIST DE CHECK-IN* 📝\n" +
    triagemAtual()
      .map((i) => `- ${i.label} *${radioValor(i.id)}*`)
      .join("\n")
  );
}

export function secaoColetaCliente() {
  if (document.getElementById("servicoEntrega").value !== "Sim") return "";
  const linhas = [
    "*4. AGENDAMENTO DE COLETA* 📍",
    `- Endereço: ${respostaEmNegritoWhatsApp(document.getElementById("enderecoEntrega").value)}`,
  ];
  const referencia = document.getElementById("pontoReferencia").value.trim(),
    dataHora = formatarDataHoraLocal(
      document.getElementById("dataHoraRetirada").value.trim(),
    );
  if (referencia)
    linhas.push(`- Referência: ${respostaEmNegritoWhatsApp(referencia)}`);
  linhas.push(
    `- Proposta de coleta do cliente (aguardando aceite da assistência): *${dataHora || "—"}*`,
  );
  return linhas.join("\n");
}

export function secaoPreOrcamento(registros = estado.registrosOS) {
  if (!registros.length) return "";
  let r =
    "*PRÉ-ORÇAMENTO (ESTIMATIVA — NÃO É VALOR FINAL)* 💰\nCom base nos defeitos identificados no diagnóstico, esta é a lista estimada de peças e serviços necessários 👇\n";
  ["Peça", "Serviço"].forEach((cat) => {
    const regs = registros.filter((x) => x.categoria === cat);
    if (!regs.length) return;
    r += `\n*${cat === "Peça" ? "Peças" : "Serviços"}*\n`;
    regs.forEach(
      (x) =>
        (r += `• ${descricaoItemOS(x)}: ${x.quantidade} × ${fmtItemValor(x.valor)} = ${x.valor > 0 ? fmtMoeda(totalItemOS(x)) : "A definir"}\n`),
    );
  });
  const itens = registros.filter(
    (x) => x.categoria === "Peça" || x.categoria === "Serviço",
  );
  const total = itens.some((x) => !(x.valor > 0))
    ? NaN
    : itens.reduce((soma, x) => soma + totalItemOS(x), 0);
  r += `\n*TOTAL ESTIMADO: ${fmtMoeda(total)}*\n\nEste é um pré-orçamento. O valor final depende dos itens que você autorizar e da forma de pagamento escolhida.`;
  return r;
}

export function secaoLaudoCompleto(
  prefixo,
  tipo,
  numeroOS,
  variante = "pre",
  opcoes = {},
) {
  const d = gerarRelatorioDiagnostico(prefixo),
    marca = document.getElementById("marca").value.trim(),
    modelo = document.getElementById("modelo").value.trim(),
    cor = document.getElementById("cor").value.trim(),
    defeito = document.getElementById("defeito").value.trim(),
    arrumar = Object.prototype.hasOwnProperty.call(opcoes, "solucaoRecomendada")
      ? opcoes.solucaoRecomendada
      : obterSolucaoRecomendada(),
    registros = opcoes.registros || estado.registrosOS,
    total = d.ok.length + d.defeitos.length + d.naoTestados.length;
  let r =
    tipo === "saida"
      ? radioValor("statusReparo") === "Cancelamento"
        ? "*Relatório de Saída sem Reparo*"
        : "*Relatório de Reparo e Testes*"
      : "*Laudo Técnico de Diagnóstico*";
  r += "\n─────────────────────────────\n\n";
  r += `*Aparelho:* ${respostaEmNegritoWhatsApp(`${marca} ${modelo}${cor ? ` (${cor})` : ""}`)}\n*OS / Protocolo:* *${numeroOS || "—"}*\n*Reclamação:* *${defeito || "—"}*\n\nApós abertura técnica e testes de bancada, identificamos o seguinte quadro no seu aparelho:\n\n`;
  if (tipo === "saida") {
    r += "*SERVIÇOS REALIZADOS*\n";
    r += `${respostaEmNegritoWhatsApp(obterServicosRealizados() || "Não informado.")}\n\n`;
    if (d.ok.length)
      r += `*ITENS TESTADOS E APROVADOS*\n${d.ok.map((x) => `• *${x}*`).join("\n")}\n\n`;
    r += `*DIAGNÓSTICO CONSTATADO*\n${d.defeitos.length ? d.defeitos.map((x) => `• *${x}*`).join("\n") : "• Nenhum defeito funcional identificado nos itens testados."}\n\n`;
    const porEscolha = defeitosMantidosPorEscolha();
    if (porEscolha.length)
      r += `*DEFEITOS MANTIDOS POR ESCOLHA DO CLIENTE*\n${porEscolha.map((item) => `• ${respostaEmNegritoWhatsApp(item)} — não incluído no reparo por escolha do cliente.`).join("\n")}\n\n`;
    if (d.naoTestados.length)
      r += `*ITENS NÃO TESTADOS*\n${d.naoTestados.map((x) => `• *${x}*`).join("\n")}\n\n`;
  } else {
    r += "*DIAGNÓSTICO CONSTATADO*\n";
    if (d.defeitos.length) d.defeitos.forEach((x) => (r += `• *${x}*\n`));
    else r += "• *Nenhum defeito funcional identificado nos itens testados.*\n";
    if (d.ok.length) {
      r += "\n*ITENS APROVADOS*\n";
      d.ok.forEach((x) => (r += `• *${x}*\n`));
    }
    if (d.naoTestados.length) {
      r += "\n*ITENS NÃO TESTADOS*\n";
      d.naoTestados.forEach((x) => (r += `• *${x}*\n`));
    }
    const tituloSolucao = opcoes.solucaoEscolhida
      ? "SOLUÇÃO ESCOLHIDA PELO CLIENTE"
      : "SOLUÇÃO RECOMENDADA";
    r += `\n*${tituloSolucao}*\n• *${arrumar || "A definir conforme aprovação do orçamento."}*\n`;
  }
  r += `\n*RESUMO DO CHECKLIST*\n- Itens avaliados: *${total}*\n- Aprovados: *${d.ok.length}*\n- Defeitos: *${d.defeitos.length}*\n- Não testados: *${d.naoTestados.length}*\n\n`;
  if (tipo === "diagnostico") {
    if (variante === "final") {
      r +=
        "*ORÇAMENTO FINAL*\nConfira os valores abaixo e confirme a aprovação para seguirmos com o reparo.";
    } else if (variante === "pre") {
      const pre = secaoPreOrcamento(registros);
      if (pre) r += `${pre}\n\n`;
      // A chave sai uma vez só: se o resumo de pagamento já exibiu a chave
      // (forma PIX escolhida), ela não se repete aqui na sugestão.
      const chavePix = r.includes(CFG.pix) ? "" : `- PIX: *${CFG.pix}*\n`;
      r += `*PRÓXIMOS PASSOS*\n1) Quais itens do *pré-orçamento acima* você autoriza? Você pode escolher apenas a solução prioritária ou outros itens.\n2) Sugestão de pagamento: *PIX* — você pode trocar. Sugestão não é aprovação nem pagamento.\n${chavePix}Se preferir outra forma, informe:\n• Dinheiro: precisa de troco? Para quanto?\n• Cartão de crédito: parcelamento em *até 18 vezes*, conforme a liberação da maquininha. Informe a quantidade de parcelas desejada.\n\nApós sua resposta, ajustaremos os itens e o pagamento e enviaremos o orçamento final para sua aprovação.`;
    }
  } else if (tipo === "saida") {
    r += "Aparelho liberado para entrega após conferência dos itens acima.";
  }
  return r;
}

export function secaoAgendamento() {
  if (document.getElementById("servicoEntrega").value !== "Sim") return "";
  return `*AGENDAMENTO DE COLETA*\n- Endereço: ${respostaEmNegritoWhatsApp(document.getElementById("enderecoEntrega").value)}${document.getElementById("pontoReferencia").value ? `\n- Referência: ${respostaEmNegritoWhatsApp(document.getElementById("pontoReferencia").value.trim())}` : ""}\n${resumoAgendamentoColeta()}`;
}

export function secaoComodato(incluirFotosAnexadas = true) {
  if (!radioValor("comodato").startsWith("Sim")) return "";
  const disp = radioValor("disponibilidadeComodato");
  let r =
    "*APARELHO EM COMODATO*\n- Disponibilidade: " +
    respostaEmNegritoWhatsApp(disp);
  if (disp === "Não")
    return `${r}\n\n*IMPORTANTE:* No momento, não há aparelho em comodato disponível. O atendimento seguirá sem aparelho reserva.`;
  if (disp === "Sim") {
    const cor = document.getElementById("comodatoCor").value;
    const legado =
      `${document.getElementById("comodatoMarca").value} ${document.getElementById("comodatoModelo").value}${cor ? ` (${cor})` : ""}`.trim();
    if (legado)
      r += `\n- Identificação legada: ${respostaEmNegritoWhatsApp(legado)}`;
    if (document.getElementById("comodatoObservacao").value)
      r += `\n- Descrição: ${respostaEmNegritoWhatsApp(document.getElementById("comodatoObservacao").value)}`;
    if (incluirFotosAnexadas)
      r += "\n- Fotos do aparelho em comodato nos links ao final.";
  }
  return r;
}

export function secaoComodatoDevolucao() {
  if (!temComodatoDisponibilizado()) return "";
  const estado = radioValor("comodatoEstadoDevolucao"),
    obs = document.getElementById("comodatoObsDevolucao")?.value.trim() || "";
  let r = "*DEVOLUÇÃO DO COMODATO*\n";
  r += `- Aparelho: *${`${document.getElementById("comodatoMarca").value} ${document.getElementById("comodatoModelo").value}`.trim() || document.getElementById("comodatoObservacao").value}*\n- Estado na devolução: *${estado}*`;
  if (obs) r += `\n- Observação: *${obs}*`;
  if (campoWorkflow("resolucaoAvaria").value)
    r += `\n- Ocorrência: ${respostaEmNegritoWhatsApp(`${campoWorkflow("resolucaoAvaria").value} — ${campoWorkflow("motivoResolucaoAvaria").value.trim()}`)}`;
  r += `\n- Recolhido pela assistência: *${document.getElementById("chkComodatoRecolhido").checked ? "Sim" : "Não"}*`;
  if (fotosReutilizadasComodato().length)
    r +=
      "\n- Fotos selecionadas da entrega, reutilizadas no recolhimento sem novas avarias.";
  r += "\n- Fotos do aparelho devolvido nos links ao final.";
  return r;
}

export function secaoAvaliacaoAtendimento() {
  return `*Avalie nosso atendimento* — de 1 a 5 estrelas\nSua opinião sincera ajuda a F5 Tec a melhorar. Escolha a nota que representa sua experiência. Avalie de 1 a 5 estrelas.\n${CFG.linkAvaliacaoGoogle}\n\nSe algo não estiver de acordo, avise-nos pelo WhatsApp: ${CFG.redesSociais.whatsapp}. Nossa prioridade é resolver e melhorar sua experiência.`;
}

export function secaoEscolhasCliente() {
  const escolha = coletarEscolhasCliente(),
    adiados = estado.registrosOS.filter((r) => r.selecionado === false);
  return (
    "*REGISTRO DAS ESCOLHAS DO CLIENTE*\n" +
    "Os itens incluídos neste orçamento correspondem às escolhas do cliente registradas pela assistência na seleção do orçamento." +
    `\n- Forma de pagamento escolhida: ${respostaEmNegritoWhatsApp(escolha.formaPagamento || "A confirmar")}` +
    (adiados.length
      ? `\n- Não incluídos neste orçamento (ficam para depois): ${adiados.map((r) => respostaEmNegritoWhatsApp(r.descricao)).join(", ")}`
      : "\n- Todos os itens listados foram incluídos.") +
    "\nEste registro não equivale à aprovação dos valores finais. Responda APROVADO após conferir o orçamento."
  );
}

export function secaoSolucaoEscolhida() {
  const itens = registrosSelecionados().filter(
    (r) => !r.descricao.startsWith("Taxa") && r.id !== "checklist_mao_de_obra",
  );
  if (!itens.length)
    return "*ITENS ESCOLHIDOS PELO CLIENTE*\nNenhum item de reparo foi selecionado.";
  const linhas = ["*ITENS ESCOLHIDOS PELO CLIENTE*"];
  ["Peça", "Serviço"].forEach((categoria) => {
    const selecionados = itens.filter((item) => item.categoria === categoria);
    if (selecionados.length)
      linhas.push(
        `- ${categoria === "Peça" ? "Peças" : "Serviços"}: ${selecionados.map((item) => respostaEmNegritoWhatsApp(item.descricao)).join(", ")}`,
      );
  });
  return linhas.join("\n");
}

export function gerarMensagemCheckin(link) {
  const statusInicial = "Pré-Check-in Recebido";
  const partes = [
    "*F5 Tec - CHECK-IN* 📋",
    secaoStatusAtendimento(statusInicial),
    secaoCliente(),
    secaoAparelho(),
    `*DESBLOQUEIO PARA USO TÉCNICO*\n- Senha / padrão: ${document.getElementById("senha").value.trim() || "Não informado"}`,
    secaoTriagem(),
    secaoColetaCliente(),
  ];
  if (document.getElementById("aceiteTermos").checked)
    partes.push("Termos de serviço: *Aceitos digitalmente*");
  if (link)
    partes.push(
      `*LINK PARA O TÉCNICO CONTINUAR:*\n${link}\n\nEste link contém dados do cliente. Compartilhe apenas com a equipe técnica.`,
    );
  return formatarMensagemWhatsApp(partes.filter(Boolean).join("\n\n"));
}

export function gerarMensagemTecnico(numeroOS, preOrcamentoOriginal = null) {
  const opcoesLaudo = preOrcamentoOriginal
    ? {
        registros: preOrcamentoOriginal.registrosOriginais || [],
        solucaoRecomendada: preOrcamentoOriginal.solucaoRecomendada || "",
      }
    : {};
  const partes = [
    saudacaoTecnico(),
    secaoStatusAtendimento(),
    secaoCliente(),
    secaoAparelho(),
  ];
  const ag = secaoAgendamento();
  if (ag) partes.push(ag);
  partes.push(
    secaoLaudoCompleto("hw_", "diagnostico", numeroOS, "pre", opcoesLaudo),
  );
  return formatarMensagemWhatsApp(partes.filter(Boolean).join("\n\n"));
}

export function gerarMensagemOrcamento(numeroOS) {
  const partes = [
    saudacaoOrcamento(),
    secaoStatusAtendimento(),
    `*CONFIRMAÇÃO DAS ESCOLHAS — ORÇAMENTO FINAL — OS ${numeroOS || "—"}*\n_(Valores e itens escolhidos pelo cliente — este documento não é o relatório de reparo e testes)_`,
    secaoCliente(),
    secaoAparelho(),
    secaoEscolhasCliente(),
    secaoSolucaoEscolhida(),
    gerarResumoRegistrosOS(),
    gerarResumoPagamento(),
    "Confira os itens e valores acima e responda *POSITIVAMENTE* para confirmarmos o serviço.",
  ];
  return formatarMensagemWhatsApp(partes.filter(Boolean).join("\n\n"));
}

export function gerarMensagemAprovacao(numeroOS) {
  const partes = [
    `Oi, ${primeiroNomeCliente()}! 👋\n\nRecebemos sua aprovação do orçamento final do seu *${modeloAparelho()}*.`,
    `*APROVAÇÃO CONFIRMADA — OS ${numeroOS || "—"}*`,
    secaoStatusAtendimento("Em Manutenção"),
    "Vamos iniciar a manutenção do aparelho na bancada e avisaremos você quando houver uma nova atualização.",
  ];
  return formatarMensagemWhatsApp(partes.join("\n\n"));
}

export function gerarMensagemLaudoSaida(numeroOS) {
  const partes = [
    saudacaoLaudoSaida(),
    radioValor("statusReparo") === "Cancelamento"
      ? "*STATUS DO ATENDIMENTO: Sem reparo — aguardando devolução*"
      : "*STATUS DO ATENDIMENTO: Serviço concluído — aguardando retirada / entrega*",
    secaoCliente(),
    secaoAparelho(),
    radioValor("statusReparo") === "Cancelamento"
      ? "*RELATÓRIO DE SAÍDA SEM REPARO*"
      : "*RELATÓRIO DE REPARO E TESTES*\n_(Manutenção concluída e checklist funcional de saída)_",
    secaoLaudoCompleto("out_", "saida", numeroOS),
    radioValor("statusReparo") === "Cancelamento"
      ? "*TAXAS DO CANCELAMENTO*"
      : "*PAGAMENTO DO ORÇAMENTO FINAL APROVADO*",
    gerarResumoRegistrosOS(),
    gerarResumoPagamento(),
    temComodatoDisponibilizado()
      ? "*COMODATO COM O CLIENTE*\nDevolva o aparelho reserva no momento de receber seu aparelho."
      : "",
  ];
  const lembreteComodato = temComodatoDisponibilizado()
    ? "\n\nLembre-se de devolver o aparelho em comodato no momento da entrega do seu aparelho."
    : "";
  partes.push(
    "*COMO DESEJA RECEBER O APARELHO?*\n- Retirada na bancada (loja)\n- Tele-entrega (informe o endereço e a melhor data/horário)" +
      lembreteComodato +
      "\nResponda a esta mensagem com sua preferência e o melhor dia/horário para agendarmos.",
  );
  return formatarMensagemWhatsApp(partes.filter(Boolean).join("\n\n"));
}

export function gerarMensagemCancelamento(numeroOS) {
  if (desistenciaAdministrativa()) return mensagemDesistencia(numeroOS);
  const os = getHistorico().find((item) => item.numero === numeroOS);
  const original =
    os?.preOrcamento?.registrosOriginais || estado.registrosCancelados;
  const solucao = obterSolucaoRecomendada();
  const taxas = estado.registrosOS.filter((item) =>
    item.descricao.startsWith("Taxa"),
  );
  const totalTaxas = taxas.reduce(
    (total, item) => total + totalItemOS(item),
    0,
  );
  const resumoTaxas = `*TAXAS APLICÁVEIS*\n${taxas.length ? taxas.map((item) => `- ${item.descricao}: ${respostaEmNegritoWhatsApp(fmtMoeda(totalItemOS(item)))}`).join("\n") : "- Nenhuma taxa registrada."}\n- Total: ${respostaEmNegritoWhatsApp(fmtMoeda(totalTaxas))}`;
  const partes = [
    `Oi, ${primeiroNomeCliente()}! O atendimento do seu *${modeloAparelho()}* foi cancelado. Nenhum reparo foi realizado.`,
    secaoStatusAtendimento(),
    secaoCliente(),
    secaoAparelho(),
    secaoLaudoCompleto("hw_", "diagnostico", numeroOS, "resumo", {
      registros: original,
      solucaoRecomendada: solucao,
    }),
    "*COMPROVANTE DE CANCELAMENTO*",
    resumoTaxas,
    secaoItensRetiradosCancelamento(numeroOS),
    "O aparelho será devolvido sem reparo. Entre em contato conosco para combinar a devolução.",
  ];
  return formatarMensagemWhatsApp(partes.filter(Boolean).join("\n\n"));
}

export function fmtDataCurta(iso) {
  if (typeof iso !== "string" || !iso.trim()) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("pt-BR");
}

export function calcularDataGarantia(os, dataEncerramentoISO) {
  const baseISO = dataEncerramentoISO || dataEncerramentoOS(os);
  const base = new Date(baseISO || Date.now());
  return new Date(base.getTime() + 90 * 24 * 60 * 60 * 1000);
}

export function secaoHistoricoAtendimento(numeroOS, encerramentoISO) {
  const os = getHistorico().find((o) => o.numero === numeroOS);
  const abertura = fmtDataCurta(os?.criadoEm);
  const encerramento = fmtDataCurta(encerramentoISO || dataEncerramentoOS(os));
  return `*HISTÓRICO DE ATENDIMENTO — OS ${numeroOS || "—"}*\n- Abertura: ${respostaEmNegritoWhatsApp(abertura)}\n- Encerramento: ${respostaEmNegritoWhatsApp(encerramento)}`;
}

export function secaoRespostaOrcamento() {
  const resposta = radioValor("statusReparo");
  const linhas = ["*RESPOSTA AO ORÇAMENTO E APROVAÇÃO*"];
  if (resposta === "Cancelamento") {
    linhas.push(
      `- Resposta do cliente ao orçamento: ${respostaEmNegritoWhatsApp("Cancelado — devolver sem reparo")}`,
    );
  } else {
    linhas.push(
      `- Resposta do cliente ao orçamento: ${respostaEmNegritoWhatsApp(resposta)}`,
    );
    linhas.push(
      `- Aprovação financeira: ${respostaEmNegritoWhatsApp(estado.financeiroAprovado ? "Confirmada" : "Não confirmada")}`,
    );
  }
  return linhas.join("\n");
}

export function secaoItensAdiados() {
  const adiados = estado.registrosOS.filter((r) => r.selecionado === false);
  const linhas = ["*ITENS NÃO INCLUÍDOS (FICAM PARA DEPOIS)*"];
  if (!adiados.length)
    linhas.push("- Todos os itens listados foram incluídos.");
  else
    adiados.forEach((r) =>
      linhas.push(
        `- ${respostaEmNegritoWhatsApp(r.descricao)}${r.valor > 0 ? ` — ${respostaEmNegritoWhatsApp(fmtMoeda(totalItemOS(r)))}` : ""}`,
      ),
    );
  return linhas.join("\n");
}

export function secaoTaxas() {
  const taxas = estado.registrosOS.filter((r) =>
    String(r.id).startsWith("taxa_"),
  );
  if (!taxas.length) return "";
  const linhas = ["*TAXAS*"];
  taxas.forEach((t) =>
    linhas.push(
      `- ${t.descricao}: ${respostaEmNegritoWhatsApp(fmtMoeda(totalItemOS(t)))}`,
    ),
  );
  linhas.push(
    `- Total de taxas: ${respostaEmNegritoWhatsApp(fmtMoeda(taxas.reduce((acc, t) => acc + totalItemOS(t), 0)))}`,
  );
  return linhas.join("\n");
}

export function secaoPrioridadesObservacoes() {
  const prioridades = coletarPrioridadesChecklist().map(
    (chave) => hardwareAtual()[Number(chave.slice(3))],
  );
  const obs = document.getElementById("preOrcamentoObs")?.value?.trim() || "";
  if (!prioridades.length && !obs) return "";
  const linhas = ["*PRIORIDADES E OBSERVAÇÕES*"];
  linhas.push(
    `- Prioridades: ${respostaEmNegritoWhatsApp(prioridades.length ? prioridades.join(", ") : "Não informadas")}`,
  );
  linhas.push(
    `- Observações: ${respostaEmNegritoWhatsApp(obs || "Não informadas")}`,
  );
  return linhas.join("\n");
}

export function secaoItensRetiradosCancelamento(numeroOS) {
  const os = getHistorico().find((o) => o.numero === numeroOS);
  const retirados = estado.registrosCancelados.length
    ? estado.registrosCancelados
    : os?.preOrcamento?.registrosCancelados || [];
  if (!retirados.length) return "";
  const linhas = ["*ITENS RETIRADOS DO ORÇAMENTO*"];
  retirados.forEach((r) =>
    linhas.push(
      `- ${respostaEmNegritoWhatsApp(r.descricao)}${r.valor > 0 ? ` — ${respostaEmNegritoWhatsApp(fmtMoeda(totalItemOS(r)))}` : ""}`,
    ),
  );
  return linhas.join("\n");
}

export function secaoChecklistResumido(prefixo) {
  const r = gerarRelatorioDiagnostico(prefixo);
  return [
    `- Testes OK: *${r.ok.length}*`,
    `- Defeitos: ${respostaEmNegritoWhatsApp(r.defeitos.join(", ") || "Nenhum")}`,
    `- Não testados: ${respostaEmNegritoWhatsApp(r.naoTestados.join(", ") || "Nenhum")}`,
  ].join("\n");
}

export function gerarMensagemCheckout(numeroOS, encerramentoISO) {
  if (desistenciaAdministrativa()) return mensagemDesistencia(numeroOS);
  const cancelado = radioValor("statusReparo") === "Cancelamento";
  const os = getHistorico().find((o) => o.numero === numeroOS);
  // Na preparação final, a OS ainda pode estar aberta. Não converter null
  // em época Unix nem contar a garantia a partir da abertura.
  const fechamento =
    encerramentoISO || dataEncerramentoOS(os) || new Date().toISOString();
  const partes = [
    saudacaoCheckoutFinal(),
    secaoStatusAtendimento(cancelado ? "Cancelado" : "Concluído"),
    secaoHistoricoAtendimento(numeroOS, fechamento),
    secaoRespostaOrcamento(),
    secaoAvaliacaoAtendimento(),
    secaoCliente(),
    secaoAparelho(),
    secaoAgendamento(),
    secaoComodato(false),
    "*LAUDO TÉCNICO DE DIAGNÓSTICO (ENTRADA)*",
    secaoChecklistResumido("hw_"),
    secaoPrioridadesObservacoes(),
    cancelado
      ? "*CANCELAMENTO — TAXAS E PAGAMENTO*"
      : "*ORÇAMENTO FINAL APROVADO (PEÇAS, SERVIÇOS E PAGAMENTO)*",
    secaoSolucaoEscolhida(),
    cancelado ? "" : secaoItensAdiados(),
    secaoTaxas(),
    gerarResumoRegistrosOS(),
    gerarResumoPagamento(),
    cancelado ? secaoItensRetiradosCancelamento(numeroOS) : "",
    cancelado
      ? "*RELATÓRIO DE SAÍDA SEM REPARO*"
      : "*RELATÓRIO DE REPARO E TESTES*",
    secaoChecklistResumido("out_"),
    `- Serviços realizados: ${respostaEmNegritoWhatsApp(obterServicosRealizados() || "Nenhum reparo")}`,
  ];
  if (!cancelado) {
    const dataGarantia = calcularDataGarantia(os, fechamento);
    partes.push(
      `*GARANTIA*\n- Garantia: ${respostaEmNegritoWhatsApp(`até ${dataGarantia.toLocaleDateString("pt-BR")}`)} (90 dias a partir do encerramento do atendimento)`,
    );
  }
  partes.push(
    `- Aparelho testado e funcionando plenamente: ${respostaEmNegritoWhatsApp(document.getElementById("chkAparelhoTestado").checked ? "Sim" : "Não")}`,
  );
  const tipo = document.getElementById("tipoEntregaFinal").value;
  if (tipo) {
    let e = `*AGENDAMENTO DE ENTREGA*\n- Modalidade: *${rotuloModalidadeEntrega(tipo)}*`;
    if (tipo === "Tele-busca e Entrega") {
      e += `\n- Endereço: ${respostaEmNegritoWhatsApp(document.getElementById("enderecoEntregaFinal").value)}`;
    }
    e += `\n- Data/hora: *${formatarDataHoraLocal(document.getElementById("dataHoraAgendamento").value.trim()) || "—"}*\n${resumoRespostaEntrega()}`;
    partes.push(e);
  }
  const comDev = secaoComodatoDevolucao();
  if (comDev) partes.push(comDev);
  partes.push(
    "Obrigado pela confiança! Volte sempre que precisar.\nEquipe F5 Tec",
    "Também temos o histórico deste atendimento disponível em PDF, nos formatos A4 ou 58 mm. Se desejar receber, solicite à F5 Tec.",
  );
  return formatarMensagemWhatsApp(partes.filter(Boolean).join("\n\n"));
}
