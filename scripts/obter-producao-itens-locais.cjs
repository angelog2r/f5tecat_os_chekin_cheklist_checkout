"use strict";
// Somente arquivos estáticos públicos, nunca armazenamento de usuário ou API externa.
const fs = require("node:fs"),
  path = require("node:path");
const {
  hash,
  caminho,
  SHA_ANTERIOR,
  MANIFESTO_ANTERIOR,
  conferirAnterior,
} = require("./publicacao-itens-locais.cjs");
const URL_PRODUCAO =
  "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/";
async function obter(destino, transportar = fetch) {
  if (fs.existsSync(destino)) throw new Error("Destino já existe.");
  async function baixar(arquivo, sha) {
    caminho(arquivo);
    let erro;
    for (let tentativa = 0; tentativa < 3; tentativa++) {
      try {
        const r = await transportar(
          new URL(arquivo + "?entrega=itens-1-27", URL_PRODUCAO),
          { redirect: "error", signal: AbortSignal.timeout(20000) },
        );
        if (!r.ok) throw new Error(`HTTP ${r.status}: ${arquivo}`);
        const b = Buffer.from(await r.arrayBuffer());
        if (b.length > 10 * 1024 * 1024 || hash(b) !== sha) {
          let diagnostico = "";
          if (arquivo === MANIFESTO_ANTERIOR && b.length <= 1024 * 1024) {
            try {
              const m = JSON.parse(b),
                esperado = require("./producao-126-raiz.json");
              const atuais = new Map(
                m.atuais.map((r) => [r.arquivo, r.sha256]),
              );
              const divergencias = esperado.atuais
                .filter((r) => atuais.get(r.arquivo) !== r.sha256)
                .map((r) => r.arquivo);
              const extras = [...atuais.keys()].filter(
                (f) => !esperado.atuais.some((r) => r.arquivo === f),
              );
              const areas = [
                ...new Set(
                  m.preservados.map((r) =>
                    r.arquivo.split("/").slice(0, 2).join("/"),
                  ),
                ),
              ];
              diagnostico =
                "; diagnóstico " +
                JSON.stringify({
                  formato: m.formato,
                  versao: m.versao,
                  atuais: m.atuais.length,
                  anteriores: m.anteriores.length,
                  preservados: m.preservados.length,
                  divergencias,
                  extras,
                  areas,
                });
            } catch {
              diagnostico = "; manifesto sem estrutura esperada";
            }
          }
          throw new Error(
            `Hash/tamanho divergente: ${arquivo}; esperado ${sha}; recebido ${hash(b)} (${b.length} bytes)${diagnostico}`,
          );
        }
        return b;
      } catch (e) {
        erro = e;
      }
    }
    throw erro;
  }
  const manifesto = await baixar(MANIFESTO_ANTERIOR, SHA_ANTERIOR),
    m = JSON.parse(manifesto);
  if (m.formato !== 1 || m.versao !== "1.26.0")
    throw new Error("Manifesto incompatível.");
  const tarefas = [
    { arquivo: MANIFESTO_ANTERIOR, conteudo: manifesto },
    ...m.atuais,
    ...m.preservados,
    ...m.anteriores.map((r) => ({
      ...r,
      arquivo: "recuperacao/antes-1.26.0/site/" + r.arquivo + ".snapshot",
    })),
  ];
  const vistos = new Set();
  for (const r of tarefas) {
    caminho(r.arquivo);
    if (vistos.has(r.arquivo)) throw new Error("Arquivo repetido.");
    vistos.add(r.arquivo);
  }
  fs.mkdirSync(destino, { recursive: true });
  let i = 0;
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      for (;;) {
        const r = tarefas[i++];
        if (!r) return;
        const b = r.conteudo || (await baixar(r.arquivo, r.sha256));
        fs.mkdirSync(path.dirname(path.join(destino, r.arquivo)), {
          recursive: true,
        });
        fs.writeFileSync(path.join(destino, r.arquivo), b);
      }
    }),
  );
  conferirAnterior(destino);
  return { arquivos: tarefas.length, manifesto: SHA_ANTERIOR };
}
if (require.main === module)
  obter(process.argv[2] || ".cache/producao-publicada")
    .then(console.log)
    .catch((e) => {
      console.error(e.message);
      if (process.env.GITHUB_ACTIONS === "true")
        console.error(
          "::error::" +
            e.message
              .replaceAll("%", "%25")
              .replaceAll("\r", "%0D")
              .replaceAll("\n", "%0A"),
        );
      process.exitCode = 1;
    });
module.exports = { obter, URL_PRODUCAO };
