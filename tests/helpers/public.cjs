// Lê páginas geradas pelo mesmo caminho de build/servidor, sem cópias no workspace.
const fs = require("node:fs");
const {
  readPublicFile,
  generated,
} = require("../../scripts/public-content.cjs");
module.exports = {
  ...fs,
  readFileSync(file, encoding) {
    if (generated.has(file)) {
      // Contratos históricos do laboratório: não representam outro app publicado.
      const data = readPublicFile(file, { compatibilidade: true });
      return encoding === "utf8" || encoding === "utf-8"
        ? data.toString("utf8")
        : data;
    }
    return fs.readFileSync(file, encoding);
  },
};
