import { validarLinkFotoPublica } from "./fotos-links.mjs?v=12";

// Adaptadores explícitos: importar este módulo não faz uploads nem lê dados locais.
export async function uploadFotoPublica(
  arquivo,
  { fetch, FormData, AbortController, setTimeout, clearTimeout },
) {
  // OnlyFiles solicita retenção "Forever" (best-effort); os demais provedores são alternativas.
  // POST multipart simples, sem headers customizados, para evitar preflight desnecessário.
  // 0x0.st desativou uploads; links legados ainda são reconhecidos, mas não há novos envios.
  const provedores = [
    {
      id: "onlyfiles",
      nome: "OnlyFiles",
      endpoint: "https://api.onlyfiles.com/v1/upload",
      campo: "file",
      origem: "https://api.onlyfiles.com",
      timeout: 45000,
    },
    {
      id: "tmpfiles",
      nome: "Tmpfiles",
      endpoint: "https://tmpfiles.org/api/v1/upload",
      campo: "file",
      origem: "https://tmpfiles.org",
      timeout: 45000,
    },
    {
      id: "litterbox",
      nome: "Litterbox",
      endpoint: "https://litterbox.catbox.moe/resources/internals/api.php",
      campo: "fileToUpload",
      origem: "https://litterbox.catbox.moe",
      timeout: 45000,
    },
    {
      id: "catbox",
      nome: "Catbox",
      endpoint: "https://catbox.moe/user/api.php",
      campo: "fileToUpload",
      origem: "https://catbox.moe",
    },
  ];
  const falhas = [];
  for (const provedor of provedores) {
    for (
      let tentativa = 0;
      tentativa < (provedor.id === "litterbox" ? 2 : 1);
      tentativa++
    ) {
      const controller = new AbortController();
      const timeout = setTimeout(
        () => controller.abort(),
        provedor.timeout || 15000,
      );
      try {
        const dados = new FormData();
        if (["litterbox", "catbox"].includes(provedor.id))
          dados.append("reqtype", "fileupload");
        if (provedor.id === "litterbox") dados.append("time", "72h");
        if (provedor.id === "onlyfiles") dados.append("expire", "0");
        dados.append(provedor.campo, arquivo, "foto.jpg");
        // Restaura redirecionamentos normais do fetch antigo. A CSP limita os
        // destinos de rede; a resposta final ainda precisa ser do mesmo provedor.
        const resposta = await fetch(provedor.endpoint, {
          method: "POST",
          body: dados,
          signal: controller.signal,
          mode: "cors",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "follow",
        });
        if (!resposta.ok) {
          if (
            provedor.id === "litterbox" &&
            resposta.status >= 500 &&
            tentativa === 0
          ) {
            await new Promise((resolve) => setTimeout(resolve, 600));
            continue; // Falha transitória: uma repetição, com novo FormData/AbortController.
          }
          falhas.push(`${provedor.nome}: HTTP ${resposta.status}`);
          break;
        }
        if (resposta.url && new URL(resposta.url).origin !== provedor.origem) {
          falhas.push(`${provedor.nome}: redirecionamento inesperado`);
          break;
        }
        let valor;
        if (provedor.id === "onlyfiles") {
          const dadosResposta = await resposta.json();
          if (dadosResposta?.status !== true) {
            const detalhe = String(
              dadosResposta?.error?.message ||
                "resposta sem confirmação de sucesso",
            )
              .replace(/[\r\n<>]/g, " ")
              .slice(0, 160);
            falhas.push(`${provedor.nome}: ${detalhe}`);
            break;
          }
          valor = dadosResposta?.data?.file?.url?.full;
        } else if (provedor.id === "tmpfiles") {
          const dadosResposta = await resposta.json();
          valor = dadosResposta?.data?.url;
          if (!valor && (dadosResposta?.message || dadosResposta?.error)) {
            const detalhe = String(dadosResposta.message || dadosResposta.error)
              .replace(/[\r\n<>]/g, " ")
              .slice(0, 160);
            falhas.push(`${provedor.nome}: ${detalhe}`);
            break;
          }
        } else valor = await resposta.text();
        const url = validarLinkFotoPublica(valor, provedor.id);
        if (url) return url;
        falhas.push(`${provedor.nome}: resposta sem link válido`);
      } catch {
        falhas.push(
          `${provedor.nome}: ${controller.signal.aborted ? "tempo limite" : "rede/CORS ou resposta inválida"}`,
        );
      } finally {
        clearTimeout(timeout);
      }
      break;
    }
  }
  throw new Error(
    `Não foi possível gerar o link da foto. ${falhas.join("; ")}. Nenhum laudo foi marcado como enviado. Alguns arquivos podem já ter sido hospedados. Confira sua conexão e tente enviar novamente. As fotos continuam selecionadas para uma nova tentativa.`,
  );
}
