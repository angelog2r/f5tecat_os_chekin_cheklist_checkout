const fs = require("node:fs");
const path = require("node:path");
module.exports = function fontesAplicacao() {
  return fs
    .readdirSync(path.join(__dirname, "../../modules/aplicacao"))
    .sort()
    .filter((f) => f.endsWith(".mjs"))
    .map((f) =>
      fs.readFileSync(
        path.join(__dirname, "../../modules/aplicacao", f),
        "utf8",
      ),
    )
    .join("\n");
};
