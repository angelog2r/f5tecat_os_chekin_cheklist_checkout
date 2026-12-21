import { novoIdentificadorOperacional } from "../identificadores-operacionais.mjs?v=26";
import { reservarNumeroNuvem } from "../nuvem-ambiente.mjs?v=26";
import { congelarEvidenciasOS } from "../evidencias-os.mjs?v=26";
import { registrarEtapaOperacional } from "../operacao-os.mjs?v=26";
import { camposEntradaAparelho } from "../atendimento-dados.mjs?v=26";
// historico-atendimento: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  STATUS_OS,
  obterTermosCompletos,
  fotosComodatoEntradaIds,
  fotosComodatoSaidaIds,
  fotosEntradaIds,
  fotosSaidaCapturaIds,
  hardwareAtual,
  ehPCAtual,
  triagemAtual,
  saidaPorEscolha,
  sessao,
} from "./contexto.mjs?v=26";
import { radioValor } from "./dialogos.mjs?v=26";
import { temComodatoDisponibilizado } from "./agendamento-entrega.mjs?v=26";
import { obterDadosPagamento } from "./pagamento.mjs?v=26";
import { gerarRelatorioDiagnostico } from "./diagnostico.mjs?v=26";
import {
  preservarEncerramentoOS,
  campoWorkflow,
  dadosWorkflow,
  validarAceiteReferencia,
  validarTransicaoOS,
} from "./workflow.mjs?v=26";
import { ordensDaReferencia } from "./links-atendimento.mjs?v=26";
import {
  assinaturaRevisaoOS,
  gerarNumeroOS,
  getHistorico,
  repositorioHistorico,
  setHistorico,
} from "./historico-repositorio.mjs?v=26";
import { fotosReutilizadasComodato } from "./comodato.mjs?v=26";
import { capturarFotosEtapa } from "./fotos-processamento.mjs?v=26";
import { renderizarHistorico } from "./historico-interface.mjs?v=26";
import { rotuloStatusOS } from "./mensagens.mjs?v=31.1";
import { resumoItens } from "../financeiro-vendas.mjs?v=26";

// Venda do orçamento final fechado: nasce uma única vez, com a data/hora do
// fechamento, os itens autorizados e a forma de pagamento escolhida. Depois
// é preservada; a invalidação da aprovação apaga junto.
function registrarVendaFechamento(dados, anterior) {
  if (anterior?.venda) {
    dados.venda = JSON.parse(JSON.stringify(anterior.venda));
    return;
  }
  if (!estado.financeiroAprovado || !estado.aprovadoEm) return;
  const itens = (dados.registros || [])
    .filter((r) => r.selecionado !== false)
    .map((r) => ({
      id: r.id,
      categoria: r.categoria,
      descricao: r.descricao,
      quantidade: r.quantidade,
      valor: r.valor,
      ...(r.desconto != null ? { desconto: r.desconto } : {}),
      ...(typeof r.custoRepassado === "boolean"
        ? { custoRepassado: r.custoRepassado }
        : {}),
    }));
  const { custoRepassadoCentavos, lucroMaoDeObraCentavos, totalCentavos } =
    resumoItens(itens);
  dados.venda = {
    dataVenda: estado.aprovadoEm,
    forma: dados.pagamento?.forma || "",
    parcelas: dados.pagamento?.parcelas || 1,
    itens,
    custoRepassadoCentavos,
    lucroMaoDeObraCentavos,
    totalCentavos,
  };
}
import {
  coletarEscolhasCliente,
  coletarPrioridadesChecklist,
  obterSolucaoRecomendada,
} from "./escolhas-servicos.mjs?v=26";

