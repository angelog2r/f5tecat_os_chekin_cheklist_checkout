const { test, expect } = require("@playwright/test");

test("diagnóstico isolado: Web Locks e localStorage preservam gravações entre abas", async ({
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
  const chave = `diagnostico-exclusao-${Date.now()}`;
  await page.evaluate(
    (key) => localStorage.setItem(key, JSON.stringify([])),
    chave,
  );
  // Garante que a segunda aba tenha observado a inicialização antes das disputas.
  await expect
    .poll(() => outra.evaluate((key) => localStorage.getItem(key), chave))
    .toBe("[]");
  const adicionar = (aba, valor) =>
    aba.evaluate(
      ({ key, value }) =>
        navigator.locks.request(key, () => {
          const inicio = performance.timeOrigin + performance.now();
          const anterior = JSON.parse(localStorage.getItem(key));
          localStorage.setItem(key, JSON.stringify([...anterior, value]));
          const fim = performance.timeOrigin + performance.now();
          return { valor: value, anterior, inicio, fim };
        }),
      { key: chave, value: valor },
    );
  const ler = (aba) =>
    aba.evaluate((key) => JSON.parse(localStorage.getItem(key)).sort(), chave);
  const esperado = [];
  for (let i = 0; i < 30; i++) {
    const valores = [
      `a${String(i).padStart(2, "0")}`,
      `b${String(i).padStart(2, "0")}`,
    ];
    const registros = await Promise.all([
      adicionar(page, valores[0]),
      adicionar(outra, valores[1]),
    ]);
    esperado.push(...valores);
    esperado.sort();
    try {
      await expect.poll(() => ler(page)).toEqual(esperado);
      await expect.poll(() => ler(outra)).toEqual(esperado);
    } catch (erro) {
      throw new Error(
        `Diagnóstico localStorage: ${JSON.stringify({ registros, primeira: await ler(page), segunda: await ler(outra), esperado })}`,
        { cause: erro },
      );
    }
  }
  await page.evaluate((key) => localStorage.removeItem(key), chave);
  await outra.close();
});
