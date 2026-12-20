"use strict";
const crypto = require("node:crypto");

function fingerprint(files) {
  const hash = crypto.createHash("sha256");
  for (const [name, content] of [...files].sort(([a], [b]) =>
    a.localeCompare(b),
  )) {
    hash.update(name).update("\0");
    hash.update(content).update("\0");
  }
  return hash.digest("hex").slice(0, 20);
}

function bustLocalReferences(source, buildId) {
  if (!/^[a-f0-9]{20}$/.test(buildId))
    throw new TypeError("Identificador de build inválido.");
  return source.replace(
    /(?<quote>["'])(?<path>\.{1,2}\/[^"'?#\s]+?\.(?:m?js|css|html))(?<query>\?[^"'#\s]*)?(?<fragment>#[^"'\s]*)?\k<quote>/g,
    (_match, ...args) => {
      const { quote, path, query: existingQuery, fragment } = args.at(-1);
      const query = existingQuery || "";
      return `${quote}${path}${query}${query ? "&" : "?"}build=${buildId}${fragment || ""}${quote}`;
    },
  );
}

module.exports = { fingerprint, bustLocalReferences };
