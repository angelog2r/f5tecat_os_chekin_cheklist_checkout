import { renderizarHistorico } from "./historico-interface.mjs?v=26";
import {
  planilhaFinanceiro,
  planilhaResumoFinanceiro,
  planilhaHistorico,
  planilhaItens,
} from "../exportacao-planilha.mjs?v=26";
import { CFG } from "./contexto.mjs?v=26";
import { operacaoEncerrada } from "../operacao-os.mjs?v=26";
import {
  calcularFinanceiroFaixa,
  corrigirQuitacaoOS,
  corrigirLancamentoManual,
  registrarQuitacaoOS,
  registrarRepasseOS,
  registrarRepasseLegadoOS,
  validarLancamentos,
} from "../financeiro.mjs?v=26";
import {
  faixaPeriodo,
  vendasDoHistorico,
  serieGrafico,
  resumoVendas,
} from "../financeiro-vendas.mjs?v=26";
import { revendasVendidas } from "../revenda.mjs?v=26";
import { renderizarGraficoVendas } from "./grafico-financeiro.mjs?v=26";
import {
  prepararRevenda,
  lerRevendasLocal,
} from "./revenda-interface.mjs?v=26";
import { precoCatalogoCentavos } from "../catalogo.mjs?v=26";
import {
  getHistorico,
  setHistorico,
  repositorioHistorico,
} from "./historico-repositorio.mjs?v=26";
import {
  comTravaHistorico,
  exigirRevisaoOS,
} from "./historico-atendimento.mjs?v=26";
import { confirmarAcao } from "./dialogos.mjs?v=26";
import { baixarTextoJSON, baixarArquivoTexto } from "./backup.mjs?v=26";

