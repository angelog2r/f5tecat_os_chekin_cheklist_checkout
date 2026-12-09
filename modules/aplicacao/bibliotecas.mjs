// bibliotecas: contratos ES explícitos, sem efeitos na importação.
import { BASE_RECURSOS } from "./contexto.mjs?v=1";

export const bibliotecasLocais = new Map();

export function carregarBibliotecaLocal(caminho, disponivel) {
  if (disponivel()) return Promise.resolve(true);
  if (!bibliotecasLocais.has(caminho)) {
    // Promise compartilhada: chamadas simultâneas não duplicam script nem download.
    const promessa = new Promise((resolve) => {
      const script = document.createElement("script");
      script.src = new URL(caminho, BASE_RECURSOS).href;
      script.async = true;
      let timer;
      const terminar = (sucesso) => {
        clearTimeout(timer);
        script.onload = script.onerror = null;
        if (!sucesso) {
          script.remove();
          bibliotecasLocais.delete(caminho);
        }
        resolve(sucesso);
      };
      script.onload = () => terminar(Boolean(disponivel()));
      script.onerror = () => terminar(false);
      timer = setTimeout(() => terminar(false), 15000);
      document.head.appendChild(script);
    });
    bibliotecasLocais.set(caminho, promessa);
  }
  return bibliotecasLocais.get(caminho);
}

export function carregarJSPDF() {
  return carregarBibliotecaLocal("./vendor/jspdf.umd.min.js", () =>
    Boolean(window.jspdf?.jsPDF),
  );
}

export async function gerarQRCodeDataURL(texto) {
  await carregarBibliotecaLocal(
    "./vendor/qrcode.min.js",
    () => typeof QRCode !== "undefined",
  );
  if (typeof QRCode === "undefined") {
    console.warn("QRCode lib não carregada");
    return null;
  }
  if (typeof QRCode.toDataURL === "function") {
    return new Promise((resolve) => {
      try {
        QRCode.toDataURL(
          texto,
          {
            width: 400,
            margin: 1,
            color: { dark: "#000000", light: "#ffffff" },
          },
          (err, url) => {
            if (err) {
              console.warn("QR code falhou:", err);
              resolve(null);
              return;
            }
            resolve(url);
          },
        );
      } catch (e) {
        console.warn("QR code exception:", e);
        resolve(null);
      }
    });
  }
  const cont = document.createElement("div");
  cont.style.cssText =
    "position:fixed;left:-9999px;top:-9999px;visibility:hidden;";
  document.body.appendChild(cont);
  try {
    new QRCode(cont, {
      text: texto,
      width: 256,
      height: 256,
      colorDark: "#000000",
      colorLight: "#ffffff",
      correctLevel: QRCode.CorrectLevel?.M,
    });
    const canvas = cont.querySelector("canvas");
    if (canvas) return canvas.toDataURL("image/png");
    const img = cont.querySelector("img");
    return img?.src || null;
  } catch (e) {
    console.warn("QR code exception:", e);
    return null;
  } finally {
    cont.remove();
  }
}