export async function capturarFotosOS(anteriores = {}) {
  const comComodato = temComodatoDisponibilizado();
  const idsCheckin = [
    ...fotosEntradaIds,
    ...(comComodato ? fotosComodatoEntradaIds : []),
  ];
  const idsCheckout = [
    ...fotosSaidaCapturaIds,
    ...(comComodato ? fotosComodatoSaidaIds : []),
  ];
  // Na saída, fotos de entrada já persistidas não dependem mais dos arquivos
  // temporários selecionados na câmera durante a etapa anterior.
  const checkin =
    sessao.obterEstado().modoAtual === "checkout" && anteriores.checkin?.length
      ? {
          fotos: anteriores.checkin,
          indices: anteriores.indices?.checkin || {},
        }
      : await capturarFotosEtapa(
          idsCheckin,
          anteriores.checkin || [],
          anteriores.indices?.checkin || {},
        );
  const indicesCheckout = { ...anteriores.indices?.checkout };
  const anterior = getHistorico().find(
    (os) => os.numero === estado.osSessaoNumero,
  );
  for (const id of anterior?.comodato?.devolucao?.fotosReutilizadas || []) {
    if (!fotosReutilizadasComodato().includes(id)) delete indicesCheckout[id];
  }
  const checkout = await capturarFotosEtapa(
    idsCheckout,
    anteriores.checkout || [],
    indicesCheckout,
  );
  return {
    checkin: checkin.fotos,
    checkout: checkout.fotos,
    indices: { checkin: checkin.indices, checkout: checkout.indices },
  };
}

