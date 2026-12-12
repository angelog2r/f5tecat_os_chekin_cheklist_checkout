const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
function config(githubActions, ci) {
  return JSON.parse(
    execFileSync(
      process.execPath,
      ["-e", 'console.log(JSON.stringify(require("./playwright.config.cjs")))'],
      {
        cwd: require("node:path").resolve(__dirname, ".."),
        env: { ...process.env, GITHUB_ACTIONS: githubActions, CI: ci },
        encoding: "utf8",
      },
    ),
  );
}
for (const githubActions of ["true", "false"])
  test(`reporter de diagnóstico Chromium preserva os gates (GitHub Actions=${githubActions})`, () => {
    const c = config(githubActions, "true");
    assert.deepEqual(
      c.reporter,
      githubActions === "true" ? [["list"], ["github"]] : "list",
    );
    assert.equal(c.testDir, "./tests/browser");
    assert.equal(c.timeout, 60000);
    assert.equal(c.workers, 4);
    assert.equal(config(githubActions, "").workers, 1);
    assert.equal(c.retries, 1);
    assert.equal(c.webServer.reuseExistingServer, false);
    assert.equal(c.use.trace, "retain-on-failure");
    assert.equal(c.use.screenshot, "only-on-failure");
    assert.equal(config(githubActions, "").retries, 0);
  });
