import {
  planilhaFinanceiro,
  planilhaHistorico,
  planilhaItens,
} from "../exportacao-planilha.mjs?v=14";
import { CFG } from "./contexto.mjs?v=14";
import {
  calcularFinanceiro,
  registrarQuitacaoOS,
  registrarRepasseOS,
  validarLancamentos,
} from "../financeiro.mjs?v=14";
import { precoCatalogoCentavos } from "../catalogo.mjs?v=14";
import {
  getHistorico,
  setHistorico,
  repositorioHistorico,
} from "./historico-repositorio.mjs?v=14";
import {
  comTravaHistorico,
  exigirRevisaoOS,
} from "./historico-atendimento.mjs?v=14";
import { confirmarAcao } from "./dialogos.mjs?v=14";
import { baixarTextoJSON, baixarArquivoTexto } from "./backup.mjs?v=14";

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
  let leitura = null,
    ordens = [],
    resumo;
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
  }
  function render() {
    try {
      leitura = lerManuais();
      ordens = repositorioHistorico.ler();
      resumo = calcularFinanceiro(ordens, leitura.itens, el("Mes").value);
      el("Resumo").textContent =
        `Entradas efetivas: ${moeda(resumo.recebidoCentavos)} · Despesas/estornos: ${moeda(resumo.despesasCentavos)} · Saldo do período: ${moeda(resumo.saldoCentavos)}. Não inclui previsão de cartão.`;
      el("Relatorio").textContent =
        `Entradas efetivas por forma: ${resumo.formas.map((f) => `${f.forma}: ${moeda(f.recebidoCentavos)}`).join(" · ")}. Ticket dos saldos quitados: ${resumo.ticketQuitacoesCentavos === null ? "sem quitações no mês" : moeda(resumo.ticketQuitacoesCentavos)}.`;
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
      el("Repasses").replaceChildren();
      for (const p of resumo.repasses) {
        const li = d.createElement("li");
        li.textContent = `${p.numero}: previsto ${moeda(p.centavos)} até ${p.data} (sem feriados regionais). `;
        li.append(
          botao("Conferir repasse " + p.numero, () => {
            el("RepasseOS").value = p.numero;
            el("RepasseValor").value = (p.centavos / 100)
              .toFixed(2)
              .replace(".", ",");
            el("RepasseValor").focus();
          }),
        );
        el("Repasses").append(li);
      }
      el("Lancamentos").replaceChildren();
      for (const l of resumo.lancamentos.slice(-100).reverse()) {
        const li = d.createElement("li");
        li.textContent = `${l.data} · ${l.tipo} · ${moeda(l.centavos)} · ${l.forma} · ${l.categoria} · ${l.vinculo || "sem vínculo"} · ${l.observacao}`;
        el("Lancamentos").append(li);
      }
      el("Contagem").textContent =
        `${resumo.lancamentos.length} lançamentos no período; exibidos os últimos 100. Pendências e repasses listam toda a base, independentemente do mês.`;
    } catch (erro) {
      leitura = null;
      resumo = null;
      el("Relatorio").textContent = "";
      el("Resumo").textContent =
        "Financeiro indisponível — nenhum saldo calculado.";
      for (const nome of [
        "Pendentes",
        "Repasses",
        "Lancamentos",
        "OS",
        "Ranking",
      ])
        el(nome).replaceChildren();
      aviso(erro.message + " Nenhum original foi sobrescrito.");
    }
  }
  el("Mes").value = el("Mes").defaultValue = hoje().slice(0, 7);
  for (const nome of ["Data", "RepasseData", "ManualData"])
    el(nome).value = el(nome).defaultValue = hoje();
  el("Mes").addEventListener("change", render);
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
  el("RepasseSalvar").addEventListener("click", () =>
    executar(async () => {
      const numero = el("RepasseOS").value.trim(),
        repasse = {
          data: el("RepasseData").value,
          centavos: precoCatalogoCentavos(el("RepasseValor").value),
        };
      const os = ordens.find((o) => o.numero === numero);
      if (!os) throw new Error("OS não encontrada.");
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
  area.addEventListener("toggle", () => {
    if (area.open) render();
  });
  // O catálogo financeiro só é lido ao abrir a seção; não inventar saldos no boot.
}
