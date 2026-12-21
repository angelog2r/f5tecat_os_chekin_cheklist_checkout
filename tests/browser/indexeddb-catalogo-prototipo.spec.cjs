const { test, expect } = require("@playwright/test");

// Protótipo isolado: não acessa nem migra o catálogo da aplicação. O dado de
// teste e o controle de revisão vivem na mesma transação IndexedDB.
test("protótipo transacional recusa edição obsoleta e preserva as duas alterações", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  const outra = await context.newPage();
  const nome = `ensaio-cas-${Date.now()}-${Math.random()}`;
  for (const aba of [page, outra]) {
    await aba.addInitScript(() =>
      Object.defineProperty(navigator, "locks", {
        value: undefined,
        configurable: true,
      }),
    );
    await aba.goto("./politica-privacidade.html");
    await aba.evaluate(async (nome) => {
      const pedido = indexedDB.open(nome, 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore("dados");
      window.casBanco = await new Promise((resolve, reject) => {
        pedido.onsuccess = () => resolve(pedido.result);
        pedido.onerror = () => reject(pedido.error);
        pedido.onblocked = () => reject(new Error("Abertura bloqueada"));
      });
      window.casLer = () =>
        new Promise((resolve, reject) => {
          const tx = window.casBanco.transaction("dados", "readonly");
          const pedido = tx.objectStore("dados").get("catalogo");
          pedido.onsuccess = () =>
            resolve(pedido.result || { revisao: 0, itens: [] });
          pedido.onerror = () => reject(pedido.error);
        });
      window.casGravar = (revisao, itens) =>
        new Promise((resolve, reject) => {
          const tx = window.casBanco.transaction("dados", "readwrite");
          const loja = tx.objectStore("dados");
          const pedido = loja.get("catalogo");
          let conflito = false;
          pedido.onsuccess = () => {
            const atual = pedido.result || { revisao: 0, itens: [] };
            if (atual.revisao !== revisao) {
              conflito = true;
              tx.abort();
              return;
            }
            loja.put({ revisao: revisao + 1, itens }, "catalogo");
          };
          tx.oncomplete = () => resolve({ ok: true });
          tx.onabort = () =>
            conflito
              ? resolve({ ok: false, conflito: true })
              : reject(tx.error || new Error("Transação cancelada"));
        });
    }, nome);
  }
  const ler = (aba) => aba.evaluate(() => window.casLer());
  const gravar = (aba, revisao, itens) =>
    aba.evaluate(({ revisao, itens }) => window.casGravar(revisao, itens), {
      revisao,
      itens,
    });
  let esperado = [];
  for (let i = 0; i < 20; i++) {
    const [a, b] = await Promise.all([ler(page), ler(outra)]);
    expect(a).toEqual(b);
    const valores = [`primeiro-${i}`, `segundo-${i}`];
    const resultados = await Promise.all([
      gravar(page, a.revisao, [...a.itens, valores[0]]),
      gravar(outra, b.revisao, [...b.itens, valores[1]]),
    ]);
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    expect(resultados.filter((r) => r.conflito)).toHaveLength(1);
    const indicePerdedor = resultados.findIndex((r) => r.conflito);
    const abaPerdedora = [page, outra][indicePerdedor];
    const atual = await ler(abaPerdedora);
    expect(
      await gravar(abaPerdedora, atual.revisao, [
        ...atual.itens,
        valores[indicePerdedor],
      ]),
    ).toEqual({ ok: true });
    esperado = [...esperado, ...valores].sort();
    expect((await ler(page)).itens.sort()).toEqual(esperado);
    expect((await ler(outra)).itens.sort()).toEqual(esperado);
  }
  const anterior = await ler(outra);
  await page.evaluate((anterior) => {
    window.transacaoAtiva = false;
    const tx = window.casBanco.transaction("dados", "readwrite");
    const loja = tx.objectStore("dados");
    loja.put(
      {
        revisao: anterior.revisao + 1,
        itens: [...anterior.itens, "incompleto"],
      },
      "catalogo",
    );
    const manter = () => {
      const req = loja.get("catalogo");
      req.onsuccess = () => {
        window.transacaoAtiva = true;
        manter();
      };
    };
    manter();
  }, anterior);
  await page.waitForFunction(() => window.transacaoAtiva);
  await outra.evaluate((anterior) => {
    window.resultadoAposFechar = "aguardando";
    window.gravacaoAposFechar = window
      .casGravar(anterior.revisao, [...anterior.itens, "confirmado"])
      .then((r) => {
        window.resultadoAposFechar = r;
        return r;
      });
  }, anterior);
  await outra.waitForTimeout(500);
  expect(await outra.evaluate(() => window.resultadoAposFechar)).toBe(
    "aguardando",
  );
  await page.close();
  expect(await outra.evaluate(() => window.gravacaoAposFechar)).toEqual({
    ok: true,
  });
  expect((await ler(outra)).itens.sort()).toEqual(
    [...esperado, "confirmado"].sort(),
  );
  await outra.evaluate((nome) => {
    window.casBanco.close();
    indexedDB.deleteDatabase(nome);
  }, nome);
  await outra.close();
});
