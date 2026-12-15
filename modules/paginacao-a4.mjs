// Planejamento em milímetros, exclusivo do A4. Blocos são medidos antes de
// desenhar: setores curtos permanecem inteiros; longos quebram entre blocos.
export function paginarSetoresA4(
  doc,
  setores,
  y,
  { maxY = 270, topo = 15, margem = 14, largura = 210 } = {},
) {
  const cabecalho = (titulo, continuacao = false) => {
    doc.setFillColor(235, 235, 235);
    doc.rect(margem, y - 4, largura - margem * 2, 7, "F");
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text(titulo + (continuacao ? " (continuação)" : ""), margem + 2, y + 1);
    y += 8;
  };
  const pagina = () => {
    doc.addPage();
    y = topo;
  };
  for (const setor of setores) {
    if (!setor.blocos.length) continue;
    const altura = 8 + setor.blocos.reduce((n, b) => n + b.altura, 0) + 3;
    if (altura <= maxY - topo && y + altura > maxY) pagina();
    else if (y + 8 + setor.blocos[0].altura > maxY) pagina();
    cabecalho(setor.titulo);
    for (const bloco of setor.blocos) {
      if (!(bloco.altura > 0) || bloco.altura > maxY - topo - 8)
        throw new Error(
          "Bloco A4 maior que uma página: subdivida-o antes de desenhar.",
        );
      if (y + bloco.altura > maxY) {
        pagina();
        cabecalho(setor.titulo, true);
      }
      bloco.desenhar(y);
      y += bloco.altura;
    }
    y += 3;
  }
  return y;
}
