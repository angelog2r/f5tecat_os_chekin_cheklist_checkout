const { test, expect } = require("@playwright/test");
const { irParaAba } = require("../helpers/menu-navegacao.cjs");

async function abrir(page) {
  await page.route("https://**/*", (r) => r.abort());
  await page.goto("./");
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await page.evaluate(() => alternarModo("historico", true));
  await irParaAba(page, "financeiro");
}
async function preencherCompra(page, nome = "Aparelho sintético") {
  await page.locator("#RevNome").fill(nome);
  await page.locator("#RevCompraDataBR").fill("02/11/2026");
  await page.locator("#RevCompraValor").fill("350,00");
}
async function registrarCompra(page) {
  await preencherCompra(page);
  await page.locator("#RevSalvar").click();
  await expect(page.locator("#RevAviso")).toContainText("Aparelho registrado");
}

test("revenda vendida em outra aba não é apagada por edição antiga e edição posterior preserva venda", async ({
  page,
  context,
}) => {
  await abrir(page);
  await registrarCompra(page);
  await page
    .locator("#RevEstoque")
    .getByRole("button", { name: "Editar", exact: true })
    .click();
  await page.locator("#RevNome").fill("Edição ainda não salva");
  const outra = await context.newPage();
  await abrir(outra);
  await outra
    .locator("#RevEstoque")
    .getByRole("button", { name: "Registrar venda", exact: true })
    .click();
  await outra.locator("#RevVendaDataBR").fill("01/12/2026");
  await outra.locator("#RevVendaForma").selectOption("PIX");
  await outra.locator("#RevVendaValor").fill("900,00");
  await outra.locator("#RevVendaSalvar").click();
  await expect(outra.locator("#RevAviso")).toContainText("Venda registrada");
  await page.locator("#RevSalvar").click();
  await expect(page.locator("#RevAviso")).toContainText("mudou em outra aba");
  await expect(page.locator("#RevNome")).toHaveValue("Edição ainda não salva");
  const venda = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem(CFG.storageKey + "_revendas_v1")).itens[0]
        .venda,
  );
  expect(venda.centavos).toBe(90000);
  await page.evaluate(
    () => (document.getElementById("RevAviso").textContent = ""),
  );
  await page
    .locator("#RevEstoque")
    .getByRole("button", { name: "Excluir", exact: true })
    .click();
  await expect(page.locator("#RevAviso")).toContainText("mudou em outra aba");
  await page
    .locator("#RevEstoque")
    .getByRole("button", { name: "Registrar venda", exact: true })
    .click();
  await page.locator("#RevVendaDataBR").fill("02/12/2026");
  await page.locator("#RevVendaForma").selectOption("PIX");
  await page.locator("#RevVendaValor").fill("800,00");
  await page.evaluate(
    () => (document.getElementById("RevAviso").textContent = ""),
  );
  await page.locator("#RevVendaSalvar").click();
  await expect(page.locator("#RevAviso")).toContainText("mudou em outra aba");
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem(CFG.storageKey + "_revendas_v1"))
          .itens[0].venda,
    ),
  ).toEqual(venda);
  await page.reload();
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await page.evaluate(() => alternarModo("historico", true));
  await irParaAba(page, "financeiro");
  await page
    .locator("#RevVendidas")
    .getByRole("button", { name: "Editar", exact: true })
    .click();
  await page.locator("#RevNome").fill("Aparelho vendido atualizado");
  await page.locator("#RevSalvar").click();
  await expect(page.locator("#RevAviso")).toContainText("Aparelho registrado");
  const atual = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem(CFG.storageKey + "_revendas_v1"))
        .itens[0],
  );
  expect(atual.nome).toBe("Aparelho vendido atualizado");
  expect(atual.venda).toEqual(venda);
  await outra.close();
});

test("revenda aguarda a trava usada pela restauração", async ({
  page,
  context,
}) => {
  await abrir(page);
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
  await preencherCompra(page);
  await page.locator("#RevSalvar").click();
  await page.waitForFunction(async () =>
    (await navigator.locks.query()).pending.some(
      (t) => t.name === CFG.storageKey,
    ),
  );
  expect(
    await page.evaluate(() =>
      localStorage.getItem(CFG.storageKey + "_revendas_v1"),
    ),
  ).toBeNull();
  await outra.evaluate(() => window.soltarTravaTeste());
  await expect(page.locator("#RevAviso")).toContainText("Aparelho registrado");
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem(CFG.storageKey + "_revendas_v1")).itens,
    ),
  ).toHaveLength(1);
  await outra.close();
});

test("revenda preserva formulário sem Web Locks ou com restauração interrompida", async ({
  page,
}) => {
  await abrir(page);
  await preencherCompra(page);
  await page.evaluate(() =>
    localStorage.setItem(
      CFG.storageKey + ":restauracao-completa",
      "journal sintético",
    ),
  );
  await page.locator("#RevSalvar").click();
  await expect(page.locator("#RevAviso")).toContainText(
    "restauração interrompida",
  );
  expect(
    await page.evaluate(() =>
      localStorage.getItem(CFG.storageKey + "_revendas_v1"),
    ),
  ).toBeNull();
  await expect(page.locator("#RevNome")).toHaveValue("Aparelho sintético");
  await page.evaluate(() => {
    localStorage.removeItem(CFG.storageKey + ":restauracao-completa");
    Object.defineProperty(navigator, "locks", {
      value: undefined,
      configurable: true,
    });
  });
  await page.locator("#RevSalvar").click();
  await expect(page.locator("#RevAviso")).toContainText(
    "exigem navegador com Web Locks",
  );
  expect(
    await page.evaluate(() =>
      localStorage.getItem(CFG.storageKey + "_revendas_v1"),
    ),
  ).toBeNull();
  await expect(page.locator("#RevNome")).toHaveValue("Aparelho sintético");
});
