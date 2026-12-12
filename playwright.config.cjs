const { defineConfig } = require("@playwright/test");
module.exports = defineConfig({
  testDir: "./tests/browser",
  timeout: 60000,
  // A suíte completa cresceu; quatro workers já foram exercitados localmente.
  workers: process.env.CI ? 4 : 1,
  retries: process.env.CI ? 1 : 0,
  // O reporter GitHub expõe cenário/assertion nas anotações do check, mesmo
  // quando o download dos logs detalhados do Actions não está disponível.
  reporter:
    process.env.GITHUB_ACTIONS === "true" ? [["list"], ["github"]] : "list",
  outputDir: ".cache/browser-results",
  use: {
    baseURL: "http://127.0.0.1:5174/f5tec-pages/",
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? {
          executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
          args: ["--no-sandbox"],
        }
      : {},
  },
  webServer: {
    command: "node tests/browser/server.cjs",
    url: "http://127.0.0.1:5174/f5tec-pages/",
    reuseExistingServer: false,
    timeout: 15000,
  },
});
