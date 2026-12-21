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

test("fechar aba durante transação desfaz alteração sintética antes da próxima gravação", async ({
  context,
  page,
}) => {
  test.setTimeout(90000);
  const outra = await context.newPage();
  for (const aba of [page, outra]) {
    await aba.goto("./politica-privacidade.html");
    await aba.evaluate(async () => {
      const pedido = indexedDB.open("f5tec-ensaio-atomicidade", 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore("dados");
      window.ensaioDB = await new Promise((resolve, reject) => {
        pedido.onsuccess = () => resolve(pedido.result);
        pedido.onerror = () => reject(pedido.error);
      });
    });
  }
  await page.evaluate(async () => {
    const tx = window.ensaioDB.transaction("dados", "readwrite");
    tx.objectStore("dados").put("anterior", "registro");
    await new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
    });
  });
  await page.evaluate(() => {
    window.estadoEnsaio = "aguardando";
    const tx = window.ensaioDB.transaction("dados", "readwrite");
    const loja = tx.objectStore("dados");
    loja.put("escrita-incompleta", "registro");
    const manter = () => {
      const consulta = loja.get("registro");
      consulta.onsuccess = () => {
        window.estadoEnsaio = "escrita-pendente";
        manter();
      };
    };
    manter();
  });
  await expect
    .poll(() => page.evaluate(() => window.estadoEnsaio))
    .toBe("escrita-pendente");
  await outra.evaluate(() => {
    window.estadoEnsaio = "aguardando";
    const tx = window.ensaioDB.transaction("dados", "readwrite");
    const loja = tx.objectStore("dados");
    const leitura = loja.get("registro");
    leitura.onsuccess = () => {
      window.valorAnterior = leitura.result;
      loja.put("escrita-confirmada", "registro");
    };
    tx.oncomplete = () => {
      window.estadoEnsaio = "confirmado";
    };
    tx.onabort = () => {
      window.estadoEnsaio = "abortado";
    };
  });
  await outra.waitForTimeout(500);
  expect(await outra.evaluate(() => window.estadoEnsaio)).toBe("aguardando");
  await page.close();
  await expect
    .poll(() => outra.evaluate(() => window.estadoEnsaio))
    .toBe("confirmado");
  expect(await outra.evaluate(() => window.valorAnterior)).toBe("anterior");
  expect(
    await outra.evaluate(async () => {
      const tx = window.ensaioDB.transaction("dados", "readonly");
      const consulta = tx.objectStore("dados").get("registro");
      return new Promise((resolve, reject) => {
        consulta.onsuccess = () => resolve(consulta.result);
        consulta.onerror = () => reject(consulta.error);
      });
    }),
  ).toBe("escrita-confirmada");
});
