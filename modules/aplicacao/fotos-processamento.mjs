// fotos-processamento: contratos ES explícitos, sem efeitos na importação.
import {
  LIMITE_FOTO_PIXELS,
  validarCabecalhoFoto,
  validarTamanhoFoto,
} from "./contexto.mjs?v=12";

import { obterFotoReutilizadaComodato } from "./comodato.mjs?v=12";

export const cacheFotosProcessadas = new WeakMap();

export const cacheFotosBase64 = new WeakMap();

export async function converterFotoBase64(inputId) {
  const reutilizada = obterFotoReutilizadaComodato(inputId);
  if (reutilizada) return reutilizada;
  const input = document.getElementById(inputId);
  if (!input || !input.files || !input.files[0]) return null;
  return processarFotoArquivo(
    input.files[0],
    input.labels?.[0]?.textContent.trim() || inputId,
  );
}

export async function processarFotoArquivo(file, nome = "foto") {
  validarTamanhoFoto(file);
  if (cacheFotosProcessadas.has(file)) return cacheFotosProcessadas.get(file);
  const orientacao = `Selecione novamente "${nome}" em JPEG, PNG ou WebP (exporte HEIC/HEIF para JPEG se necessário).`;
  const processamento = new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const dados = e.target.result;
        if (typeof dados !== "string" || !/^data:[^,]*;base64,/i.test(dados))
          throw new Error(orientacao);
        const inicio = dados.indexOf(",") + 1;
        const cabecalho = atob(dados.slice(inicio, inicio + 349528)); // no máximo ~256 KiB
        validarCabecalhoFoto(
          Uint8Array.from(cabecalho, (c) => c.charCodeAt(0)),
        );
      } catch (erro) {
        reject(erro);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          let w = img.naturalWidth || img.width,
            h = img.naturalHeight || img.height;
          const max = 800;
          if (
            !Number.isInteger(w) ||
            !Number.isInteger(h) ||
            w <= 0 ||
            h <= 0 ||
            w > 16384 ||
            h > 16384 ||
            w * h > LIMITE_FOTO_PIXELS
          )
            throw new Error(
              "A foto excede os limites de resolução. Reduza a imagem antes de selecionar.",
            );
          if (w > max || h > max) {
            const ratio = Math.min(max / w, max / h);
            w *= ratio;
            h *= ratio;
          }
          canvas.width = w;
          canvas.height = h;
          canvas.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL("image/jpeg", 0.6));
        } catch (error) {
          reject(error);
        }
      };
      img.onerror = () =>
        reject(
          new Error(`Não foi possível decodificar a imagem. ${orientacao}`),
        );
      img.src = e.target.result;
    };
    reader.onerror = () =>
      reject(new Error(`Não foi possível ler o arquivo. ${orientacao}`));
    reader.onabort = () =>
      reject(new Error(`A leitura da foto foi interrompida. ${orientacao}`));
    reader.readAsDataURL(file);
  });
  cacheFotosProcessadas.set(file, processamento);
  try {
    const base64 = await processamento;
    cacheFotosBase64.set(file, base64);
    return base64;
  } catch (erro) {
    cacheFotosProcessadas.delete(file);
    throw erro;
  }
}

export async function capturarFotosEtapa(
  ids,
  anteriores = [],
  indicesAnteriores = {},
) {
  const fotos = [...anteriores],
    indices = { ...indicesAnteriores };
  // Históricos legados não têm mapa; estabeleça as posições antes de substituir
  // uma foto, para que as demais continuem disponíveis após o salvamento.
  if (!Object.keys(indices).length && anteriores.length) {
    ids
      .filter((id) => !id.startsWith("comodato"))
      .forEach((id, i) => {
        if (i < anteriores.length) indices[id] = i;
      });
  }
  for (const id of ids) {
    const base64 = await converterFotoBase64(id);
    if (base64) {
      const idxAnt = indices[id];
      const compartilhado = Object.entries(indices).some(
        ([k, v]) => k !== id && v === idxAnt,
      );
      if (
        Number.isInteger(idxAnt) &&
        idxAnt >= 0 &&
        idxAnt < fotos.length &&
        !compartilhado
      ) {
        fotos[idxAnt] = base64;
      } else {
        let indice = fotos.indexOf(base64);
        if (indice < 0) {
          indice = fotos.length;
          fotos.push(base64);
        }
        indices[id] = indice;
      }
    }
  }
  return { fotos, indices };
}
