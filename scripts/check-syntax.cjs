"use strict";
const { execFileSync } = require("node:child_process");
const arquivos = require("./public-files.cjs").filter((file) =>
  /\.(?:mjs|js)$/.test(file),
);
for (const arquivo of arquivos)
  execFileSync(process.execPath, ["--check", arquivo], { stdio: "inherit" });
console.log(`Sintaxe validada: ${arquivos.length} scripts/módulos publicados.`);
