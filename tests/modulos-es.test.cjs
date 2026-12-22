const test = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { readPublicFile } = require("../scripts/public-content.cjs");
const nativeImport = (file) =>
  import(pathToFileURL(require("node:path").resolve(file)).href);

test("ES nativo importa contratos puros sem janela, DOM ou estado global da aplicação", async () => {
  const before = globalThis.F5TECModulos;
  const links = await nativeImport("modules/fotos-links.mjs");
  const data = await nativeImport("modules/atendimento-dados.mjs");
  assert.equal(globalThis.F5TECModulos, before);
  assert.equal(data.itensHardware.length, 25);
  assert.equal(data.itensHardware[24], "Aproximação");
  assert.deepEqual(data.fotosSaidaCapturaIds.slice(0, 3), [
    "fotoSaida1",
    "fotoSaida2",
    "fotoSaida7",
  ]);
  assert.equal(
    links.validarLinkFotoPublica(
      "https://onlyfiles.com/synthetic123/foto.jpg",
      "onlyfiles",
    ),
    "https://onlyfiles.com/synthetic123/foto.jpg",
  );
  assert.equal(
    links.validarLinkFotoPublica(
      "https://onlyfiles.com.evil.invalid/synthetic123/foto.jpg",
      "onlyfiles",
    ),
    null,
  );
  const text = links.montarMensagemComLinksFotos(
    "Laudo",
    ["https://onlyfiles.com/synthetic123/foto.jpg"],
    ["ENTRADA"],
  );
  assert.ok(
    text.endsWith(
      "*ENTRADA*\nFoto 1:\nhttps://onlyfiles.com/synthetic123/foto.jpg\n",
    ),
  );
  assert.throws(
    () =>
      links.montarMensagemComLinksFotos("Laudo", [
        "http://example.invalid/foto.jpg",
      ]),
    /Link de foto inválido/,
  );
});

test("upload ES recebe rede, multipart e temporizadores explicitamente e mantém OnlyFiles primeiro", async () => {
  const { uploadFotoPublica } = await nativeImport("modules/fotos-upload.mjs");
  const calls = [],
    timers = [],
    cleared = [];
  const result = await uploadFotoPublica(
    new File(["sintética"], "cliente.jpg"),
    {
      fetch: async (url, options) => {
        calls.push({ url, options });
        return {
          ok: true,
          url,
          json: async () => ({
            status: true,
            data: {
              file: {
                url: { full: "https://onlyfiles.com/synthetic123/foto.jpg" },
              },
            },
          }),
        };
      },
      FormData,
      AbortController,
      setTimeout: (fn, ms) => {
        timers.push(ms);
        return 42;
      },
      clearTimeout: (id) => cleared.push(id),
    },
  );
  assert.equal(result, "https://onlyfiles.com/synthetic123/foto.jpg");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, "https://api.onlyfiles.com/v1/upload");
  assert.equal(calls[0].options.body.get("expire"), "0");
  assert.equal(calls[0].options.body.get("file").name, "foto.jpg");
  assert.equal(calls[0].options.credentials, "omit");
  assert.deepEqual(timers, [45000]);
  assert.deepEqual(cleared, [42]);
});

test("HTML principal usa entrada ES única e endereço antigo não inicializa outro app", () => {
  for (const file of ["index.html"]) {
    const html = readPublicFile(file).toString();
    assert.match(
      html,
      /<script type="module" src="(?:\.\/|\.\.\/)app-entry\.mjs\?v=31\.3"><\/script>/,
    );
    assert.doesNotMatch(
      html,
      /<script[^>]+src="[^"]*\/(?:script|fluxo-guiado)\.js/,
    );
  }
  assert.match(
    readPublicFile("portal.html").toString(),
    /portal-interface\.mjs\?v=31\.0/,
  );
  const antigo = readPublicFile("dark-tech/index.html").toString();
  assert.match(antigo, /endereco-principal\.mjs\?v=26/);
  assert.doesNotMatch(antigo, /app-entry\.mjs|data-ambiente/);
  const js = require("./helpers/fontes-aplicacao.cjs")();
  assert.doesNotMatch(js, /const provedores =|OnlyFiles solicita retenção/);
  assert.match(js, /enviarFotoPublica\(arquivo/);
  assert.doesNotMatch(js, /F5TECModulos/);
});
