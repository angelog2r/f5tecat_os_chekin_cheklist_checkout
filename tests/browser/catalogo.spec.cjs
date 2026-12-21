const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
async function abrir(page, ambiente) {
  await page.route("https://**/*", (r) => r.abort());
  await page.goto(ambiente);
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await page.evaluate(() => alternarModo("os", true));
  await irParaAba(page, "catalogo");
}
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Catálogo: CRUD local, cópia sem alterar aprovação, backup/restauração e acessibilidade em ${ambiente}`, async ({
    page,
  }) => {
    await abrir(page, ambiente);
    await page.locator("#catalogoDescricao").fill("Peça sintética de catálogo");
    await page.locator("#catalogoPreco").fill("10,10");
    await page
      .locator("#catalogoFoto")
      .fill("https://example.com/foto-sintetica.jpg");
    const antes = await page.evaluate(() => ({
      aprovado: financeiroAprovado,
      itens: JSON.stringify(registrosOS),
      historico: localStorage.getItem(CFG.storageKey),
    }));
    await page.locator("#catalogoSalvar").click();
    await expect(page.locator("#catalogoLista")).toContainText(
      "Peça sintética de catálogo",
    );
    await page
      .getByRole("button", { name: "Usar no orçamento", exact: true })
      .click();
    await expect(page.locator("#descricaoRegistro")).toHaveValue(
      "Peça sintética de catálogo",
    );
    await expect(page.locator("#valorRegistro")).toHaveValue("10,10");
    expect(
      await page.evaluate(() => ({
        aprovado: financeiroAprovado,
        itens: JSON.stringify(registrosOS),
        historico: localStorage.getItem(CFG.storageKey),
      })),
    ).toEqual(antes);
    await irParaAba(page, "catalogo");
    const downloadPromise = page.waitForEvent("download");
    await page.locator("#catalogoExportar").click();
    const download = await downloadPromise;
    const conteudo = JSON.parse(
      await fs.readFile(await download.path(), "utf8"),
    );
    expect(conteudo.itens[0].precoCentavos).toBe(1010);
    await page.getByRole("button", { name: "Inativar", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Usar no orçamento", exact: true }),
    ).toHaveCount(0);
    await page.locator("#catalogoArquivo").setInputFiles({
      name: "catalogo-sintetico.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(conteudo)),
    });
    await expect(page.locator("#dialogoModal")).toBeVisible();
    const copiaAnterior = page.waitForEvent("download");
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: "Substituir", exact: true })
      .click();
    await copiaAnterior;
    await expect(page.locator("#catalogoAviso")).toContainText(
      "Catálogo importado",
    );
    await expect(
      page.getByRole("button", { name: "Usar no orçamento", exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Editar", exact: true }).click();
    await page.locator("#catalogoPreco").fill("0");
    await page.locator("#catalogoSalvar").click();
    await expect(page.locator("#catalogoAviso")).toContainText(
      "Catálogo salvo",
    );
    await page.reload();
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    await page.evaluate(() => alternarModo("os", true));
    await irParaAba(page, "catalogo");
    await expect(page.locator("#catalogoLista")).toContainText("0,00");
    await page.evaluate(require("axe-core").source);
    const erros = await page.evaluate(async () =>
      (
        await window.axe.run(document.getElementById("catalogoLocal"))
      ).violations.map((v) => v.id),
    );
    expect(erros).toEqual([]);
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
      ).toBe(false);
    }
  });
  test(`Catálogo: conflito entre abas, importação inválida e rascunho separado em ${ambiente}`, async ({
    page,
    context,
  }) => {
    await abrir(page, ambiente);
    await page.locator("#catalogoDescricao").fill("Item de teste A");
    await page.locator("#catalogoPreco").fill("1");
    await page.locator("#catalogoSalvar").click();
    await page.getByRole("button", { name: "Editar", exact: true }).click();
    await page
      .locator("#catalogoDescricao")
      .fill("Edição local não descartada");
    const outra = await context.newPage();
    await abrir(outra, ambiente);
    await outra.locator("#catalogoDescricao").fill("Item B, outra aba");
    await outra.locator("#catalogoPreco").fill("2");
    await outra.locator("#catalogoSalvar").click();
    await expect(page.locator("#catalogoAviso")).toContainText("outra aba");
    await page.locator("#catalogoSalvar").click();
    await expect(page.locator("#catalogoDescricao")).toHaveValue(
      "Edição local não descartada",
    );
    await expect(page.locator("#catalogoAviso")).toContainText("outra aba");
    const original = await page.evaluate(() =>
      localStorage.getItem(CFG.storageKey + "_catalogo_v1"),
    );
    await page.locator("#catalogoArquivo").setInputFiles({
      name: "corrompido.json",
      mimeType: "application/json",
      buffer: Buffer.from("{invalid"),
    });
    await expect(page.locator("#catalogoAviso")).toContainText(
      "Não foi possível importar",
    );
    expect(
      await page.evaluate(() =>
        localStorage.getItem(CFG.storageKey + "_catalogo_v1"),
      ),
    ).toBe(original);
    await page.locator("#catalogoRecarregar").click();
    await expect(page.locator("#catalogoContagem")).toContainText("2 de 2");
    await outra.close();
  });
}

test("Catálogo aguarda a trava da restauração e rejeita snapshot alterado", async ({
  page,
  context,
}) => {
  await abrir(page, "./");
  test.skip(
    !(await page.evaluate(() => Boolean(navigator.locks?.request))),
    "Navegador sem Web Locks; cenário de recusa é verificado separadamente.",
  );
  const outra = await context.newPage();
  await abrir(outra, "./");
  await outra.evaluate(async () => {
    await new Promise((resolve) => {
      navigator.locks.request(CFG.storageKey, () => {
        resolve();
        return new Promise((soltar) => {
          window.soltarTravaTeste = soltar;
        });
      });
    });
  });
  await page.locator("#catalogoDescricao").fill("Edição aguardando trava");
  await page.locator("#catalogoPreco").fill("5");
  await page.locator("#catalogoSalvar").click();
  await page.waitForFunction(async () => {
    const estado = await navigator.locks.query();
    return estado.pending.some((trava) => trava.name === CFG.storageKey);
  });
  expect(
    await page.evaluate(() =>
      localStorage.getItem(CFG.storageKey + "_catalogo_v1"),
    ),
  ).toBeNull();
  const restaurado = JSON.stringify({
    formato: 1,
    itens: [
      {
        id: "sintetico",
        categoria: "Serviço",
        descricao: "Restaurado",
        precoCentavos: 100,
        foto: "",
        ativo: true,
      },
    ],
  });
  await outra.evaluate((valor) => {
    localStorage.setItem(CFG.storageKey + "_catalogo_v1", valor);
  }, restaurado);
  // Espere o evento storage antes de liberar a trava: alguns navegadores o
  // entregam depois do callback, substituindo a mensagem específica de erro.
  await expect(page.locator("#catalogoAviso")).toContainText(
    "Catálogo alterado em outra aba",
  );
  await outra.evaluate(() => window.soltarTravaTeste());
  await expect(page.locator("#catalogoAviso")).toContainText(
    "mudou em outra aba",
  );
  expect(
    await page.evaluate(() =>
      localStorage.getItem(CFG.storageKey + "_catalogo_v1"),
    ),
  ).toBe(restaurado);
  await expect(page.locator("#catalogoDescricao")).toHaveValue(
    "Edição aguardando trava",
  );
  await outra.close();
});

test("Catálogo não grava nem importa sem Web Locks", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "locks", { value: undefined }),
  );
  await abrir(page, "./");
  await page.locator("#catalogoDescricao").fill("Não gravar");
  await page.locator("#catalogoPreco").fill("1");
  await page.locator("#catalogoSalvar").click();
  await expect(page.locator("#catalogoAviso")).toContainText(
    "exigem navegador com Web Locks",
  );
  await page.locator("#catalogoArquivo").setInputFiles({
    name: "catalogo.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ formato: 1, itens: [] })),
  });
  await page
    .locator("#dialogoBotoes")
    .getByRole("button", { name: "Substituir", exact: true })
    .click();
  await expect(page.locator("#catalogoAviso")).toContainText(
    "exigem navegador com Web Locks",
  );
  expect(
    await page.evaluate(() =>
      localStorage.getItem(CFG.storageKey + "_catalogo_v1"),
    ),
  ).toBeNull();
});
