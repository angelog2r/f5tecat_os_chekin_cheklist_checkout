import {
  conectarComprovantePDF,
  prepararComprovanteSolicitado,
} from "./comprovante-pdf.mjs?v=26";
// eventos-formulario: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  CALENDARIOS,
  mascaraCPF,
  mascaraTelefone,
  saidaPorEscolha,
  sessao,
} from "./contexto.mjs?v=26";
import { mostrarAlerta, radioValor } from "./dialogos.mjs?v=26";
import { salvarFotoRascunho } from "./fotos-interface.mjs?v=26";
import { atualizarCamposComodato } from "./comodato.mjs?v=26";
import { atualizarStatusReparo } from "./status-reparo.mjs?v=26";
import {
  atualizarBloqueioBancada,
  atualizarCamposEntregaFinal,
  atualizarConfirmacaoCliente,
  atualizarRotuloRespostaEntrega,
  copiarEnderecoColeta,
  enviarConfirmacaoAgendamento,
  enviarConfirmacaoColeta,
  isBancadaLiberada,
} from "./agendamento-entrega.mjs?v=26";
import {
  invalidarAprovacaoFinanceira,
  invalidarLaudoSaida,
  voltarEdicaoOrcamento,
} from "./orcamento.mjs?v=26";
import {
  atualizarCamposPagamento,
  atualizarTaxaCartao,
  renderizarPagamento,
  revalidarCamposCliente,
  toggleTroco,
} from "./pagamento.mjs?v=26";
import {
  adicionarRegistroOS,
  adicionarTaxaDiagnostico,
  atualizarTaxaDeslocamento,
  toggleTaxaDeslocamento,
} from "./registros.mjs?v=26";
import {
  atualizarPerfilAtendimento,
  atualizarCampoAcessorios,
  atualizarCamposEntrega,
} from "./checklists.mjs?v=27";
import {
  abrirCalendario,
  abrirCalendarioRetirada,
  atualizarCamposAgendamento,
  atualizarDiaSemanaAgendamento,
  atualizarDiaSemanaColeta,
  atualizarDiaSemanaRetirada,
  editarHorarioCalendario,
  atualizarResumoAgendamento,
  confirmarDataHoraRetirada,
  limparDataHoraRetirada,
  renderizarCalendario,
} from "./calendario.mjs?v=26";
import {
  atualizarAndamentoTecnico,
  atualizarVisibilidadeChecklistFinalizacao,
  irParaPrimeiraPendencia,
} from "./diagnostico.mjs?v=26";
import { atualizarEstadoEnvio } from "./envio-estado.mjs?v=27";
import {
  campoWorkflow,
  registrarAceiteLocal,
  registrarRecebimento,
} from "./workflow.mjs?v=26";
import {
  addPonto,
  alternarModo,
  limparPadrao,
  marcarTodosNaoTestados,
  marcarTodosOK,
} from "./acesso-navegacao.mjs?v=27";
import { getHistorico } from "./historico-repositorio.mjs?v=26";
import {
  atualizarStatusOS,
  carregarMaisHistorico,
  renderizarHistorico,
} from "./historico-interface.mjs?v=26";
import {
  atualizarPrioridadesChecklist,
  atualizarServicosAutomaticos,
} from "./escolhas-servicos.mjs?v=26";
import {
  enviarLaudoSaidaAntecipado,
  enviarTermosCompletosWhatsApp,
  reenviarPreOrcamento,
} from "./envio-mensagens.mjs?v=26";
import { enviarWhatsApp } from "./envio-formulario.mjs?v=26";
import {
  agendarSalvamentoRascunho,
  recuperarOutroRascunho,
} from "./rascunho.mjs?v=26";
import {
  abrirMenuPDF,
  aplicarEdicaoPDF,
  fecharEditorPDF,
} from "./pdf-editor.mjs?v=26";
import { executarAcao, limparHistorico } from "./historico-acoes.mjs?v=26";
import { exportarBackup, importarBackup } from "./backup.mjs?v=26";
import { resetarAtendimento } from "./atendimento.mjs?v=27";

export let formularioOS;

export let btnRetirada;

export let btnColeta;

export let btnAgendamento;

export let mesAnterior;

export let mesSeguinte;

export let horarioRascunho;

export let dialogCalendario;

export let limparData;

export let cancelarData;

