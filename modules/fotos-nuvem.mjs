// Contratos de fotos no bucket privado da nuvem (modo sombra).
// O fluxo de captura, a exibição local e a foto original não passam por aqui:
// somente a cópia comprimida sobe ao bucket privado, e só volta como URL
// assinada curta. Importar este módulo não lê nem grava nada.
export const LARGURA_MAX_FOTO_NUVEM = 1280,
  QUALIDADE_FOTO_NUVEM = 0.72,
  SEGUNDOS_URL_ASSINADA = 3600,
  FOTO_MAX_BYTES = 5 * 1024 * 1024;

export function extrairDataURLFoto(dataURL) {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    String(dataURL || ""),
  );
  if (!m) return null;
  const binario = m[2],
    bytes = new Uint8Array((binario.length / 4) * 3);
  let n = 0;
  for (let i = 0; i < binario.length; i += 4) {
    const a =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".indexOf(
          binario[i],
        ),
      b =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".indexOf(
          binario[i + 1],
        ),
      c =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".indexOf(
          binario[i + 2],
        ),
      d =
        "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".indexOf(
          binario[i + 3],
        );
    bytes[n++] = (a << 2) | (b >> 4);
    if (c >= 0) bytes[n++] = ((b & 15) << 4) | (c >> 2);
    if (d >= 0) bytes[n++] = ((c & 3) << 6) | d;
  }
  return { mimeType: m[1], bytes: bytes.slice(0, n) };
}

export function validarCaminhoFotoNuvem(caminho) {
  return (
    typeof caminho === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{64}\.jpg$/.test(
      caminho,
    )
  );
}

export function montarCaminhoFotoNuvem(empresa, os, hash) {
  const caminho = `${empresa}/${os}/${hash}.jpg`;
  if (!validarCaminhoFotoNuvem(caminho))
    throw new Error("Caminho de foto da nuvem inválido.");
  return caminho;
}

// URL assinada curta: https no projeto, caminho do bucket privado e assinatura.
// Nada fora desse formato é exibido como foto da nuvem.
export function validarURLAssinadaNuvem(valor) {
  try {
    const u = new URL(String(valor));
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.hash ||
      !/^\/storage\/v1\/object\/sign\/f5-fotos\/[0-9a-f-]+\/[0-9a-f-]+\/[0-9a-f]{64}\.jpg$/.test(
        u.pathname,
      )
    )
      return null;
    const params = [...u.searchParams.keys()];
    if (!params.length || params.some((p) => p !== "token")) return null;
    return u.href;
  } catch {
    return null;
  }
}

// Compressão da cópia: reduz para no máximo LARGURA_MAX_FOTO_NUVEM e regrava
// como JPEG. Adaptadores explícitos para testar sem navegador.
export async function comprimirFotoNuvem(dataURL, adaptadores) {
  const { createImageBitmap, criarCanvasBlob, larguraMax, qualidade } = {
    larguraMax: LARGURA_MAX_FOTO_NUVEM,
    qualidade: QUALIDADE_FOTO_NUVEM,
    ...adaptadores,
  };
  const bitmap = await createImageBitmap(dataURL);
  const escala = Math.min(1, larguraMax / Math.max(bitmap.width, 1)),
    largura = Math.max(1, Math.round(bitmap.width * escala)),
    altura = Math.max(1, Math.round(bitmap.height * escala));
  const blob = await criarCanvasBlob(bitmap, largura, altura, qualidade);
  if (!blob || !blob.size) throw new Error("Compressão da foto falhou.");
  if (blob.size > FOTO_MAX_BYTES)
    throw new Error("Cópia comprimida acima do limite de 5 MiB.");
  return { blob, largura, altura };
}

export async function hashBytesFoto(bytes, crypto) {
  const resumo = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(resumo)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
