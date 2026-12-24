const { test, expect } = require("@playwright/test");
const {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
} = require("../helpers/acesso-sintetico.cjs");
const { irParaAba } = require("../helpers/menu-navegacao.cjs");

for (const width of [320, 390, 1024, 1280]) {
  test(`panorama financeiro e navegação preservam acesso e dados em ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    await page.setViewportSize({ width, height: 900 });
    const erros = [];
    page.on("pageerror", (erro) => erros.push(erro.message));
    await page.route("https://**/*", (route) => route.abort());
    await configurarAcessoSintetico(page);
    await page.goto("./");
    await page.waitForFunction(() => window.F5TECBoot);
    await page.keyboard.press("Escape");
    await expect(page.locator("#conteudoAssistencia")).toBeHidden();
    await entrarAssistenciaSintetica(page);
    await page.evaluate(() => {
      setHistorico([
        {
          numero: "2026-9901",
          status: "Em Manutenção",
          cliente: { nome: "Cliente sintético" },
          pagamento: { total: 200 },
          registros: [
            {
              categoria: "Serviço",
              descricao: "Serviço sintético",
              quantidade: 1,
              valor: 200,
            },
          ],
        },
        {
          numero: "2026-9902",
          status: "Entregue",
          cliente: { nome: "Outro cliente sintético" },
          pagamento: { total: 10 },
          registros: [],
        },
      ]);
    });
    await irParaAba(page, "financeiro");
    await expect(page.locator("#finIndicadorPendente")).toContainText("210,00");
    await expect(page.locator("#finIndicadorAbertas")).toHaveText("1");
    await expect(page.locator("#finPendentes")).toContainText(
      "Cliente sintético",
    );
    await expect(page.locator("#finPendentesVazio")).toBeHidden();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const indicadores = await page
      .locator(".financeiro-indicadores")
      .evaluate((el) => ({ scroll: el.scrollWidth, largura: el.clientWidth }));
    expect(indicadores.scroll).toBeLessThanOrEqual(indicadores.largura);
    if (width >= 1024) {
      const trilho = page.locator("#acessoTecnico");
      const box = await trilho.boundingBox();
      expect(box.x).toBe(0);
      expect(box.y).toBeGreaterThanOrEqual(60);
      expect(box.y).toBeLessThan(100);
      expect(box.width).toBeGreaterThanOrEqual(200);
      await page.locator("#btnModoHistorico").click();
      await page.locator("#btnModoHistorico").click();
      await expect(page.locator("#blocoHistorico")).toBeVisible();
      await expect(page.locator("#btnModoHistorico")).toHaveAttribute(
        "aria-selected",
        "true",
      );
      await page.locator("#btnModoHistorico").focus();
      await page.keyboard.press("ArrowDown");
      await expect(page.locator("#btnModoInicio")).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.locator("#menuAssistenciaDescricao")).toBeVisible();
      await expect(page.locator("#abaGestao")).toBeHidden();
      await page.keyboard.press("Enter");
      await expect(page.locator("#abaGestao")).toBeVisible();
      // A gestão reabre na visão inicial; volta ao Financeiro para o clique.
      await irParaAba(page, "financeiro");
    }
    await page.evaluate(() =>
      localStorage.setItem(CFG.storageKey + "_financeiro_v1", "{inválido"),
    );
    await page.locator("#finAtualizar").click();
    for (const id of ["Vendido", "Recebido", "Pendente", "Abertas"])
      await expect(page.locator(`#finIndicador${id}`)).toHaveText("—");
    await expect(page.locator("#finResumo")).toContainText("indisponível");
    await expect(page.locator("#finPendentesVazio")).toBeHidden();
    expect(erros).toEqual([]);
  });
}
