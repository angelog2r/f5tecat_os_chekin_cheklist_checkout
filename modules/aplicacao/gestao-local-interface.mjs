import { ABAS_GESTAO } from "../sessao.mjs?v=26";
import { avisoDiaComercial } from "./calendario.mjs?v=26";
import { REGRAS_FERIADO } from "../expediente-local.mjs?v=26";
import {
  gerarRecorrencias,
  periodosPendentes,
  sincronizarConsumos,
  resumoProduto,
  custosOS,
  devolverConsumo,
  adicionarMovimentoManual,
  colecoesRecursos,
} from "../recursos-locais.mjs?v=26";
import { precoCatalogoCentavos } from "../catalogo.mjs?v=26";
import { renderizarHistorico } from "./historico-interface.mjs?v=26";
import { CFG, sessao } from "./contexto.mjs?v=26";
import { estado } from "./estado.mjs?v=26";
import { contextoNuvem } from "../nuvem-ambiente.mjs?v=26";
import {
  getHistorico,
  lerCacheHistorico,
  setHistorico,
  gerarNumeroOS,
} from "./historico-repositorio.mjs?v=26";
import {
  comTravaHistorico,
  exigirRevisaoOS,
} from "./historico-atendimento.mjs?v=26";
import { alterarStatusOS } from "./historico-acoes.mjs?v=26";
import { processarFotoArquivo } from "./fotos-processamento.mjs?v=26";
import { extrairCamposAssistidos } from "../criacao-assistida.mjs?v=26";
import { confirmarAcao } from "./dialogos.mjs?v=26";
import { validarClientes } from "../clientes-importacao.mjs?v=26";
import {
  ETAPAS_QUADRO,
  STATUS_POR_ETAPA_QUADRO,
  operacaoEncerrada,
  resumoOperacional,
} from "../operacao-os.mjs?v=26";
import { saldoClienteOS } from "../financeiro.mjs?v=26";
import {
  lerGestaoLocal,
  gravarGestaoLocal,
  vincularOS,
  adicionarComentario,
  registrarAvaliacao,
  resumoClienteLocal,
  projetarKanban,
  projetarLista,
  FILTROS_GESTAO,
  calendarioMensal,
  mensagemManualLocal,
  TIPOS_AGENDA,
  TIPOS_APARELHO,
} from "../gestao-local.mjs?v=26";

