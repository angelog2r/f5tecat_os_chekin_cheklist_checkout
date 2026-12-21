const { test, expect } = require("@playwright/test");

test("diagnóstico: ordem das seções críticas e leituras de localStorage", async ({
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
  const nome = `ensaio-ordem-${Date.now()}-${Math.random()}`;
  for (const aba of [page, outra]) {
    await aba.evaluate(async (nomeBanco) => {
      const pedido = indexedDB.open(nomeBanco, 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore("ordem");
      window.bancoOrdem = await new Promise((resolve, reject) => {
        pedido.onsuccess = () => resolve(pedido.result);
        pedido.onerror = () => reject(pedido.error);
      });
      window.proximaOrdem = () =>
        new Promise((resolve, reject) => {
          const tx = window.bancoOrdem.transaction("ordem", "readwrite");
          const store = tx.objectStore("ordem");
          const req = store.get("contador");
          let valor;
          req.onsuccess = () => {
            valor = (req.result || 0) + 1;
            store.put(valor, "contador");
          };
          tx.oncomplete = () => resolve(valor);
          tx.onabort = () => reject(tx.error);
        });
    }, nome);
  }
  await page.evaluate((key) => localStorage.setItem(key, "[]"), nome);
  await expect
    .poll(() => outra.evaluate((key) => localStorage.getItem(key), nome))
    .toBe("[]");
  const adicionar = (aba, valor) =>
    aba.evaluate(
      ({ key, value }) =>
        navigator.locks.request(key, async () => {
          const inicio = await window.proximaOrdem();
          const antes = JSON.parse(localStorage.getItem(key));
          localStorage.setItem(key, JSON.stringify([...antes, value]));
          const fim = await window.proximaOrdem();
          return { valor: value, inicio, fim, antes };
        }),
      { key: nome, value: valor },
    );
  const esperado = [];
  for (let i = 0; i < 50; i++) {
    const valores = [
      `a${String(i).padStart(2, "0")}`,
      `b${String(i).padStart(2, "0")}`,
    ];
    const registros = await Promise.all([
      adicionar(page, valores[0]),
      adicionar(outra, valores[1]),
    ]);
    registros.sort((a, b) => a.inicio - b.inicio);
    const fila = await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)),
      nome,
    );
    const filaOutra = await outra.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)),
      nome,
    );
    esperado.push(...valores);
    const primeiroAntes = [...registros[0].antes].sort();
    const segundoAntes = [...registros[1].antes].sort();
    const segundoEsperado = [...primeiroAntes, registros[0].valor].sort();
    expect(registros[0].fim, JSON.stringify(registros)).toBeLessThan(
      registros[1].inicio,
    );
    expect(
      segundoAntes,
      JSON.stringify({ registros, fila, filaOutra }),
    ).toEqual(segundoEsperado);
    await expect
      .poll(async () =>
        (
          await page.evaluate(
            (key) => JSON.parse(localStorage.getItem(key)),
            nome,
          )
        ).sort(),
      )
      .toEqual([...esperado].sort());
    await expect
      .poll(async () =>
        (
          await outra.evaluate(
            (key) => JSON.parse(localStorage.getItem(key)),
            nome,
          )
        ).sort(),
      )
      .toEqual([...esperado].sort());
  }
  await Promise.all(
    [page, outra].map((aba) => aba.evaluate(() => window.bancoOrdem.close())),
  );
  await page.evaluate((key) => {
    localStorage.removeItem(key);
    indexedDB.deleteDatabase(key);
  }, nome);
  await outra.close();
});
