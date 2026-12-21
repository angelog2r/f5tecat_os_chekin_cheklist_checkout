const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const { test, expect } = require("@playwright/test");

async function abrir(page, ambiente) {
  await page.route("https://**/*", (r) => r.abort());
  await page.goto(ambiente);
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await page.evaluate(() => alternarModo("os", true));
  await irParaAba(page, "catalogo");
}

test("Catálogo na interface rejeita snapshot antigo sem aguardar evento storage", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  await abrir(page, "./");
  test.skip(
    !(await page.evaluate(() => Boolean(navigator.locks?.request))),
    "Requer Web Locks.",
  );
  const outra = await context.newPage();
  await abrir(outra, "./");
  await page.evaluate(
    () =>
      new Promise((pronto) => {
        window.terminoTravaCatalogo = navigator.locks.request(
          CFG.storageKey,
          () =>
            new Promise((soltar) => {
              window.liberarTravaCatalogo = soltar;
              pronto();
            }),
        );
      }),
  );
  await outra.locator("#catalogoDescricao").fill("Edição em espera");
  await outra.locator("#catalogoPreco").fill("5");
  await outra.evaluate(() => {
    const requisitar = navigator.locks.request.bind(navigator.locks);
    navigator.locks.request = (...args) => {
      const pedido = requisitar(...args);
      if (args[0] === CFG.storageKey) {
        window.finalOperacaoCatalogo = pedido.then(
          () => "concluída",
          () => "rejeitada",
        );
      }
      return pedido;
    };
    const gravar = Storage.prototype.setItem;
    window.tentativasGravarCatalogo = 0;
    Storage.prototype.setItem = function (chave, valor) {
      if (this === localStorage && chave === CFG.storageKey + "_catalogo_v1")
        window.tentativasGravarCatalogo++;
      return gravar.call(this, chave, valor);
    };
  });
  await outra.locator("#catalogoSalvar").click();
  await outra.waitForFunction(async () =>
    (await navigator.locks.query()).pending.some(
      (pedido) => pedido.name === CFG.storageKey,
    ),
  );
  const restaurado = JSON.stringify({
    formato: 1,
    itens: [
      {
        id: "primeiro",
        categoria: "Serviço",
        descricao: "Item restaurado",
        precoCentavos: 100,
        foto: "",
        ativo: true,
      },
    ],
  });
  // Simula a restauração escrevendo sob a trava compartilhada. Ao contrário do
  // ensaio anterior, não esperamos o evento storage antes de liberar a trava.
  await page.evaluate((valor) => {
    localStorage.setItem(CFG.storageKey + "_catalogo_v1", valor);
    window.liberarTravaCatalogo();
  }, restaurado);
  await page.evaluate(() => window.terminoTravaCatalogo);
  expect(await outra.evaluate(() => window.finalOperacaoCatalogo)).toBe(
    "rejeitada",
  );
  // O evento storage pode substituir a mensagem específica pelo aviso geral;
  // verificar também a rejeição e nenhuma tentativa de escrita evita aceitar
  // um aviso que tenha encoberto uma gravação indevida.
  await expect(outra.locator("#catalogoAviso")).toContainText("outra aba");
  expect(await outra.evaluate(() => window.tentativasGravarCatalogo)).toBe(0);
  await expect(outra.locator("#catalogoDescricao")).toHaveValue(
    "Edição em espera",
  );
  await expect
    .poll(() =>
      page.evaluate(() =>
        localStorage.getItem(CFG.storageKey + "_catalogo_v1"),
      ),
    )
    .toBe(restaurado);
  await outra.close();
});
