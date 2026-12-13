"use strict";
const fs = require("node:fs");
const path = require("node:path");
const { renderLaboratorio } = require("./laboratorio.cjs");
const root = path.resolve(__dirname, "..");
const files = new Set(require("./public-files.cjs"));
const generated = new Set([
  "dark-tech/index.html",
  "dark-tech/politica-privacidade.html",
]);
function redirecionamentoAntigo(file) {
  const privacidade = file.endsWith("politica-privacidade.html");
  const alvo = privacidade ? "../politica-privacidade.html" : "../";
  return Buffer.from(
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; base-uri 'none'; form-action 'none'"><title>F5 Tec — endereço principal</title></head><body><h1>Um único sistema F5 Tec</h1><p>Este endereço foi unificado ao principal. Os dados antigos deste navegador não foram apagados. Na Área técnica do principal, use “Conferir dados da base anterior”.</p><a id="enderecoPrincipal" href="${alvo}">Abrir sistema principal</a><script type="module" src="../modules/endereco-principal.mjs?v=26"></script></body></html>`,
  );
}
function readPublicFile(file, { compatibilidade = false } = {}) {
  if (!files.has(file))
    throw new Error(`Arquivo fora da lista pública: ${file}`);
  if (generated.has(file) && !compatibilidade)
    return redirecionamentoAntigo(file);
  if (generated.has(file)) {
    const source = fs.readFileSync(
      path.join(root, file.slice("dark-tech/".length)),
      "utf8",
    );
    return Buffer.from(renderLaboratorio(file, source));
  }
  return fs.readFileSync(path.join(root, file));
}
module.exports = { readPublicFile, generated };
