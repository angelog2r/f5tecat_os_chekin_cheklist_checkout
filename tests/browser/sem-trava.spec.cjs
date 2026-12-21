const { test, expect } = require("@playwright/test");
const {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
} = require("../helpers/acesso-sintetico.cjs");
const { irParaAba } = require("../helpers/menu-navegacao.cjs");

test("sem Web Locks, duas abas recusam restauração e preservam as bases", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  const outra = await context.newPage();
  const abas = [page, outra];
  await Promise.all(
    abas.map(async (aba) => {
      await aba.addInitScript(() => {
        Object.defineProperty(navigator, "locks", {
          value: undefined,
          configurable: true,
        });
      });
      await aba.route("https://**/*", (rota) => rota.abort());
      await configurarAcessoSintetico(aba);
      await aba.goto("./?sem-instrumentacao=1");
      await aba.waitForFunction(
        () => window.F5TECBoot && !document.getElementById("bootScreen").open,
      );
      await entrarAssistenciaSintetica(aba);
      await irParaAba(aba, "backup");
    }),
  );
  await Promise.all(
    abas.map((aba) =>
      expect(aba.locator("#backupCompletoAviso")).toContainText(
        "Você ainda pode baixar o backup",
      ),
    ),
  );
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#backupCompletoExportar").click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^f5tec_completo_.*\.json$/);
  await expect(page.locator("#backupCompletoAviso")).toContainText(
    "Download solicitado",
  );
  const { arquivo, antes } = await page.evaluate(async () => {
    const modulo = await import("./modules/backup-completo.mjs?v=26");
    const base = "f5tec_os_history_v1";
    const chaves = [
      ...modulo.chavesBackupCompleto(base),
      base + ":restauracao-completa",
    ];
    const antes = Object.fromEntries(
      chaves.map((chave) => [chave, localStorage.getItem(chave)]),
    );
    const dados = JSON.stringify([
      {
        numero: "2026-9876",
        status: "Concluído",
        cliente: { nome: "Fictício" },
        fotos: {},
      },
    ]);
    const arquivo = await modulo.criarBackupCompleto(
      [dados, null, null, null, null],
      "QA",
    );
    return { arquivo, antes };
  });
  await Promise.all(
    abas.map((aba) =>
      aba.locator("#backupCompletoArquivo").setInputFiles({
        name: "ficticio.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(arquivo)),
      }),
    ),
  );
  await Promise.all(
    abas.map((aba) =>
      expect(aba.locator("#backupCompletoAviso")).toContainText(
        "exige navegador com Web Locks",
      ),
    ),
  );
  for (const aba of abas) {
    const depois = await aba.evaluate(
      (chaves) =>
        Object.fromEntries(
          chaves.map((chave) => [chave, localStorage.getItem(chave)]),
        ),
      Object.keys(antes),
    );
    expect(depois).toEqual(antes);
    await expect(
      aba
        .locator("#dialogoBotoes")
        .getByRole("button", { name: "Restaurar conjunto" }),
    ).toHaveCount(0);
  }
});
