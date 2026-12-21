const test = require("node:test");
const assert = require("node:assert/strict");
const server = require("../scripts/serve.cjs");

test("servidor publica só arquivos da aplicação e envia cabeçalhos de segurança", async (t) => {
  await new Promise((resolve) => server.listen(0, "0.0.0.0", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const caminho of [
    "/",
    "/index.html",
    "/app-entry.mjs",
    "/modules/fotos-links.mjs",
    "/modules/fotos-upload.mjs",
    "/boot.js",
    "/boot.css",
    "/logo-f5tec.png",
    "/assets/teczinho/teczinho-acenando.webp",
    "/logo-f5tec-transparente.png",
    "/politica-privacidade.html",
    "/vendor/jspdf.umd.min.js",
    "/dark-tech/",
    "/dark-tech/index.html",
    "/dark-tech/politica-privacidade.html",
  ]) {
    const r = await fetch(base + caminho);
    assert.equal(r.status, 200);
    if (caminho.endsWith(".mjs"))
      assert.match(r.headers.get("content-type"), /^text\/javascript/);
    if (caminho.endsWith(".webp"))
      assert.equal(r.headers.get("content-type"), "image/webp");
    if (caminho.endsWith(".png"))
      assert.equal(r.headers.get("content-type"), "image/png");
    if (caminho.endsWith(".html"))
      assert.equal(r.headers.get("content-type"), "text/html; charset=utf-8");
    assert.equal(r.headers.get("referrer-policy"), "no-referrer");
    assert.equal(r.headers.get("x-content-type-options"), "nosniff");
    await r.arrayBuffer();
  }
  for (const caminho of [
    "/dark-tech/config.js",
    "/dark-tech/script.js",
    "/dark-tech/vendor/jspdf.umd.min.js",
    "/scripts/laboratorio.cjs",
    "/.git/config",
    "/Backup/index.html",
    "/package-lock.json",
    "/node_modules/jsdom/package.json",
    "/%2e%2e%2fREADME.md",
    "/logo-f5tec-abertura.jpg",
    "/dark-tech/README.md",
    "/dark-tech/.git/config",
  ]) {
    const r = await fetch(base + caminho);
    assert.equal(r.status, 404);
    await r.text();
  }
  const redirect = await fetch(base + "/dark-tech?teste=1", {
    redirect: "manual",
  });
  assert.equal(redirect.status, 308);
  assert.equal(redirect.headers.get("location"), "./dark-tech/?teste=1");
  assert.equal((await fetch(base, { method: "POST" })).status, 405);
});
