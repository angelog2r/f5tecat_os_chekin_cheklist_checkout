const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { preparar } = require("../scripts/preparar-homologacao.cjs");
test("homologação preserva produção, isola histórico/rascunho/fotos e não sobrescreve versão", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "homologacao-"));
  try {
    const prod = path.join(tmp, "prod"),
      build = path.join(tmp, "build"),
      out = path.join(tmp, "out");
    fs.mkdirSync(prod);
    fs.writeFileSync(path.join(prod, "index.html"), "produção anterior");
    fs.writeFileSync(path.join(prod, "config.mjs"), "não modificar");
    fs.mkdirSync(path.join(build, "modules"), { recursive: true });
    fs.mkdirSync(path.join(build, "dark-tech"));
    for (const file of [
      "index.html",
      "dark-tech/index.html",
      "config.mjs",
      "modules/rascunho-fotos.mjs",
      "componentes.css",
    ])
      fs.writeFileSync(
        path.join(build, file),
        require("../scripts/public-content.cjs").readPublicFile(file),
      );
    // Este teste exercita o publicador congelado da release 1.20.0.
    const configBuild = path.join(build, "config.mjs");
    fs.writeFileSync(
      configBuild,
      fs
        .readFileSync(configBuild, "utf8")
        .replace(/versao: "[0-9.]+"/, 'versao: "1.20.0"'),
    );
    preparar(prod, build, out);
    assert.equal(
      fs.readFileSync(path.join(out, "index.html"), "utf8"),
      "produção anterior",
    );
    assert.equal(
      fs.readFileSync(path.join(out, "config.mjs"), "utf8"),
      "não modificar",
    );
    const teste = path.join(out, "homologacao/1.20.0");
    const cfg = await import(`file://${path.join(teste, "config.mjs")}`);
    for (const dark of [false, true]) {
      const config = cfg.criarConfiguracao(dark);
      for (const key of ["storageKey", "rascunhoKey", "fotosRascunhoDB"])
        assert.match(config[key], /^f5tec_homologacao_/);
      assert.match(config.urlBaseOficial, /\/homologacao\/1\.20\.0\//);
    }
    assert.match(
      fs.readFileSync(path.join(teste, "modules/rascunho-fotos.mjs"), "utf8"),
      /"f5tec_homologacao_fotos_rascunho_v1"/,
    );
    assert.match(
      fs.readFileSync(path.join(teste, "index.html"), "utf8"),
      /HOMOLOGAÇÃO 1.20.0/,
    );
    assert.ok(fs.existsSync(path.join(teste, "OS-DEMO.json")));
    assert.throws(() => preparar(prod, build, out), /destino já existe/);
    assert.throws(
      () => preparar(out, build, path.join(tmp, "novo")),
      /não sobrescrever/,
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
