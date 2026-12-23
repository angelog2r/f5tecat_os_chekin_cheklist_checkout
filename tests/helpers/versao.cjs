"use strict";
// Lê a versão do sistema da fonte única (modules/versao.mjs). Nenhum teste
// deve travar número próprio: sobe-se a versão só nesse arquivo.
const fs = require("node:fs");
const path = require("node:path");
const texto = fs.readFileSync(
  path.join(__dirname, "..", "..", "modules", "versao.mjs"),
  "utf8",
);
const m = /VERSAO_SISTEMA\s*=\s*"([^"]+)"/.exec(texto);
if (!m) throw new Error("modules/versao.mjs sem VERSAO_SISTEMA");
module.exports = { VERSAO_SISTEMA: m[1] };
