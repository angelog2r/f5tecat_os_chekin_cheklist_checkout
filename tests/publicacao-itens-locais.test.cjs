const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const {
  caminho,
  hash,
  preparar,
  restaurar,
  MANIFESTO_ANTERIOR,
  SHA_ANTERIOR,
} = require("../scripts/publicacao-itens-locais.cjs");
const {
  obter,
  URL_PRODUCAO,
} = require("../scripts/obter-producao-itens-locais.cjs");
function area(t) {
  const raiz = fs.mkdtempSync(
    path.join(os.tmpdir(), "f5tec-publicar-itens-test-"),
  );
  t.after(() => fs.rmSync(raiz, { recursive: true, force: true }));
  return raiz;
}
test("publicador local recusa traversal, URLs e segmentos vazios", () => {
  for (const f of [
    "../fora",
    "/absoluto",
    "a/../b",
    "a//b",
    "a/./b",
    "a\\b",
    "https://example.invalid/a",
    null,
  ])
    assert.throws(() => caminho(f), /Caminho/);
  assert.equal(caminho(MANIFESTO_ANTERIOR), MANIFESTO_ANTERIOR);
  assert.match(SHA_ANTERIOR, /^[a-f0-9]{64}$/);
  assert.equal(
    hash(Buffer.from("abc")),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
});
test("produção com manifesto diferente é recusada antes de criar destino", (t) => {
  const raiz = area(t),
    origem = path.join(raiz, "origem"),
    destino = path.join(raiz, "destino");
  fs.mkdirSync(path.dirname(path.join(origem, MANIFESTO_ANTERIOR)), {
    recursive: true,
  });
  fs.writeFileSync(path.join(origem, MANIFESTO_ANTERIOR), "{}");
  assert.throws(
    () => preparar(origem, path.join(raiz, "build"), destino),
    /Manifesto.*divergente/,
  );
  assert.equal(fs.existsSync(destino), false);
});
test("retorno exige confirmação de backup e recusa destinos destrutivos", (t) => {
  const raiz = area(t),
    destino = path.join(raiz, "retorno");
  assert.throws(() => restaurar(raiz, destino, ""), /destrutivo/);
  assert.throws(
    () => restaurar(raiz, raiz, "ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE"),
    /destrutivo/,
  );
  assert.throws(
    () => restaurar(path.join(raiz, "origem"), destino, ""),
    /backup separado/,
  );
  assert.equal(fs.existsSync(destino), false);
});
test("download de produção recusa hash diferente sem gravar conteúdo remoto", async (t) => {
  const raiz = area(t),
    destino = path.join(raiz, "download");
  let chamadas = 0;
  await assert.rejects(
    obter(destino, async (url, opcoes) => {
      chamadas++;
      assert.equal(url.origin, new URL(URL_PRODUCAO).origin);
      assert.ok(url.pathname.endsWith(MANIFESTO_ANTERIOR));
      assert.equal(opcoes.redirect, "error");
      return {
        ok: true,
        arrayBuffer: async () => Buffer.from('{"formato":1,"versao":"1.26.0"}'),
      };
    }),
    /Hash\/tamanho divergente/,
  );
  assert.equal(chamadas, 3);
  assert.equal(fs.existsSync(destino), false);
});
test("download exige HTTP bem sucedido e nunca sobrescreve destino existente", async (t) => {
  const raiz = area(t),
    destino = path.join(raiz, "download");
  await assert.rejects(
    obter(destino, async () => ({ ok: false, status: 404 })),
    /HTTP 404/,
  );
  await assert.rejects(
    obter(raiz, async () => {
      throw new Error("não deve chamar rede");
    }),
    /Destino já existe/,
  );
});
