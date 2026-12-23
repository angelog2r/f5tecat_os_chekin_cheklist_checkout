const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  crypto = require("node:crypto");
const { preparar, conferirProducao } = require("../scripts/publicacao.cjs");
const {
  validarArtefato,
  selecionarArtefatoPages,
  manifestarProducao,
} = require("../scripts/obter-producao.cjs");
const hash = (b) => crypto.createHash("sha256").update(b).digest("hex");
const VERSAO_REAL = fs.readFileSync(
  path.join(__dirname, "..", "modules", "versao.mjs"),
  "utf8",
);
const CONFIG =
  'export const CFG = { versao: VERSAO_SISTEMA, storageKey: "f5tec_os_history_v1", rascunhoKey: "f5tec_os_rascunho_v1", fotosRascunhoKey: "f5tec_fotos_rascunho_v1" };\n';
const HTML_DARK =
  '<script type="module" src="endereco-principal.mjs?v=26"></script>\n';
function area(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "f5tec-publicacao-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}
function montar(dir, { conteudoOrigem = "producao-antiga" } = {}) {
  const lista = require("../scripts/public-files.cjs");
  const origem = path.join(dir, "origem"),
    build = path.join(dir, "build");
  for (const f of lista) {
    for (const [raiz, texto] of [
      [origem, conteudoOrigem + ":" + f],
      [build, "build-novo:" + f],
    ]) {
      fs.mkdirSync(path.dirname(path.join(raiz, f)), { recursive: true });
      fs.writeFileSync(
        path.join(raiz, f),
        f === "config.mjs"
          ? CONFIG
          : f === "modules/versao.mjs" && raiz === build
            ? VERSAO_REAL
            : f === "dark-tech/index.html"
              ? HTML_DARK
              : texto,
      );
    }
  }
  const baseline = {
    commit: "f".repeat(40),
    run: 1,
    atuais: lista.map((arquivo) => ({
      arquivo,
      sha256: hash(fs.readFileSync(path.join(origem, arquivo))),
    })),
  };
  return { origem, build, baseline };
}
test("publicador único gera candidato limpo somente com os arquivos públicos", (t) => {
  const dir = area(t),
    { origem, build, baseline } = montar(dir),
    destino = path.join(dir, "candidato");
  const r = preparar(origem, build, destino, { baseline });
  assert.equal(r.entrega, "unica");
  assert.equal(r.arquivos, require("../scripts/public-files.cjs").length);
  const gerados = [];
  for (const f of require("../scripts/public-files.cjs")) {
    assert.ok(fs.existsSync(path.join(destino, f)), f);
    gerados.push(f);
  }
  // Sem cadeia de snapshots: a volta atrás é pelo GitHub.
  assert.equal(fs.existsSync(path.join(destino, "recuperacao")), false);
  assert.deepEqual(
    gerados.sort(),
    [...require("../scripts/public-files.cjs")].sort(),
  );
});
test("publicador recusa lista pública divergente, versão errada e origem adulterada", (t) => {
  const dir = area(t),
    { origem, build, baseline } = montar(dir),
    destino = path.join(dir, "candidato");
  fs.writeFileSync(path.join(build, "extra.html"), "x");
  assert.throws(() => preparar(origem, build, destino, { baseline }), /Lista/);
  fs.unlinkSync(path.join(build, "extra.html"));
  fs.writeFileSync(
    path.join(build, "config.mjs"),
    CONFIG.replace("versao: VERSAO_SISTEMA", 'versao: "0.0.1"'),
  );
  assert.throws(() => preparar(origem, build, destino, { baseline }), /Versão/);
  fs.writeFileSync(path.join(build, "config.mjs"), CONFIG);
  fs.writeFileSync(path.join(origem, "index.html"), "ADULTERADO");
  assert.throws(
    () => preparar(origem, build, destino, { baseline }),
    /divergente do baseline/,
  );
  assert.equal(fs.existsSync(destino), false);
});
test("conferência de produção aceita baseline íntegro e recusa arquivo faltando", (t) => {
  const dir = area(t),
    { origem, baseline } = montar(dir);
  assert.equal(
    conferirProducao(origem, baseline).conferidos,
    baseline.atuais.length,
  );
  assert.throws(
    () =>
      conferirProducao(origem, {
        commit: baseline.commit,
        run: baseline.run,
        atuais: [],
      }),
    /Baseline ausente ou incompleto/,
  );
  fs.unlinkSync(path.join(origem, "index.html"));
  assert.throws(() => conferirProducao(origem, baseline), /index\.html/);
});
test("manifesto da produção é gerado somente com a lista pública exata", (t) => {
  const dir = area(t),
    { origem, baseline } = montar(dir),
    metadata = { commit: "a".repeat(40), run: 42 };
  const gerado = manifestarProducao(origem, metadata);
  assert.equal(gerado.commit, metadata.commit);
  assert.equal(gerado.run, metadata.run);
  assert.equal(
    gerado.bytesTotal,
    baseline.atuais.reduce(
      (total, arquivo) =>
        total + fs.statSync(path.join(origem, arquivo.arquivo)).size,
      0,
    ),
  );
  assert.deepEqual(
    gerado.atuais.map(({ arquivo, sha256 }) => ({ arquivo, sha256 })),
    baseline.atuais.sort((a, b) => a.arquivo.localeCompare(b.arquivo)),
  );
  fs.writeFileSync(path.join(origem, "extra.txt"), "arquivo não publicado");
  assert.throws(() => manifestarProducao(origem, metadata), /lista pública/);
  fs.unlinkSync(path.join(origem, "extra.txt"));
  fs.unlinkSync(path.join(origem, "index.html"));
  assert.throws(() => manifestarProducao(origem, metadata), /lista pública/);
});
test("destino destrutivo e artefato Pages adulterado são recusados", (t) => {
  const dir = area(t),
    { origem, build, baseline } = montar(dir);
  assert.throws(
    () => preparar(origem, build, origem, { baseline }),
    /destrutivo/,
  );
  const bytes = Buffer.from("ARTEFATO-VALIDO");
  const digest = hash(bytes);
  const sha = "a".repeat(40);
  const meta = {
    id: 17586057793,
    name: "github-pages",
    expired: false,
    workflow_run: {
      id: 51146690792,
      head_branch: "main",
      head_sha: sha,
      repository_id: 1464187393,
      head_repository_id: 1464187393,
    },
    digest: `sha256:${digest}`,
  };
  assert.equal(selecionarArtefatoPages([meta, { name: "outro" }]), meta);
  assert.throws(() => selecionarArtefatoPages([]), /divergente ou ausente/);
  assert.throws(
    () => selecionarArtefatoPages([meta, { ...meta, id: meta.id + 1 }]),
    /divergente ou ausente/,
  );
  assert.doesNotThrow(() =>
    validarArtefato(meta, bytes, {
      id: meta.id,
      run: meta.workflow_run.id,
      sha,
      digest,
    }),
  );
  assert.doesNotThrow(() =>
    validarArtefato(meta, bytes, { run: meta.workflow_run.id, sha }),
  );
  for (const alteracao of [
    { expired: true },
    { name: "outro" },
    { id: 1 },
    {
      workflow_run: {
        ...meta.workflow_run,
        id: 1,
      },
    },
    {
      workflow_run: {
        ...meta.workflow_run,
        head_branch: "feature",
      },
    },
    {
      workflow_run: {
        ...meta.workflow_run,
        head_sha: "b".repeat(40),
      },
    },
    {
      workflow_run: {
        ...meta.workflow_run,
        head_repository_id: 999,
      },
    },
    { digest: "sha256:" + "0".repeat(64) },
    { digest: "invalido" },
  ])
    assert.throws(
      () =>
        validarArtefato({ ...meta, ...alteracao }, bytes, {
          id: meta.id,
          run: meta.workflow_run.id,
          sha,
          digest,
        }),
      /divergente/,
    );
  assert.throws(
    () => validarArtefato(meta, Buffer.from("ARTEFATO-FALSO"), { sha }),
    /divergente/,
  );
});
