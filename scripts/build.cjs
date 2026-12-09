"use strict";
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
require("./check-project.cjs").validateProject();
const dest = path.join(root, "dist");
const { readPublicFile } = require("./public-content.cjs");
fs.rmSync(dest, { recursive: true, force: true });
for (const file of require("./public-files.cjs")) {
  fs.mkdirSync(path.dirname(path.join(dest, file)), { recursive: true });
  fs.writeFileSync(path.join(dest, file), readPublicFile(file));
}
console.log(
  "Publicação preparada em dist/ (sem Backup, .git ou dependências de desenvolvimento).",
);
