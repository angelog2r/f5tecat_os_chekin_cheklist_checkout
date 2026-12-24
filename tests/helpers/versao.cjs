"use strict";
// Lê a versão do sistema da fonte única (config.mjs). Nenhum teste deve travar
// número próprio: a versão sobe só nessa constante.
const fs = require("node:fs");
const path = require("node:path");
const texto = fs.readFileSync(
  path.join(__dirname, "..", "..", "config.mjs"),
  "utf8",
);
const m = /VERSAO_SISTEMA\s*=\s*"([^"]+)"/.exec(texto);
if (!m) throw new Error("config.mjs sem VERSAO_SISTEMA");
module.exports = { VERSAO_SISTEMA: m[1] };