export let confirmarData;

export let irPendencia;

export let buscaHist;

export let modeSwitch;

export let possuiAcessorios;

export let servicoEntrega;

export let formaPagamento;

export let parcelasCartao;

export let taxaCartao;

export let chkMesmoEndereco;

export let btnLimparPadrao;

export let senhaInput;

export let cpfInput;

export function conectarEventosFormulario() {
  conectarComprovantePDF();
  formularioOS = document.getElementById("formOS");
  if (formularioOS) {
    const aoEditarFormulario = (event) => {
      if (event.target.id === "tipo") atualizarPerfilAtendimento();
      const destino = event.target.dataset.reutilizarComodato;
      if (destino && event.target.checked) {
        const input = document.getElementById(destino);
        input.value = "";
        input.parentElement
          .querySelector(":scope > .foto-preview:not([id])")
          ?.replaceChildren();
        void salvarFotoRascunho(input);
      }
      if (event.target.type === "file") {
        const escolha = document.getElementById(
          `reutilizar_${event.target.id}`,
        );
        if (escolha) escolha.checked = false;
      }
      if (event.target.id === "aparelhoRecebido") {
        atualizarBloqueioBancada();
        if (
          isBancadaLiberada() &&
          [
            "Pré-Check-in Recebido",
            "Agendamento",
            "Agendamento Pendente",
          ].includes(estado.statusOSAtual)
        )
          atualizarStatusOS("Recebido na Bancada");
      }
      if (event.target.id === "chkTaxaDiagnostico")
        campoWorkflow("decisaoTaxaDiagnostico").value = event.target.checked
          ? "cobrar"
          : "isentar";
      if (event.target.id === "aceiteTermos") {
        campoWorkflow("referenciaAceite").value = "";
        if (event.target.checked) {
          try {
            registrarAceiteLocal();
          } catch (erro) {
            event.target.checked = false;
            mostrarAlerta(erro.message, "Aceite dos termos");
          }
        }
      }
      if (event.target.name === "comodatoEstadoDevolucao") {
        campoWorkflow("resolucaoAvaria").value = "";
        campoWorkflow("motivoResolucaoAvaria").value = "";
      }
      if (
        event.target.id === "comodatoObsDevolucao" &&
        campoWorkflow("resolucaoAvaria").value === "resolvida"
      ) {
        campoWorkflow("resolucaoAvaria").value = "pendente";
        campoWorkflow("motivoResolucaoAvaria").value = "";
      }
      if (event.target.id === "localidadeDeslocamento")
        atualizarTaxaDeslocamento();

      if (
        ["dataHoraColetaTecnico", "origemDataColeta"].includes(event.target.id)
      ) {
        document.querySelector(
          'input[name="clienteConfirmouAgendamento"][value="Aguardando"]',
        ).checked = true;
        atualizarConfirmacaoCliente();
      }
      if (
        ["dataHoraRetirada", "servicoEntrega"].includes(event.target.id) &&
        document.getElementById("servicoEntrega").value === "Sim"
      ) {
        document
          .querySelectorAll(
            'input[name="confirmacaoAgendamento"],input[name="clienteConfirmouAgendamento"]',
          )
          .forEach((e) => (e.checked = false));
        atualizarCamposAgendamento();
      }
      if (
        [
          "dataHoraAgendamento",
          "origemAgendamentoEntrega",
          "tipoEntregaFinal",
        ].includes(event.target.id)
      )
        document.getElementById("respostaAgendamentoEntrega").value =
          "Aguardando";
      if (
        [
          "dataHoraAgendamento",
          "origemAgendamentoEntrega",
          "tipoEntregaFinal",
          "respostaAgendamentoEntrega",
        ].includes(event.target.id) &&
        document.getElementById("respostaAgendamentoEntrega").value !== "Sim" &&
        estado.statusOSAtual === "Agendamento de Entrega"
      )
        atualizarStatusOS("Check-out Concluído");
      if (event.target.id === "servicosRealizados")
        estado.servicosManuais = true;
      if (event.target.name?.startsWith("hw_")) atualizarPrioridadesChecklist();
      if (event.target.name?.startsWith("out_"))
        saidaPorEscolha.delete(event.target.name);
      if (event.target.closest("#blocoOS, #statusReparoField")) {
        invalidarAprovacaoFinanceira();
        if (estado.statusOSAtual === "Orçamento Final Enviado")
          atualizarStatusOS("Em Orçamento");
      }
      if (
        estado.laudoSaidaEnviado &&
        event.target.closest(
          "#fotosSaida, #areaChecklistSaida, #campoServicosRealizados",
        )
      ) {
        invalidarLaudoSaida();
      }
      atualizarRotuloRespostaEntrega();
      atualizarAndamentoTecnico();
      clearTimeout(estado.debounceEnvioId);
      if (event.type === "change") atualizarEstadoEnvio();
      else estado.debounceEnvioId = setTimeout(atualizarEstadoEnvio, 150);
      agendarSalvamentoRascunho();
    };
    formularioOS.addEventListener("input", aoEditarFormulario);
    formularioOS.addEventListener("change", aoEditarFormulario);
    formularioOS.addEventListener("submit", enviarWhatsApp);
  }
  ["dataHoraRetirada", "dataHoraColetaTecnico", "dataHoraAgendamento"].forEach(
    (id) => {
      const campo = document.getElementById(id);
      if (!campo) return;
      const atualizar = () => {
        if (id === "dataHoraRetirada") {
          atualizarDiaSemanaRetirada();
          atualizarResumoAgendamento();
        } else if (id === "dataHoraColetaTecnico") {
          atualizarDiaSemanaColeta();
          atualizarConfirmacaoCliente();
        } else if (id === "dataHoraAgendamento") {
          atualizarDiaSemanaAgendamento();
          atualizarVisibilidadeChecklistFinalizacao();
        }
      };
      campo.addEventListener("input", atualizar);
      campo.addEventListener("change", atualizar);
    },
  );
  btnRetirada = document.getElementById("abrirCalendarioRetirada");
  if (btnRetirada)
    btnRetirada.addEventListener("click", abrirCalendarioRetirada);
  btnColeta = document.getElementById("abrirCalendarioColetaTecnico");
  if (btnColeta)
    btnColeta.addEventListener("click", () => abrirCalendario("coleta"));
  btnAgendamento = document.getElementById("abrirCalendarioAgendamento");
  if (btnAgendamento)
    btnAgendamento.addEventListener("click", () =>
      abrirCalendario("agendamento"),
    );
  mesAnterior = document.getElementById("mesAnteriorRetirada");
  if (mesAnterior)
    mesAnterior.addEventListener("click", () => {
      estado.mesExibidoCalendario = new Date(
        estado.mesExibidoCalendario.getFullYear(),
        estado.mesExibidoCalendario.getMonth() - 1,
        1,
      );
      renderizarCalendario();
    });
  mesSeguinte = document.getElementById("mesSeguinteRetirada");
  if (mesSeguinte)
    mesSeguinte.addEventListener("click", () => {
      estado.mesExibidoCalendario = new Date(
        estado.mesExibidoCalendario.getFullYear(),
        estado.mesExibidoCalendario.getMonth() + 1,
        1,
      );
      renderizarCalendario();
    });
  horarioRascunho = document.getElementById("horarioRetiradaRascunho");
  if (horarioRascunho) {
    horarioRascunho.addEventListener("input", () => editarHorarioCalendario());
    horarioRascunho.addEventListener("blur", () =>
      editarHorarioCalendario(true),
    );
  }
  dialogCalendario = document.getElementById("dialogoDataHoraRetirada");
  if (dialogCalendario)
    dialogCalendario.addEventListener("close", () => {
      Object.values(CALENDARIOS).forEach((c) =>
        document
          .getElementById(c.botao)
          ?.setAttribute("aria-expanded", "false"),
      );
      if (
        estado.ultimoFocoAntesCalendario?.focus &&
        document.contains(estado.ultimoFocoAntesCalendario)
      ) {
        try {
          estado.ultimoFocoAntesCalendario.focus();
        } catch {
          /* Foco anterior pode ter sido removido; não interromper o fechamento. */
        }
      }
      estado.ultimoFocoAntesCalendario = null;
    });
  limparData = document.getElementById("limparDataHoraRetirada");
  if (limparData) limparData.addEventListener("click", limparDataHoraRetirada);
  cancelarData = document.getElementById("cancelarDataHoraRetirada");
  if (cancelarData)
    cancelarData.addEventListener("click", () => {
      document.getElementById("dialogoDataHoraRetirada").close();
    });
  confirmarData = document.getElementById("confirmarDataHoraRetirada");
  if (confirmarData)
    confirmarData.addEventListener("click", confirmarDataHoraRetirada);
  irPendencia = document.getElementById("irParaPendencia");
  if (irPendencia)
    irPendencia.addEventListener("click", irParaPrimeiraPendencia);
  document
    .getElementById("btnUsarServicosAutorizados")
    .addEventListener("click", () => {
      atualizarServicosAutomaticos(true);
      atualizarEstadoEnvio();
      agendarSalvamentoRascunho();
    });
  document
    .getElementById("btnPDFEncerramento")
    .addEventListener("click", () => {
      const numero = document.getElementById("resumoEncerramentoPDF").dataset
        .numero;
      const os = getHistorico().find(
        (o) =>
          o.numero === numero &&
          ["Concluído", "Cancelado", "Entregue"].includes(o.status),
      );
      if (!os) return;
      if (
        os.checkout?.solicitacaoPDF === "Sim" &&
        ["a4", "58mm"].includes(os.checkout.formatoComprovantePDF)
      )
        void prepararComprovanteSolicitado(numero);
      else abrirMenuPDF(numero);
    });
  buscaHist = document.getElementById("buscaHistorico");
  if (buscaHist)
    buscaHist.addEventListener("input", () => {
      clearTimeout(estado.debounceBuscaId);
      estado.debounceBuscaId = setTimeout(renderizarHistorico, 150);
    });
  modeSwitch = document.querySelector(".mode-switch");
  if (modeSwitch)
    modeSwitch.addEventListener("keydown", (e) => {
      if (
        ![
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          "Home",
          "End",
        ].includes(e.key)
      )
        return;
      const botoes = Array.from(document.querySelectorAll(".mode-btn")).filter(
          (b) => !b.disabled && !b.hidden,
        ),
        atual = botoes.indexOf(document.activeElement);
      if (atual < 0) return;
      e.preventDefault();
      let proximo;
      if (e.key === "ArrowRight") proximo = (atual + 1) % botoes.length;
      else if (e.key === "ArrowLeft")
        proximo = (atual - 1 + botoes.length) % botoes.length;
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const grade = document.querySelector(".abas-principais");
        const colunas =
          getComputedStyle(grade).gridTemplateColumns.split(" ").length;
        const passo = e.key === "ArrowDown" ? colunas : -colunas;
        proximo = (atual + passo + botoes.length) % botoes.length;
      } else if (e.key === "Home") proximo = 0;
      else proximo = botoes.length - 1;
      botoes.forEach((b) => {
        b.tabIndex = -1;
      });
      botoes[proximo].tabIndex = 0;
      botoes[proximo].focus();
    });
  possuiAcessorios = document.getElementById("possuiAcessorios");
  if (possuiAcessorios)
    possuiAcessorios.addEventListener("change", atualizarCampoAcessorios);
  servicoEntrega = document.getElementById("servicoEntrega");
  if (servicoEntrega)
    servicoEntrega.addEventListener("change", atualizarCamposEntrega);
  formaPagamento = document.getElementById("formaPagamento");
  if (formaPagamento)
    formaPagamento.addEventListener("change", () => {
      if (formaPagamento.value === "Cartão de Crédito") atualizarTaxaCartao();
      atualizarCamposPagamento();
    });
  parcelasCartao = document.getElementById("parcelasCartao");
  if (parcelasCartao)
    parcelasCartao.addEventListener("change", () => {
      atualizarTaxaCartao();
      renderizarPagamento();
    });
  taxaCartao = document.getElementById("taxaCartao");
  if (taxaCartao) taxaCartao.addEventListener("input", renderizarPagamento);
  chkMesmoEndereco = document.getElementById("chkMesmoEndereco");
  if (chkMesmoEndereco)
    chkMesmoEndereco.addEventListener("change", () => {
      copiarEnderecoColeta();
      atualizarVisibilidadeChecklistFinalizacao();
    });
  // Menu da assistência em dois toques: o primeiro clique/toque (ou
  // Enter/Espaço) só mostra a descrição do item, sem abrir a aba; o segundo
  // no mesmo item abre; clicar em outro troca a descrição. Clique sintético
  // sem ponteiro/teclado (dispatch de testes e da própria aplicação) abre
  // direto, como sempre foi. A descrição fica visível na grade, anunciada
  // por aria-live e ligada ao botão descrito por aria-describedby.
  const DESCRICOES_MENU = {
    cliente:
      "Atendimento do cliente: dados, triagem, fotos e aceite dos termos.",
    tecnico: "Vistoria e diagnóstico do aparelho recebido.",
    os: "Itens, valores e aprovação do orçamento com o cliente.",
    checkout: "Reparo, checklist de saída e entrega ao cliente.",
    historico: "Ordens salvas e acompanhamento dos atendimentos.",
    financeiro: "Quitação, repasse e caixa do atendimento.",
    catalogo: "Serviços e peças com preços padrão para o orçamento.",
    inicio: "Resumo do dia: totais, OS paradas, atrasadas e últimas OS.",
    quadro: "Ordens por etapa em colunas, para acompanhar a bancada.",
    lista: "Ordens em lista plana, com busca e filtros.",
    calendario: "Agenda de coletas, entregas e compromissos.",
    cadastros: "Clientes e aparelhos cadastrados localmente.",
    interna: "Ordem interna da assistência, sem passar pelo cliente.",
    lembretes: "Lembretes e avisos internos da equipe.",
    contratos: "Contratos e comodatos registrados.",
    estoque: "Peças, produtos e movimentações de estoque.",
    importacao: "Importar clientes por CSV ou planilha, com prévia.",
    assinatura: "Desenho de assinatura no documento final da OS.",
    backup: "Exportar e restaurar a cópia completa dos dados salvos.",
    recuperacao: "Conferir e integrar dados da base anterior deste navegador.",
    equipe: "Conta da equipe e cache de nuvem.",
    configuracoes: "Tema, empresa em uso e atalhos do sistema.",
    btnNovoAtendimento: "Reinicia os campos e começa um atendimento do zero.",
  };
  const descricaoMenuEl = document.getElementById("menuAssistenciaDescricao");
  let botaoDescritoMenu = null;
  let ponteiroMenu = null;
  let espacoSeguradoMenu = false;
  function limparDescricaoMenu() {
    botaoDescritoMenu?.classList.remove("menu-descrito");
    botaoDescritoMenu?.removeAttribute("aria-describedby");
    botaoDescritoMenu = null;
    if (descricaoMenuEl) {
      descricaoMenuEl.hidden = true;
      descricaoMenuEl.textContent = "";
    }
  }
  function descreverBotaoMenu(btn) {
    const rotulo =
      btn.querySelector(".technical-menu-label")?.textContent.trim() ||
      btn.textContent.trim();
    const descricao =
      DESCRICOES_MENU[btn.getAttribute("data-modo")] ||
      DESCRICOES_MENU[btn.id] ||
      "";
    if (botaoDescritoMenu && botaoDescritoMenu !== btn) {
      botaoDescritoMenu.classList.remove("menu-descrito");
      botaoDescritoMenu.removeAttribute("aria-describedby");
    }
    botaoDescritoMenu = btn;
    btn.classList.add("menu-descrito");
    btn.setAttribute("aria-describedby", "menuAssistenciaDescricao");
    if (descricaoMenuEl) {
      // Faixa no fluxo, logo após a grade: visível sem rolar e sem cobrir
      // itens do menu, rodapé ou versão.
      const acao = btn.id === "btnNovoAtendimento" ? "começar" : "abrir";
      descricaoMenuEl.textContent = `${rotulo}: ${descricao} Clique ou toque de novo para ${acao}.`;
      descricaoMenuEl.hidden = false;
    }
  }
  function registrarDoisToquesMenu(btn, aoAbrir) {
    btn.addEventListener("pointerdown", () => {
      ponteiroMenu = { btn, em: performance.now() };
    });
    btn.addEventListener("click", () => {
      const veioDoPonteiro =
        ponteiroMenu?.btn === btn && performance.now() - ponteiroMenu.em < 1500;
      ponteiroMenu = null;
      if (veioDoPonteiro && botaoDescritoMenu !== btn) {
        descreverBotaoMenu(btn);
        return;
      }
      limparDescricaoMenu();
      aoAbrir();
    });
    btn.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (botaoDescritoMenu === btn) return;
      event.preventDefault();
      descreverBotaoMenu(btn);
      if (event.key === " ") espacoSeguradoMenu = true;
    });
    btn.addEventListener("keyup", (event) => {
      if (event.key !== " " || !espacoSeguradoMenu) return;
      espacoSeguradoMenu = false;
      event.preventDefault();
    });
  }
  document
    .getElementById("voltarMenuAssistencia")
    ?.addEventListener("click", limparDescricaoMenu);
  document.querySelectorAll(".mode-btn[data-modo]").forEach((btn) => {
    registrarDoisToquesMenu(btn, () =>
      alternarModo(btn.getAttribute("data-modo")),
    );
  });
  document
    .getElementById("btnCancelarPDF")
    ?.addEventListener("click", fecharEditorPDF);
  document
    .getElementById("btnSalvarPDF")
    ?.addEventListener("click", () => executarAcao(aplicarEdicaoPDF));
  document
    .querySelectorAll('input[name="confirmacaoAgendamento"]')
    .forEach((el) =>
      el.addEventListener("change", () => {
        if (el.checked && el.value === "Não")
          document.querySelector(
            'input[name="clienteConfirmouAgendamento"][value="Aguardando"]',
          ).checked = true;
        atualizarCamposAgendamento();
      }),
    );
  document
    .querySelectorAll('input[name="clienteConfirmouAgendamento"]')
    .forEach((el) =>
      el.addEventListener("change", atualizarConfirmacaoCliente),
    );
  document
    .querySelectorAll('input[name="disponibilidadeComodato"]')
    .forEach((el) => el.addEventListener("change", atualizarCamposComodato));
  document
    .getElementById("btnEnviarConfirmacaoColeta")
    ?.addEventListener("click", () => executarAcao(enviarConfirmacaoColeta));
  document
    .getElementById("btnMarcarTodosOKHw")
    ?.addEventListener("click", () => marcarTodosOK("hw"));
  document
    .getElementById("btnAparelhoNaoLiga")
    ?.addEventListener("click", () => marcarTodosNaoTestados("hw"));
  document
    .getElementById("btnRegistrarRecebimento")
    ?.addEventListener("click", () =>
      executarAcao(() => registrarRecebimento()),
    );
  document
    .getElementById("btnAdicionarRegistro")
    ?.addEventListener("click", adicionarRegistroOS);
  // Natureza do item só se aplica a Serviço (mão de obra × terceirizado/frete).
  const categoriaRegistro = document.getElementById("categoriaRegistro"),
    naturezaRegistro = document.getElementById("naturezaRegistro");
  const atualizarNaturezaRegistro = () => {
    if (!categoriaRegistro || !naturezaRegistro) return;
    naturezaRegistro
      .closest(".field")
      .classList.toggle("hidden", categoriaRegistro.value !== "Serviço");
  };
  categoriaRegistro?.addEventListener("change", atualizarNaturezaRegistro);
  atualizarNaturezaRegistro();
  document
    .getElementById("chkTaxaDeslocamento")
    ?.addEventListener("change", toggleTaxaDeslocamento);
  document
    .getElementById("inputDistancia")
    ?.addEventListener("input", atualizarTaxaDeslocamento);
  document
    .getElementById("chkTaxaDiagnostico")
    ?.addEventListener("change", (event) => {
      campoWorkflow("decisaoTaxaDiagnostico").value = event.target.checked
        ? "cobrar"
        : "isentar";
      adicionarTaxaDiagnostico();
    });
  document
    .getElementById("precisaTroco")
    ?.addEventListener("change", toggleTroco);
  document
    .getElementById("btnReenviarPreOrcamento")
    ?.addEventListener("click", () => executarAcao(reenviarPreOrcamento));
  document
    .getElementById("btnMarcarTodosOKOut")
    ?.addEventListener("click", () => marcarTodosOK("out"));
  document
    .getElementById("btnEnviarTermosCompletos")
    ?.addEventListener("click", () =>
      executarAcao(enviarTermosCompletosWhatsApp),
    );
  document
    .getElementById("btnEnviarLaudoSaida")
    ?.addEventListener("click", () => executarAcao(enviarLaudoSaidaAntecipado));
  document
    .getElementById("tipoEntregaFinal")
    ?.addEventListener("change", atualizarCamposEntregaFinal);
  document
    .getElementById("btnEnviarConfirmacaoAgendamento")
    ?.addEventListener("click", () =>
      executarAcao(enviarConfirmacaoAgendamento),
    );
  document
    .getElementById("btnCarregarMaisHistorico")
    ?.addEventListener("click", carregarMaisHistorico);
  document
    .getElementById("btnBackupHistorico")
    ?.addEventListener("click", () => executarAcao(exportarBackup));
  document
    .getElementById("btnImportarHistorico")
    ?.addEventListener("click", () =>
      document.getElementById("inputImportar")?.click(),
    );
  document
    .getElementById("inputImportar")
    ?.addEventListener("change", function () {
      importarBackup(this.files[0]);
      this.value = "";
    });
  document
    .getElementById("btnLimparHistorico")
    ?.addEventListener("click", () => executarAcao(limparHistorico));
  document
    .getElementById("btnRecuperarRascunho")
    ?.addEventListener("click", () => executarAcao(recuperarOutroRascunho));
  const iniciarNovoAtendimento = () =>
    executarAcao(async () => {
      if (await resetarAtendimento())
        document.getElementById("btnModoCliente")?.click();
    });
  const btnNovoMenu = document.getElementById("btnNovoAtendimento");
  if (btnNovoMenu) registrarDoisToquesMenu(btnNovoMenu, iniciarNovoAtendimento);
  document.addEventListener("f5tec:novo-atendimento", iniciarNovoAtendimento);
  document.querySelectorAll(".dot-btn").forEach((btn) => {
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      const num = Number(this.getAttribute("data-ponto"));
      if (num) addPonto(num, this);
    });
  });
  btnLimparPadrao = document.getElementById("btnLimparPadrao");
  if (btnLimparPadrao)
    btnLimparPadrao.addEventListener("click", (e) => {
      e.preventDefault();
      limparPadrao();
    });
  senhaInput = document.getElementById("senha");
  if (senhaInput)
    senhaInput.addEventListener("input", () => {
      const esperado = estado.sequenciaPadrao.length
        ? "Padrão: " + estado.sequenciaPadrao.join(" -> ")
        : "";
      if (estado.sequenciaPadrao.length && senhaInput.value !== esperado) {
        estado.sequenciaPadrao = [];
        document.querySelectorAll(".dot-btn").forEach((b) => {
          b.classList.remove("selected");
          b.setAttribute("aria-pressed", "false");
        });
      }
    });
  // Mostrar/ocultar a senha digitada (o padrão desenhado não é texto).
  const mostrarSenha = document.getElementById("mostrarSenha");
  if (mostrarSenha && senhaInput)
    mostrarSenha.addEventListener("click", () => {
      const visivel = senhaInput.type === "text";
      senhaInput.type = visivel ? "password" : "text";
      mostrarSenha.setAttribute("aria-pressed", String(!visivel));
      mostrarSenha.setAttribute(
        "aria-label",
        visivel ? "Mostrar senha" : "Ocultar senha",
      );
      mostrarSenha.textContent = visivel ? "Mostrar" : "Ocultar";
      senhaInput.focus();
    });
  cpfInput = document.getElementById("cpf");
  if (cpfInput) {
    cpfInput.addEventListener("input", () => {
      cpfInput.value = mascaraCPF(cpfInput.value);
      revalidarCamposCliente();
    });
    cpfInput.addEventListener("blur", revalidarCamposCliente);
  }
  ["telefone", "telefoneAdicional"].forEach((id) => {
    const campo = document.getElementById(id);
    if (!campo) return;
    campo.addEventListener("input", () => {
      campo.value = mascaraTelefone(campo.value);
      revalidarCamposCliente();
    });
    campo.addEventListener("blur", revalidarCamposCliente);
  });
  document.querySelectorAll('[name="statusReparo"]').forEach((r) => {
    r.addEventListener("change", () => {
      atualizarStatusReparo();
      if (r.value === "Reprovado" && sessao.obterEstado().modoAtual === "os")
        queueMicrotask(voltarEdicaoOrcamento);
    });
  });
  document
    .querySelectorAll(
      'input[name="clienteConfirmouAgendamento"][value="Propor"]',
    )
    .forEach((el) => {
      el.addEventListener("click", () => {
        if (radioValor("confirmacaoAgendamento") === "Não")
          abrirCalendario("coleta");
      });
    });
}
