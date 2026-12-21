// Identificadores de registros operacionais; não altera as chaves de fotos.
export function novoIdentificadorOperacional(root = globalThis) {
  if (root.crypto?.randomUUID) return root.crypto.randomUUID();
  if (!root.crypto?.getRandomValues)
    throw new Error(
      "Este navegador não permite gerar identificadores seguros. Nenhum registro foi criado.",
    );
  const bytes = root.crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}
