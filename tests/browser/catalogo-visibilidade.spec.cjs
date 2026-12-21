const { test, expect } = require("@playwright/test");

test("catálogo não confirma edição baseada em snapshot anterior após liberação da trava", async ({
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
  for (const aba of [page, outra]) {
    await aba.evaluate(async () => {
      const { criarRepositorioCatalogo } =
        await import("./modules/catalogo.mjs?v=26");
      window.repositorioCatalogoTeste = criarRepositorioCatalogo;
    });
  }
  for (let i = 0; i < 20; i++) {
    const base = `ensaio-catalogo-${Date.now()}-${i}`;
    const chave = `${base}_catalogo_v1`;
    const inicial = JSON.stringify({ formato: 1, itens: [] });
    await page.evaluate(
      ({ chave, inicial }) => localStorage.setItem(chave, inicial),
      { chave, inicial },
    );
    await expect
      .poll(() => outra.evaluate((chave) => localStorage.getItem(chave), chave))
      .toBe(inicial);
    await Promise.all(
      [page, outra].map((aba) =>
        aba.evaluate((chave) => {
          window.repoTeste = window.repositorioCatalogoTeste({
            storage: localStorage,
            chave,
          });
          window.snapshotTeste = window.repoTeste.ler();
        }, chave),
      ),
    );
    await page.evaluate(
      (base) =>
        new Promise((pronto) => {
          window.fimTravaTeste = navigator.locks.request(
            base,
            () =>
              new Promise((soltar) => {
                window.soltarCatalogoTeste = soltar;
                pronto();
              }),
          );
        }),
      base,
    );
    await outra.evaluate((base) => {
      window.resultadoCatalogoTeste = navigator.locks.request(base, () => {
        const item = {
          id: "segundo",
          categoria: "Serviço",
          descricao: "Segundo item",
          precoCentavos: 100,
          foto: "",
          ativo: true,
        };
        try {
          window.repoTeste.salvar([item], window.snapshotTeste.original);
          return "confirmado";
        } catch (erro) {
          return erro.message;
        }
      });
    }, base);
    await outra.waitForFunction(
      async (base) =>
        (await navigator.locks.query()).pending.some((p) => p.name === base),
      base,
    );
    await page.evaluate(() => {
      const item = {
        id: "primeiro",
        categoria: "Serviço",
        descricao: "Primeiro item",
        precoCentavos: 100,
        foto: "",
        ativo: true,
      };
      window.repoTeste.salvar([item], window.snapshotTeste.original);
      window.soltarCatalogoTeste();
    });
    const resultado = await outra.evaluate(() => window.resultadoCatalogoTeste);
    await page.evaluate(() => window.fimTravaTeste);
    const armazenado = await page.evaluate(
      (chave) => localStorage.getItem(chave),
      chave,
    );
    expect(resultado, `Rodada ${i}: catálogo final ${armazenado}`).toMatch(
      /mudou em outra aba/,
    );
    expect(JSON.parse(armazenado).itens.map((item) => item.id)).toEqual([
      "primeiro",
    ]);
    await page.evaluate((chave) => localStorage.removeItem(chave), chave);
  }
  await outra.close();
});
