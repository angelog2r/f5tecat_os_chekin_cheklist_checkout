"use strict";
// Somente lint dos callbacks de navegador: nomes instalados pelo harness real.
// Não concede globais à aplicação nem à publicação.
const fs = require("node:fs");
const path = require("node:path");
const { parse } = require("acorn");
const { arquivos } = require("../tests/helpers/instrumentacao.cjs");
module.exports = function globaisTestes() {
  const nomes = new Set(["__f5guia", "__f5dados", "__f5utils"]);
  for (const file of arquivos) {
    const ast = parse(
      fs.readFileSync(path.join(__dirname, "..", file), "utf8"),
      { ecmaVersion: "latest", sourceType: "module" },
    );
    for (const node of ast.body) {
      if (node.type !== "ExportNamedDeclaration") continue;
      const d = node.declaration;
      if (d?.type === "FunctionDeclaration") nomes.add(d.id.name);
      if (d?.type !== "VariableDeclaration") continue;
      for (const v of d.declarations) {
        nomes.add(v.id.name);
        if (v.id.name === "estado")
          for (const prop of v.init.arguments[0].properties)
            nomes.add(prop.key.name);
      }
    }
  }
  return Object.fromEntries([...nomes].map((nome) => [nome, "writable"]));
};
