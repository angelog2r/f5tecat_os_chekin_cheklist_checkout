const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
} = require("../helpers/acesso-sintetico.cjs");
const { test, expect } = require("@playwright/test");
const { fecharSobre } = require("../helpers/sobre.cjs");
const axe = require("axe-core");
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Navegação nativa: cinco abas originais, funções independentes e financeiro protegido em ${ambiente}`, async ({
    page,
  }) => {
    const erros = [],
      externos = [];
    page.on("pageerror", (e) => erros.push(e.message));
    page.on("request", (r) => {
      if (r.url().startsWith("https:")) externos.push(r.url());
    });
    await page.route("https://**/*", (r) => r.abort());
    await configurarAcessoSintetico(page);
    await page.goto(ambiente + "?sem-instrumentacao=1");
    await page.waitForFunction(() => window.F5TECBoot);
    await page.keyboard.press("Escape");
    await expect(page.locator("#cliente")).toBeVisible();
    await expect(
      page.locator("#bootDismiss, #presentationSkip, .homologacao-local-aviso"),
    ).toHaveCount(0);
    const nav = page.locator(".abas-principais");
    await expect(nav).toBeHidden();
    await expect(page.locator("main .mode-switch")).toHaveCount(0);
    await expect(
      page.locator(
        "footer #acessoTecnico #conteudoAssistencia .abas-principais",
      ),
    ).toHaveCount(1);
    await expect(page.locator('[role="tablist"]')).toHaveCount(1);
    expect(
      await nav
        .locator('[role="tab"]')
        .evaluateAll((bs) => bs.slice(0, 5).map((b) => b.id)),
    ).toEqual([
      "btnModoCliente",
      "btnModoTecnico",
      "btnModoOS",
      "btnModoCheckout",
      "btnModoHistorico",
    ]);
    const rotulos = await nav
      .locator('[role="tab"] .technical-menu-label')
      .allTextContents();
    const esperados = [
      "Triagem",
      "Diagnóstico",
      "Orçamento",
      "Execução",
      "Histórico",
    ];
    rotulos
      .slice(0, 5)
      .forEach((rotulo, i) => expect(rotulo).toBe(esperados[i]));
    await expect(page.locator("#menuEtapas")).toBeHidden();
    await page.locator("#acessoTecnico > summary").click();
    await page.locator("#entrarAssistencia").click();
    await expect(page.locator("#dialogAcessoProtegido")).toBeVisible();
    await expect(page.locator("#finAncora")).toBeHidden();
    await page.locator("#cancelarSenha").click();
    // Cancelar recolhe a área técnica: o foco vai para o resumo dela.
    await expect(page.locator("#acessoTecnico > summary")).toBeFocused();
    await page.locator("#acessoTecnico > summary").click();
    await page.locator("#entrarAssistencia").click();
    await page.locator("#senhaAbas").fill("regressao-acesso-sintetico");
    await page.locator("#formAcessoProtegido button[type=submit]").click();
    await irParaAba(page, "financeiro");
    await expect(nav).toBeHidden();
    await expect(page.locator("#acessoTecnico")).toBeHidden();
    await expect(page.locator("#abaFinanceiro")).toBeVisible();
    await expect(page.locator("#finAtualizar")).toBeVisible();
    await expect(page.locator("#formOS")).toBeHidden();
    for (const [modo, titulo] of [
      ["inicio", "Início"],
      ["lista", "Lista"],
      ["quadro", "Quadro"],
      ["calendario", "Calendário"],
      ["cadastros", "Clientes e aparelhos"],
      ["interna", "OS interna"],
      ["lembretes", "Lembretes"],
      ["contratos", "Contratos"],
      ["estoque", "Estoque"],
    ]) {
      await irParaAba(page, modo);
      await expect(page.locator("#gestaoConteudo h2").first()).toHaveText(
        titulo,
      );
      await expect(page.locator("#gestaoConteudo nav")).toHaveCount(0);
      await expect(page.locator("#abaFinanceiro")).toBeHidden();
    }
    for (const [modo, painel] of [
      ["financeiro", "abaFinanceiro"],
      ["catalogo", "abaCatalogo"],
      ["importacao", "abaImportacao"],
      ["assinatura", "abaAssinatura"],
      ["backup", "abaBackup"],
      ["recuperacao", "abaRecuperacao"],
    ]) {
      await irParaAba(page, modo);
      await expect(page.locator("#" + painel)).toBeVisible();
      expect(
        await page
          .locator("#" + painel)
          .evaluate((p) => p.parentElement.tagName),
      ).toBe("MAIN");
      await expect(page.locator("#formOS")).toBeHidden();
    }
    await page.locator("#voltarMenuAssistencia").click();
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      const acessos = nav.locator('.mode-btn[role="tab"]:not([hidden])');
      await expect(acessos).toHaveCount(22);
      for (let i = 0; i < (await acessos.count()); i++)
        await expect(acessos.nth(i)).toBeVisible();
      expect(
        await nav.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      ).toBe(true);
    }
    await irParaAba(page, "financeiro");
    await page.reload();
    await fecharSobre(page);
    // Recarregar bloqueia a sessão técnica: a senha é pedida de novo.
    await entrarAssistenciaSintetica(page);
    await expect(page.locator("#tituloMenuAssistencia")).toBeVisible();
    await irParaAba(page, "financeiro");
    await expect(page.locator("#abaFinanceiro")).toBeVisible();
    await expect(page.locator("#btnModoFinanceiro")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.locator("#voltarMenuAssistencia").click();
    await expect(nav).toBeVisible();
    await page.evaluate(axe.source);
    expect(
      await page.evaluate(async () =>
        (await axe.run(document.querySelector(".mode-switch"))).violations.map(
          (v) => v.id,
        ),
      ),
    ).toEqual([]);
    await page.locator("#sairAssistencia").click();
    await expect(page.locator("#abaFinanceiro")).toBeHidden();
    await expect(page.locator("#cliente")).toBeVisible();
    await expect(nav).toBeHidden();
    await page.locator("#acessoTecnico > summary").click();
    await page.locator("#entrarAssistencia").click();
    await expect(page.locator("#dialogAcessoProtegido")).toBeVisible();
    expect(erros).toEqual([]);
    expect(externos).toEqual([]);
  });
}
