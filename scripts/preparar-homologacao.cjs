"use strict";
// Combina o artefato público anterior, sem alterá-lo, com um build de teste isolado.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const prefixo = "homologacao/1.20.0";
const oficial =
  "https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/";
function arquivos(dir, base = "") {
  return fs
    .readdirSync(path.join(dir, base), { withFileTypes: true })
    .flatMap((e) => {
      const nome = path.posix.join(base, e.name);
      if (e.isSymbolicLink()) throw new Error("Link simbólico não permitido.");
      return e.isDirectory() ? arquivos(dir, nome) : [nome];
    });
}
function preparar(producao, build, destino) {
  for (const dir of [producao, build]) {
    if (!fs.existsSync(path.join(dir, "index.html")))
      throw new Error("Build sem index.html.");
  }
  if (fs.existsSync(destino)) throw new Error("O destino já existe.");
  if (fs.existsSync(path.join(producao, prefixo)))
    throw new Error("Versão de teste já publicada; não sobrescrever.");
  if (
    !fs
      .readFileSync(path.join(build, "config.mjs"), "utf8")
      .includes('versao: "1.20.0"')
  )
    throw new Error(
      "Publicador congelado para 1.20.0: prepare novo caminho e preserve os testes anteriores antes da próxima publicação.",
    );
  const lista = arquivos(producao);
  fs.cpSync(producao, destino, { recursive: true });
  const teste = path.join(destino, prefixo);
  fs.cpSync(build, teste, { recursive: true });
  for (const file of ["config.mjs", "modules/rascunho-fotos.mjs"]) {
    const caminho = path.join(teste, file);
    let texto = fs.readFileSync(caminho, "utf8");
    // Inclui a allowlist do IndexedDB; produção permanece byte a byte intacta.
    texto = texto.replaceAll('"f5tec_', '"f5tec_homologacao_');
    if (file === "config.mjs")
      texto = texto.replaceAll(oficial, oficial + prefixo + "/");
    fs.writeFileSync(caminho, texto);
  }
  for (const file of ["index.html", "dark-tech/index.html"]) {
    const caminho = path.join(teste, file);
    let texto = fs.readFileSync(caminho, "utf8");
    texto = texto.replace(
      "<title>",
      '<meta name="robots" content="noindex,nofollow">\n<title>TESTE 1.20.0 — ',
    );
    texto = texto.replace(
      /(<body\b[^>]*>)/,
      '$1\n<aside class="homologacao-aviso" aria-label="Ambiente de teste">HOMOLOGAÇÃO 1.20.0 — use dados fictícios. Não é produção. WhatsApp e uploads, se acionados, são reais. Financeiro e nuvem ainda pendentes.</aside>',
    );
    fs.writeFileSync(caminho, texto);
  }
  fs.appendFileSync(
    path.join(teste, "componentes.css"),
    "\n.homologacao-aviso { padding: 12px; background: #422b00; color: #fff; border: 2px solid #ffcc66; font: 600 14px/1.5 sans-serif; text-align: center; }\n",
  );
  fs.copyFileSync(
    "docs/homologacao/OS-DEMO-1190.json",
    path.join(teste, "OS-DEMO.json"),
  );
  const manifesto = lista.map((file) => {
    const anterior = fs.readFileSync(path.join(producao, file));
    if (!anterior.equals(fs.readFileSync(path.join(destino, file))))
      throw new Error(`Produção alterada: ${file}`);
    return `${crypto.createHash("sha256").update(anterior).digest("hex")}  ${file}`;
  });
  fs.mkdirSync(path.join(destino, "homologacao"), { recursive: true });
  fs.writeFileSync(
    path.join(destino, "homologacao/producao-preservada.sha256"),
    manifesto.join("\n") + "\n",
  );
  console.log(
    `${lista.length} arquivos de produção preservados byte a byte. Teste em /${prefixo}/.`,
  );
}
if (require.main === module) {
  const [producao, build, destino] = process.argv.slice(2);
  if (!producao || !build || !destino)
    throw new Error(
      "Uso: node preparar-homologacao.cjs producao build destino",
    );
  preparar(producao, build, destino);
}
module.exports = { preparar };
