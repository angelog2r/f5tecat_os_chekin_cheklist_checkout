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
function readPublicFile(file) {
  if (!files.has(file))
    throw new Error(`Arquivo fora da lista pública: ${file}`);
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