export function prepararFinanceiro(root) {
  const d = root.document,
    area = d.getElementById("financeiroLocal");
  if (!area) return;
  const el = (s) => d.getElementById("fin" + s),
    chave = CFG.storageKey + "_financeiro_v1";
  const hoje = () => {
    const a = new Date();
    return `${a.getFullYear()}-${String(a.getMonth() + 1).padStart(2, "0")}-${String(a.getDate()).padStart(2, "0")}`;
  };
  const moeda = (c) =>
    (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const dataAuditoria = (valor) => {
    const data = new Date(valor);
    return Number.isNaN(data.getTime())
      ? String(valor || "Data não informada")
      : data.toLocaleString("pt-BR", {
          dateStyle: "short",
          timeStyle: "short",
        });
  };
  let leitura = null,
    ordens = [],
    resumo,
    leituraSelecionada = null;
  let ocupado = false;
  function aviso(texto) {
    el("Aviso").textContent = texto;
  }
  function lerManuais() {
    const raw = root.localStorage.getItem(chave);
    if (raw && raw.length > 6000000)
      throw new Error("Arquivo financeiro local acima do limite.");
    const dados = raw ? JSON.parse(raw) : { formato: 1, itens: [] };
    if (dados.formato !== 1)
      throw new Error("Formato financeiro desconhecido.");
    return { raw, itens: validarLancamentos(dados.itens) };
  }
  function botao(texto, acao) {
    const b = d.createElement("button");
    b.type = "button";
    b.textContent = texto;
    b.addEventListener("click", acao);
    return b;
  }
  async function executar(acao) {
    if (ocupado) return;
    ocupado = true;
    try {
      await acao();
      render();
    } catch (e) {
      aviso(e.message);
    } finally {
      ocupado = false;
    }
  }
  async function alterarOS(numero, transformar) {
    const anterior = ordens.find((o) => o.numero === numero);
    if (!anterior)
      throw new Error("Recarregue o Financeiro antes de selecionar a OS.");
    await comTravaHistorico(() => {
      const todas = getHistorico(),
        indice = todas.findIndex((o) => o.numero === numero);
      exigirRevisaoOS(numero, anterior, todas[indice]);
      if (indice < 0) throw new Error("OS não encontrada.");
      todas[indice].financeiro = transformar(todas[indice]);
      todas[indice].atualizadoEm = new Date().toISOString();
      setHistorico(todas);
    });
    renderizarHistorico();
  }
  function render() {
    try {
      leitura = lerManuais();
      ordens = repositorioHistorico.ler();
      const ancora = el("Ancora").value || hoje();
      el("Ancora").value = ancora;
      const faixa = faixaPeriodo(el("Unidade").value, ancora);
      resumo = calcularFinanceiroFaixa(ordens, leitura.itens, faixa);
      el("Resumo").textContent =
        `Entradas efetivas: ${moeda(resumo.recebidoCentavos)} · Despesas/estornos: ${moeda(resumo.despesasCentavos)} · Saldo do período: ${moeda(resumo.saldoCentavos)}. Não inclui previsão de cartão.`;
      el("Relatorio").textContent =
        `Entradas efetivas por forma: ${resumo.formas.map((f) => `${f.forma}: ${moeda(f.recebidoCentavos)}`).join(" · ")}. Ticket dos saldos quitados: ${resumo.ticketQuitacoesCentavos === null ? "sem quitações no período" : moeda(resumo.ticketQuitacoesCentavos)}.`;
      // Vendas e serviços prestados: espelho automático da OS e da revenda.
      const vendas = vendasDoHistorico(ordens);
      const revendas = revendasVendidas(
        lerRevendasLocal(root),
        CFG.taxasParcelamento,
      );
      const resumoPeriodo = resumoVendas(vendas, revendas, faixa);
      const totalPendente = resumo.pendentes.reduce((total, item) => {
        const proximo = total + item.faltaCentavos;
        if (!Number.isSafeInteger(proximo))
          throw new Error("Limite de precisão dos saldos pendentes excedido.");
        return proximo;
      }, 0);
      el("IndicadorVendido").textContent = moeda(
        resumoPeriodo.totalVendidoCentavos,
      );
      el("IndicadorRecebido").textContent = moeda(resumo.recebidoCentavos);
      el("IndicadorPendente").textContent = moeda(totalPendente);
      el("IndicadorAbertas").textContent = String(
        ordens.filter((os) => !operacaoEncerrada(os)).length,
      );
      const serieRecebido = serieGrafico(
        vendas,
        revendas,
        faixa,
        "recebido",
        CFG.taxasParcelamento,
      );
      const recebidoPrevisto = serieRecebido.reduce(
        (s, b) => s + b.totalCentavos,
        0,
      );
      el("ResumoVendas").textContent =
        `Vendido no período: ${moeda(resumoPeriodo.totalVendidoCentavos)} em ${resumoPeriodo.quantidade} venda(s) · custo repassado ${moeda(resumoPeriodo.custoRepassadoCentavos)} · lucro de mão de obra ${moeda(resumoPeriodo.lucroMaoDeObraCentavos)} · revenda ${moeda(resumoPeriodo.revendaCentavos)} (lucro ${moeda(resumoPeriodo.revendaLucroCentavos)}). Recebido no período: ${moeda(recebidoPrevisto)} (cartão sem repasse confirmado conta pela previsão líquida).`;
      renderizarGraficoVendas(
        el("Grafico"),
        serieGrafico(
          vendas,
          revendas,
          faixa,
          el("Visao").value,
          CFG.taxasParcelamento,
        ),
        {
          selecionado: leituraSelecionada,
          rotuloPeriodo: el("Unidade").value,
          rotuloBucket: (chave) => chave,
          aoSelecionar: (chave) => {
            leituraSelecionada = chave;
          },
        },
      );
      el("Ranking").replaceChildren();
      for (const r of resumo.ranking.slice(0, 50)) {
        const li = d.createElement("li");
        li.textContent = `${r.descricao} · ${r.quantidade} unidade(s) · valor registrado ${moeda(r.centavos)}`;
        el("Ranking").append(li);
      }
      const select = el("OS"),
        escolhido = select.value;
      select.replaceChildren();
      const vazio = d.createElement("option");
      vazio.value = "";
      vazio.textContent = "Selecione uma OS com saldo";
      select.append(vazio);
      el("Pendentes").replaceChildren();
      el("PendentesVazio").hidden = resumo.pendentes.length !== 0;
      for (const p of resumo.pendentes) {
        const opt = d.createElement("option");
        opt.value = p.numero;
        opt.textContent = `${p.numero} · ${p.cliente} · falta ${moeda(p.faltaCentavos)}`;
        select.append(opt);
        const li = d.createElement("li");
        li.textContent = `${p.numero} · ${p.cliente} · Total ${moeda(p.totalCentavos)} · Pago ${moeda(p.pagoCentavos)} · Falta ${moeda(p.faltaCentavos)}`;
        el("Pendentes").append(li);
      }
      select.value = escolhido;
      const correcaoEscolhido = el("CorrecaoRegistro").value;
      el("CorrecaoRegistro").replaceChildren();
      el("Correcoes").replaceChildren();
      const escolha = d.createElement("option");
      escolha.value = "";
      escolha.textContent = "Selecione o registro incorreto";
      el("CorrecaoRegistro").append(escolha);
      const adicionarOpcao = (value, texto) => {
        const opt = d.createElement("option");
        opt.value = value;
        opt.textContent = texto;
        el("CorrecaoRegistro").append(opt);
      };
      const auditoria = (texto) => {
        const li = d.createElement("li");
        li.textContent = texto;
        el("Correcoes").append(li);
      };
      for (const os of ordens) {
        if (os.financeiro?.quitacao)
          adicionarOpcao(
            "os:" + os.numero,
            `OS ${os.numero} · ${os.financeiro.quitacao.forma} · ${moeda(os.financeiro.quitacao.centavos)}`,
          );
        for (const c of os.financeiro?.correcoes || [])
          auditoria(
            `${dataAuditoria(c.registradoEm)} · OS ${os.numero} · Referência: ${c.anterior.quitacao.id} · ${moeda(c.anterior.quitacao.centavos)} · Motivo: ${c.motivo}`,
          );
      }
      for (const l of leitura.itens) {
        if (!l.correcao)
          adicionarOpcao(
            "manual:" + l.id,
            `Manual ${l.data} · ${l.categoria} · ${moeda(l.centavos)}`,
          );
        else
          auditoria(
            `${dataAuditoria(l.correcao.registradoEm)} · Lançamento manual · Referência: ${l.id} · ${moeda(l.centavos)} · Motivo: ${l.correcao.motivo}`,
          );
      }
      if (correcaoEscolhido) el("CorrecaoRegistro").value = correcaoEscolhido;
      el("Repasses").replaceChildren();
      for (const p of resumo.repasses) {
        const li = d.createElement("li");
        li.textContent = `${p.numero}: previsto ${moeda(p.centavos)} até ${p.data} (sem feriados regionais). `;
        li.append(
          botao("Conferir repasse " + p.numero, () => {
            el("LegadoRecebimento").value = "";
            el("RepasseOS").value = p.numero;
            el("RepasseValor").value = (p.centavos / 100)
              .toFixed(2)
              .replace(".", ",");
            el("RepasseValor").focus();
          }),
        );
        el("Repasses").append(li);
      }
      el("LegadoRecebimento").replaceChildren();
      const novaQuitacao = d.createElement("option");
      novaQuitacao.value = "";
      novaQuitacao.textContent = "Repasse da quitação nova da OS";
      el("LegadoRecebimento").append(novaQuitacao);
      for (const os of ordens)
        for (const r of os.workflow?.recebimentos || []) {
          if (
            r.forma !== "Cartão de Crédito" ||
            r.centavos <= 0 ||
            os.financeiro?.conciliacoesLegadas?.some(
              (c) => c.recebimentoId === r.id,
            )
          )
            continue;
          const estornado = (os.workflow?.recebimentos || [])
            .filter((e) => e.estornoDe === r.id)
            .reduce((a, e) => a + e.centavos, 0);
          if (r.centavos + estornado <= 0) continue;
          const option = d.createElement("option");
          option.value = os.numero + "|" + r.id;
          option.textContent = `Legado ${os.numero} · ${r.id} · bruto remanescente ${moeda(r.centavos + estornado)} (não é crédito líquido comprovado)`;
          el("LegadoRecebimento").append(option);
        }
      el("Lancamentos").replaceChildren();
      for (const l of resumo.lancamentos.slice(-100).reverse()) {
        const li = d.createElement("li");
        li.textContent = `${l.data} · ${l.tipo} · ${moeda(l.centavos)} · ${l.forma} · ${l.categoria} · ${l.vinculo || "sem vínculo"} · ${l.observacao}`;
        el("Lancamentos").append(li);
      }
      el("Contagem").textContent =
        `${resumo.lancamentos.length} lançamentos no período; exibidos os últimos 100. Pendências e repasses listam toda a base, independentemente do período.`;
    } catch (erro) {
      leitura = null;
      resumo = null;
      for (const nome of [
        "IndicadorVendido",
        "IndicadorRecebido",
        "IndicadorPendente",
        "IndicadorAbertas",
      ])
        el(nome).textContent = "—";
      el("ResumoVendas").textContent = "";
      el("PendentesVazio").hidden = true;
      el("Grafico").replaceChildren();
      el("Relatorio").textContent = "";
      el("Resumo").textContent =
        "Financeiro indisponível — nenhum saldo calculado.";
      for (const nome of [
        "Pendentes",
        "Repasses",
        "Lancamentos",
        "OS",
        "Ranking",
        "CorrecaoRegistro",
        "LegadoRecebimento",
        "Correcoes",
      ])
        el(nome).replaceChildren();
      aviso(erro.message + " Nenhum original foi sobrescrito.");
    }
  }
  el("Ancora").value = el("Ancora").defaultValue = hoje();
  for (const nome of ["Data", "RepasseData", "ManualData"])
    el(nome).value = el(nome).defaultValue = hoje();
  el("Unidade").addEventListener("change", () => {
    leituraSelecionada = null;
    render();
  });
  el("Ancora").addEventListener("change", () => {
    leituraSelecionada = null;
    render();
  });
  el("Visao").addEventListener("change", render);
  el("Atualizar").addEventListener("click", render);
  el("Quitar").addEventListener("click", () =>
    executar(async () => {
      const numero = el("OS").value;
      const entrada = {
        id: root.crypto.randomUUID(),
        forma: el("Forma").value,
        data: el("Data").value,
        parcelas: Number(el("Parcelas").value),
        taxaOperadoraCentavos: el("Taxa").value.trim()
          ? precoCatalogoCentavos(el("Taxa").value)
          : 0,
      };
      const os = ordens.find((o) => o.numero === numero);
      if (!os) throw new Error("Selecione a OS.");
      registrarQuitacaoOS(os, entrada);
      const ok = await confirmarAcao(
        "Confirma quitação integral do saldo desta OS? No cartão, confirme somente após aprovação na maquininha. Isso não confirma repasse em conta e não envia cobrança.",
        "Registrar quitação",
        "Confirmar quitação",
        "Cancelar",
      );
      if (!ok) return;
      await alterarOS(numero, (atual) => registrarQuitacaoOS(atual, entrada));
      aviso(
        "Quitação registrada uma única vez. Etapa, entrega e aprovação do orçamento não foram alteradas.",
      );
    }),
  );
  el("LegadoRecebimento").addEventListener("change", () => {
    const [numero] = el("LegadoRecebimento").value.split("|");
    if (numero) {
      el("RepasseOS").value = numero;
      el("RepasseValor").value = "";
    }
  });
  el("RepasseSalvar").addEventListener("click", () =>
    executar(async () => {
      const numero = el("RepasseOS").value.trim(),
        repasse = {
          data: el("RepasseData").value,
          centavos: precoCatalogoCentavos(el("RepasseValor").value),
        };
      const os = ordens.find((o) => o.numero === numero);
      if (!os) throw new Error("OS não encontrada.");
      const legado = el("LegadoRecebimento").value;
      if (legado) {
        const [numeroLegado, recebimentoId] = legado.split("|");
        if (numeroLegado !== numero)
          throw new Error(
            "O número da OS não corresponde ao recebimento legado selecionado.",
          );
        const entrada = { ...repasse, recebimentoId };
        registrarRepasseLegadoOS(os, entrada);
        if (
          !(await confirmarAcao(
            "Confirma o crédito líquido REAL deste recebimento antigo, após conferir o extrato? Isso não cria outra quitação nem altera os recebimentos legados originais. A taxa não será descontada novamente.",
            "Conciliar cartão legado",
            "Confirmar crédito legado",
            "Cancelar",
          ))
        )
          return;
        await alterarOS(numero, (atual) =>
          registrarRepasseLegadoOS(atual, entrada),
        );
        aviso(
          "Crédito legado conciliado uma única vez; o recebimento original foi preservado.",
        );
        return;
      }
      registrarRepasseOS(os, repasse);
      if (os.financeiro?.repasse) {
        aviso("Repasse já registrado. Nenhum lançamento foi duplicado.");
        return;
      }
      if (
        !(await confirmarAcao(
          "Confirme somente se o valor líquido já entrou na conta. A previsão sozinha não comprova o crédito.",
          "Repasse efetivo",
          "Registrar crédito",
          "Cancelar",
        ))
      )
        return;
      await alterarOS(numero, (atual) => registrarRepasseOS(atual, repasse));
      aviso(
        "Repasse efetivo registrado. A taxa não será descontada novamente.",
      );
    }),
  );
  el("ManualSalvar").addEventListener("click", () =>
    executar(async () => {
      if (!leitura) throw new Error("Recarregue o Financeiro.");
      const item = {
        id: root.crypto.randomUUID(),
        tipo: el("ManualTipo").value,
        centavos: precoCatalogoCentavos(el("ManualValor").value),
        data: el("ManualData").value,
        forma: el("ManualForma").value,
        categoria: el("ManualCategoria").value.trim(),
        observacao: el("ManualObs").value.trim(),
        vinculo: el("ManualVinculo").value.trim(),
      };
      const novos = validarLancamentos([...leitura.itens, item]);
      const esperado = leitura.raw;
      if (
        !(await confirmarAcao(
          "Este lançamento é efetivo e não duplica quitação/repasse de uma OS já registrado aqui?",
          "Lançamento manual",
          "Registrar",
          "Cancelar",
        ))
      )
        return;
      if (lerManuais().raw !== esperado)
        throw new Error(
          "Financeiro mudou em outra aba. Recarregue antes de salvar.",
        );
      root.localStorage.setItem(
        chave,
        JSON.stringify({ formato: 1, itens: novos }),
      );
      el("ManualValor").value = "";
      el("ManualObs").value = "";
      aviso(
        "Lançamento efetivo registrado. Não foi lançado pagamento adicional na OS vinculada.",
      );
    }),
  );
  el("CorrecaoSalvar").addEventListener("click", () =>
    executar(async () => {
      if (!leitura) throw new Error("Atualize o Financeiro antes de corrigir.");
      const selecao = el("CorrecaoRegistro").value;
      const entrada = {
        id: root.crypto.randomUUID(),
        motivo: el("CorrecaoMotivo").value.trim(),
        registradoEm: new Date().toISOString(),
      };
      const esperado = leitura.raw;
      let novos;
      if (selecao.startsWith("os:")) {
        const os = ordens.find((o) => o.numero === selecao.slice(3));
        if (!os) throw new Error("Selecione o registro.");
        corrigirQuitacaoOS(os, entrada);
      } else if (selecao.startsWith("manual:"))
        novos = corrigirLancamentoManual(
          leitura.itens,
          selecao.slice(7),
          entrada,
        );
      else throw new Error("Selecione um registro incorreto.");
      if (
        !(await confirmarAcao(
          "Confirma que este é um erro de escrituração e NÃO uma devolução real de dinheiro? O original e o motivo serão preservados. O registro incorreto deixará de contar no caixa e, na OS, a quitação voltará a ficar pendente até registrar corretamente. Não altera aprovação, garantia ou entrega.",
          "Corrigir registro incorreto",
          "Confirmar correção",
          "Cancelar",
        ))
      )
        return;
      if (novos) {
        if (lerManuais().raw !== esperado)
          throw new Error(
            "Financeiro mudou em outra aba. Atualize antes de corrigir.",
          );
        root.localStorage.setItem(
          chave,
          JSON.stringify({ formato: 1, itens: novos }),
        );
      } else
        await alterarOS(selecao.slice(3), (atual) =>
          corrigirQuitacaoOS(atual, entrada),
        );
      el("CorrecaoMotivo").value = "";
      aviso(
        "Escrituração corrigida com original preservado na auditoria e no backup. Confira os saldos e registre os dados corretos. Nenhum estorno bancário foi efetuado.",
      );
    }),
  );
  el("Exportar").addEventListener("click", () => {
    try {
      const atual = lerManuais();
      baixarTextoJSON(
        JSON.stringify({ formato: 1, itens: atual.itens }, null, 2),
        "f5tec_financeiro_manuais.json",
      );
      aviso(
        "Download solicitado dos lançamentos manuais; as quitações e repasses ficam no backup de OS. Guarde os dois arquivos.",
      );
    } catch (e) {
      aviso(e.message);
    }
  });
  el("Importar").addEventListener("click", () => el("Arquivo").click());
  el("Arquivo").addEventListener("change", () =>
    executar(async () => {
      const file = el("Arquivo").files?.[0];
      el("Arquivo").value = "";
      if (!file) return;
      if (file.size > 6000000)
        throw new Error("Arquivo excede o limite de 6 MB.");
      const dados = JSON.parse(await file.text());
      if (dados.formato !== 1)
        throw new Error("Formato financeiro desconhecido.");
      const itens = validarLancamentos(dados.itens),
        antes = lerManuais();
      if (
        !(await confirmarAcao(
          `Substituir os lançamentos manuais por ${itens.length} registros? O original será baixado antes. Quitações das OS não serão alteradas.`,
          "Restaurar Financeiro",
          "Substituir",
          "Cancelar",
        ))
      )
        return;
      if (lerManuais().raw !== antes.raw)
        throw new Error(
          "Financeiro mudou em outra aba. Restauração cancelada.",
        );
      if (antes.raw)
        baixarTextoJSON(
          antes.raw,
          "f5tec_financeiro_manuais_antes_importacao.json",
        );
      root.localStorage.setItem(chave, JSON.stringify({ formato: 1, itens }));
      aviso("Lançamentos manuais restaurados; as OS não foram alteradas.");
    }),
  );
  for (const [id, gerar, nome] of [
    [
      "ResumoCSV",
      () => {
        if (!resumo) throw new Error("Atualize o Financeiro.");
        return planilhaResumoFinanceiro(
          resumo,
          `${el("Ancora").value} (${el("Unidade").value})`,
        );
      },
      "resumo_financeiro",
    ],
    [
      "CSV",
      () => {
        if (!resumo) throw new Error("Atualize o Financeiro.");
        return planilhaFinanceiro(resumo);
      },
      "caixa",
    ],
    ["OSCSV", () => planilhaHistorico(repositorioHistorico.ler()), "ordens"],
    ["ItensCSV", () => planilhaItens(repositorioHistorico.ler()), "itens"],
  ])
    el(id).addEventListener("click", () => {
      try {
        render();
        if (!resumo) return;
        baixarArquivoTexto(
          gerar(),
          `f5tec_${nome}.csv`,
          "text/csv;charset=utf-8",
        );
        aviso(
          "Planilha solicitada. Confira os downloads; não substitui backup restaurável.",
        );
      } catch (e) {
        aviso(e.message);
      }
    });
  root.addEventListener("storage", (e) => {
    if (e.key === chave || e.key === CFG.storageKey || e.key === null)
      aviso(
        "Dados alterados em outra aba. Atualize antes de registrar; os campos não foram descartados.",
      );
  });
  root.addEventListener("f5tec:bases-atualizadas", () => {
    if (area.open) render();
  });
  d.addEventListener("f5tec:historico-atualizado", () => {
    if (area.open) render();
  });
  area.addEventListener("toggle", () => {
    if (area.open) render();
  });
  prepararRevenda(root, {
    aoMudar: () => {
      if (area.open) render();
    },
  });
  // O catálogo financeiro só é lido ao abrir a seção; não inventar saldos no boot.
}
