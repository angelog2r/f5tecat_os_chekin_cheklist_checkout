const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { pathToFileURL } = require("node:url");
const { IDBFactory } = require("fake-indexeddb");
const {
  preparar,
  prefixo,
} = require("../scripts/preparar-publicacao-isolada.cjs");
test("publicação 1.24 preserva raiz e homologação anterior, isola dados e aceita fotos do cache cloud", async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "publicacao-124-"));
  try {
    const origem = path.join(tmp, "origem"),
      build = path.join(tmp, "build"),
      destino = path.join(tmp, "destino");
    fs.mkdirSync(path.join(origem, "homologacao/1.20.0"), { recursive: true });
    fs.writeFileSync(path.join(origem, "index.html"), "RAIZ-1.18.4-INTOCADA");
    fs.writeFileSync(
      path.join(origem, "homologacao/1.20.0/index.html"),
      "TESTE-1.20-INTOCADO",
    );
    fs.writeFileSync(
      path.join(origem, "homologacao/producao-preservada.sha256"),
      "MANIFESTO-ANTERIOR",
    );
    const { readPublicFile } = require("../scripts/public-content.cjs");
    for (const f of require("../scripts/public-files.cjs")) {
      fs.mkdirSync(path.dirname(path.join(build, f)), { recursive: true });
      fs.writeFileSync(
        path.join(build, f),
        readPublicFile(f, { compatibilidade: true }),
      );
    }
    // Exercitar também o contrato histórico 1.24.0, independentemente da release atual.
    const configBuild = path.join(build, "config.mjs");
    fs.writeFileSync(
      configBuild,
      fs
        .readFileSync(configBuild, "utf8")
        .replace(/versao: "[0-9.]+"/, 'versao: "1.24.0"'),
    );
    assert.deepEqual(preparar(origem, build, destino), {
      preservados: 3,
      prefixo,
    });
    assert.equal(
      fs.readFileSync(path.join(destino, "index.html"), "utf8"),
      "RAIZ-1.18.4-INTOCADA",
    );
    assert.equal(
      fs.readFileSync(
        path.join(destino, "homologacao/1.20.0/index.html"),
        "utf8",
      ),
      "TESTE-1.20-INTOCADO",
    );
    assert.equal(
      fs.readFileSync(
        path.join(destino, "homologacao/producao-preservada.sha256"),
        "utf8",
      ),
      "MANIFESTO-ANTERIOR",
    );
    const pasta = path.join(destino, prefixo),
      cfg = await import(pathToFileURL(path.join(pasta, "config.mjs")).href),
      fotos = await import(
        pathToFileURL(path.join(pasta, "modules/rascunho-fotos.mjs")).href
      );
    for (const dark of [false, true]) {
      const c = cfg.criarConfiguracao(dark);
      for (const k of ["storageKey", "rascunhoKey", "fotosRascunhoDB"])
        assert.match(c[k], /^f5tec_homologacao_1240_/);
      assert.match(c.urlBaseOficial, /homologacao\/1\.24\.0\//);
      const banco = new IDBFactory();
      for (const cloud of [false, true]) {
        const nome =
          c.fotosRascunhoDB +
          (cloud
            ? "_cloud_abcdefghijklmnopqrst_aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa_bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb_administrador"
            : "");
        const repo = fotos.criarRepositorioFotos({
          obterIndexedDB: () => banco,
          obterBanco: () => nome,
        });
        await repo.salvar("doc", "foto", new Blob(["QA"]));
        assert.equal((await repo.ler("doc")).length, 1);
        await repo.excluir("doc");
      }
    }
    for (const f of ["index.html", "dark-tech/index.html", "portal.html"])
      assert.match(
        fs.readFileSync(path.join(pasta, f), "utf8"),
        /HOMOLOGAÇÃO 1\.24\.0/,
      );
    assert.equal(
      fs
        .readFileSync(
          path.join(pasta, "publicacao-anterior-preservada.sha256"),
          "utf8",
        )
        .trim()
        .split("\n").length,
      3,
    );
    assert.throws(() => preparar(origem, build, destino), /já existe/);
    assert.throws(
      () => preparar(destino, build, path.join(tmp, "outra")),
      /não sobrescrever/,
    );
    assert.throws(
      () => preparar(origem, build, path.join(origem, "filho")),
      /dentro da origem/,
    );
    const patch = path.join(tmp, "patch");
    fs.writeFileSync(
      configBuild,
      fs
        .readFileSync(configBuild, "utf8")
        .replace('versao: "1.24.0"', 'versao: "1.24.1"'),
    );
    assert.throws(
      () => preparar(origem, build, patch, "1.24.1"),
      /1.24.0 já publicada/,
    );
    assert.throws(
      () => preparar(destino, build, patch, "9.9.9"),
      /não autorizada/,
    );
    const anterior = fs.readFileSync(path.join(destino, prefixo, "config.mjs"));
    const resultado = preparar(destino, build, patch, "1.24.1");
    assert.equal(resultado.prefixo, "homologacao/1.24.1");
    assert.ok(resultado.preservados > 3);
    assert.deepEqual(
      fs.readFileSync(path.join(patch, prefixo, "config.mjs")),
      anterior,
    );
    const configPatch = fs.readFileSync(
      path.join(patch, "homologacao/1.24.1/config.mjs"),
      "utf8",
    );
    assert.match(configPatch, /f5tec_homologacao_1241_/);
    assert.doesNotMatch(configPatch, /f5tec_homologacao_1240_/);
    assert.throws(
      () => preparar(patch, build, path.join(tmp, "repeticao"), "1.24.1"),
      /não sobrescrever/,
    );
    fs.writeFileSync(
      configBuild,
      fs
        .readFileSync(configBuild, "utf8")
        .replace('versao: "1.24.1"', 'versao: "1.24.2"'),
    );
    assert.throws(
      () => preparar(destino, build, path.join(tmp, "sem-1241"), "1.24.2"),
      /1.24.1 já publicada/,
    );
    const local = path.join(tmp, "local-1242");
    const preservada1241 = fs.readFileSync(
      path.join(patch, "homologacao/1.24.1/config.mjs"),
    );
    const nova = preparar(patch, build, local, "1.24.2");
    assert.equal(nova.prefixo, "homologacao/1.24.2");
    assert.deepEqual(
      fs.readFileSync(path.join(local, "homologacao/1.24.1/config.mjs")),
      preservada1241,
    );
    assert.match(
      fs.readFileSync(
        path.join(local, "homologacao/1.24.2/config.mjs"),
        "utf8",
      ),
      /f5tec_homologacao_1242_/,
    );
    assert.throws(
      () => preparar(local, build, path.join(tmp, "repetir-1242"), "1.24.2"),
      /não sobrescrever/,
    );
    fs.writeFileSync(
      configBuild,
      fs
        .readFileSync(configBuild, "utf8")
        .replace('versao: "1.24.2"', 'versao: "1.24.3"'),
    );
    assert.throws(
      () => preparar(patch, build, path.join(tmp, "sem-1242"), "1.24.3"),
      /1.24.2 já publicada/,
    );
    const layout = path.join(tmp, "layout-1243");
    const preservada1242 = fs.readFileSync(
      path.join(local, "homologacao/1.24.2/config.mjs"),
    );
    const ultima = preparar(local, build, layout, "1.24.3");
    assert.equal(ultima.prefixo, "homologacao/1.24.3");
    assert.deepEqual(
      fs.readFileSync(path.join(layout, "homologacao/1.24.2/config.mjs")),
      preservada1242,
    );
    assert.match(
      fs.readFileSync(
        path.join(layout, "homologacao/1.24.3/config.mjs"),
        "utf8",
      ),
      /f5tec_homologacao_1243_/,
    );
    assert.throws(
      () => preparar(layout, build, path.join(tmp, "repetir-1243"), "1.24.3"),
      /não sobrescrever/,
    );
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
