const { test, expect } = require("@playwright/test");

test("transação IndexedDB exclusiva serializa abas e libera ao fechar a aba", async ({
  context,
  page,
}) => {
  test.setTimeout(90000);
  const outra = await context.newPage();
  for (const aba of [page, outra]) {
    await aba.goto("./politica-privacidade.html");
    await aba.evaluate(async () => {
      const pedido = indexedDB.open("f5tec-ensaio-exclusao", 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore("travas");
      window.ensaioDB = await new Promise((resolve, reject) => {
        pedido.onsuccess = () => resolve(pedido.result);
        pedido.onerror = () => reject(pedido.error);
      });
      window.iniciarEnsaio = () => {
        window.ensaioEstado = "aguardando";
        window.ensaioSoltar = false;
        const transacao = window.ensaioDB.transaction("travas", "readwrite");
        const loja = transacao.objectStore("travas");
        const manter = () => {
          const consulta = loja.get("base");
          consulta.onsuccess = () => {
            window.ensaioEstado = "adquiriu";
            if (!window.ensaioSoltar) manter();
          };
        };
        transacao.oncomplete = () => {
          window.ensaioEstado = "liberou";
        };
        transacao.onabort = () => {
          window.ensaioEstado = "abortou";
        };
        manter();
      };
    });
  }

  await page.evaluate(() => window.iniciarEnsaio());
  await expect
    .poll(() => page.evaluate(() => window.ensaioEstado))
    .toBe("adquiriu");
  await outra.evaluate(() => window.iniciarEnsaio());
  await expect
    .poll(() => outra.evaluate(() => window.ensaioEstado))
    .toBe("aguardando");
  // A transação concorrente já foi criada; ela não deve completar uma leitura
  // enquanto a primeira transação readwrite estiver ativa.
  await outra.waitForTimeout(500);
  expect(await outra.evaluate(() => window.ensaioEstado)).toBe("aguardando");
  await page.evaluate(() => {
    window.ensaioSoltar = true;
  });
  await expect
    .poll(() => page.evaluate(() => window.ensaioEstado))
    .toBe("liberou");
  await expect
    .poll(() => outra.evaluate(() => window.ensaioEstado))
    .toBe("adquiriu");

  await page.evaluate(() => window.iniciarEnsaio());
  await expect
    .poll(() => page.evaluate(() => window.ensaioEstado))
    .toBe("aguardando");
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => window.ensaioEstado)).toBe("aguardando");
  await outra.close();
  await expect
    .poll(() => page.evaluate(() => window.ensaioEstado))
    .toBe("adquiriu");
  await page.evaluate(() => {
    window.ensaioSoltar = true;
  });
  await expect
    .poll(() => page.evaluate(() => window.ensaioEstado))
    .toBe("liberou");
});
