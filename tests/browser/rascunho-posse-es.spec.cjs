const { test, expect } = require("@playwright/test");
async function abrir(page, laboratorio) {
  await page.route("https://**/*", (r) => r.abort());
  await page.goto(laboratorio ? "./dark-tech/" : "./");
  await page.waitForFunction(
    () =>
      typeof coordenadorRascunho !== "undefined" &&
      coordenadorRascunho.obterEstado().posseRascunho &&
      document.getElementById("parcelasCartao").options.length === 18,
  );
}
for (const laboratorio of [false, true])
  test(`Coordenador ES separa aba duplicada e retoma a cópia própria após reload ${laboratorio ? "no laboratório" : "na produção"}`, async ({
    page,
    context,
  }) => {
    await abrir(page, laboratorio);
    const origem = await page.evaluate(() => {
      document.getElementById("cliente").value = "Origem sintética";
      salvarRascunho();
      return coordenadorRascunho.obterEstado();
    });
    const popup = context.waitForEvent("page");
    await page.evaluate(() => {
      window.open(location.href, "_blank");
    });
    const b = await popup;
    await b.waitForFunction(
      () =>
        typeof coordenadorRascunho !== "undefined" &&
        coordenadorRascunho.obterEstado().posseRascunho &&
        document.getElementById("cliente").value === "Origem sintética",
    );
    const copia = await b.evaluate(() => {
      document.getElementById("cliente").value = "Cópia sintética";
      salvarRascunho();
      return coordenadorRascunho.obterEstado();
    });
    expect(copia.abaRascunho).not.toBe(origem.abaRascunho);
    expect(copia.posseRascunho).toBe(true);
    await b.reload();
    await b.waitForFunction(
      () =>
        typeof coordenadorRascunho !== "undefined" &&
        coordenadorRascunho.obterEstado().posseRascunho &&
        document.getElementById("cliente").value === "Cópia sintética",
    );
    expect(
      await b.evaluate(() => coordenadorRascunho.obterEstado().abaRascunho),
    ).toBe(copia.abaRascunho);
    expect(
      await page.evaluate(
        (chave) =>
          JSON.parse(localStorage.getItem(PREFIXO_RASCUNHOS + chave)).fields
            .cliente,
        origem.abaRascunho,
      ),
    ).toBe("Origem sintética");
    await b.close();
  });

test("executor de Locks rejeitado mantém cópia independente recuperável, sem afirmar posse", async ({
  page,
  context,
}) => {
  await context.addInitScript(() =>
    Object.defineProperty(navigator, "locks", {
      configurable: true,
      value: {
        request: () => Promise.reject(new Error("falha sintética de Locks")),
      },
    }),
  );
  await page.route("https://**/*", (r) => r.abort());
  await page.goto("./");
  await page.waitForFunction(
    () =>
      typeof coordenadorRascunho !== "undefined" &&
      document.getElementById("parcelasCartao").options.length === 18,
  );
  const antes = await page.evaluate(() => {
    document.getElementById("cliente").value = "Fallback sintético";
    return {
      salvo: salvarRascunho(),
      estado: coordenadorRascunho.obterEstado(),
      chave: chaveRascunhoDaAba(),
    };
  });
  expect(antes.salvo).toBe(true);
  expect(antes.estado.posseRascunho).toBe(false);
  await page.reload();
  await expect(page.locator("#cliente")).toHaveValue("Fallback sintético");
  expect(
    await page.evaluate(() => coordenadorRascunho.obterEstado().abaRascunho),
  ).not.toBe(antes.estado.abaRascunho);
  expect(
    await page.evaluate(
      (chave) => JSON.parse(localStorage.getItem(chave)).fields.cliente,
      antes.chave,
    ),
  ).toBe("Fallback sintético");
});
