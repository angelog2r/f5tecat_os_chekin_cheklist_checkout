// Assinatura desenhada é uma evidência local, não assinatura digital autenticada.
// O vínculo é com os dados do documento: uma edição posterior não reutiliza a imagem.
function ordenar(valor) {
  if (Array.isArray(valor)) return valor.map(ordenar);
  if (valor && typeof valor === "object")
    return Object.fromEntries(
      Object.keys(valor)
        .sort()
        .map((k) => [k, ordenar(valor[k])]),
    );
  return valor;
}
export function contextoDocumentoOS(os) {
  const campos = [
    "numero",
    "status",
    "cliente",
    "aparelho",
    "entrega",
    "checkout",
    "checkin",
    "preOrcamento",
    "workflow",
    "registros",
    "pagamento",
    "checklist",
    "triagem",
    "diagnostico",
    "diagnosticoSaida",
    "fotos",
    "comodato",
    "observacaoPDF",
    "termosAceitos",
    "termosSnapshot",
    "evidencias",
    "criadoEm",
    "encerradoEm",
  ];
  const copia = Object.fromEntries(
    campos.filter((k) => os[k] !== undefined).map((k) => [k, os[k]]),
  );
  // Movimentação financeira não altera o conteúdo do comprovante.
  if (copia.workflow) {
    copia.workflow = { ...copia.workflow };
    delete copia.workflow.recebimentos;
  }
  // Senha não é parte do documento, nem deve ser persistida por esta funcionalidade.
  if (copia.aparelho) {
    copia.aparelho = { ...copia.aparelho };
    delete copia.aparelho.senha;
    delete copia.aparelho.padrao;
    delete copia.aparelho.sequenciaPadrao;
  }
  return JSON.stringify(ordenar(copia));
}
export function validarAssinaturaOS(valor) {
  if (valor == null) return undefined;
  if (
    !valor ||
    valor.versao !== 1 ||
    typeof valor.nome !== "string" ||
    !valor.nome.trim() ||
    valor.nome.trim().length > 200 ||
    typeof valor.data !== "string" ||
    !/^\d{4}-\d{2}-\d{2}T/.test(valor.data) ||
    !Number.isFinite(Date.parse(valor.data)) ||
    typeof valor.contextoSHA256 !== "string" ||
    !/^[a-f0-9]{64}$/.test(valor.contextoSHA256) ||
    typeof valor.imagem !== "string" ||
    valor.imagem.length > 200000 ||
    !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(
      valor.imagem,
    )
  )
    throw new Error("Assinatura local inválida.");
  return {
    versao: 1,
    nome: valor.nome.trim(),
    data: valor.data,
    contextoSHA256: valor.contextoSHA256,
    imagem: valor.imagem,
  };
}
export function criarAssinaturaOS(os, dados) {
  if (!["Concluído", "Entregue", "Cancelado", "Sem Reparo"].includes(os.status))
    throw new Error(
      "Conclua a OS antes de capturar a assinatura do documento final.",
    );
  if (os.assinatura)
    throw new Error(
      "Esta OS já possui evidência de assinatura. O registro anterior não será sobrescrito.",
    );
  return validarAssinaturaOS({ versao: 1, ...dados });
}