export function coletarDadosOS() {
  const d = obterDadosPagamento(),
    diag = gerarRelatorioDiagnostico("hw_"),
    diagOut = gerarRelatorioDiagnostico("out_");
  return {
    cliente: {
      nome: document.getElementById("cliente").value.trim(),
      cpf: document.getElementById("cpf").value.trim(),
      telefone: document.getElementById("telefone").value.trim(),
      telefoneAdicional: document
        .getElementById("telefoneAdicional")
        .value.trim(),
    },
    aparelho: {
      ...Object.fromEntries(
        camposEntradaAparelho.map(({ id, chave }) => [
          chave,
          document.getElementById(id).value.trim(),
        ]),
      ),
      marca: document.getElementById("marca").value.trim(),
      modelo: document.getElementById("modelo").value.trim(),
      cor: document.getElementById("cor").value.trim(),
      tipo: document.getElementById("tipo").value,
      defeito: document.getElementById("defeito").value.trim(),
      observacao: document.getElementById("observacao").value.trim(),
      possuiAcessorios: document.getElementById("possuiAcessorios").value,
      acessorios: document.getElementById("acessorios").value.trim(),
      situacaoAcessorios: document.getElementById("situacaoAcessorios").value,
      observacaoAcessorios: document
        .getElementById("observacaoAcessorios")
        .value.trim(),
    },
    entrega: {
      servico: document.getElementById("servicoEntrega").value,
      endereco: document.getElementById("enderecoEntrega").value.trim(),
      referencia: document.getElementById("pontoReferencia").value.trim(),
      dataHora: document.getElementById("dataHoraRetirada").value.trim(),
      agendamentoConfirmado: radioValor("confirmacaoAgendamento"),
      dataHoraColetaTecnico: document
        .getElementById("dataHoraColetaTecnico")
        .value.trim(),
      origemNovaData: document.getElementById("origemDataColeta").value,
      clienteConfirmouAgendamento: radioValor("clienteConfirmouAgendamento"),
    },
    triagem: triagemAtual().reduce((a, i) => {
      a[i.id] = radioValor(i.id);
      return a;
    }, {}),
    preOrcamento: {
      prioridades: coletarPrioridadesChecklist(),
      registrosCancelados: estado.registrosCancelados.map((r) => ({ ...r })),
      escolhasCliente: coletarEscolhasCliente(),
      observacao:
        document.getElementById("preOrcamentoObs")?.value?.trim() || "",
      enviado: estado.preOrcamentoEnviado,
      salvoLocal: Boolean(estado.preOrcamentoSalvoLocal),
      registrosOriginais: (estado.registrosCancelados.length
        ? estado.registrosCancelados
        : estado.registrosOS
      ).map((r) => ({ ...r })),
    },
    termosAceitos: document.getElementById("aceiteTermos").checked,
    workflow: dadosWorkflow(),
    checklist: {
      perfil: estado.perfilChecklist || "movel",
      hw: Object.fromEntries(
        hardwareAtual().map((_, i) => [`hw_${i}`, radioValor(`hw_${i}`)]),
      ),
      out: Object.fromEntries(
        hardwareAtual().map((_, i) => [`out_${i}`, radioValor(`out_${i}`)]),
      ),
    },
    diagnostico: {
      statusReparo: radioValor("statusReparo"),
      defeitos: diag.defeitos,
      naoTestados: diag.naoTestados,
      ok: diag.ok.length,
      solucaoRecomendada: obterSolucaoRecomendada(),
    },
    diagnosticoSaida: {
      defeitos: diagOut.defeitos,
      naoTestados: diagOut.naoTestados,
      ok: diagOut.ok.length,
    },
    comodato: ehPCAtual()
      ? { solicitado: false, disponibilidade: "Não", disponivel: false }
      : {
          solicitado: radioValor("comodato").startsWith("Sim"),
          disponibilidade: radioValor("disponibilidadeComodato"),
          disponivel: radioValor("disponibilidadeComodato") === "Sim",
          marca: document.getElementById("comodatoMarca").value.trim(),
          modelo: document.getElementById("comodatoModelo").value.trim(),
          cor: document.getElementById("comodatoCor").value.trim(),
          observacao: document
            .getElementById("comodatoObservacao")
            .value.trim(),
          recolhido: document.getElementById("chkComodatoRecolhido").checked,
          devolucao: {
            fotosReutilizadas: fotosReutilizadasComodato(),
            estado: radioValor("comodatoEstadoDevolucao"),
            observacao:
              document.getElementById("comodatoObsDevolucao")?.value.trim() ||
              "",
          },
        },
    checkout: {
      solicitacaoPDF: ["Sim", "Não"].includes(radioValor("solicitacaoPDF"))
        ? radioValor("solicitacaoPDF")
        : "",
      formatoComprovantePDF:
        radioValor("solicitacaoPDF") === "Sim"
          ? document.getElementById("formatoComprovantePDF").value
          : "",
      confirmacaoAparelhoTestado: document.getElementById(
        "confirmacaoAparelhoTestado",
      ).value,
      confirmacaoComodatoRecolhido: document.getElementById(
        "confirmacaoComodatoRecolhido",
      ).value,
      situacaoAcessoriosSaida: document.getElementById(
        "situacaoAcessoriosSaida",
      ).value,
      observacaoAcessoriosSaida: document
        .getElementById("observacaoAcessoriosSaida")
        .value.trim(),
      origemAgendamentoEntrega: document.getElementById(
        "origemAgendamentoEntrega",
      ).value,
      respostaAgendamentoEntrega: document.getElementById(
        "respostaAgendamentoEntrega",
      ).value,
      servicosAutomaticos:
        !estado.servicosManuais &&
        document.getElementById("servicosRealizados").value ===
          estado.ultimoServicoAutomatico,
      saidaPorEscolha: [...saidaPorEscolha],
      tipoEntregaFinal: document.getElementById("tipoEntregaFinal").value,
      enderecoEntregaFinal: document
        .getElementById("enderecoEntregaFinal")
        .value.trim(),
      dataHoraAgendamento: document
        .getElementById("dataHoraAgendamento")
        .value.trim(),
      servicosRealizados: document
        .getElementById("servicosRealizados")
        .value.trim(),
      aparelhoTestado: document.getElementById("chkAparelhoTestado").checked,
      pagamentoRecebido: document.getElementById("chkPagamentoRecebido")
        .checked,
      financeiroAprovado: estado.financeiroAprovado,
      laudoSaidaEnviado: estado.laudoSaidaEnviado,
      laudoSaidaSalvoLocal: Boolean(estado.laudoSaidaSalvoLocal),
      resumoFinalEnviado: estado.resumoFinalEnviado,
    },
    registros: estado.registrosOS.map((r) => ({ ...r })),
    pagamento: {
      forma: d.forma,
      parcelas: d.parcelas,
      taxa: d.taxa,
      acrescimo: d.acrescimo,
      total: d.totalFinal,
      precisaTroco: d.precisaTroco,
      valorTroco: d.valorTroco,
    },
    fotos: { checkin: [], checkout: [] },
  };
}

