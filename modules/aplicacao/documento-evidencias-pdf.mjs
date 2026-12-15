// Conteúdo textual congelado da OS, não o HTML atual da empresa.
export function adicionarEvidenciasTermosPDF(
  doc,
  os,
  y,
  maxY,
  largura,
  margem,
) {
  const linhas = paragrafosEvidenciasPDF(os);
  if (!linhas.length) return y;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  const altura = 3.5;
  for (const paragrafo of linhas)
    for (const linha of doc.splitTextToSize(
      paragrafo || " ",
      largura - 2 * margem,
    )) {
      if (y > maxY - altura) {
        doc.addPage();
        y = 15;
      }
      doc.text(linha, margem, y);
      y += altura;
    }
  return y + 4;
}

export function paragrafosEvidenciasPDF(os) {
  const linhas = [];
  for (const [etapa, s] of Object.entries(os.evidencias || {})) {
    if (!["entrada", "saida"].includes(etapa)) continue;
    const ap = s.dados.aparelho || {};
    linhas.push(
      `EVIDÊNCIA CONGELADA DE ${etapa === "entrada" ? "ENTRADA" : "SAÍDA"} · registro local ${s.capturadoEm}`,
    );
    linhas.push(
      `Aparelho no registro: ${[ap.tipo, ap.marca, ap.modelo, ap.cor].filter(Boolean).join(" · ")}`,
    );
    if (ap.estadoEntrada) linhas.push(`Estado: ${ap.estadoEntrada}`);
    if (etapa === "entrada")
      for (const [pergunta, resposta] of Object.entries(s.dados.triagem || {}))
        linhas.push(`${pergunta}: ${resposta || "Não informado"}`);
  }
  if (os.termosSnapshot) {
    linhas.push(
      `TERMOS · ${os.termosSnapshot.versao} · texto registrado em ${os.termosSnapshot.capturadoEm}`,
    );
    linhas.push(
      "O snapshot preserva o texto disponível no registro; não autentica identidade, leitura ou aceite.",
    );
    linhas.push(...os.termosSnapshot.texto.split("\n"));
  }
  return linhas;
}
