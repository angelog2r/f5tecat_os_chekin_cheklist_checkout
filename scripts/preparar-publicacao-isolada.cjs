"use strict";
// Nova publicação, sem reutilizar/sobrescrever o publicador congelado 1.20.0.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const versao = "1.24.0",
  prefixo = "homologacao/" + versao;
function arquivos(dir, base = "") {
  return fs
    .readdirSync(path.join(dir, base), { withFileTypes: true })
    .flatMap((e) => {
      const f = path.posix.join(base, e.name);
      if (e.isSymbolicLink()) throw new Error("Link simbólico não permitido.");
      return e.isDirectory() ? arquivos(dir, f) : [f];
    });
}
function preparar(producao, build, destino, alvo = versao) {
  if (!["1.24.0", "1.24.1", "1.24.2", "1.24.3"].includes(alvo))
    throw new Error("Versão não autorizada neste publicador.");
  const prefixo = "homologacao/" + alvo;
  const namespace = "f5tec_homologacao_" + alvo.replaceAll(".", "") + "_";
  if (
    alvo === "1.24.1" &&
    !fs.existsSync(path.join(producao, "homologacao/1.24.0/index.html"))
  )
    throw new Error(
      "A origem precisa incluir a homologação 1.24.0 já publicada.",
    );
  if (
    alvo === "1.24.2" &&
    !fs.existsSync(path.join(producao, "homologacao/1.24.1/index.html"))
  )
    throw new Error(
      "A origem precisa incluir a homologação 1.24.1 já publicada.",
    );
  if (
    alvo === "1.24.3" &&
    !fs.existsSync(path.join(producao, "homologacao/1.24.2/index.html"))
  )
    throw new Error(
      "A origem precisa incluir a homologação 1.24.2 já publicada.",
    );
  for (const dir of [producao, build])
    if (!fs.existsSync(path.join(dir, "index.html")))
      throw new Error("Build sem index.html.");
  const dest = path.resolve(destino);
  for (const dir of [producao, build])
    if (
      dest === path.resolve(dir) ||
      dest.startsWith(path.resolve(dir) + path.sep)
    )
      throw new Error("Destino não pode estar dentro da origem.");
  if (fs.existsSync(destino)) throw new Error("O destino já existe.");
  if (fs.existsSync(path.join(producao, prefixo)))
    throw new Error("Versão já publicada; não sobrescrever.");
  const config = fs.readFileSync(path.join(build, "config.mjs"), "utf8");
  if (!config.includes('versao: "' + alvo + '"'))
    throw new Error("Publicador exclusivo de " + alvo + ".");
  if (!fs.existsSync(path.join(producao, "homologacao/1.20.0/index.html")))
    throw new Error(
      "A origem precisa incluir a homologação 1.20.0 já publicada.",
    );
  const lista = arquivos(producao);
  arquivos(build);
  fs.cpSync(producao, destino, { recursive: true });
  const teste = path.join(destino, prefixo);
  fs.cpSync(build, teste, { recursive: true });
  for (const file of ["config.mjs", "modules/rascunho-fotos.mjs"]) {
    const p = path.join(teste, file);
    let s = fs.readFileSync(p, "utf8");
    s = s
      .replaceAll('"f5tec_', '"' + namespace)
      .replaceAll("/^f5tec_", "/^" + namespace);
    if (file === "config.mjs")
      s = s.replaceAll(
        "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/",
        "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/" +
          prefixo +
          "/",
      );
    fs.writeFileSync(p, s);
  }
  for (const file of ["index.html", "dark-tech/index.html", "portal.html"]) {
    const p = path.join(teste, file);
    let s = fs.readFileSync(p, "utf8");
    s = s.replace(
      "<title>",
      '<meta name="robots" content="noindex,nofollow"><title>TESTE ' +
        alvo +
        " — ",
    );
    s = s.replace(
      /(<body\b[^>]*>)/,
      '$1\n<aside class="homologacao-aviso" aria-label="Ambiente de teste">HOMOLOGAÇÃO ' +
        alvo +
        " — use somente dados fictícios. Não é produção. WhatsApp, uploads e nuvem, se acionados/configurados, enviam dados reais aos provedores. Confira os avisos da versão.</aside>",
    );
    fs.writeFileSync(p, s);
  }
  for (const css of ["componentes.css", "portal.css"])
    fs.appendFileSync(
      path.join(teste, css),
      "\n.homologacao-aviso { padding: 12px; background: #422b00; color: #fff; border: 2px solid #ffcc66; font: 600 14px/1.5 sans-serif; text-align: center; overflow-wrap: anywhere; }\n",
    );
  const manifesto = lista.map((file) => {
    const antes = fs.readFileSync(path.join(producao, file));
    if (!antes.equals(fs.readFileSync(path.join(destino, file))))
      throw new Error("Publicação anterior alterada: " + file);
    return (
      crypto.createHash("sha256").update(antes).digest("hex") + "  " + file
    );
  });
  fs.writeFileSync(
    path.join(teste, "publicacao-anterior-preservada.sha256"),
    manifesto.join("\n") + "\n",
  );
  return { preservados: lista.length, prefixo };
}
if (require.main === module) {
  const [origem, build, destino, alvo] = process.argv.slice(2);
  if (!origem || !build || !destino)
    throw new Error(
      "Uso: node preparar-publicacao-isolada.cjs publicacao-anterior build destino-novo",
    );
  console.log(preparar(origem, build, destino, alvo));
}
module.exports = { preparar, versao, prefixo };
