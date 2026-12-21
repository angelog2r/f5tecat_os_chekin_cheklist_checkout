// Gráfico de barras do Financeiro (SVG inline, sem bibliotecas). Mobile-first:
// funciona na largura do celular, com seleção de barra e legenda por cor.
const CORES = {
  custoRepassadoCentavos: "#7c5cff",
  lucroMaoDeObraCentavos: "#2bb673",
  revendaCentavos: "#f2a93b",
};
const ROTULOS = {
  custoRepassadoCentavos: "Custo repassado",
  lucroMaoDeObraCentavos: "Lucro de mão de obra",
  revendaCentavos: "Revenda",
};

const fmtMoeda = (c) =>
  (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

function curto(chave) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(chave)) {
    const [, mes, dia] = chave.split("-");
    return `${dia}/${mes}`;
  }
  if (/^\d{4}-W/.test(chave) || /^\d{4}-\d{2}$/.test(chave))
    return chave.slice(5).replace("-", "/");
  return chave;
}

export function renderizarGraficoVendas(container, serie, opcoes = {}) {
  const d = container.ownerDocument;
  container.replaceChildren();
  if (!serie.length) {
    const vazio = d.createElement("p");
    vazio.className = "grafico-vazio";
    vazio.textContent = "Sem movimento no período selecionado.";
    container.append(vazio);
    return;
  }
  const largura = 320,
    altura = 170,
    margemEsq = 8,
    margemDir = 8,
    margemTopo = 10,
    margemBase = 34;
  const svg = d.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
  svg.setAttribute("role", "group");
  svg.setAttribute(
    "aria-label",
    `Gráfico de vendas com ${serie.length} barras por ${opcoes.rotuloPeriodo || "período"}.`,
  );
  svg.classList.add("grafico-vendas-svg");
  const chaves = [
    "custoRepassadoCentavos",
    "lucroMaoDeObraCentavos",
    "revendaCentavos",
  ];
  const somaPositiva = (b) => chaves.reduce((s, c) => s + Math.max(0, b[c]), 0);
  const somaNegativa = (b) =>
    chaves.reduce((s, c) => s + Math.max(0, -b[c]), 0);
  const maximo = Math.max(...serie.map(somaPositiva), 0);
  const minimo = Math.max(...serie.map(somaNegativa), 0);
  const escala = maximo + minimo || 1;
  const area = largura - margemEsq - margemDir;
  const larguraBarra = Math.max(6, Math.floor((area / serie.length) * 0.62));
  const espaco = area / serie.length;
  const alturaUtil = altura - margemBase - margemTopo;
  const baseY = margemTopo + (maximo / escala) * alturaUtil;
  serie.forEach((b, i) => {
    const x = margemEsq + espaco * i + (espaco - larguraBarra) / 2;
    let acima = baseY,
      abaixo = baseY;
    const segmentos = [
      ["custoRepassadoCentavos", b.custoRepassadoCentavos],
      ["lucroMaoDeObraCentavos", b.lucroMaoDeObraCentavos],
      ["revendaCentavos", b.revendaCentavos],
    ];
    for (const [chave, centavos] of segmentos) {
      if (!centavos) continue;
      const h = Math.max(1, (Math.abs(centavos) / escala) * alturaUtil);
      const rect = d.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("x", x);
      rect.setAttribute("y", centavos > 0 ? acima - h : abaixo);
      rect.setAttribute("width", larguraBarra);
      rect.setAttribute("height", h);
      rect.setAttribute("fill", CORES[chave]);
      if (opcoes.selecionado === b.chave) {
        rect.setAttribute("stroke", "#111");
        rect.setAttribute("stroke-width", "2");
      }
      rect.classList.add("grafico-barra");
      rect.setAttribute("role", "button");
      rect.setAttribute("tabindex", "0");
      rect.setAttribute(
        "aria-label",
        `${curto(b.chave)}: ${ROTULOS[chave]}, ${fmtMoeda(centavos)}. Ver detalhes.`,
      );
      rect.dataset.chave = b.chave;
      svg.append(rect);
      if (centavos > 0) acima -= h;
      else abaixo += h;
    }
    const rotulo = d.createElementNS("http://www.w3.org/2000/svg", "text");
    rotulo.setAttribute("x", x + larguraBarra / 2);
    rotulo.setAttribute("y", altura - 20);
    rotulo.setAttribute("text-anchor", "middle");
    rotulo.setAttribute("font-size", serie.length > 10 ? "7" : "9");
    rotulo.textContent = curto(b.chave);
    svg.append(rotulo);
    const valor = d.createElementNS("http://www.w3.org/2000/svg", "text");
    valor.setAttribute("x", x + larguraBarra / 2);
    valor.setAttribute("y", altura - 8);
    valor.setAttribute("text-anchor", "middle");
    valor.setAttribute("font-size", serie.length > 10 ? "6.5" : "8");
    valor.textContent = (b.totalCentavos / 100).toLocaleString("pt-BR", {
      notation: "compact",
      maximumFractionDigits: 1,
    });
    svg.append(valor);
  });
  const legenda = d.createElement("p");
  legenda.className = "grafico-legenda";
  // Bolinhas coloridas acessíveis (a cor sozinha não comunica em leitor de tela).
  legenda.replaceChildren(
    ...Object.entries(ROTULOS).flatMap(([chave, rotulo]) => {
      const ponto = d.createElement("span");
      ponto.className = `grafico-ponto grafico-ponto-${chave === "custoRepassadoCentavos" ? "custo" : chave === "lucroMaoDeObraCentavos" ? "lucro" : "revenda"}`;
      ponto.setAttribute("aria-hidden", "true");
      return [ponto, d.createTextNode(` ${rotulo} `)];
    }),
  );
  const detalhe = d.createElement("p");
  detalhe.className = "grafico-detalhe";
  detalhe.setAttribute("role", "status");
  const atualizarDetalhe = (chave) => {
    const b = serie.find((x) => x.chave === chave);
    detalhe.textContent = b
      ? `${opcoes.rotuloBucket ? opcoes.rotuloBucket(b.chave) : b.chave} — total ${fmtMoeda(b.totalCentavos)} · custo repassado ${fmtMoeda(b.custoRepassadoCentavos)} · lucro de mão de obra ${fmtMoeda(b.lucroMaoDeObraCentavos)} · revenda ${fmtMoeda(b.revendaCentavos)}`
      : "";
  };
  const selecionar = (chave) => {
    if (!chave) return;
    atualizarDetalhe(chave);
    opcoes.aoSelecionar?.(chave);
  };
  svg.addEventListener("click", (ev) => selecionar(ev.target?.dataset?.chave));
  svg.addEventListener("keydown", (ev) => {
    if (!["Enter", " "].includes(ev.key) || !ev.target?.dataset?.chave) return;
    ev.preventDefault();
    selecionar(ev.target.dataset.chave);
  });
  if (opcoes.selecionado) atualizarDetalhe(opcoes.selecionado);
  container.append(svg, legenda, detalhe);
}
