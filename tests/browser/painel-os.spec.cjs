const { test, expect } = require("@playwright/test");
const demo = require("../../docs/homologacao/OS-DEMO-1190.json");
async function abrir(page, ambiente) {
  await page.route("https://**/*", (route) => route.abort());
  await page.goto(ambiente);
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
}
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Painel: base integral, facetas, filtros combinados e paginação sem gravar em ${ambiente}`, async ({
    page,
  }) => {
    await abrir(page, ambiente);
    await page.evaluate((demo) => {
      const extras = Array.from({ length: 92 }, (_, i) => ({
        numero: `2026-${String(1000 + i)}`,
        status: "Em Diagnóstico",
        cliente: { nome: `Cliente extra ${i}` },
        pagamento: { total: 10 },
      }));
      setHistorico([...demo, ...extras]);
      alternarModo("historico", true);
    }, demo);
    const antes = await page.evaluate(() => JSON.stringify(getHistorico()));
    await expect(page.locator("#painelTotalOS")).toHaveText("95");
    await expect(page.locator("#painelValorOS")).toContainText("1.520,00");
    await expect(page.locator("#painelParadasOS")).toHaveText("1");
    await expect(page.locator(".os-card")).toHaveCount(30);
    await page.locator(".btn-detalhes").first().click();
    await page.evaluate(() => {
      window.__primeiroCardPainel = document.querySelector(".os-card");
    });
    await page.locator("#btnCarregarMaisHistorico").click();
    await expect(page.locator(".os-card")).toHaveCount(60);
    await expect(page.locator("#painelResultadoOS")).toContainText("60 de 95");
    expect(
      await page.evaluate(
        () =>
          window.__primeiroCardPainel === document.querySelector(".os-card"),
      ),
    ).toBe(true);
    await page.locator(".painel-quadro summary").click();
    const analise = page.locator('.painel-etapa[data-etapa="Em análise"]');
    await expect(analise).toContainText("93 OS");
    await analise.click();
    await expect(analise).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".os-card")).toHaveCount(30);
    await expect(page.locator("#painelResultadoOS")).toContainText("30 de 93");
    await page.locator("#filtroSituacaoHistorico").selectOption("paradas");
    await expect(page.locator(".os-card")).toHaveCount(0);
    await expect(page.locator("#painelTotalOS")).toHaveText("95");
    await page.locator("#btnLimparFiltrosHistorico").click();
    await page.locator("#buscaHistorico").fill("cliente de teste");
    await expect(page.locator("#painelTotalOS")).toHaveText("3");
    await expect(page.locator("#painelValorOS")).toContainText("600,00");
    await page.locator("#filtroStatus").selectOption("Aguardando Peça");
    await expect(page.locator("#painelTotalOS")).toHaveText("1");
    await expect(page.locator("#painelValorOS")).toContainText("200,00");
    await page.locator("#filtroEtapaHistorico").selectOption("Em análise");
    await expect(page.locator(".os-card")).toHaveCount(0);
    await page.locator("#btnLimparFiltrosHistorico").click();
    await expect(page.locator("#buscaHistorico")).toHaveValue("");
    await expect(page.locator("#filtroStatus")).toHaveValue("Todos");
    await expect(page.locator(".os-card")).toHaveCount(30);
    expect(await page.evaluate(() => JSON.stringify(getHistorico()))).toBe(
      antes,
    );
  });

  test(`Painel: acessibilidade, foco, atualização entre abas e soma do zero explícito em ${ambiente}`, async ({
    page,
    context,
  }) => {
    await abrir(page, ambiente);
    await page.evaluate((demo) => {
      demo[0].pagamento.total = 0;
      setHistorico(demo);
      alternarModo("historico", true);
    }, demo);
    await expect(page.locator("#painelValorOS")).toContainText("500,00");
    await page.locator("#filtroEtapaHistorico").focus();
    await page.locator("#filtroEtapaHistorico").selectOption("Em análise");
    await expect(page.locator("#filtroEtapaHistorico")).toBeFocused();
    await expect(page.locator(".historico-total")).toContainText("0,00");
    await page.locator("#btnLimparFiltrosHistorico").click();
    await page.evaluate(require("axe-core").source);
    const violacoes = await page.evaluate(async () =>
      (
        await window.axe.run(document.getElementById("painelHistorico"), {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa"] },
        })
      ).violations.map((item) => item.id),
    );
    expect(violacoes).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const outra = await context.newPage();
    await abrir(outra, ambiente);
    await outra.evaluate(() => {
      const h = getHistorico();
      h[1].pagamento.total = 250;
      setHistorico(h);
    });
    await expect(page.locator("#painelValorOS")).toContainText("550,00");
    await expect(page.locator("#painelTotalOS")).toHaveText("3");
    await page.setViewportSize({ width: 1280, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}
