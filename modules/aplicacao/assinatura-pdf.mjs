import {
  contextoDocumentoOS,
  validarAssinaturaOS,
} from "../assinatura-os.mjs?v=15";
import { sha256 } from "../../utils.mjs?v=15";
export async function adicionarAssinaturaPDF(
  doc,
  os,
  y,
  maxY,
  largura,
  margem,
) {
  if (!os.assinatura) return y;
  const assinatura = validarAssinaturaOS(os.assinatura);
  const corresponde =
    (await sha256(contextoDocumentoOS(os))) === assinatura.contextoSHA256;
  if (y > maxY - 50) {
    doc.addPage();
    y = 15;
  }
  doc.setFontSize(7);
  doc.setFont("helvetica", "normal");
  const texto = corresponde
    ? `Evidência de assinatura desenhada: ${assinatura.nome} · ${assinatura.data}. Não é assinatura digital autenticada.`
    : "Há assinatura preservada de outra versão desta OS. A imagem não foi aplicada a este conteúdo alterado.";
  const linhas = doc.splitTextToSize(texto, largura - 2 * margem);
  doc.text(linhas, margem, y);
  y += linhas.length * 4 + 2;
  if (corresponde) {
    if (y > maxY - 28) {
      doc.addPage();
      y = 15;
    }
    const w = Math.min(90, largura - 2 * margem);
    doc.addImage(assinatura.imagem, "PNG", margem, y, w, w / 3);
    y += w / 3 + 5;
  }
  return y;
}
