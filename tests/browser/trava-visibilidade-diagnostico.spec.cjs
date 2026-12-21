const { test, expect } = require("@playwright/test");

test("diagnóstico: visibilidade após liberação explícita de Web Lock", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  const outra = await context.newPage();
  await Promise.all([
    page.goto("./politica-privacidade.html"),
    outra.goto("./politica-privacidade.html"),
  ]);
  test.skip(
    !(await page.evaluate(() => Boolean(navigator.locks?.request))),
    "Requer Web Locks.",
  );
  const chave = `visibilidade-${Date.now()}-${Math.random()}`;
  await page.evaluate((key) => localStorage.setItem(key, "inicial"), chave);
  await expect
    .poll(() => outra.evaluate((key) => localStorage.getItem(key), chave))
    .toBe("inicial");
  for (let i = 0; i < 30; i++) {
    const valor = `valor-${i}`;
    await page.evaluate(
      (key) =>
        new Promise((pronto) => {
          window.finalTrava = navigator.locks.request(
            key,
            () =>
              new Promise((soltar) => {
                window.soltarDiagnostico = soltar;
                pronto();
              }),
          );
        }),
      chave,
    );
    await outra.evaluate((key) => {
      window.leituraDiagnostico = navigator.locks.request(key, () =>
        localStorage.getItem(key),
      );
    }, chave);
    await outra.waitForFunction(
      async (key) =>
        (await navigator.locks.query()).pending.some(
          (pedido) => pedido.name === key,
        ),
      chave,
    );
    await page.evaluate(
      ({ key, valor }) => {
        localStorage.setItem(key, valor);
        window.soltarDiagnostico();
      },
      { key: chave, valor },
    );
    const lido = await outra.evaluate(() => window.leituraDiagnostico);
    await page.evaluate(() => window.finalTrava);
    expect(
      lido,
      `Leitura sob trava após escrita e liberação explícita na rodada ${i}`,
    ).toBe(valor);
  }
  await page.evaluate((key) => localStorage.removeItem(key), chave);
  await outra.close();
});
