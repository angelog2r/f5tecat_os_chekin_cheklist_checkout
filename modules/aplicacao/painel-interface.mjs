import { SITUACOES_PAINEL } from "../painel-os.mjs?v=12";
import { fmtMoeda } from "./dialogos.mjs?v=12";

function textoValor(grupo) {
  if (grupo.centavos == null) return "Valor fora do limite numérico";
  if (grupo.quantidade && grupo.semValor === grupo.quantidade)
    return "Sem valor informado";
  return fmtMoeda(grupo.centavos / 100);
}
function atualizarOpcoes(select, opcoes, selecionado) {
  const assinatura = opcoes.map((item) => item.valor).join("|");
  if (select.dataset.opcoes !== assinatura) {
    const elementos = opcoes.map(({ valor, rotulo }) => {
      const option = document.createElement("option");
      option.value = valor;
      option.textContent = rotulo;
      return option;
    });
    select.replaceChildren(...elementos);
    select.dataset.opcoes = assinatura;
  }
  select.value = selecionado;
}
export function renderizarPainelHistorico(
  painel,
  limite,
  { selecionar, limpar },
) {
  const area = document.getElementById("painelHistorico");
  if (!area) return;
  const etapa = document.getElementById("filtroEtapaHistorico");
  const situacao = document.getElementById("filtroSituacaoHistorico");
  atualizarOpcoes(
    etapa,
    [
      { valor: "Todas", rotulo: "Todas as etapas" },
      ...painel.etapas.map((grupo) => ({
        valor: grupo.etapa,
        rotulo: grupo.etapa,
      })),
    ],
    painel.etapa,
  );
  atualizarOpcoes(situacao, SITUACOES_PAINEL, painel.situacao);
  etapa.onchange = () => selecionar(etapa.value, situacao.value);
  situacao.onchange = () => selecionar(etapa.value, situacao.value);
  document.getElementById("btnLimparFiltrosHistorico").onclick = limpar;
  document.getElementById("painelTotalOS").textContent = String(
    painel.totais.quantidade,
  );
  document.getElementById("painelValorOS").textContent = textoValor(
    painel.totais,
  );
  document.getElementById("painelParadasOS").textContent = String(
    painel.situacoes.paradas,
  );
  document.getElementById("painelAtrasadasOS").textContent = String(
    painel.situacoes.atrasadas,
  );
  document.getElementById("painelSemValorOS").textContent = painel.totais
    .semValor
    ? `${painel.totais.semValor} OS sem valor identificado, fora da soma.`
    : "";
  document.getElementById("painelResultadoOS").textContent =
    `Mostrando ${Math.min(limite, painel.filtradas.length)} de ${painel.filtradas.length} OS filtradas. Base da busca/status: ${painel.totais.quantidade} OS.`;
  const quadro = document.getElementById("quadroEtapasHistorico");
  const existentes = new Map(
    [...quadro.children].map((btn) => [btn.dataset.etapa, btn]),
  );
  const desejados = new Set();
  let posicao = 0;
  for (const grupo of painel.etapas) {
    let btn = existentes.get(grupo.etapa);
    if (!btn) {
      btn = document.createElement("button");
      btn.type = "button";
      btn.className = "painel-etapa";
      btn.dataset.etapa = grupo.etapa;
      const nome = document.createElement("strong");
      const total = document.createElement("span");
      const valor = document.createElement("small");
      btn.append(nome, total, valor);
    }
    btn.children[0].textContent = grupo.etapa;
    btn.children[1].textContent = `${grupo.quantidade} OS`;
    btn.children[2].textContent = textoValor(grupo);
    btn.setAttribute("aria-pressed", String(painel.etapa === grupo.etapa));
    btn.onclick = () =>
      selecionar(
        painel.etapa === grupo.etapa ? "Todas" : grupo.etapa,
        painel.situacao,
      );
    desejados.add(btn);
    if (quadro.children[posicao] !== btn)
      quadro.insertBefore(btn, quadro.children[posicao] || null);
    posicao++;
  }
  for (const btn of [...quadro.children]) if (!desejados.has(btn)) btn.remove();
}
