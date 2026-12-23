const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("./helpers/public.cjs");
const os = require("node:os");
const path = require("node:path");
const { validateProject } = require("../scripts/check-project.cjs");

test("versões SemVer, changelog, laboratório e Node do CI são consistentes", () => {
  assert.deepEqual(validateProject(), {
    version: require("../package.json").version,
    node: fs.readFileSync(".nvmrc", "utf8").trim(),
  });
});

test("guard rejeita divergências de lockfile, changelog e Node dos workflows", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "f5tec-config-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const files = [
    "package.json",
    "package-lock.json",
    "config.mjs",
    "modules/versao.mjs",
    ".nvmrc",
    "CHANGELOG.md",
    ".github/workflows/test.yml",
    ".github/workflows/deploy.yml",
    ".github/workflows/qa-diagnostic.yml",
  ];
  for (const file of files) {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.copyFileSync(file, path.join(dir, file));
  }
  assert.doesNotThrow(() => validateProject(dir));
  for (const [file, replacement, error] of [
    [
      "package-lock.json",
      JSON.stringify({
        ...JSON.parse(fs.readFileSync("package-lock.json")),
        version: "0.0.0",
      }),
      /lockfile/,
    ],
    ["CHANGELOG.md", "# Sem release", /Changelog/],
    [".nvmrc", "24.0.0\n", /engines/],
    [".github/workflows/test.yml", "node-version: '22'\n", /deve ler Node/],
  ]) {
    fs.writeFileSync(path.join(dir, file), replacement);
    assert.throws(() => validateProject(dir), error);
    fs.copyFileSync(file, path.join(dir, file));
  }
});

test("CSP e política refletem o pipeline OnlyFiles restaurado na produção e laboratório", () => {
  for (const prefix of ["", "dark-tech/"]) {
    const html = fs.readFileSync(prefix + "index.html", "utf8");
    assert.match(html, /https:\/\/api\.onlyfiles\.com/);
    assert.match(html, /https:\/\/catbox\.moe/);
    const policy = fs.readFileSync(
      prefix + "politica-privacidade.html",
      "utf8",
    );
    assert.doesNotMatch(policy, /style-src[^;]*unsafe-inline/);
    assert.match(policy, /expire=0/);
    assert.match(policy, /best-effort/);
    assert.match(policy, /não garantimos exclusão automática/);
  }
});

test("CI usa actions revisadas por SHA e preserva validação e permissões mínimas", () => {
  const acoes = {
    checkout: "3d3c42e5aac5ba805825da76410c181273ba90b1",
    "setup-node": "8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce",
    "upload-pages-artifact": "fc324d3547104276b827a68afc52ff2a11cc49c9",
    "deploy-pages": "368f82528645a54fb793d4d04e342629a3f51346",
  };
  for (const file of ["test.yml", "deploy.yml"]) {
    const workflow = fs.readFileSync(`.github/workflows/${file}`, "utf8");
    const usadas = [
      ...workflow.matchAll(/uses:\s*actions\/([\w-]+)@([^\s]+)/g),
    ];
    assert.equal(usadas.length, file === "test.yml" ? 4 : 6);
    if (file === "test.yml") {
      assert.match(workflow, /- run: npm run test:coverage/);
      assert.match(workflow, /browser: \[firefox, webkit\]/);
      assert.match(workflow, /navegadores-smoke\.spec\.cjs --browser=/);
    }
    for (const [, nome, sha] of usadas) {
      assert.match(sha, /^[a-f0-9]{40}$/);
      assert.equal(sha, acoes[nome], `${file}: ${nome}`);
    }
    assert.match(workflow, /persist-credentials: false/);
    assert.match(workflow, /permissions:\n {2}contents: read/);
    assert.match(workflow, /node-version-file: \.nvmrc/);
    assert.doesNotMatch(
      workflow,
      /continue-on-error|pull_request_target|FORCE_JAVASCRIPT_ACTIONS_TO_NODE|ALLOW_USE_UNSECURE_NODE|contents: write|write-all/,
    );
    let anterior = -1;
    for (const comando of [
      "npm ci",
      "npm run vendor && git diff --exit-code -- vendor",
      "npm run check",
      "npx playwright install --with-deps chromium",
      "npm run test:browser",
      "npm audit --audit-level=high",
      "npm run build",
    ]) {
      const indice = workflow.indexOf(`- run: ${comando}\n`);
      assert.ok(indice > anterior, `${file}: ${comando}`);
      anterior = indice;
    }
  }
  const deploy = fs.readFileSync(".github/workflows/deploy.yml", "utf8");
  assert.match(deploy, /workflow_dispatch:/);
  assert.doesNotMatch(deploy, /\n {2}push:/);
  assert.match(deploy, /PUBLICAR-PRODUCAO/);
  assert.match(deploy, /node scripts\/conferir-deployment\.cjs/);
  assert.doesNotMatch(deploy, /gh run list.*--status success/);
  assert.match(deploy, /scripts\/publicacao\.cjs preparar/);
  assert.match(deploy, /scripts\/verificar-principal-unico\.cjs/);
  assert.match(deploy, /obter-producao\.cjs/);
  // Rollback byte a byte aposentado: sem restauração/cadeia de snapshots.
  assert.doesNotMatch(
    deploy,
    /restaurar|recuperacao|diff -qr|verificar-homologacao/,
  );
  assert.doesNotMatch(deploy, /verificar-nuvem-remota/);
  assert.match(deploy, /if: github.ref == 'refs\/heads\/main'/);
  assert.doesNotMatch(deploy, /refs\/heads\/arena\//);
  assert.match(deploy, /cancel-in-progress: false/);
  assert.match(deploy, /path: dist/);
  assert.match(deploy, /qa-live:/);
  assert.match(deploy, /scripts\/qa-publicado\.cjs/);
  assert.match(deploy, /needs: build/);
  assert.match(deploy, /permissions:\n {6}pages: write\n {6}id-token: write/);
  assert.ok(
    deploy.indexOf("actions/upload-pages-artifact@") >
      deploy.indexOf("- run: npm run build"),
  );
});