export function comTravaHistorico(acao) {
  // Web Locks coordena abas na mesma origem; o fallback ainda verifica a revisão.
  return repositorioHistorico.comTrava(acao);
}

export function exigirRevisaoOS(numero, anterior, atual) {
  if (JSON.stringify(anterior) !== JSON.stringify(atual))
    throw new Error(
      `A OS ${numero} mudou durante a operação. Reabra-a no histórico antes de tentar novamente.`,
    );
}

export async function salvarOS(status, encerramentoISO = null) {
  if (
    encerramentoISO !== null &&
    (!["Concluído", "Cancelado", "Entregue", "Sem Reparo"].includes(status) ||
      typeof encerramentoISO !== "string" ||
      !Number.isFinite(Date.parse(encerramentoISO)))
  )
    throw new Error("Data de encerramento inválida.");
  if (
    !estado.osSessaoNumero &&
    ordensDaReferencia(
      validarAceiteReferencia(campoWorkflow("referenciaAceite").value),
    ).length
  ) {
    throw new Error(
      "Este check-in já tem uma OS no histórico. Abra o registro existente para continuar sem duplicá-lo.",
    );
  }
  if (estado.conflitoHistorico)
    throw new Error(
      "Esta OS mudou em outra aba. Reabra-a pelo histórico antes de salvar.",
    );
  const sessao = estado.osSessaoNumero,
    dados = coletarDadosOS(),
    anteriorAtual = getHistorico().find((o) => o.numero === sessao);
  dados.atualizadoEm = new Date().toISOString();
  dados.status = status;
  if (encerramentoISO) dados.encerradoEm = encerramentoISO;
  dados.fotos = await capturarFotosOS(anteriorAtual?.fotos);
  const numeroReservado = !sessao
    ? await reservarNumeroNuvem(new Date().getFullYear())
    : null;
  return comTravaHistorico(() => {
    if (sessao !== estado.osSessaoNumero)
      throw new Error("O atendimento aberto mudou durante o salvamento.");
    const h = getHistorico();
    // Outra aba pode ter criado esta referência enquanto as fotos eram lidas.
    if (
      !sessao &&
      ordensDaReferencia(
        validarAceiteReferencia(dados.workflow?.referenciaAceite),
      ).length
    ) {
      throw new Error(
        "Este check-in já tem uma OS no histórico. Abra o registro existente para continuar sem duplicá-lo.",
      );
    }
    exigirRevisaoOS(
      sessao,
      anteriorAtual,
      h.find((o) => o.numero === sessao),
    );
    validarTransicaoOS(dados, status, "formulario");
    if (anteriorAtual?.termosSnapshot)
      dados.termosSnapshot = JSON.parse(
        JSON.stringify(anteriorAtual.termosSnapshot),
      );
    else {
      const texto = obterTermosCompletos();
      if (texto)
        dados.termosSnapshot = {
          versao: "termos-local-1.23.0",
          capturadoEm: dados.atualizadoEm,
          texto,
        };
    }
    congelarEvidenciasOS(dados, anteriorAtual, dados.atualizadoEm);
    if (estado.osSessaoNumero) {
      const idx = h.findIndex((o) => o.numero === estado.osSessaoNumero);
      if (idx >= 0) {
        const anterior = h[idx];
        if (anterior.assinatura)
          dados.assinatura = JSON.parse(JSON.stringify(anterior.assinatura));
        if (anterior.financeiro)
          dados.financeiro = JSON.parse(JSON.stringify(anterior.financeiro));
        if (anterior.idInterno) dados.idInterno = anterior.idInterno;
        dados.numero = estado.osSessaoNumero;
        dados.criadoEm = anterior.criadoEm || dados.atualizadoEm;
        if (anterior.diagnostico?.solucaoCustom)
          dados.diagnostico.solucaoCustom = anterior.diagnostico.solucaoCustom;
        if (
          !dados.diagnostico.solucaoRecomendada &&
          anterior.diagnostico?.solucaoRecomendada
        )
          dados.diagnostico.solucaoRecomendada =
            anterior.diagnostico.solucaoRecomendada;
        if (anterior.observacaoPDF)
          dados.observacaoPDF = anterior.observacaoPDF;
        if (anterior.preOrcamento?.enviado) {
          estado.preOrcamentoEnviado = true;
          dados.preOrcamento = {
            ...anterior.preOrcamento,
            ...dados.preOrcamento,
            escolhasCliente: dados.preOrcamento.escolhasCliente,
            registrosCancelados: dados.preOrcamento.registrosCancelados,
            enviado: true,
            registrosOriginais: (
              anterior.preOrcamento.registrosOriginais ||
              anterior.registros ||
              []
            ).map((r) => ({ ...r })),
          };
        }
        registrarEtapaOperacional(dados, anterior, dados.atualizadoEm);
        preservarEncerramentoOS(dados, anterior);
        registrarVendaFechamento(dados, anterior);
        h[idx] = dados;
        setHistorico(h);
        estado.statusOSAtual = dados.status;
        sincronizarStatusEtapas(estado.statusOSAtual);
        return estado.osSessaoNumero;
      }
    }
    if (estado.osSessaoNumero)
      throw new Error(
        "A OS aberta não está mais no histórico. Reabra o atendimento; nenhuma nova OS foi criada.",
      );
    dados.numero = numeroReservado || gerarNumeroOS(h);
    dados.idInterno = novoIdentificadorOperacional();
    dados.criadoEm = new Date().toISOString();
    registrarEtapaOperacional(dados, undefined, dados.atualizadoEm);
    preservarEncerramentoOS(dados);
    registrarVendaFechamento(dados);
    h.push(dados);
    setHistorico(h);
    estado.osSessaoNumero = dados.numero;
    estado.revisaoOSSessao = assinaturaRevisaoOS(
      getHistorico().find((o) => o.numero === dados.numero),
    );
    estado.statusOSAtual = dados.status;
    sincronizarStatusEtapas(estado.statusOSAtual);
    return dados.numero;
  }).then((numero) => {
    // Modo sombra: a cópia para a nuvem roda em segundo plano e nunca atrasa
    // nem bloqueia o salvamento local. O evento leva a OS exatamente como foi
    // gravada, para a fila reproduzir o mesmo documento.
    const os = getHistorico().find((o) => o.numero === numero) || dados;
    document.dispatchEvent(
      new CustomEvent("f5tec:os-salva", { detail: { numero, os } }),
    );
    return numero;
  });
}

