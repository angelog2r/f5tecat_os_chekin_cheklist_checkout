const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const { JSDOM } = require("jsdom");

test("conteúdo integral dos termos corresponde ao anexo canônico e renderiza com formatação segura", async () => {
  const { TERMOS_CANONICOS, renderizarTermosCanonicos } =
    await import("../modules/termos-canonicos.mjs");
  assert.equal(
    createHash("sha256").update(TERMOS_CANONICOS, "utf8").digest("hex"),
    "340dc9c4408845fa1c4f10c7499c82b512a39a40c7c1a8ca55e163b9e014c239",
  );
  const dom = new JSDOM('<div class="terms-box"></div>');
  assert.equal(renderizarTermosCanonicos(dom.window.document), true);
  const box = dom.window.document.querySelector(".terms-box");
  assert.match(box.textContent, /📝 2 CONDIÇÕES GERAIS DE SERVIÇO/);
  assert.match(box.textContent, /🛡️ 3 TERMO DE GARANTIA/);
  assert.match(
    box.textContent,
    /✅ 4 DECLARAÇÃO DE RECEBIMENTO E ACEITE LEGAL/,
  );
  assert.equal(box.querySelectorAll("ul li").length, 10);
  assert.equal(box.querySelectorAll("strong").length > 10, true);
  dom.window.close();
});
