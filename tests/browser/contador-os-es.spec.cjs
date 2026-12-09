const { test, expect } = require("@playwright/test");

for (const laboratorio of [false, true])
  test(`Contador ES preserva reserva após falha e mantém criação concorrente ${laboratorio ? "no laboratório" : "na produção"}`, async ({
    page,
    context,
  }) => {
    async function abrir(p) {
      await p.route("https://**/*", (r) => r.abort());
      await p.goto(laboratorio ? "./dark-tech/" : "./");
      await p.waitForFunction(
        () =>
          typeof salvarOS === "function" &&
          document.getElementById("parcelasCartao").options.length === 18,
      );
    }
    await abrir(page);
    const reserva = await page.evaluate(() => {
      const ano = new Date().getFullYear();
      const original = Storage.prototype.setItem;
      let erro;
      Storage.prototype.setItem = function (key, raw) {
        if (key === CFG.storageKey)
          throw new DOMException("quota sintética", "QuotaExceededError");
        return original.call(this, key, raw);
      };
      try {
        setHistorico([
          {
            numero: `${ano}-0042`,
            status: "Em Diagnóstico",
            cliente: { nome: "Sintético" },
          },
        ]);
      } catch (e) {
        erro = e.message;
      } finally {
        Storage.prototype.setItem = original;
      }
      return {
        ano,
        erro,
        historico: localStorage.getItem(CFG.storageKey),
        contador: JSON.parse(
          localStorage.getItem(CFG.storageKey + ":sequencias"),
        ),
        proximo: gerarNumeroOS(),
      };
    });
    expect(reserva.erro).toContain("espaço do navegador esgotado");
    expect(reserva.historico).toBe(null);
    expect(reserva.contador[reserva.ano]).toBe(42);
    expect(reserva.proximo).toBe(`${reserva.ano}-0043`);
    const b = await context.newPage();
    await abrir(b);
    const numeros = await Promise.all([
      page.evaluate(() => salvarOS("Em Diagnóstico")),
      b.evaluate(() => salvarOS("Em Diagnóstico")),
    ]);
    expect([...numeros].sort()).toEqual([
      `${reserva.ano}-0043`,
      `${reserva.ano}-0044`,
    ]);
    const c = await context.newPage();
    await abrir(c);
    await c.evaluate(() => {
      setHistorico([]);
    });
    expect(await c.evaluate(() => gerarNumeroOS())).toBe(`${reserva.ano}-0045`);
    await c.reload();
    await c.waitForFunction(
      () =>
        typeof gerarNumeroOS === "function" &&
        document.getElementById("parcelasCartao").options.length === 18,
    );
    expect(await c.evaluate(() => gerarNumeroOS())).toBe(`${reserva.ano}-0045`);
    await b.close();
    await c.close();
  });
