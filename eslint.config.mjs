import js from "@eslint/js";
import globals from "globals";
import unusedImports from "eslint-plugin-unused-imports";
import globaisTestes from "./scripts/globais-testes.cjs";
import regrasEstilos from "./scripts/regras-estilos.cjs";
import regrasHtml from "./scripts/regras-html.cjs";

export default [
  { ignores: ["vendor/**", "dist/**", "node_modules/**", ".cache/**"] },
  {
    files: [
      "*.mjs",
      "boot.js",
      "modules/**/*.mjs",
      "scripts/**/*.cjs",
      "tests/**/*.cjs",
      "playwright.config.cjs",
    ],
    plugins: { "unused-imports": unusedImports },
    languageOptions: { ecmaVersion: "latest" },
    rules: {
      ...js.configs.recommended.rules,
      "no-unused-vars": [
        "error",
        {
          args: "after-used",
          argsIgnorePattern: "^_",
          caughtErrors: "all",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      "unused-imports/no-unused-imports": "error",
    },
  },
  {
    files: [
      "app-entry.mjs",
      "boot.js",
      "config.mjs",
      "utils.mjs",
      "modules/**/*.mjs",
    ],
    languageOptions: {
      globals: { ...globals.browser, LZString: "readonly", QRCode: "readonly" },
    },
    plugins: { estilos: regrasEstilos, html: regrasHtml },
    rules: {
      "estilos/sem-estilo-inline": "error",
      "html/sem-html-dinamico": "error",
    },
  },
  // Fallback Node deliberado de SHA-256, protegido por typeof require.
  {
    files: ["utils.mjs"],
    languageOptions: { globals: { require: "readonly" } },
  },
  {
    files: [
      "*.config.mjs",
      "*.config.cjs",
      "scripts/**/*.cjs",
      "tests/**/*.cjs",
    ],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["scripts/benchmark-historico.cjs"],
    languageOptions: { globals: globals.browser },
  },
  // Callbacks page.evaluate/waitForFunction executam no browser instrumentado,
  // não no Node. Os nomes vêm dos exports/estado reais, não de uma lista genérica.
  {
    files: ["tests/browser/**/*.spec.cjs"],
    languageOptions: { globals: { ...globals.browser, ...globaisTestes() } },
  },
];
