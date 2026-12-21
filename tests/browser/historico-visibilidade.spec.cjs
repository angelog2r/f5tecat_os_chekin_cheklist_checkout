const { test, expect } = require("@playwright/test");

// Usa o repositório real de histórico, mas somente dados fictícios e um
// validador mínimo. Não representa o fluxo completo de atendimento ou fotos.
test("histórico preserva duas gravações sob trava sem aguardar evento storage", async ({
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
  for (let rodada = 0; rodada < 15; rodada++) {
    const chave = `historico-sintetico-${Date.now()}-${rodada}-${Math.random()}`;
    await page.evaluate((chave) => localStorage.setItem(chave, "[]"), chave);
    await expect
      .poll(() => outra.evaluate((chave) => localStorage.getItem(chave), chave))
      .toBe("[]");
    for (const aba of [page, outra]) {
      await aba.evaluate(async (chave) => {
        const { criarRepositorioHistorico } =
          await import("./modules/historico.mjs?v=26");
        window.historicoSintetico = criarRepositorioHistorico({
          armazenamento: localStorage,
          chave,
          validar(valor) {
            if (
              !Array.isArray(valor) ||
              valor.some((item) => typeof item?.numero !== "string")
            )
              throw new Error("Histórico sintético inválido");
            return valor.map((item) => ({ numero: item.numero }));
          },
          parse: JSON.parse,
          stringify: JSON.stringify,
          executarComTrava: (nome, acao) => navigator.locks.request(nome, acao),
        });
        window.historicoSintetico.ler();
        window.adicionarSintetico = (numero) => {
          const itens = window.historicoSintetico.ler();
          itens.push({ numero });
          window.historicoSintetico.gravar(itens, { antesDeGravar() {} });
        };
      }, chave);
    }
    await page.evaluate(
      () =>
        new Promise((pronto) => {
          window.fimTravaHistorico = window.historicoSintetico.comTrava(
            () =>
              new Promise((soltar) => {
                window.soltarHistorico = soltar;
                pronto();
              }),
          );
        }),
    );
    await outra.evaluate(() => {
      window.segundaGravacaoHistorico = window.historicoSintetico.comTrava(() =>
        window.adicionarSintetico("segunda"),
      );
    });
    await outra.waitForFunction(
      async (chave) =>
        (await navigator.locks.query()).pending.some((p) => p.name === chave),
      chave,
    );
    await page.evaluate(() => {
      window.adicionarSintetico("primeira");
      window.soltarHistorico();
    });
    await outra.evaluate(() => window.segundaGravacaoHistorico);
    await page.evaluate(() => window.fimTravaHistorico);
    for (const aba of [page, outra]) {
      await expect
        .poll(() =>
          aba.evaluate(
            (chave) =>
              JSON.parse(localStorage.getItem(chave))
                .map((o) => o.numero)
                .sort(),
            chave,
          ),
        )
        .toEqual(["primeira", "segunda"]);
    }
    await page.evaluate((chave) => localStorage.removeItem(chave), chave);
  }
  await outra.close();
});