export function renderizarFiltroStatus() {
  const cont = document.getElementById("filtroStatus");
  // Não recriar o select durante a escolha: mantém foco e uso por teclado no mesmo controle.
  if (!cont.options.length) {
    const todos = document.createElement("option");
    todos.value = "Todos";
    todos.textContent = "Todos os status";
    cont.appendChild(todos);
    STATUS_OS.forEach((status) => {
      const op = document.createElement("option");
      op.value = status.key;
      op.textContent = status.label;
      cont.appendChild(op);
    });
    cont.onchange = () => {
      estado.filtroHistoricoAtual = cont.value;
      renderizarHistorico();
    };
  }
  cont.value = estado.filtroHistoricoAtual;
}

export function sincronizarStatusEtapas(status) {
  if (STATUS_OS.some((item) => item.key === status))
    estado.statusOSAtual = status;
  document.querySelectorAll(".status-workflow-value").forEach((element) => {
    element.textContent = rotuloStatusOS(estado.statusOSAtual);
  });
}

export function mostrarConflitoHistorico() {
  const aviso = document.getElementById("avisoConflitoHistorico");
  aviso.textContent =
    "A OS mudou em outra aba ou após este rascunho. Suas alterações não serão gravadas por cima dela. Reabra a OS pelo histórico antes de continuar.";
  aviso.classList.remove("hidden");
}
