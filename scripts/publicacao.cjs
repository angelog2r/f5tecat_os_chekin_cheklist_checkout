"use strict";
// Publicador único do site. Decisão do Angelo: o rollback byte a byte das
// versões antigas foi aposentado — a volta atrás é pelo GitHub. Este script
// valida a origem publicada contra o baseline fixo e gera o candidato limpo
// (somente arquivos públicos do build, sem cadeia de snapshots).
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto");
const BASELINE = require("./producao-base.json");
const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
function arquivos(dir, base = "") {
  return fs
    .readdirSync(path.join(dir, base), { withFileTypes: true })
    .flatMap((e) => {
      const f = path.posix.join(base, e.name);
      if (e.isSymbolicLink()) throw new Error("Link simbólico recusado.");
      return e.isDirectory() ? arquivos(dir, f) : [f];
    });
}
function caminho(f) {
  if (
    typeof f !== "string" ||
    !/^[a-zA-Z0-9_./-]+$/.test(f) ||
    f.split("/").some((v) => !v || v === "." || v === "..")
  )
    throw new Error("Caminho inválido.");
  return f;
}
function destinoSeguro(origens, destino) {
  const b = path.resolve(destino);
  for (const origem of origens) {
    const a = path.resolve(origem);
    if (a === b || a.startsWith(b + path.sep) || b.startsWith(a + path.sep))
      throw new Error("Destino destrutivo recusado.");
  }
  if (fs.existsSync(destino)) throw new Error("Destino já existe.");
}
/** A origem publicada precisa ser exatamente a produção conhecida do baseline. */
function conferirProducao(origem, baseline = BASELINE) {
  for (const r of baseline.atuais) {
    caminho(r.arquivo);
    const f = path.join(origem, r.arquivo);
    if (!fs.existsSync(f) || hash(fs.readFileSync(f)) !== r.sha256)
      throw new Error(
        "Produção divergente do baseline; interrompa e revise antes de publicar: " +
          r.arquivo,
      );
  }
  return { conferidos: baseline.atuais.length, commit: baseline.commit };
}
function preparar(origem, build, destino, { baseline = BASELINE } = {}) {
  destinoSeguro([origem, build], destino);
  const novos = arquivos(build);
  if (
    JSON.stringify([...novos].sort()) !==
    JSON.stringify([...require("./public-files.cjs")].sort())
  )
    throw new Error("Lista pública divergente.");
  const cfg = fs.readFileSync(path.join(build, "config.mjs"), "utf8");
  for (const texto of [
    'versao: "1.31.0"',
    '"f5tec_os_history_v1"',
    '"f5tec_os_rascunho_v1"',
    '"f5tec_fotos_rascunho_v1"',
  ])
    if (!cfg.includes(texto))
      throw new Error("Versão ou namespace principal divergente.");
  const html = fs.readFileSync(
    path.join(build, "dark-tech/index.html"),
    "utf8",
  );
  if (
    !/endereco-principal\.mjs\?v=26(?:&build=[a-f0-9]{20})?/.test(html) ||
    html.includes("app-entry.mjs")
  )
    throw new Error("Segundo aplicativo recusado.");
  conferirProducao(origem, baseline);
  fs.mkdirSync(destino, { recursive: true });
  for (const f of novos) {
    caminho(f);
    const alvo = path.join(destino, f);
    fs.mkdirSync(path.dirname(alvo), { recursive: true });
    fs.copyFileSync(path.join(build, f), alvo);
  }
  return { entrega: "unica", arquivos: novos.length };
}
if (require.main === module) {
  const [acao, a, b, c] = process.argv.slice(2);
  if (acao === "preparar") console.log(preparar(a, b, c));
  else
    throw new Error(
      "Use preparar origem build destino (o rollback byte a byte foi aposentado; a volta atrás é pelo GitHub).",
    );
}
module.exports = {
  preparar,
  conferirProducao,
  caminho,
  arquivos,
  hash,
};