export function prepararGestaoLocal(root) {
  const d = root.document,
    area = d.getElementById("gestaoLocal");
  if (!area) return;
  const conteudo = d.getElementById("gestaoConteudo"),
    aviso = d.getElementById("gestaoAviso");
  let leitura,
    clientesRaw,
    clientes = [],
    ordens = [],
    ocupado = false;
  let aba = "Quadro",
    numero = "",
    clienteAtual = "",
    aparelhoAtual = "",
    produtoAtual = "";
  let geracaoAutomaticaExecutada = false;
  let busca = "",
    filtro = "Todas";
  const hoje = new Date();
  let mes = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}`;
  const moeda = (c) =>
    c === null
      ? "Total acima do limite seguro"
      : (c / 100).toLocaleString("pt-BR", {
          style: "currency",
          currency: "BRL",
        });
  const no = (tag, texto, pai, classe) => {
    const el = d.createElement(tag);
    if (texto != null) el.textContent = texto;
    if (classe) el.className = classe;
    if (pai) pai.append(el);
    return el;
  };
  const permite = () =>
    sessao.obterEstado().abasProtegidasDesbloqueadas && !contextoNuvem;
  function exigirAcesso() {
    if (!permite())
      throw new Error(
        "Desbloqueie a assistência local. Esta fase não opera no cache da nuvem.",
      );
  }
  function botao(pai, texto, acao, identificador) {
    const b = no("button", texto, pai);
    b.type = "button";
    if (identificador) b.id = identificador;
    b.addEventListener("click", () => executar(acao));
    return b;
  }
  async function executar(acao) {
    if (ocupado) return;
    ocupado = true;
    try {
      exigirAcesso();
      await acao();
    } catch (e) {
      aviso.textContent =
        e.message ||
        "Não foi possível salvar. Preserve os dados e tente novamente.";
    } finally {
      ocupado = false;
    }
  }
  function campo(
    pai,
    chave,
    rotulo,
    valor = "",
    tipo = "text",
    obrigatorio = false,
    opcoes = [],
  ) {
    const label = no("label", rotulo, pai),
      el = no(
        tipo === "select"
          ? "select"
          : tipo === "textarea"
            ? "textarea"
            : "input",
        null,
        pai,
      );
    el.id = "gestao_" + chave;
    el.name = chave;
    label.htmlFor = el.id;
    if (tipo === "select")
      for (const op of opcoes) {
        const o = no("option", typeof op === "string" ? op : op.texto, el);
        o.value = typeof op === "string" ? op : op.valor;
      }
    else if (tipo !== "textarea") el.type = tipo;
    if (el.tagName !== "SELECT")
      el.maxLength = tipo === "textarea" ? 4000 : 500;
    el.value = valor;
    el.required = obrigatorio;
    return el;
  }
  function formulario(pai, titulo, acao, id) {
    const f = no("form", null, pai, "gestao-form");
    if (id) f.id = id;
    no("h3", titulo, f);
    f.addEventListener("submit", (e) => {
      e.preventDefault();
      executar(() => acao(Object.fromEntries(new root.FormData(f))));
    });
    return f;
  }
  function enviar(f, texto = "Salvar localmente") {
    const b = no("button", texto, f);
    b.type = "submit";
  }
  const opClientes = () => [
    { valor: "", texto: "Selecione um cliente" },
    ...clientes.map((c) => ({
      valor: c.id,
      texto: c.nome + " · " + (c.telefone || "sem telefone"),
    })),
  ];
  function selecionarOS(pai) {
    const s = campo(pai, "osSelecionada", "OS salva", numero, "select", false, [
      { valor: "", texto: "Selecione uma OS" },
      ...ordens.map((o) => ({
        valor: o.numero,
        texto: `${o.numero} · ${o.cliente?.nome || "Sem nome"} · ${o.status}`,
      })),
    ]);
    s.addEventListener("change", () => {
      numero = s.value;
      render();
    });
    return ordens.find((o) => o.numero === numero);
  }
  function ler() {
    // Não usar getHistorico() com fallback vazio em escrita: corrupção deve bloquear.
    ordens = lerCacheHistorico().parsed;
    leitura = lerGestaoLocal(root.localStorage, CFG.storageKey);
    clientesRaw = root.localStorage.getItem(CFG.storageKey + "_clientes_v1");
    const base =
      clientesRaw === null
        ? { formato: 1, itens: [] }
        : JSON.parse(clientesRaw);
    if (base.formato !== 1)
      throw new Error("Agenda de clientes inválida. Preserve o original.");
    clientes = validarClientes(base.itens);
  }
  async function alterar(transformar) {
    const esperado = leitura.raw;
    await comTravaHistorico(() => {
      exigirAcesso();
      const atual = lerGestaoLocal(root.localStorage, CFG.storageKey);
      if (atual.raw !== esperado)
        throw new Error(
          "A gestão mudou. Atualize a tela antes de salvar; seu formulário foi mantido.",
        );
      let novas = transformar(atual.dados, lerCacheHistorico().parsed);
      const mudouRecursos = colecoesRecursos.some(
        (k) => JSON.stringify(novas[k]) !== JSON.stringify(atual.dados[k]),
      );
      if (mudouRecursos && !root.navigator.locks?.request)
        throw new Error(
          "Contratos e estoque exigem navegador com Web Locks em HTTPS. Nenhum dado foi alterado.",
        );
      novas = sincronizarConsumos(
        novas,
        lerCacheHistorico().parsed,
        new Date().toISOString(),
        () => root.crypto.randomUUID(),
      );
      const baseClientes = root.localStorage.getItem(
        CFG.storageKey + "_clientes_v1",
      );
      const atuais =
        baseClientes === null
          ? []
          : validarClientes(JSON.parse(baseClientes).itens);
      if (
        [...novas.aparelhos, ...novas.vinculos, ...novas.contratos].some(
          (a) => !atuais.some((c) => c.id === a.clienteId),
        )
      )
        throw new Error(
          "Cliente removido em outra aba. Atualize antes de vincular o aparelho ou a OS.",
        );
      gravarGestaoLocal(root.localStorage, CFG.storageKey, novas, esperado);
    });
    aviso.textContent =
      "Alteração salva somente neste navegador. Incluída no backup completo.";
    render();
  }
  async function salvarClientes(transformar) {
    const esperado = clientesRaw;
    await comTravaHistorico(() => {
      exigirAcesso();
      const chave = CFG.storageKey + "_clientes_v1";
      if (root.localStorage.getItem(chave) !== esperado)
        throw new Error(
          "A agenda mudou. Atualize antes de salvar; os dados da OS não foram alterados.",
        );
      const novas = validarClientes(transformar(clientes));
      root.localStorage.setItem(
        chave,
        JSON.stringify({ formato: 1, itens: novas }),
      );
      root.dispatchEvent(new root.Event("f5tec:bases-atualizadas"));
    });
    aviso.textContent = "Cadastro salvo. Nenhuma OS antiga foi reescrita.";
    render();
  }
  function inicio(pai) {
    no(
      "p",
      "Visão inicial da assistência: resumo das ordens de serviço sobre a mesma base do quadro e da lista. Os números refletem os dados locais salvos; nada é recalculado nem duplicado.",
      pai,
    );
    const resumoInicial = projetarKanban(ordens, {});
    const tot = resumoInicial.reduce(
      (acc, c) => ({
        total: acc.total + c.ordens.length,
        paradas: acc.paradas + c.ordens.filter((o) => o.resumo.parada).length,
        atrasadas:
          acc.atrasadas +
          c.ordens.filter((o) => o.resumo.atrasoDias > 0).length,
        semReceber:
          acc.semReceber +
          c.ordens.filter((o) => {
            const s = saldoClienteOS(o.os);
            return s.faltaCentavos !== null && s.faltaCentavos > 0;
          }).length,
        concluidas:
          acc.concluidas +
          c.ordens.filter((o) => operacaoEncerrada(o.os)).length,
      }),
      { total: 0, paradas: 0, atrasadas: 0, semReceber: 0, concluidas: 0 },
    );
    const metrica = (rotulo, valor, onde) => {
      const c = no("div", null, onde || pai, "inicio-metrica");
      no("strong", rotulo, c);
      no("span", String(valor), c);
    };
    const grade = no("div", null, pai, "inicio-metricas");
    for (const [r, v] of [
      ["Total de OS", tot.total],
      ["Paradas", tot.paradas],
      ["Atrasadas", tot.atrasadas],
      ["Sem receber", tot.semReceber],
      ["Concluídas", tot.concluidas],
    ])
      metrica(r, v, grade);
    const atalhos = no("div", null, pai, "inicio-atalhos");
    no("h3", "Acesso rápido", atalhos);
    // A seleção do menu acompanha a tela aberta pelo Acesso rápido.
    function sincronizarSelecaoMenu(modo) {
      d.querySelectorAll(".abas-principais .mode-btn[data-modo]").forEach(
        (b) => {
          const ativo = b.getAttribute("data-modo") === modo;
          b.classList.toggle("active", ativo);
          b.setAttribute("aria-selected", String(ativo));
          b.tabIndex = ativo ? 0 : -1;
        },
      );
    }
    botao(atalhos, "Ir para o Quadro", () => {
      aba = "Quadro";
      sincronizarSelecaoMenu("quadro");
      render();
    });
    botao(atalhos, "Ir para a Lista", () => {
      aba = "Lista";
      sincronizarSelecaoMenu("lista");
      render();
    });
    botao(atalhos, "Criar nova OS", async () => {
      await criarOSInterno();
    });
    botao(atalhos, "Criar OS assistida", () => abrirCriacaoAssistida());
    const recentes = projetarLista(ordens, { apenas: "Todas" }).slice(0, 5);
    if (recentes.length) {
      no("h3", "Últimas OS", atalhos);
      for (const { os } of recentes) {
        const linha = no("div", null, atalhos, "inicio-os");
        no("strong", os.numero, linha);
        no("span", `${os.cliente?.nome || "Sem nome"} · ${os.status}`, linha);
        botao(linha, "Abrir", () => {
          numero = os.numero;
          d.querySelector('.mode-btn[data-modo="interna"]').click();
        });
      }
    }
  }
  function lista(pai) {
    no(
      "p",
      "Lista plana das ordens de serviço. Mesma base e mesmos filtros do quadro; a seleção de etapa para mover OS permanece disponível.",
      pai,
    );
    const b = campo(
      pai,
      "busca",
      "Buscar OS, cliente ou aparelho",
      busca,
      "search",
    );
    const f = campo(
      pai,
      "filtro",
      "Situação",
      filtro,
      "select",
      false,
      FILTROS_GESTAO,
    );
    const cont = no("div", null, pai, "gestao-lista");
    cont.setAttribute("role", "region");
    cont.setAttribute("aria-label", "Lista de ordens de serviço");
    function listar() {
      cont.replaceChildren();
      const itens = projetarLista(ordens, { busca, apenas: filtro });
      if (!itens.length) {
        no("p", "Nenhuma OS nesta situação.", cont);
        return;
      }
      for (const { os, resumo: r } of itens) {
        const linha = no("article", null, cont, "gestao-os");
        no("h4", `${os.numero} · ${os.cliente?.nome || "Sem nome"}`, linha);
        no(
          "p",
          `${os.aparelho?.marca || ""} ${os.aparelho?.modelo || ""} · ${os.status}`,
          linha,
        );
        if (r.parada)
          no("p", `Parada há ${r.diasParada} dias: ${r.parada.motivo}`, linha);
        if (r.atrasoDias)
          no("p", `Prazo atrasado há ${r.atrasoDias} dias`, linha);
        const sel = campo(
          linha,
          "mover_" + os.numero,
          "Mover para etapa",
          "",
          "select",
          false,
          [
            { valor: "", texto: "Escolha a etapa" },
            ...ETAPAS_QUADRO.filter((e) => STATUS_POR_ETAPA_QUADRO[e]),
          ],
        );
        botao(linha, "Mover OS", async () => {
          const destino = STATUS_POR_ETAPA_QUADRO[sel.value];
          if (!destino) throw new Error("Escolha a etapa de destino.");
          if (
            !(await confirmarAcao(
              `Mover a OS ${os.numero} para ${sel.value}? As validações do fluxo serão aplicadas.`,
              "Mover na lista",
              "Mover",
              "Cancelar",
            ))
          )
            return;
          await comTravaHistorico(() => {
            exigirAcesso();
            exigirRevisaoOS(
              os.numero,
              os,
              getHistorico().find((o) => o.numero === os.numero),
            );
            alterarStatusOS(os.numero, destino);
          });
          aviso.textContent =
            "Etapa atualizada, sem alterar aprovação, pagamento ou fotos.";
          render();
        });
        botao(linha, "Detalhes internos", () => {
          numero = os.numero;
          d.querySelector('.mode-btn[data-modo="interna"]').click();
        });
      }
    }
    b.addEventListener("input", () => {
      busca = b.value;
      listar();
    });
    f.addEventListener("change", () => {
      filtro = f.value;
      listar();
    });
    listar();
  }
  // Forma única da OS nova (manual ou assistida): nasce válida para o
  // validador do histórico, para criar/salvar nunca falhar por campos.
  function montarNovaOS(numeroNovo, extras = {}) {
    return {
      numero: numeroNovo,
      status: "Pré-Check-in Recebido",
      criadoEm: new Date().toISOString(),
      atualizadoEm: new Date().toISOString(),
      cliente: {
        nome: "",
        cpf: "",
        telefone: "",
        telefoneAdicional: "",
        ...(extras.cliente || {}),
      },
      aparelho: {
        marca: "",
        modelo: "",
        cor: "",
        tipo: "",
        defeito: "",
        observacao: "",
        possuiAcessorios: "",
        acessorios: "",
        situacaoAcessorios: "",
        observacaoAcessorios: "",
        ...(extras.aparelho || {}),
      },
      entrega: {
        servico: "",
        endereco: "",
        referencia: "",
        dataHora: "",
        agendamentoConfirmado: "",
        dataHoraColetaTecnico: "",
        origemNovaData: "",
        clienteConfirmouAgendamento: "",
      },
      triagem: {},
      preOrcamento: {
        prioridades: [],
        observacao: "",
        enviado: false,
        salvoLocal: false,
      },
      termosAceitos: false,
      workflow: {},
      checklist: { perfil: "movel", hw: {}, out: {} },
      pagamento: {
        forma: "",
        valorTroco: "",
        parcelas: 1,
        taxa: 0,
        acrescimo: 0,
        total: 0,
        precisaTroco: false,
      },
      diagnostico: {
        statusReparo: "",
        solucaoRecomendada: "",
        solucaoCustom: "",
        defeitos: [],
        naoTestados: [],
        ok: 0,
      },
      diagnosticoSaida: { defeitos: [], naoTestados: [], ok: 0 },
      comodato: {
        disponibilidade: "",
        marca: "",
        modelo: "",
        cor: "",
        observacao: "",
        solicitado: false,
        disponivel: false,
        recolhido: false,
      },
      checkout: {
        formatoComprovantePDF: "",
        solicitacaoPDF: "",
        confirmacaoAparelhoTestado: false,
        confirmacaoComodatoRecolhido: false,
        tipoEntregaFinal: "",
        enderecoEntregaFinal: "",
        dataHoraAgendamento: "",
        servicosRealizados: "",
        preferenciaPDF: "",
        situacaoAcessoriosSaida: "",
        observacaoAcessoriosSaida: "",
        origemAgendamentoEntrega: "",
        respostaAgendamentoEntrega: "",
        aparelhoTestado: false,
        pagamentoRecebido: false,
        financeiroAprovado: false,
        laudoSaidaSalvoLocal: false,
        laudoSaidaEnviado: false,
        resumoFinalEnviado: false,
        saidaPorEscolha: [],
        servicosAutomaticos: false,
      },
      fotos: extras.fotos || {},
    };
  }
  async function criarOSInterno() {
    const numeroNovo = await gerarNumeroOS(getHistorico());
    const novo = montarNovaOS(numeroNovo);
    await comTravaHistorico(() => {
      setHistorico([...getHistorico(), novo]);
    });
    renderizarHistorico();
    aviso.textContent = `OS ${numeroNovo} criada. Abra a OS para preencher os dados do atendimento.`;
    render();
  }
  // Criação assistida: texto, voz (quando o navegador oferece) e foto
  // preenchem campos revisáveis; salvar só acontece no clique explícito,
  // depois da revisão. Sem serviço pago e sem envio a terceiros: o texto
  // fica no aparelho e a foto é reduzida localmente pelo pipeline atual.
  let dialogoAssistida = null;
  let fotoAssistida = "";
  function ouvirAssistida(textarea, avisoEl) {
    const Reconhecimento =
      root.SpeechRecognition || root.webkitSpeechRecognition;
    if (!Reconhecimento) {
      avisoEl.textContent =
        "Voz não disponível neste navegador: digite a descrição ou use a foto. Os campos manuais continuam completos.";
      return;
    }
    avisoEl.textContent =
      "O navegador vai pedir permissão de microfone e pode processar a voz pelo serviço dele. Nada é salvo sem você revisar os campos.";
    const rec = new Reconhecimento();
    rec.lang = "pt-BR";
    rec.interimResults = false;
    rec.onresult = (evento) => {
      const trecho = evento.results?.[0]?.[0]?.transcript || "";
      if (trecho) textarea.value = `${textarea.value} ${trecho}`.trim();
      avisoEl.textContent =
        "Texto ditado recebido. Extraia os campos e revise antes de salvar.";
    };
    rec.onerror = () =>
      (avisoEl.textContent =
        "Não deu para ouvir desta vez. Digite a descrição ou tente de novo.");
    rec.start();
  }
  function abrirCriacaoAssistida() {
    if (!dialogoAssistida) {
      dialogoAssistida = d.createElement("dialog");
      dialogoAssistida.className = "assistida-dialog";
      dialogoAssistida.setAttribute("aria-labelledby", "assistidaTitulo");
      const titulo = no("h2", "Criar OS assistida", dialogoAssistida);
      titulo.id = "assistidaTitulo";
      no(
        "p",
        "Descreva o atendimento por texto, voz ou foto. Os campos são extraídos para revisão: nada é salvo sem você conferir.",
        dialogoAssistida,
      );
      const campo = (rotulo, id, etiqueta = "input") => {
        const label = no("label", rotulo, dialogoAssistida);
        label.htmlFor = id;
        const el = d.createElement(etiqueta);
        el.id = id;
        if (etiqueta === "textarea") el.rows = 3;
        dialogoAssistida.append(el);
        return el;
      };
      const texto = campo(
        "Descrição do atendimento (texto ou ditado)",
        "assistidaTexto",
        "textarea",
      );
      texto.rows = 4;
      const avisoEl = no("p", "", dialogoAssistida, "assistida-aviso");
      avisoEl.setAttribute("role", "status");
      const acoes = no("div", null, dialogoAssistida, "assistida-acoes");
      const botaoDialogo = (pai, rotulo, acao) => {
        const b = no("button", rotulo, pai);
        b.type = "button";
        b.addEventListener("click", acao);
        return b;
      };
      botaoDialogo(acoes, "Falar descrição", () =>
        ouvirAssistida(texto, avisoEl),
      );
      const rotuloFoto = no("label", "Foto do aparelho", acoes);
      rotuloFoto.htmlFor = "assistidaFoto";
      const foto = d.createElement("input");
      foto.type = "file";
      foto.id = "assistidaFoto";
      foto.accept = "image/*";
      dialogoAssistida.append(foto);
      const previa = d.createElement("img");
      previa.className = "assistida-foto-preview";
      previa.alt = "Pré-visualização da foto anexada";
      previa.hidden = true;
      dialogoAssistida.append(previa);
      foto.addEventListener("change", async () => {
        const arquivo = foto.files?.[0];
        if (!arquivo) return;
        try {
          fotoAssistida = await processarFotoArquivo(
            arquivo,
            "foto do aparelho",
          );
          previa.src = fotoAssistida;
          previa.hidden = false;
          avisoEl.textContent =
            "Foto anexada. Confira os campos antes de salvar.";
        } catch (erro) {
          avisoEl.textContent = erro.message;
        }
      });
      const nome = campo("Nome", "assistidaNome");
      const telefone = campo("Telefone", "assistidaTelefone");
      const marca = campo("Marca", "assistidaMarca");
      const modelo = campo("Modelo", "assistidaModelo");
      const defeito = campo("Defeito", "assistidaDefeito");
      const observacao = campo("Observação", "assistidaObservacao", "textarea");
      const botoes = no("div", null, dialogoAssistida, "assistida-acoes");
      botaoDialogo(botoes, "Extrair campos do texto", () => {
        const c = extrairCamposAssistidos(texto.value);
        nome.value = c.nome;
        telefone.value = c.telefone;
        marca.value = c.marca;
        modelo.value = c.modelo;
        defeito.value = c.defeito;
        observacao.value = c.observacao;
        avisoEl.textContent =
          "Campos extraídos. Revise e edite antes de salvar.";
      });
      botaoDialogo(botoes, "Salvar OS", async () => {
        try {
          const numeroNovo = await gerarNumeroOS(getHistorico());
          const novo = montarNovaOS(numeroNovo, {
            cliente: {
              nome: nome.value.trim(),
              telefone: telefone.value.trim(),
            },
            aparelho: {
              marca: marca.value.trim(),
              modelo: modelo.value.trim(),
              defeito: defeito.value.trim(),
              observacao: observacao.value.trim(),
            },
            ...(fotoAssistida ? { fotos: { checkin: [fotoAssistida] } } : {}),
          });
          await comTravaHistorico(() =>
            setHistorico([...getHistorico(), novo]),
          );
          dialogoAssistida.close();
          aviso.textContent = `OS ${numeroNovo} criada pela criação assistida. Revise os campos na ficha da OS.`;
          render();
        } catch (erro) {
          avisoEl.textContent = erro.message || "Não foi possível salvar a OS.";
        }
      });
      botaoDialogo(botoes, "Cancelar", () => dialogoAssistida.close());
      d.body.append(dialogoAssistida);
    }
    fotoAssistida = "";
    const previaEl = dialogoAssistida.querySelector(
      "img.assistida-foto-preview",
    );
    if (previaEl) {
      previaEl.hidden = true;
      previaEl.removeAttribute("src");
    }
    const fotoEl = dialogoAssistida.querySelector("#assistidaFoto");
    if (fotoEl) fotoEl.value = "";
    if (!dialogoAssistida.open) dialogoAssistida.showModal();
  }
  function quadro(pai) {
    no(
      "p",
      "Valores orçados/registrados, não recebimentos. Parada é paralela à etapa; os bloqueios de aprovação e encerramento continuam válidos. Mover não cria aceite nem quitação.",
      pai,
    );
    const b = campo(
      pai,
      "busca",
      "Buscar OS, cliente ou aparelho",
      busca,
      "search",
    );
    const f = campo(
      pai,
      "filtro",
      "Situação",
      filtro,
      "select",
      false,
      FILTROS_GESTAO,
    );
    const colunas = no("div", null, pai, "gestao-kanban");
    colunas.setAttribute("role", "region");
    colunas.setAttribute(
      "aria-label",
      "Etapas do quadro de OS, uma abaixo da outra",
    );
    function listar() {
      colunas.replaceChildren();
      for (const c of projetarKanban(ordens, { busca, apenas: filtro })) {
        const sec = no("section", null, colunas, "gestao-coluna");
        sec.setAttribute("role", "group");
        sec.setAttribute("aria-label", `Coluna ${c.etapa}`);
        sec.addEventListener("dragover", (e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "move";
          sec.classList.add("gestao-coluna-alvo");
        });
        sec.addEventListener("dragleave", () => {
          sec.classList.remove("gestao-coluna-alvo");
        });
        sec.addEventListener("drop", async (e) => {
          e.preventDefault();
          sec.classList.remove("gestao-coluna-alvo");
          const numeroArrastado = e.dataTransfer.getData("text/plain");
          if (!numeroArrastado) return;
          const destinoEtapa = c.etapa;
          const destino = STATUS_POR_ETAPA_QUADRO[destinoEtapa];
          if (!destino) {
            aviso.textContent = `A coluna ${destinoEtapa} é automática ou para status desconhecidos: solte em uma etapa do fluxo para mover a OS.`;
            return;
          }
          const osArrastada = ordens.find((o) => o.numero === numeroArrastado);
          if (!osArrastada) return;
          if (
            !(await confirmarAcao(
              `Mover a OS ${numeroArrastado} para ${destinoEtapa}? As validações do fluxo serão aplicadas.`,
              "Mover no quadro",
              "Mover",
              "Cancelar",
            ))
          )
            return;
          await comTravaHistorico(() => {
            exigirAcesso();
            exigirRevisaoOS(
              numeroArrastado,
              osArrastada,
              getHistorico().find((o) => o.numero === numeroArrastado),
            );
            alterarStatusOS(numeroArrastado, destino);
          });
          aviso.textContent =
            "Etapa atualizada por arraste, sem alterar aprovação, pagamento ou fotos.";
          render();
        });
        no("h3", `${c.etapa} · ${c.ordens.length}`, sec);
        no(
          "p",
          `${moeda(c.centavos)}${c.semValor ? ` + ${c.semValor} sem valor definido` : ""}`,
          sec,
        );
        for (const { os, resumo: r } of c.ordens) {
          const card = no("article", null, sec, "gestao-os");
          card.setAttribute("draggable", "true");
          card.dataset.numero = os.numero;
          card.addEventListener("dragstart", (e) => {
            e.dataTransfer.setData("text/plain", os.numero);
            e.dataTransfer.effectAllowed = "move";
            card.classList.add("gestao-os-arrastando");
          });
          card.addEventListener("dragend", () => {
            card.classList.remove("gestao-os-arrastando");
          });
          no("h4", `${os.numero} · ${os.cliente?.nome || "Sem nome"}`, card);
          no(
            "p",
            `${os.aparelho?.marca || ""} ${os.aparelho?.modelo || ""} · ${os.status}`,
            card,
          );
          if (r.parada)
            no("p", `Parada há ${r.diasParada} dias: ${r.parada.motivo}`, card);
          if (r.atrasoDias)
            no("p", `Prazo atrasado há ${r.atrasoDias} dias`, card);
          const sel = campo(
            card,
            "mover_" + os.numero,
            "Mover para etapa",
            "",
            "select",
            false,
            [
              { valor: "", texto: "Escolha a etapa" },
              ...ETAPAS_QUADRO.filter((e) => STATUS_POR_ETAPA_QUADRO[e]),
            ],
          );
          botao(card, "Mover OS", async () => {
            const destino = STATUS_POR_ETAPA_QUADRO[sel.value];
            if (!destino) throw new Error("Escolha a etapa de destino.");
            if (
              !(await confirmarAcao(
                `Mover a OS ${os.numero} para ${sel.value}? As validações do fluxo serão aplicadas.`,
                "Mover no quadro",
                "Mover",
                "Cancelar",
              ))
            )
              return;
            await comTravaHistorico(() => {
              exigirAcesso();
              exigirRevisaoOS(
                os.numero,
                os,
                getHistorico().find((o) => o.numero === os.numero),
              );
              alterarStatusOS(os.numero, destino);
            });
            aviso.textContent =
              "Etapa atualizada, sem alterar aprovação, pagamento ou fotos.";
            render();
          });
          botao(card, "Detalhes internos", () => {
            numero = os.numero;
            d.querySelector('.mode-btn[data-modo="interna"]').click();
          });
        }
      }
    }
    b.addEventListener("input", () => {
      busca = b.value;
      listar();
    });
    f.addEventListener("change", () => {
      filtro = f.value;
      listar();
    });
    listar();
  }
  function calendario(pai) {
    no(
      "p",
      "Agenda da assistência: dia, semana e lista sobre a mesma base de compromissos. Trocar de visão não cria nem duplica compromisso; a origem é a agenda local já salva.",
      pai,
    );
    let visaoCal = "Dia";
    let filtroEquipe = "Todas";
    let diaSelecionado = `${hoje.getFullYear()}-${String(
      hoje.getMonth() + 1,
    ).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
    const v = campo(pai, "visao", "Visão", visaoCal, "select", true, [
      "Dia",
      "Semana",
      "Lista",
    ]);
    const fe = campo(
      pai,
      "equipe",
      "Filtro de equipe",
      filtroEquipe,
      "select",
      false,
      ["Todas", "Equipe A", "Equipe B"],
    );
    v.addEventListener("change", () => {
      visaoCal = v.value;
      render();
    });
    fe.addEventListener("change", () => {
      filtroEquipe = fe.value;
      render();
    });
    const m = campo(pai, "mes", "Mês e ano", mes, "month", true);
    m.addEventListener("change", () => {
      mes = m.value;
      render();
    });
    const eventosFiltrados = () => {
      const eventos = calendarioMensal(leitura.dados, ordens, mes).flatMap(
        (d) => d.eventos,
      );
      if (filtroEquipe === "Todas") return eventos;
      return eventos.filter((e) =>
        (e.observacao || "").toLowerCase().includes(filtroEquipe.toLowerCase()),
      );
    };
    function renderVisao(pai2) {
      const eventos = eventosFiltrados();
      if (visaoCal === "Lista") {
        const cont = no("div", null, pai2, "gestao-lista");
        cont.setAttribute("role", "region");
        cont.setAttribute("aria-label", "Lista de compromissos da agenda");
        if (!eventos.length) {
          no("p", "Nenhum compromisso neste mês.", cont);
          return;
        }
        for (const ev of eventos.sort((a, b) =>
          a.inicio.localeCompare(b.inicio),
        )) {
          const linha = no("article", null, cont, "gestao-os");
          no(
            "h4",
            `${ev.inicio.slice(0, 10)} · ${ev.inicio.slice(11)} · ${ev.tipo}`,
            linha,
          );
          no("p", `OS ${ev.numero} · ${ev.observacao} (${ev.origem})`, linha);
          if (ev.origem === "Agenda da assistência")
            botao(linha, "Excluir agendamento", async () => {
              if (
                await confirmarAcao(
                  "Excluir somente este agendamento adicional? A OS não será alterada.",
                  "Agenda",
                  "Excluir",
                  "Cancelar",
                )
              )
                await alterar((a) => ({
                  ...a,
                  agenda: a.agenda.filter((e) => e.id !== ev.id),
                }));
            });
        }
        return;
      }
      const dias = calendarioMensal(leitura.dados, ordens, mes).flatMap(
        (d) => d.eventos,
      );
      const eventosV =
        filtroEquipe === "Todas"
          ? dias
          : dias.filter((e) =>
              (e.observacao || "")
                .toLowerCase()
                .includes(filtroEquipe.toLowerCase()),
            );
      if (visaoCal === "Dia") {
        const dataSel = no("input", null, pai2);
        dataSel.type = "date";
        dataSel.value = diaSelecionado;
        dataSel.addEventListener("change", () => {
          diaSelecionado = dataSel.value;
          render();
        });
        const diaEventos = eventosV.filter(
          (e) => e.inicio.slice(0, 10) === dataSel.value,
        );
        no("h3", dataSel.value, pai2);
        if (!diaEventos.length) no("p", "Sem compromissos neste dia.", pai2);
        for (const ev of diaEventos) {
          no(
            "p",
            `${ev.inicio.slice(11)} · ${ev.tipo} · OS ${ev.numero} · ${ev.observacao} (${ev.origem})`,
            pai2,
          );
        }
      } else {
        const semanaInicio = new Date(mes + "-01T12:00:00");
        const diaSemana =
          semanaInicio.getDay() === 0 ? 1 : semanaInicio.getDay();
        semanaInicio.setDate(semanaInicio.getDate() - diaSemana + 1);
        const diasSemana = [];
        for (let i = 0; i < 7; i++) {
          const d2 = new Date(semanaInicio);
          d2.setDate(semanaInicio.getDate() + i);
          const iso = d2.toISOString().slice(0, 10);
          diasSemana.push({
            data: iso,
            eventos: eventosV.filter((e) => e.inicio.slice(0, 10) === iso),
          });
        }
        for (const d2 of diasSemana) {
          const sec = no("section", null, pai2, "gestao-dia");
          no("h3", d2.data, sec);
          if (!d2.eventos.length) no("p", "Sem compromissos.", sec);
          for (const ev of d2.eventos)
            no(
              "p",
              `${ev.inicio.slice(11)} · ${ev.tipo} · OS ${ev.numero} · ${ev.observacao}`,
              sec,
            );
        }
      }
    }
    renderVisao(pai);
    // Mini-calendário: navegação rápida entre dias sem criar compromisso.
    const mini = no("div", null, pai, "gestao-mini-calendario");
    mini.setAttribute("role", "group");
    mini.setAttribute("aria-label", "Mini-calendário para seleção de dia");
    const diasMes = calendarioMensal(leitura.dados, ordens, mes);
    for (const nome of ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"])
      no("strong", nome, mini);
    for (let i = 0; i < new Date(mes + "-01T12:00:00").getDay(); i++) {
      const vazio = no("button", null, mini);
      vazio.type = "button";
      vazio.setAttribute("aria-hidden", "true");
      vazio.disabled = true;
    }
    for (const dia of diasMes) {
      const btn = no("button", null, mini);
      btn.type = "button";
      btn.textContent = dia.dia.slice(8);
      if (dia.dia === diaSelecionado) btn.classList.add("ativo");
      if (dia.eventos.length) btn.classList.add("tem-evento");
      btn.addEventListener("click", () => {
        diaSelecionado = dia.dia;
        render();
      });
    }
    const expediente = no("details", null, pai);
    no("summary", "Feriados e fechamentos locais (offline)", expediente);
    no(
      "p",
      "Atendimento mediante agendamento, inclusive domingos e feriados, das 09:00 às 17:00. As datas especiais cadastradas são referências locais, não bloqueiam agendamento. O backup completo preserva esta configuração e as previsões financeiras de repasse não mudam.",
      expediente,
    );
    const fef = formulario(
      expediente,
      "Cadastrar fechamento",
      async (v) => {
        await alterar((a) => ({
          ...a,
          feriados: [
            ...a.feriados,
            {
              id: root.crypto.randomUUID(),
              nome: v.nome.trim(),
              data: v.regra === "data" ? v.data : "",
              regra: v.regra,
              anual: v.anual === "Sim",
            },
          ],
        }));
      },
      "gestaoFeriadoForm",
    );
    campo(fef, "nome", "Nome do feriado/fechamento", "", "text", true);
    campo(
      fef,
      "regra",
      "Regra do fechamento",
      "data",
      "select",
      true,
      REGRAS_FERIADO.map((valor, i) => ({
        valor,
        texto: [
          "Data informada",
          "Carnaval — segunda-feira",
          "Carnaval — terça-feira",
          "Corpus Christi",
        ][i],
      })),
    );
    campo(fef, "data", "Data (para regra Data informada)", "", "date");
    campo(
      fef,
      "anual",
      "Repetir data informada a cada ano (regras móveis são anuais)",
      "Não",
      "select",
      true,
      ["Não", "Sim"],
    );
    enviar(fef, "Salvar fechamento local");
    for (const feriado of leitura.dados.feriados) {
      const linha = no(
        "p",
        `${feriado.nome} · ${feriado.regra === "data" ? feriado.data.split("-").reverse().join("/") + (feriado.anual ? " · anual" : "") : feriado.regra} `,
        expediente,
      );
      botao(linha, "Remover fechamento", async () => {
        if (
          await confirmarAcao(
            "Remover somente esta configuração? Agendamentos antigos não serão alterados.",
            "Expediente",
            "Remover",
            "Cancelar",
          )
        )
          await alterar((a) => ({
            ...a,
            feriados: a.feriados.filter((f) => f.id !== feriado.id),
          }));
      });
    }
    const grade = no("div", null, pai, "gestao-calendario");
    grade.tabIndex = 0;
    grade.setAttribute("role", "region");
    grade.setAttribute("aria-label", "Calendário mensal da assistência");
    const dias = calendarioMensal(leitura.dados, ordens, mes);
    for (const nome of ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"])
      no("strong", nome, grade);
    for (let i = 0; i < new Date(mes + "-01T12:00:00").getDay(); i++) {
      const vazio = no("div", null, grade);
      vazio.setAttribute("aria-hidden", "true");
    }
    for (const dia of dias) {
      const sec = no("section", null, grade, "gestao-dia");
      const dataDia = new Date(dia.dia + "T12:00:00");
      const tituloDia = no(
        "h3",
        dataDia.toLocaleDateString("pt-BR", { day: "2-digit" }),
        sec,
      );
      tituloDia.setAttribute(
        "aria-label",
        dataDia.toLocaleDateString("pt-BR", {
          day: "numeric",
          month: "long",
          year: "numeric",
          weekday: "long",
        }),
      );
      for (const ev of dia.eventos) {
        no(
          "p",
          `${ev.inicio.slice(11)} · ${ev.tipo} · OS ${ev.numero} · ${ev.observacao} (${ev.origem})`,
          sec,
        );
        if (!ordens.some((o) => o.numero === ev.numero))
          no(
            "p",
            "OS não está mais no histórico; agendamento preservado para conferência.",
            sec,
          );
        if (ev.origem === "Agenda da assistência")
          botao(sec, "Excluir agendamento", async () => {
            if (
              await confirmarAcao(
                "Excluir somente este agendamento adicional? A OS não será alterada.",
                "Agenda",
                "Excluir",
                "Cancelar",
              )
            )
              await alterar((a) => ({
                ...a,
                agenda: a.agenda.filter((e) => e.id !== ev.id),
              }));
          });
      }
    }
    const os = selecionarOS(pai);
    const f = formulario(
      pai,
      "Agendar entrega, coleta ou visita",
      async (v) => {
        if (!os) throw new Error("Selecione uma OS salva.");
        const bloqueio = avisoDiaComercial(v.inicio.slice(0, 10));
        if (bloqueio) throw new Error(bloqueio);
        if (v.inicio.slice(11) < "09:00" || v.inicio.slice(11) > "17:00")
          throw new Error("Atendimento apenas das 09:00 às 17:00.");
        await alterar((a, h) => {
          if (!h.some((o) => o.numero === os.numero))
            throw new Error("A OS foi excluída. Atualize a tela.");
          const evento = {
            id: root.crypto.randomUUID(),
            numero: os.numero,
            ...v,
          };
          if (
            a.agenda.some(
              (e) =>
                e.numero === evento.numero &&
                e.inicio === evento.inicio &&
                e.tipo === evento.tipo,
            )
          )
            throw new Error("Este agendamento já existe.");
          return { ...a, agenda: [...a.agenda, evento] };
        });
      },
      "gestaoAgendaForm",
    );
    campo(f, "tipo", "Tipo", "Entrega", "select", true, TIPOS_AGENDA);
    campo(f, "inicio", "Data e horário (24 horas)", "", "datetime-local", true);
    campo(
      f,
      "observacao",
      "Observação de agenda (não informe senhas)",
      "",
      "textarea",
    );
    enviar(f, "Adicionar agendamento");
  }
  function contatos(pai, c) {
    for (const [rotulo, url] of [
      ["Ligar", c.telefone ? `tel:+${telefoneWA(c.telefone)}` : null],
      [
        "WhatsApp",
        c.telefone ? `https://wa.me/${telefoneWA(c.telefone)}` : null,
      ],
      ["E-mail", c.email ? `mailto:${c.email}` : null],
    ]) {
      if (!url) continue;
      const a = no("a", rotulo, pai);
      a.href = url;
      if (rotulo === "WhatsApp") {
        a.target = "_blank";
        a.rel = "noopener noreferrer";
      }
      a.addEventListener("click", (e) => {
        if (!permite()) e.preventDefault();
      });
      no("span", " · ", pai);
    }
  }
  function telefoneWA(t) {
    const n = t.replace(/\D/g, "");
    return n.length <= 11 ? "55" + n : n;
  }
  function cadastros(pai) {
    no(
      "p",
      "Cadastro local, com vínculo explícito à OS. A importação CSV/XLSX com prévia continua na agenda abaixo. Editar cadastros nunca atualiza o retrato do cliente/aparelho já salvo na OS.",
      pai,
    );
    const s = campo(
      pai,
      "clienteAtual",
      "Ficha de cliente",
      clienteAtual,
      "select",
      false,
      [{ valor: "", texto: "Novo cliente" }, ...opClientes().slice(1)],
    );
    s.addEventListener("change", () => {
      clienteAtual = s.value;
      aparelhoAtual = "";
      render();
    });
    const c = clientes.find((c) => c.id === clienteAtual);
    const f = formulario(
      pai,
      c ? "Editar cliente" : "Novo cliente",
      async (v) => {
        const novo = {
          ...v,
          id: c?.id || root.crypto.randomUUID(),
          cpf: v.cpf || "0",
        };
        await salvarClientes((lista) =>
          c
            ? lista.map((item) => (item.id === c.id ? novo : item))
            : [...lista, novo],
        );
      },
      "gestaoClienteForm",
    );
    for (const [k, rotulo, tipo] of [
      ["nome", "Nome", "text"],
      ["cpf", "CPF (opcional)", "text"],
      ["telefone", "Telefone", "tel"],
      ["telefoneAdicional", "Telefone adicional", "tel"],
      ["endereco", "Endereço", "text"],
      ["email", "E-mail", "email"],
    ])
      campo(f, k, rotulo, c?.[k] || "", tipo, k === "nome");
    enviar(f);
    if (!c) return;
    contatos(pai, c);
    botao(pai, "Excluir cadastro de cliente", async () => {
      if (
        !(await confirmarAcao(
          "Excluir o cadastro? Clientes com aparelhos ou vínculos históricos não podem ser excluídos.",
          "Excluir cadastro",
          "Excluir",
          "Cancelar",
        ))
      )
        return;
      await salvarClientes((lista) => {
        const g = lerGestaoLocal(root.localStorage, CFG.storageKey).dados;
        if (
          g.aparelhos.some((a) => a.clienteId === c.id) ||
          g.vinculos.some((v) => v.clienteId === c.id)
        )
          throw new Error(
            "Cliente vinculado a aparelho/OS: preserve o cadastro e seu histórico.",
          );
        return lista.filter((item) => item.id !== c.id);
      });
      clienteAtual = "";
      render();
    });
    const resumo = resumoClienteLocal(leitura.dados, c.id, ordens);
    no("h3", "Histórico vinculado (sem associação automática por nome)", pai);
    no(
      "p",
      `${resumo.historico.length} OS · Pago pelo cliente: ${moeda(resumo.gastoCentavos)} · Saldo consolidado: ${moeda(resumo.saldoCentavos)}${resumo.semTotal ? " · Há OS sem total definido" : ""}`,
      pai,
    );
    for (const os of resumo.historico)
      no(
        "p",
        `${os.numero} · ${os.status} · ${os.aparelho?.modelo || ""}`,
        pai,
      );
    const dispositivos = leitura.dados.aparelhos.filter(
      (a) => a.clienteId === c.id,
    );
    const aSel = campo(
      pai,
      "aparelhoAtual",
      "Aparelho do cliente",
      aparelhoAtual,
      "select",
      false,
      [
        { valor: "", texto: "Novo aparelho" },
        ...dispositivos.map((a) => ({
          valor: a.id,
          texto: `${a.tipo} · ${a.marca} ${a.modelo}`,
        })),
      ],
    );
    aSel.addEventListener("change", () => {
      aparelhoAtual = aSel.value;
      render();
    });
    const aparelho = dispositivos.find((a) => a.id === aparelhoAtual);
    const af = formulario(
      pai,
      aparelho ? "Editar aparelho" : "Novo aparelho",
      async (v) => {
        const novo = {
          ...v,
          id: aparelho?.id || root.crypto.randomUUID(),
          clienteId: c.id,
        };
        await alterar((a) => ({
          ...a,
          aparelhos: aparelho
            ? a.aparelhos.map((item) => (item.id === aparelho.id ? novo : item))
            : [...a.aparelhos, novo],
        }));
      },
      "gestaoAparelhoForm",
    );
    campo(
      af,
      "tipo",
      "Tipo de aparelho",
      aparelho?.tipo || "Smartphone",
      "select",
      true,
      TIPOS_APARELHO,
    );
    for (const [k, rotulo] of [
      ["marca", "Marca"],
      ["modelo", "Modelo"],
      ["cor", "Cor"],
      ["estadoEntrada", "Estado de entrada (sem senha ou IMEI)"],
    ])
      campo(
        af,
        k,
        rotulo,
        aparelho?.[k] || "",
        k === "estadoEntrada" ? "textarea" : "text",
        ["marca", "modelo"].includes(k),
      );
    enviar(af);
    if (aparelho) {
      no("h3", "Histórico deste aparelho", pai);
      const ns = new Set(
        leitura.dados.vinculos
          .filter((v) => v.aparelhoId === aparelho.id)
          .map((v) => v.numero),
      );
      for (const o of ordens.filter((o) => ns.has(o.numero)))
        no("p", `${o.numero} · ${o.status}`, pai);
      botao(pai, "Usar aparelho em novo atendimento", async () => {
        if (estado.osSessaoNumero)
          throw new Error(
            "Inicie um novo atendimento antes de copiar um aparelho.",
          );
        if (
          !(await confirmarAcao(
            "Copiar cliente e aparelho para o formulário novo? Não cria OS, não confirma recebimento e não preenche senhas. O vínculo à OS salva é feito em OS interna.",
            "Reutilizar cadastro",
            "Copiar dados",
            "Cancelar",
          ))
        )
          return;
        const tipoFormulario = d.getElementById("tipo");
        if (![...tipoFormulario.options].some((o) => o.value === aparelho.tipo))
          throw new Error(
            "Tipo não oferecido no formulário. Escolha um tipo compatível.",
          );
        for (const [id, valor] of Object.entries({
          cliente: c.nome,
          cpf: c.cpf,
          telefone: c.telefone,
          telefoneAdicional: c.telefoneAdicional,
          enderecoEntrega: c.endereco,
          tipo: aparelho.tipo,
          marca: aparelho.marca,
          modelo: aparelho.modelo,
          cor: aparelho.cor,
        })) {
          const el = d.getElementById(id);
          if (!el) continue;
          if (
            el.tagName === "SELECT" &&
            ![...el.options].some((o) => o.value === valor)
          )
            throw new Error(
              "Tipo não oferecido no formulário. Escolha um tipo compatível.",
            );
          el.value = valor;
          el.dispatchEvent(new root.Event("input", { bubbles: true }));
          el.dispatchEvent(new root.Event("change", { bubbles: true }));
        }
        aviso.textContent =
          "Cliente/aparelho copiados. Confira o formulário; nenhum dado histórico foi alterado. Senhas não foram copiadas.";
      });
      botao(pai, "Excluir aparelho", async () => {
        if (leitura.dados.vinculos.some((v) => v.aparelhoId === aparelho.id))
          throw new Error(
            "Aparelho com histórico: exclusão bloqueada para preservar os vínculos.",
          );
        if (
          await confirmarAcao(
            "Excluir este aparelho sem histórico?",
            "Aparelho",
            "Excluir",
            "Cancelar",
          )
        ) {
          await alterar((a) => ({
            ...a,
            aparelhos: a.aparelhos.filter((item) => item.id !== aparelho.id),
          }));
          aparelhoAtual = "";
          render();
        }
      });
    }
  }
  function interna(pai) {
    const os = selecionarOS(pai);
    if (!os) return;
    const g = leitura.dados,
      vinculo = g.vinculos.find((v) => v.numero === os.numero);
    // Ficha completa da OS: status, itens, total/saldo, fotos, documentos,
    // prazo, visita, responsável e local. Reutiliza os dados já salvos; não
    // inventa campos nem altera aprovação, pagamento ou fotos.
    const r = resumoOperacional(os);
    no("h3", "Ficha da OS", pai);
    const ficha = no("div", null, pai, "ficha-os");
    const linha = (rotulo, valor) => {
      const p = no("div", null, ficha, "ficha-linha");
      no("span", rotulo, p);
      no("strong", valor, p);
    };
    linha("Status", os.status);
    linha("Etapa", r.etapa);
    linha(
      "Pausa",
      r.parada
        ? `Ativa: ${r.parada.motivo} (${r.diasParada} dia(s))`
        : "Nenhuma",
    );
    linha("Prazo", r.prazo || "Sem prazo");
    if (r.atrasoDias) linha("Atrasada", `${r.atrasoDias} dia(s)`);
    const saldo = saldoClienteOS(os);
    if (saldo.totalCentavos !== null) {
      linha("Total", moeda(saldo.totalCentavos));
      linha("Recebido", moeda(saldo.pagoCentavos));
      linha("Saldo", moeda(saldo.faltaCentavos ?? 0));
    } else {
      linha("Total", "Sem valor identificado");
    }
    const itens = os.itens || [];
    linha("Itens", `${itens.length} linha(s)`);
    for (const it of itens) {
      no(
        "p",
        `${it.categoria} · ${it.descricao} · qtd ${it.quantidade} · ${moeda(it.valor * it.quantidade)}`,
        ficha,
      );
    }
    linha("Fotos", `${(os.fotos || []).length} arquivo(s)`);
    linha(
      "Documentos",
      os.termosSnapshot ? "Termos snapshot presente" : "Sem snapshot de termos",
    );
    const visita =
      os.entrega?.dataHora || os.entrega?.dataHoraColetaTecnico || "";
    linha("Visita/agenda", visita || "Sem agendamento");
    linha("Responsável", os.cliente?.nome || "Sem nome");
    linha("Local", os.entrega?.endereco || "Sem endereço");
    if (vinculo)
      linha(
        "Cadastro vinculado",
        `${clientes.find((c) => c.id === vinculo.clienteId)?.nome || "Cliente não disponível"}`,
      );
    no(
      "p",
      "Comentários internos nunca aparecem para o cliente nem no PDF. A aprovação de orçamento pelo link do cliente é limitada à própria OS.",
      pai,
    );
    if (vinculo)
      no(
        "p",
        `Vínculo preservado: ${clientes.find((c) => c.id === vinculo.clienteId)?.nome || "Cliente não disponível"} · ${g.aparelhos.find((a) => a.id === vinculo.aparelhoId)?.modelo || "Sem aparelho cadastrado"}`,
        pai,
      );
    else {
      const f = formulario(
        pai,
        "Vincular OS ao cadastro (não reescreve a OS)",
        async (v) =>
          alterar((a, h) => {
            if (!clientes.some((c) => c.id === v.clienteId))
              throw new Error("Selecione um cliente cadastrado.");
            return vincularOS(
              a,
              h.find((o) => o.numero === os.numero),
              v.clienteId,
              v.aparelhoId,
            );
          }),
        "gestaoVinculoForm",
      );
      const c = campo(
        f,
        "clienteId",
        "Cliente",
        "",
        "select",
        true,
        opClientes(),
      );
      const ap = campo(
        f,
        "aparelhoId",
        "Aparelho (opcional)",
        "",
        "select",
        false,
        [{ valor: "", texto: "Sem aparelho" }],
      );
      c.addEventListener("change", () => {
        ap.replaceChildren();
        for (const a of [
          { id: "", modelo: "Sem aparelho" },
          ...g.aparelhos.filter((a) => a.clienteId === c.value),
        ]) {
          const o = no("option", a.modelo, ap);
          o.value = a.id;
        }
      });
      enviar(f, "Confirmar vínculo histórico");
    }
    no("h3", "Comentários internos — nunca em WhatsApp ou PDF", pai);
    for (const c of g.comentarios.filter((c) => c.numero === os.numero))
      no("p", `${new Date(c.em).toLocaleString("pt-BR")} · ${c.texto}`, pai);
    const cf = formulario(
      pai,
      "Novo comentário interno",
      async (v) =>
        alterar((a, h) =>
          adicionarComentario(
            a,
            h.find((o) => o.numero === os.numero),
            {
              id: root.crypto.randomUUID(),
              texto: v.texto.trim(),
              em: new Date().toISOString(),
            },
          ),
        ),
      "gestaoComentarioForm",
    );
    no(
      "p",
      "Não informe senhas, padrão de desbloqueio ou IMEI. Registro local, sem sincronização externa.",
      cf,
    );
    campo(cf, "texto", "Comentário interno", "", "textarea", true);
    enviar(cf, "Salvar comentário interno");
    const aval = g.avaliacoes.find((a) => a.numero === os.numero);
    if (aval)
      no("p", `Avaliação registrada: ${aval.nota}/5 · ${aval.comentario}`, pai);
    const af = formulario(
      pai,
      "Avaliação informada pelo cliente após encerramento",
      async (v) =>
        alterar((a, h) =>
          registrarAvaliacao(
            a,
            h.find((o) => o.numero === os.numero),
            {
              nota: Number(v.nota),
              comentario: v.comentario.trim(),
              em: new Date().toISOString(),
            },
          ),
        ),
      "gestaoAvaliacaoForm",
    );
    campo(
      af,
      "nota",
      "Nota de 1 a 5",
      String(aval?.nota || ""),
      "select",
      true,
      [{ valor: "", texto: "Selecione" }, "1", "2", "3", "4", "5"],
    );
    campo(
      af,
      "comentario",
      "Comentário da avaliação",
      aval?.comentario || "",
      "textarea",
    );
    enviar(af, "Registrar avaliação local");
  }
  function lembretes(pai) {
    no(
      "p",
      "Avisos locais. Nada é enviado automaticamente. A mensagem abre somente ao clicar no link e você ainda confirma o envio no WhatsApp. Não gera cobrança bancária nem registra pagamento.",
      pai,
    );
    for (const coluna of projetarKanban(ordens))
      for (const { os, resumo: r } of coluna.ordens) {
        if (r.parada || r.atrasoDias || coluna.etapa === "Pronto")
          no(
            "p",
            `${os.numero} · ${os.cliente?.nome || ""} · ${r.parada ? `Parada: ${r.parada.motivo} (${r.diasParada} dias)` : ""} ${r.atrasoDias ? `Atrasada ${r.atrasoDias} dias` : ""} ${coluna.etapa === "Pronto" ? "Pronta para combinar entrega" : ""}`,
            pai,
            "gestao-os",
          );
      }
    const os = selecionarOS(pai);
    if (!os) return;
    const saida = no("div", null, pai);
    for (const tipo of ["Pronto", "Pagamento"])
      botao(
        pai,
        tipo === "Pronto"
          ? "Preparar aviso de OS pronta"
          : "Preparar lembrete de pagamento",
        () => {
          const texto = mensagemManualLocal(os, tipo);
          saida.replaceChildren();
          const t = campo(
            saida,
            "mensagem",
            "Prévia da mensagem manual",
            texto,
            "textarea",
          );
          t.readOnly = true;
          const tel = telefoneWA(os.cliente?.telefone || "");
          if (!/^\d{12,13}$/.test(tel))
            throw new Error(
              "Telefone da OS inválido para WhatsApp; confira o cadastro da OS.",
            );
          const a = no("a", "Abrir WhatsApp para enviar manualmente", saida);
          a.href = `https://wa.me/${tel}?text=${encodeURIComponent(texto)}`;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.addEventListener("click", (e) => {
            if (!permite()) e.preventDefault();
          });
        },
      );
  }
  const diaAtual = () => {
    const a = new Date();
    return `${a.getFullYear()}-${String(a.getMonth() + 1).padStart(2, "0")}-${String(a.getDate()).padStart(2, "0")}`;
  };
  function quantidadeLocal(v, permiteNegativo = false) {
    if (
      !new RegExp(permiteNegativo ? "^-?[0-9]{1,9}$" : "^[0-9]{1,9}$").test(v)
    )
      throw new Error("Informe uma quantidade inteira, sem separadores.");
    return Number(v);
  }
  async function gerarContratos(automatico = false) {
    exigirAcesso();
    const atual = lerGestaoLocal(root.localStorage, CFG.storageKey);
    if (!periodosPendentes(atual.dados, diaAtual()).length) {
      if (!automatico)
        aviso.textContent =
          "Nenhum período vencido pendente. Nenhuma OS duplicada foi criada.";
      return;
    }
    if (!root.navigator.locks?.request)
      throw new Error(
        "Geração recorrente exige navegador com Web Locks em HTTPS.",
      );
    let criadas = [];
    await comTravaHistorico(() => {
      exigirAcesso();
      const g = lerGestaoLocal(root.localStorage, CFG.storageKey);
      if (!automatico && g.raw !== leitura.raw)
        throw new Error(
          "Contratos mudaram em outra aba. Atualize antes de gerar.",
        );
      const h = lerCacheHistorico().parsed;
      const rawClientes = root.localStorage.getItem(
        CFG.storageKey + "_clientes_v1",
      );
      const listaClientes =
        rawClientes === null
          ? []
          : validarClientes(JSON.parse(rawClientes).itens);
      const plano = gerarRecorrencias(g.dados, h, listaClientes, {
        hoje: diaAtual(),
        em: new Date().toISOString(),
        novoId: () => root.crypto.randomUUID(),
        proximoNumero: (ordens) => gerarNumeroOS(ordens),
      });
      if (!plano.criadas.length) return;
      setHistorico(plano.historico, false, {
        dados: plano.dados,
        esperado: g.raw,
      });
      criadas = plano.criadas;
    });
    if (criadas.length) {
      aviso.textContent = `${automatico ? "Geração local ao abrir" : "Geração manual"}: ${criadas.length} OS criada(s): ${criadas.join(", ")}. Agendamento pendente; recebimento, aceite, aprovação e pagamento NÃO confirmados.`;
      renderizarHistorico();
      if (area.open) render();
    }
  }
  function contratos(pai) {
    no(
      "p",
      "Contratos locais, sem cobrança automática. Ao abrir a aplicação com assistência desbloqueada, gera os períodos vencidos ainda não registrados; se a aplicação estiver fechada não há execução em segundo plano. A OS nasce em Agendamento Pendente, sem aceite, recebimento, aprovação ou pagamento. Confira e continue pelo fluxo normal.",
      pai,
    );
    botao(
      pai,
      "Gerar períodos pendentes agora",
      () => gerarContratos(false),
      "gestaoGerarContratos",
    );
    for (const c of leitura.dados.contratos) {
      const card = no("article", null, pai, "gestao-os");
      no("h3", `${c.titulo} · ${c.ativo ? "Ativo" : "Pausado"}`, card);
      no(
        "p",
        `${clientes.find((a) => a.id === c.clienteId)?.nome || "Cliente ausente"} · ${leitura.dados.aparelhos.find((a) => a.id === c.aparelhoId)?.modelo || "Aparelho ausente"} · A cada ${c.periodicidadeMeses} mês(es), desde ${c.inicio}`,
        card,
      );
      for (const i of c.itens)
        no(
          "p",
          `${i.categoria} · ${i.descricao} · ${i.quantidade} × ${moeda(i.valorCentavos)}`,
          card,
        );
      for (const r of leitura.dados.geracoes.filter(
        (r) => r.contratoId === c.id,
      ))
        no(
          "p",
          `Período ${r.periodo} → OS ${r.numero}${ordens.some((o) => o.numero === r.numero) ? "" : " (excluída do histórico; período não será gerado de novo)"}`,
          card,
        );
      botao(
        card,
        c.ativo ? "Pausar contrato" : "Reativar contrato",
        async () => {
          if (
            await confirmarAcao(
              c.ativo
                ? "Pausar futuras gerações? OS existentes não serão alteradas."
                : "Reativar? Períodos vencidos durante a pausa serão considerados na próxima geração.",
              "Contrato",
              c.ativo ? "Pausar" : "Reativar",
              "Cancelar",
            )
          )
            await alterar((g) => ({
              ...g,
              contratos: g.contratos.map((x) =>
                x.id === c.id ? { ...x, ativo: !x.ativo } : x,
              ),
            }));
        },
      );
    }
    const f = formulario(
      pai,
      "Novo contrato recorrente",
      async (v) => {
        const itens = linhas
          .filter((l) => l.el.isConnected)
          .map((l) => ({
            id: root.crypto.randomUUID(),
            categoria: v["cat_" + l.i],
            descricao: v["desc_" + l.i].trim(),
            quantidade: quantidadeLocal(v["qtd_" + l.i]),
            valorCentavos: precoCatalogoCentavos(v["valor_" + l.i]),
          }));
        const contrato = {
          id: root.crypto.randomUUID(),
          clienteId: v.clienteContrato,
          aparelhoId: v.aparelhoContrato,
          titulo: v.tituloContrato.trim(),
          inicio: v.inicioContrato,
          periodicidadeMeses: Number(v.periodicidade),
          ativo: true,
          itens,
        };
        await alterar((g) => ({ ...g, contratos: [...g.contratos, contrato] }));
      },
      "gestaoContratoForm",
    );
    no(
      "p",
      "Cliente, aparelho, início, periodicidade e itens são o retrato deste contrato. Para mudar o plano, pause-o e cadastre outro; períodos e OS anteriores permanecem imutáveis. Salvar contrato não gera OS imediatamente: use Gerar períodos ou reabra a aplicação.",
      f,
    );
    campo(f, "tituloContrato", "Nome do contrato", "", "text", true);
    const c = campo(
      f,
      "clienteContrato",
      "Cliente do contrato",
      "",
      "select",
      true,
      opClientes(),
    );
    const a = campo(
      f,
      "aparelhoContrato",
      "Aparelho do contrato",
      "",
      "select",
      true,
      [{ valor: "", texto: "Selecione um cliente" }],
    );
    c.addEventListener("change", () => {
      a.replaceChildren();
      for (const ap of [
        { id: "", modelo: "Selecione o aparelho" },
        ...leitura.dados.aparelhos.filter((ap) => ap.clienteId === c.value),
      ]) {
        const o = no("option", ap.modelo, a);
        o.value = ap.id;
      }
    });
    campo(f, "inicioContrato", "Primeiro período", diaAtual(), "date", true);
    campo(f, "periodicidade", "Periodicidade", "1", "select", true, [
      { valor: "1", texto: "Mensal" },
      { valor: "3", texto: "Trimestral" },
      { valor: "6", texto: "Semestral" },
      { valor: "12", texto: "Anual" },
    ]);
    const grupo = no("div", null, f),
      linhas = [];
    function linha() {
      if (linhas.filter((l) => l.el.isConnected).length >= 100)
        throw new Error("Limite de 100 itens por contrato.");
      const i = linhas.length,
        el = no("fieldset", null, grupo);
      no("legend", `Item ${i + 1}`, el);
      linhas.push({ i, el });
      campo(el, "cat_" + i, "Categoria", "Serviço", "select", true, [
        "Serviço",
        "Peça",
      ]);
      campo(el, "desc_" + i, "Descrição do item", "", "text", true);
      const qtd = campo(el, "qtd_" + i, "Quantidade", "1", "text", true);
      qtd.inputMode = "numeric";
      const valor = campo(
        el,
        "valor_" + i,
        "Valor unitário (R$)",
        "",
        "text",
        true,
      );
      valor.inputMode = "decimal";
      botao(el, "Remover item do contrato", () => el.remove());
    }
    linha();
    botao(f, "Adicionar item ao contrato", linha);
    enviar(f, "Salvar contrato local");
  }
  function estoque(pai) {
    no(
      "p",
      "Estoque local com custo, preço de referência, margem e mínimo. Vincule cada linha de peça da OS a um produto; sem associação não há baixa. A baixa automática ocorre na execução aprovada (ou etapa posterior), não no orçamento. Serviços sem peça continuam sem depender de estoque.",
      pai,
    );
    no(
      "p",
      "Cancelar/excluir OS não devolve peças fisicamente. Confira e use Devolver consumo com motivo; isso suspende o vínculo. Reative explicitamente se a peça voltar à execução. Quantidade menor após consumo exige devolução prévia; não há reposição silenciosa.",
      pai,
    );
    for (const p of leitura.dados.produtos) {
      const r = resumoProduto(leitura.dados, p),
        card = no("article", null, pai, "gestao-os");
      no("h3", `${p.descricao} · ${p.ativo ? "Ativo" : "Inativo"}`, card);
      no(
        "p",
        `Saldo: ${r.saldo} · Mínimo: ${r.minimo}${r.baixo ? " · ESTOQUE BAIXO" : ""} · Custo: ${moeda(p.custoCentavos)} · Preço: ${moeda(p.precoCentavos)} · Margem de referência: ${moeda(r.margemCentavos)} (${r.margemPercentual === null ? "sem preço" : r.margemPercentual.toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "%"})`,
        card,
      );
      botao(card, "Editar produto", () => {
        produtoAtual = p.id;
        render();
      });
      botao(card, p.ativo ? "Inativar produto" : "Reativar produto", () =>
        alterar((g) => ({
          ...g,
          produtos: g.produtos.map((x) =>
            x.id === p.id ? { ...x, ativo: !x.ativo } : x,
          ),
        })),
      );
    }
    const p = leitura.dados.produtos.find((p) => p.id === produtoAtual);
    const f = formulario(
      pai,
      p ? "Editar produto de estoque" : "Novo produto de estoque",
      async (v) => {
        const produto = {
          id: p?.id || root.crypto.randomUUID(),
          descricao: v.produtoDescricao.trim(),
          custoCentavos: precoCatalogoCentavos(v.produtoCusto),
          precoCentavos: precoCatalogoCentavos(v.produtoPreco),
          minimo: quantidadeLocal(v.produtoMinimo),
          ativo: p?.ativo ?? true,
        };
        const inicial = p ? 0 : quantidadeLocal(v.produtoInicial);
        await alterar((g) => {
          let novo = {
            ...g,
            produtos: p
              ? g.produtos.map((x) => (x.id === p.id ? produto : x))
              : [...g.produtos, produto],
          };
          if (inicial)
            novo = adicionarMovimentoManual(novo, {
              id: root.crypto.randomUUID(),
              produtoId: produto.id,
              delta: inicial,
              custoCentavos: produto.custoCentavos,
              tipo: "Entrada",
              em: new Date().toISOString(),
              motivo: "Saldo inicial conferido",
            });
          return novo;
        });
        produtoAtual = "";
        render();
      },
      "gestaoProdutoForm",
    );
    campo(
      f,
      "produtoDescricao",
      "Descrição do produto",
      p?.descricao || "",
      "text",
      true,
    );
    campo(
      f,
      "produtoCusto",
      "Custo unitário (R$)",
      p ? (p.custoCentavos / 100).toFixed(2) : "",
      "text",
      true,
    ).inputMode = "decimal";
    campo(
      f,
      "produtoPreco",
      "Preço de referência (R$)",
      p ? (p.precoCentavos / 100).toFixed(2) : "",
      "text",
      true,
    ).inputMode = "decimal";
    campo(
      f,
      "produtoMinimo",
      "Quantidade mínima",
      String(p?.minimo || 0),
      "text",
      true,
    ).inputMode = "numeric";
    if (!p)
      campo(
        f,
        "produtoInicial",
        "Saldo inicial conferido",
        "0",
        "text",
        true,
      ).inputMode = "numeric";
    enviar(f, "Salvar produto");
    if (p)
      botao(f, "Cancelar edição do produto", () => {
        produtoAtual = "";
        render();
      });
    const mf = formulario(
      pai,
      "Entrada ou ajuste conferido de estoque",
      async (v) => {
        const produto = leitura.dados.produtos.find(
          (p) => p.id === v.movProduto,
        );
        if (!produto) throw new Error("Selecione um produto.");
        await alterar((g) =>
          adicionarMovimentoManual(g, {
            id: root.crypto.randomUUID(),
            produtoId: produto.id,
            delta: quantidadeLocal(v.movQuantidade, true),
            custoCentavos: produto.custoCentavos,
            tipo: v.movTipo,
            em: new Date().toISOString(),
            motivo: v.movMotivo.trim(),
          }),
        );
      },
      "gestaoMovimentoForm",
    );
    campo(mf, "movProduto", "Produto movimentado", "", "select", true, [
      { valor: "", texto: "Selecione" },
      ...leitura.dados.produtos.map((p) => ({
        valor: p.id,
        texto: p.descricao,
      })),
    ]);
    campo(mf, "movTipo", "Tipo de movimento", "Entrada", "select", true, [
      "Entrada",
      "Ajuste",
    ]);
    campo(
      mf,
      "movQuantidade",
      "Quantidade (ajuste pode ser negativo)",
      "",
      "text",
      true,
    ).inputMode = "numeric";
    campo(mf, "movMotivo", "Motivo da conferência", "", "text", true);
    enviar(mf, "Registrar movimento");
    const os = selecionarOS(pai);
    if (os) {
      no("h3", `Peças vinculadas à OS ${os.numero}`, pai);
      no(
        "p",
        `Custo líquido consumido nesta OS: ${moeda(custosOS(leitura.dados, os.numero))}. Custo interno não é pagamento nem altera o orçamento aprovado.`,
        pai,
      );
      for (const v of leitura.dados.pecasEstoque.filter(
        (v) => v.numero === os.numero,
      )) {
        const card = no("article", null, pai, "gestao-os"),
          produto = leitura.dados.produtos.find((p) => p.id === v.produtoId);
        no(
          "p",
          `Linha ${v.itemId} → ${produto?.descricao} · ${v.suspenso ? "Baixa suspensa" : "Baixa automática ativa"}`,
          card,
        );
        if (
          !leitura.dados.movimentosEstoque.some(
            (m) => m.numero === v.numero && m.itemId === v.itemId,
          )
        )
          botao(card, "Desvincular linha sem consumo", () =>
            alterar((g) => {
              if (
                g.movimentosEstoque.some(
                  (m) => m.numero === v.numero && m.itemId === v.itemId,
                )
              )
                throw new Error(
                  "A linha já tem movimentos. Preserve o vínculo histórico e confira a devolução física.",
                );
              return {
                ...g,
                pecasEstoque: g.pecasEstoque.filter((x) => x.id !== v.id),
              };
            }),
          );
        const motivo = campo(
          card,
          "devolver_" + v.id,
          "Motivo da devolução física",
          "",
          "text",
        );
        botao(card, "Devolver consumo desta peça", async () => {
          if (
            !(await confirmarAcao(
              "Confirmar devolução física integral do consumo desta linha? Não use só por cancelamento: confira a peça. O vínculo ficará suspenso.",
              "Devolução ao estoque",
              "Confirmar devolução",
              "Cancelar",
            ))
          )
            return;
          await alterar((g) =>
            devolverConsumo(
              g,
              v.id,
              motivo.value.trim(),
              new Date().toISOString(),
              () => root.crypto.randomUUID(),
            ),
          );
        });
        if (v.suspenso)
          botao(card, "Reativar baixa automática", async () => {
            if (
              await confirmarAcao(
                "Reativar? Se a OS estiver em execução aprovada, haverá nova baixa automática da quantidade da linha.",
                "Estoque",
                "Reativar",
                "Cancelar",
              )
            )
              await alterar((g) => ({
                ...g,
                pecasEstoque: g.pecasEstoque.map((x) =>
                  x.id === v.id ? { ...x, suspenso: false } : x,
                ),
              }));
          });
      }
      const vf = formulario(
        pai,
        "Associar linha de peça ao estoque",
        async (v) => {
          if (
            !(await confirmarAcao(
              "Vincular esta linha ao produto? Se a OS já estiver em execução aprovada, a baixa será imediata. Associação não altera preço nem evidencia da OS.",
              "Vincular peça",
              "Confirmar vínculo",
              "Cancelar",
            ))
          )
            return;
          await alterar((g, h) => {
            const atual = h.find((o) => o.numero === os.numero),
              item = atual?.registros?.find(
                (r) => String(r.id) === v.vinculoItem && r.categoria === "Peça",
              );
            if (!item)
              throw new Error(
                "Linha de peça não existe mais. Atualize a tela.",
              );
            return {
              ...g,
              pecasEstoque: [
                ...g.pecasEstoque,
                {
                  id: root.crypto.randomUUID(),
                  numero: os.numero,
                  itemId: v.vinculoItem,
                  produtoId: v.vinculoProduto,
                  suspenso: false,
                },
              ],
            };
          });
        },
        "gestaoVinculoEstoqueForm",
      );
      campo(vf, "vinculoItem", "Linha de peça da OS", "", "select", true, [
        { valor: "", texto: "Selecione" },
        ...(os.registros || [])
          .filter((r) => r.categoria === "Peça" && r.id != null)
          .map((r) => ({
            valor: String(r.id),
            texto: `${r.descricao} · Qtd ${r.quantidade}${r.selecionado === false ? " (não selecionada)" : ""}`,
          })),
      ]);
      campo(vf, "vinculoProduto", "Produto do estoque", "", "select", true, [
        { valor: "", texto: "Selecione" },
        ...leitura.dados.produtos
          .filter((p) => p.ativo)
          .map((p) => ({ valor: p.id, texto: p.descricao })),
      ]);
      enviar(vf, "Vincular peça e aplicar regras de baixa");
    }
    const historico = no("details", null, pai);
    no("summary", "Livro de movimentos (somente leitura)", historico);
    for (const m of leitura.dados.movimentosEstoque.toReversed().slice(0, 200))
      no(
        "p",
        `${new Date(m.em).toLocaleString("pt-BR")} · ${m.tipo} · ${leitura.dados.produtos.find((p) => p.id === m.produtoId)?.descricao} · ${m.delta > 0 ? "+" : ""}${m.delta} · custo un. ${moeda(m.custoCentavos)} · ${m.numero || "Sem OS"} · ${m.motivo}`,
        historico,
      );
  }

  function render() {
    if (!permite()) {
      conteudo.replaceChildren();
      return;
    }
    try {
      ler();
      conteudo.replaceChildren();
      botao(conteudo, "Atualizar dados", () => {
        render();
        aviso.textContent = "Dados locais atualizados.";
      });
      const painel = no("section", null, conteudo);
      no("h2", aba, painel);
      ({
        Início: inicio,
        Quadro: quadro,
        Lista: lista,
        Calendário: calendario,
        "Clientes e aparelhos": cadastros,
        "OS interna": interna,
        Lembretes: lembretes,
        Contratos: contratos,
        Estoque: estoque,
      })[aba](painel);
    } catch (e) {
      aviso.textContent = e.message;
    }
  }
  function gerarAutomaticamente() {
    if (geracaoAutomaticaExecutada || !permite()) return;
    geracaoAutomaticaExecutada = true;
    root.setTimeout(() => executar(() => gerarContratos(true)), 0);
  }
  d.addEventListener("f5tec:aba-funcao", (event) => {
    const nome = ABAS_GESTAO[event.detail?.modo];
    if (!nome || !permite()) return;
    aba = nome;
    render();
  });
  area.addEventListener("toggle", () => {
    if (area.open) {
      render();
      gerarAutomaticamente();
    }
  });
  d.addEventListener("f5tec:acesso-local", () => {
    if (!permite()) {
      conteudo.replaceChildren();
      geracaoAutomaticaExecutada = false;
    } else {
      if (area.open) render();
      gerarAutomaticamente();
    }
  });
  root.addEventListener("storage", (e) => {
    if (area.open && permite() && (!e.key || e.key.startsWith(CFG.storageKey)))
      aviso.textContent =
        "Dados alterados em outra aba. Atualize a tela antes de salvar.";
  });
}
