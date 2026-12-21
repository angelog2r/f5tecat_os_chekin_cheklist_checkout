const { test, expect } = require("@playwright/test");

test("fila sombra usa a trava do histórico entre abas", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  await page.goto("./");
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  test.skip(
    !(await page.evaluate(() => Boolean(navigator.locks?.request))),
    "Cenário requer Web Locks; outros ensaios cobrem ausência da API.",
  );
  const outra = await context.newPage();
  await outra.goto("./");
  await outra.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  const inicializar = async (aba) =>
    aba.evaluate(async () => {
      const { criarFilaSombra } =
        await import("./modules/nuvem-sombra.mjs?v=26");
      const id = "11111111-1111-4111-8111-111111111111";
      window.filaSintetica = criarFilaSombra({
        storage: localStorage,
        base: CFG.storageKey,
        api: {
          projeto: "https://example.invalid",
          usuario: () => ({ id }),
          rpc: async () => {
            throw new Error("rede não deve ser chamada");
          },
        },
        empresa: id,
        papel: "administrador",
        novoId: () => crypto.randomUUID(),
        locks: navigator.locks,
      });
      window.osSintetica = (numero) => ({
        numero,
        status: "Em Diagnóstico",
        cliente: { nome: "Pessoa fictícia" },
        aparelho: { modelo: "QA" },
        registros: [],
        pagamento: { total: 100 },
      });
    });
  await inicializar(page);
  await inicializar(outra);
  await page.evaluate(async () => {
    await new Promise((pronto) =>
      navigator.locks.request(CFG.storageKey, () => {
        pronto();
        return new Promise((soltar) => {
          window.soltarTravaTeste = soltar;
        });
      }),
    );
  });
  await outra.evaluate(() => {
    window.inclusaoTeste = window.filaSintetica.enfileirar(
      window.osSintetica("2026-9901"),
    );
  });
  await outra.waitForFunction(async () =>
    (await navigator.locks.query()).pending.some(
      (t) => t.name === CFG.storageKey,
    ),
  );
  expect(
    await page.evaluate(() =>
      localStorage.getItem(CFG.storageKey + ":nuvem-sombra"),
    ),
  ).toBeNull();
  await page.evaluate(() => window.soltarTravaTeste());
  await outra.evaluate(() => window.inclusaoTeste);
  await Promise.all([
    page.evaluate(() =>
      window.filaSintetica.enfileirar(window.osSintetica("2026-9902")),
    ),
    outra.evaluate(() =>
      window.filaSintetica.enfileirar(window.osSintetica("2026-9903")),
    ),
  ]);
  const lerFila = (aba) =>
    aba.evaluate(() =>
      JSON.parse(localStorage.getItem(CFG.storageKey + ":nuvem-sombra"))
        .fila.map((m) => m.dados.numero)
        .sort(),
    );
  const esperado = ["2026-9901", "2026-9902", "2026-9903"];
  // As notificações de storage entre processos são assíncronas; ambas as abas
  // precisam convergir para as três OS, não basta observar uma delas.
  await expect.poll(() => lerFila(page)).toEqual(esperado);
  await expect.poll(() => lerFila(outra)).toEqual(esperado);
  for (let rodada = 0; rodada < 8; rodada++) {
    const numeros = [`2026-${9910 + rodada * 2}`, `2026-${9911 + rodada * 2}`];
    await Promise.all([
      page.evaluate(
        (numero) => window.filaSintetica.enfileirar(window.osSintetica(numero)),
        numeros[0],
      ),
      outra.evaluate(
        (numero) => window.filaSintetica.enfileirar(window.osSintetica(numero)),
        numeros[1],
      ),
    ]);
    esperado.push(...numeros);
    esperado.sort();
    try {
      await expect.poll(() => lerFila(page)).toEqual(esperado);
      await expect.poll(() => lerFila(outra)).toEqual(esperado);
    } catch (erro) {
      const estados = {
        primeira: await lerFila(page),
        segunda: await lerFila(outra),
        esperado,
      };
      throw new Error(
        `Filas sintéticas não convergiram: ${JSON.stringify(estados)}`,
        { cause: erro },
      );
    }
  }
  await outra.close();
});

test("requisição lenta da cópia sombra não mantém trava do histórico", async ({
  page,
}) => {
  await page.goto("./");
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  test.skip(
    !(await page.evaluate(() => Boolean(navigator.locks?.request))),
    "Cenário requer Web Locks.",
  );
  await page.evaluate(async () => {
    const { criarFilaSombra } = await import("./modules/nuvem-sombra.mjs?v=26");
    const id = "11111111-1111-4111-8111-111111111111";
    const espera = new Promise((soltar) => {
      window.soltarRedeTeste = soltar;
    });
    const api = {
      projeto: "https://example.invalid",
      usuario: () => ({ id }),
      async rpc(nome) {
        if (nome !== "f5_ler_ordens") throw new Error("RPC não prevista");
        window.aguardandoRedeTeste = true;
        await espera;
        return [];
      },
    };
    const fila = criarFilaSombra({
      storage: localStorage,
      base: CFG.storageKey,
      api,
      empresa: id,
      papel: "administrador",
      novoId: () => crypto.randomUUID(),
      locks: navigator.locks,
    });
    window.sincronizacaoTeste = fila.sincronizarAgora();
  });
  await page.waitForFunction(() => window.aguardandoRedeTeste);
  const disponivel = await page.evaluate(() =>
    navigator.locks.request(CFG.storageKey, { ifAvailable: true }, (trava) =>
      Boolean(trava),
    ),
  );
  expect(disponivel).toBe(true);
  await page.evaluate(() => window.soltarRedeTeste());
  expect((await page.evaluate(() => window.sincronizacaoTeste)).ok).toBe(true);
});
