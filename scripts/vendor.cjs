// Assets fixados no lockfile, com licenças; sem downloads em tempo de execução.
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
for (const [pkg, file, name] of [
  ["fflate", "esm/browser.js", "fflate.mjs"],
  ["jspdf", "dist/jspdf.umd.min.js", "jspdf.umd.min.js"],
  ["lz-string", "libs/lz-string.min.js", "lz-string.min.js"],
  ["qrcodejs", "qrcode.min.js", "qrcode.min.js"],
]) {
  fs.mkdirSync(path.join(root, "vendor"), { recursive: true });
  for (const [src, dest] of [
    [file, name],
    ["LICENSE", `${pkg}.LICENSE`],
  ]) {
    fs.copyFileSync(
      path.join(root, "node_modules", pkg, src),
      path.join(root, "vendor", dest),
    );
  }
}
