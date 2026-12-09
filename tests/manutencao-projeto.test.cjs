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
    ".nvmrc",
    "CHANGELOG.md",
    ".github/workflows/test.yml",
    ".github/workflows/deploy.yml",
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
    assert.match(policy, /expire=0/);
    assert.match(policy, /best-effort/);
    assert.match(policy, /não garantimos exclusão automática/);
  }
});
