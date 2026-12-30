"use strict";
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
require("./check-project.cjs").validateProject();
const dest = path.join(root, "dist");
const { readPublicFile } = require("./public-content.cjs");
const files = require("./public-files.cjs");
const { fingerprint, bustLocalReferences } = require("./cache-bust.cjs");
fs.rmSync(dest, { recursive: true, force: true });
for (const file of files) {
  fs.mkdirSync(path.dirname(path.join(dest, file)), { recursive: true });
  fs.writeFileSync(path.join(dest, file), readPublicFile(file));
}
// O mesmo módulo .mjs? v=26 pode ter conteúdo diferente entre deploys. Uma
// impressão do build em cada URL local invalida o grafo ESM e os CSS/HTML de
// forma atômica, sem tocar nos namespaces nem nos dados persistidos do usuário.
const conteudos = files.map((file) => [
  file,
  fs.readFileSync(path.join(dest, file)),
]);
// O build publicado corresponde ao commit: usa o SHA do HEAD quando há
// repositório; sem git, volta à impressão de conteúdo (determinística).
let buildId = fingerprint(conteudos);
try {
  const sha = require("node:child_process")
    .execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" })
    .trim();
  if (/^[a-f0-9]{40}$/.test(sha)) buildId = sha.slice(0, 20);
} catch {
  /* sem git disponível: mantém a impressão de conteúdo */
}
for (const file of files) {
  if (!/\.(?:m?js|css|html)$/.test(file)) continue;
  const alvo = path.join(dest, file);
  const conteudo = fs.readFileSync(alvo, "utf8");
  fs.writeFileSync(alvo, bustLocalReferences(conteudo, buildId));
}
console.log(
  `Publicação preparada em dist/ (build ${buildId}; sem Backup, .git ou dependências de desenvolvimento).`,
);
