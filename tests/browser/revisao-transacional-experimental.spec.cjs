const { test, expect } = require("@playwright/test");

test("revisão antiga é recusada e a aba relê a versão confirmada", async ({
  page,
  context,
}) => {
  const outra = await context.newPage();
  const nome = `revisao-experimental-${Date.now()}-${Math.random()}`;
  for (const [indice, aba] of [page, outra].entries()) {
    await aba.addInitScript(() =>
      Object.defineProperty(navigator, "locks", {
        value: undefined,
        configurable: true,
      }),
    );
    await aba.goto("./politica-privacidade.html");
    await aba.evaluate(
      async ({ nome, indice }) => {
        const { abrirRepositorioRevisaoExperimental } =
          await import("./test-repositorio-revisao.mjs");
        window.repoRevisao = await abrirRepositorioRevisaoExperimental({
          indexedDB,
          nome,
          writerId: `aba-${indice}`,
          agora: () => indice + 100,
          validarDados(dados) {
            if (
              !Array.isArray(dados) ||
              dados.some(
                (v) =>
                  typeof v.id !== "string" || typeof v.tombstone !== "boolean",
              )
            )
              throw new Error("Lista inválida");
            return dados.map((item) => ({ ...item }));
          },
        });
      },
      { nome, indice },
    );
  }
  const [a, b] = await Promise.all(
    [page, outra].map((aba) =>
      aba.evaluate(() => window.repoRevisao.ler("catalogo")),
    ),
  );
  expect(a.rev).toBe(0);
  expect(b.rev).toBe(0);
  await page.evaluate(
    (rev) =>
      window.repoRevisao.gravar("catalogo", rev, [
        { id: "item", tombstone: false, updatedAt: 100 },
      ]),
    a.rev,
  );
  const resultado = await outra.evaluate(async (rev) => {
    try {
      await window.repoRevisao.gravar("catalogo", rev, []);
      return { erro: null };
    } catch (erro) {
      return {
        erro: erro.message,
        codigo: erro.codigo,
        atual: erro.atual,
      };
    }
  }, b.rev);
  expect(resultado.erro).toMatch(/Conflito/);
  expect(resultado.codigo).toBe("REVISAO_OBSOLETA");
  expect(resultado.atual).toEqual({
    rev: 1,
    updatedAt: 100,
    writerId: "aba-0",
    dados: [{ id: "item", tombstone: false, updatedAt: 100 }],
  });
  await outra.evaluate(() =>
    window.repoRevisao.gravar("catalogo", 1, [
      { id: "item", tombstone: true, updatedAt: 101 },
    ]),
  );
  const rejeitado = await page.evaluate(async () => {
    try {
      await window.repoRevisao.gravar("catalogo", 1, [
        { id: "item", tombstone: false, updatedAt: 100 },
      ]);
      return false;
    } catch (erro) {
      return /Conflito/.test(erro.message);
    }
  });
  expect(rejeitado).toBe(true);
  expect(
    (await page.evaluate(() => window.repoRevisao.ler("catalogo"))).dados,
  ).toEqual([{ id: "item", tombstone: true, updatedAt: 101 }]);
  await Promise.all(
    [page, outra].map((aba) => aba.evaluate(() => window.repoRevisao.fechar())),
  );
  await page.evaluate((nome) => indexedDB.deleteDatabase(nome), nome);
  await outra.close();
});
