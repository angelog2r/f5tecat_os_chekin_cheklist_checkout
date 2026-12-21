const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
async function abrir(page, ambiente) {
  await page.route("https://**/*", (r) => r.abort());
  await page.goto(ambiente);
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await page.evaluate(() => {
    setHistorico([
      {
        numero: "2026-9901",
        status: "Em Manutenção",
        cliente: { nome: "=PESSOA-FICTICIA" },
        pagamento: { total: 200 },
        registros: [
          {
            categoria: "Serviço",
            descricao: "QA desconto",
            quantidade: 2,
            valor: 100,
            desconto: 10,
          },
        ],
      },
    ]);
    alternarModo("historico", true);
  });
  await irParaAba(page, "financeiro");
  await page.locator("#finUnidade").selectOption("mes");
  await page.locator("#finAncoraBR").fill("01/12/2026");
  await page.locator("#finAncoraBR").dispatchEvent("change");
}
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Financeiro: cartão 18x, repasse real sem duplicação, CSV e backup das OS em ${ambiente}`, async ({
    page,
  }) => {
    await abrir(page, ambiente);
    await expect(page.locator("#finPendentes")).toContainText("200,00");
    await page.locator("#finOS").selectOption("2026-9901");
    await page.locator("#finForma").selectOption("Cartão de Crédito");
    await page.locator("#finParcelas").selectOption("18");
    await page.locator("#finDataBR").fill("04/12/2026");
    await page.locator("#finTaxa").fill("10");
    await page.locator("#finQuitar").click();
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: "Confirmar quitação", exact: true })
      .click();
    await expect(page.locator("#finPendentes li")).toHaveCount(0);
    await expect(page.locator("#finResumo")).toContainText(
      "Entradas efetivas: R$ 0,00",
    );
    await expect(page.locator("#finRepasses")).toContainText("190,00");
    expect(
      await page.evaluate(() => getHistorico()[0].financeiro.quitacao.parcelas),
    ).toBe(18);
    expect(await page.evaluate(() => getHistorico()[0].status)).toBe(
      "Em Manutenção",
    );
    await page
      .getByRole("button", { name: "Conferir repasse 2026-9901", exact: true })
      .click();
    await page.locator("#finRepasseDataBR").fill("07/12/2026");
    await page.locator("#finRepasseSalvar").click();
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: "Registrar crédito", exact: true })
      .click();
    await expect(page.locator("#finResumo")).toContainText(
      "Entradas efetivas: R$ 190,00",
    );
    await expect(page.locator("#finRepasses li")).toHaveCount(0);
    await page.locator("#finRepasseSalvar").click();
    await expect(page.locator("#finLancamentos li")).toHaveCount(1);
    const csvPromise = page.waitForEvent("download");
    await page.locator("#finOSCSV").click();
    const csv = await csvPromise;
    const texto = await fs.readFile(await csv.path(), "utf8");
    expect(texto).toContain("'=PESSOA-FICTICIA");
    expect(texto).toContain("190,00");
    await irParaAba(page, "historico");
    const backupPromise = page.waitForEvent("download");
    await page.locator("#btnBackupHistorico").click();
    const backup = await backupPromise;
    const dados = JSON.parse(await fs.readFile(await backup.path(), "utf8"));
    expect(dados[0].financeiro.repasse.centavos).toBe(19000);
    expect(dados[0].registros[0].desconto).toBe(10);
    await page.reload();
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    await page.evaluate(() => alternarModo("historico", true));
    await irParaAba(page, "financeiro");
    await page.locator("#finUnidade").selectOption("mes");
    await page.locator("#finAncoraBR").fill("01/12/2026");
    await page.locator("#finAncoraBR").dispatchEvent("change");
    await expect(page.locator("#finResumo")).toContainText("190,00");
  });
  test(`Financeiro: lançamento efetivo, backup/restauração própria, acessibilidade e desconto em ${ambiente}`, async ({
    page,
  }) => {
    await abrir(page, ambiente);
    await page.locator("#finManualValor").fill("50");
    await page.locator("#finManualTipo").selectOption("despesa");
    await page.locator("#finManualCategoria").fill("QA aluguel");
    await page.locator("#finManualDataBR").fill("03/12/2026");
    await page.locator("#finManualSalvar").click();
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: "Registrar", exact: true })
      .click();
    await expect(page.locator("#finResumo")).toContainText("50,00");
    await expect(page.locator("#finLancamentos li")).toHaveCount(1);
    const exp = page.waitForEvent("download");
    await page.locator("#finExportar").click();
    const arquivo = await exp;
    const dados = await fs.readFile(await arquivo.path());
    await page.locator("#finArquivo").setInputFiles({
      name: "manuais.json",
      mimeType: "application/json",
      buffer: dados,
    });
    const original = page.waitForEvent("download");
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: "Substituir", exact: true })
      .click();
    await original;
    await expect(page.locator("#finLancamentos li")).toHaveCount(1);
    await page.evaluate(require("axe-core").source);
    expect(
      await page.evaluate(async () =>
        (
          await window.axe.run(document.getElementById("financeiroLocal"))
        ).violations.map((v) => v.id),
      ),
    ).toEqual([]);
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
    }
    await page.evaluate(() => alternarModo("os", true));
    await page.locator("#descricaoRegistro").fill("Serviço de teste novo");
    await page.locator("#valorRegistro").fill("100");
    await page.locator("#quantidadeRegistro").fill("2");
    await page.locator("#descontoRegistro").fill("10");
    await page.locator("#btnAdicionarRegistro").click();
    await expect(
      page
        .locator(".registro-item")
        .filter({ hasText: "Serviço de teste novo" }),
    ).toContainText("190,00");
  });
}

test("lançamento manual espera a restauração e rejeita base alterada", async ({
  page,
  context,
}) => {
  await abrir(page, "./");
  test.skip(
    !(await page.evaluate(() => Boolean(navigator.locks?.request))),
    "Navegador sem Web Locks; cenário de recusa é verificado separadamente.",
  );
  const outra = await context.newPage();
  await outra.goto("./");
  await outra.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await outra.evaluate(async () => {
    await new Promise((pronto) => {
      navigator.locks.request(CFG.storageKey, () => {
        pronto();
        return new Promise((soltar) => {
          window.soltarTravaTeste = soltar;
        });
      });
    });
  });
  await page.locator("#finManualValor").fill("50");
  await page.locator("#finManualCategoria").fill("Despesa sintética");
  await page.locator("#finManualDataBR").fill("03/12/2026");
  await page.locator("#finManualSalvar").click();
  await page
    .locator("#dialogoBotoes")
    .getByRole("button", { name: "Registrar", exact: true })
    .click();
  await page.waitForFunction(async () =>
    (await navigator.locks.query()).pending.some(
      (t) => t.name === CFG.storageKey,
    ),
  );
  expect(
    await page.evaluate(() =>
      localStorage.getItem(CFG.storageKey + "_financeiro_v1"),
    ),
  ).toBeNull();
  const restaurado = JSON.stringify({ formato: 1, itens: [] });
  await outra.evaluate((valor) => {
    localStorage.setItem(CFG.storageKey + "_financeiro_v1", valor);
  }, restaurado);
  await expect(page.locator("#finAviso")).toContainText(
    "Dados alterados em outra aba",
  );
  await outra.evaluate(() => window.soltarTravaTeste());
  await expect(page.locator("#finAviso")).toContainText(
    "Financeiro mudou em outra aba",
  );
  expect(
    await page.evaluate(() =>
      localStorage.getItem(CFG.storageKey + "_financeiro_v1"),
    ),
  ).toBe(restaurado);
  await expect(page.locator("#finManualValor")).toHaveValue("50");
  await outra.close();
});

test("lançamento manual é recusado sem Web Locks", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "locks", { value: undefined }),
  );
  await abrir(page, "./");
  await page.locator("#finManualValor").fill("50");
  await page.locator("#finManualCategoria").fill("Despesa sintética");
  await page.locator("#finManualDataBR").fill("03/12/2026");
  await page.locator("#finManualSalvar").click();
  await page
    .locator("#dialogoBotoes")
    .getByRole("button", { name: "Registrar", exact: true })
    .click();
  await expect(page.locator("#finAviso")).toContainText(
    "exigem navegador com Web Locks",
  );
  expect(
    await page.evaluate(() =>
      localStorage.getItem(CFG.storageKey + "_financeiro_v1"),
    ),
  ).toBeNull();
  await expect(page.locator("#finManualValor")).toHaveValue("50");
  await page.locator("#finArquivo").setInputFiles({
    name: "financeiro.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ formato: 1, itens: [] })),
  });
  await page
    .locator("#dialogoBotoes")
    .getByRole("button", { name: "Substituir", exact: true })
    .click();
  await expect(page.locator("#finAviso")).toContainText(
    "exigem navegador com Web Locks",
  );
  expect(
    await page.evaluate(() =>
      localStorage.getItem(CFG.storageKey + "_financeiro_v1"),
    ),
  ).toBeNull();
});

test("restauração interrompida impede gravação de lançamento manual", async ({
  page,
}) => {
  await abrir(page, "./");
  await page.evaluate(() =>
    localStorage.setItem(
      CFG.storageKey + ":restauracao-completa",
      "journal de teste",
    ),
  );
  await page.locator("#finManualValor").fill("50");
  await page.locator("#finManualCategoria").fill("Despesa sintética");
  await page.locator("#finManualDataBR").fill("03/12/2026");
  await page.locator("#finManualSalvar").click();
  await page
    .locator("#dialogoBotoes")
    .getByRole("button", { name: "Registrar", exact: true })
    .click();
  await expect(page.locator("#finAviso")).toContainText(
    "restauração interrompida",
  );
  expect(
    await page.evaluate(() =>
      localStorage.getItem(CFG.storageKey + "_financeiro_v1"),
    ),
  ).toBeNull();
  await expect(page.locator("#finManualValor")).toHaveValue("50");
});
