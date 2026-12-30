const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const path = require("node:path");
const {
  configurarAcessoSintetico,
} = require("../helpers/acesso-sintetico.cjs");
const { irParaAba } = require("../helpers/menu-navegacao.cjs");

for (const largura of [390, 1280])
  test(`menu técnico em página própria, enumerado e protegido — ${largura}px`, async ({
    page,
  }) => {
    test.setTimeout(180000);
    const erros = [];
    page.on("pageerror", (e) => erros.push(e.message));
    await page.setViewportSize({ width: largura, height: 844 });
    await page.route("https://**/*", (r) => r.abort());
    await configurarAcessoSintetico(page);
    await page.goto("./?sem-instrumentacao=1");
    await page.waitForFunction(() => window.F5TECBoot);
    await page.addStyleTag({ url: "/f5tec-pages/test-teczinho.css" });
    await page.keyboard.press("Escape");
    const menu = page.locator("#acessoTecnico");
    const abas = menu.locator("#conteudoAssistencia .abas-principais");
    const pasta = path.resolve(
      require("node:os").tmpdir(),
      "f5tec-evidencias/menu-pagina",
    );
    await fs.mkdir(pasta, { recursive: true });
    await expect(page.locator("main .mode-switch")).toHaveCount(0);
    await expect(page.locator("footer .mode-switch")).toHaveCount(1);
    await expect(menu).not.toHaveAttribute("open", "");
    await expect(abas).toBeHidden();
    await page.locator("#cliente").fill("Cliente fictício do menu");
    await menu.locator(":scope > summary").click();
    if (!(await menu.evaluate((e) => e.open)))
      await menu.evaluate((e) => {
        e.open = true;
      });
    await expect(page.locator("#entrarAssistencia")).toBeVisible();
    await page.locator("#entrarAssistencia").click({ force: true });
    await page.locator("#senhaAbas").fill("senha-ficticia-incorreta");
    await page.locator("#formAcessoProtegido button[type=submit]").click();
    await expect(page.locator("#erroSenhaAbas")).toBeVisible();
    await expect(abas).toBeHidden();
    await page.locator("#senhaAbas").fill("regressao-acesso-sintetico");
    await page.locator("#formAcessoProtegido button[type=submit]").click();
    // Desbloquear cai direto na página do menu, sozinha na tela.
    await expect(page.locator("body")).toHaveAttribute(
      "data-menu-assistencia",
      "",
    );
    await expect(abas).toBeVisible();
    await expect(page.locator("#btnModoTecnico")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.locator("#tituloMenuAssistencia")).toBeVisible();
    await expect(page.locator("#blocoTecnico")).toBeHidden();
    await expect(page.locator(".tech-header")).toBeHidden();
    await expect(page.locator("#btnModoCheckout")).toBeEnabled();
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(0, 0);
    await page.screenshot({
      path: path.join(pasta, `menu-pagina-${largura}.png`),
      fullPage: false,
    });
    const botoes = abas.locator('[role="tab"]:not([hidden])');
    await expect(botoes).toHaveCount(22);
    const rotulos = await botoes
      .locator(".technical-menu-label")
      .allTextContents();
    rotulos.forEach((rotulo) => {
      expect(rotulo.trim()).not.toBe("");
      expect(/^\d+\./.test(rotulo.trim())).toBe(false);
    });
    expect(
      await abas.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    // Primeiro toque descreve o bloco; o segundo abre a aba sozinha, sem o
    // menu embaixo do conteúdo.
    await page.locator("#btnModoCheckout").click();
    await expect(page.locator("#menuAssistenciaDescricao")).toBeVisible();
    await page.locator("#btnModoCheckout").click();
    await expect(page.locator("#blocoCheckout")).toBeVisible();
    expect(
      await page.evaluate(async () => {
        const { estado } = await import("./modules/aplicacao/estado.mjs?v=26");
        return estado.financeiroAprovado;
      }),
    ).toBe(false);
    await expect(page.locator("#btnModoCheckout")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    if (largura >= 1024) {
      await expect(abas).toBeVisible();
      await expect(menu).toBeInViewport();
      const bounds = await menu.boundingBox();
      expect(bounds.x).toBe(0);
      expect(bounds.y).toBeGreaterThanOrEqual(60);
      expect(bounds.y).toBeLessThan(100);
    } else {
      await expect(abas).toBeHidden();
      await expect(menu).toBeHidden();
    }
    await expect(page.locator("#voltarMenuAssistencia")).toBeInViewport();
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.mouse.move(0, 0);
    await page.screenshot({
      path: path.join(pasta, `aba-sem-menu-${largura}.png`),
      fullPage: false,
    });
    // O acesso rápido volta para a página do menu e destaca a aba atual.
    await page.locator("#voltarMenuAssistencia").click();
    await expect(page.locator("body")).toHaveAttribute(
      "data-menu-assistencia",
      "",
    );
    await expect(page.locator("#btnModoCheckout")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await irParaAba(page, "financeiro");
    await expect(page.locator("#abaFinanceiro")).toBeVisible();
    await irParaAba(page, "cliente");
    await expect(page.locator("#cliente")).toHaveValue(
      "Cliente fictício do menu",
    );
    await page.locator("#voltarMenuAssistencia").click();
    await expect(abas).toBeVisible();
    await expect(page.locator("#btnModoCliente")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.locator("#tituloMenuAssistencia")).toBeVisible();
    await page.locator("#sairAssistencia").click();
    await expect(menu).not.toHaveAttribute("open", "");
    await expect(page.locator("#conteudoAssistencia")).toBeHidden();
    await menu.locator(":scope > summary").click();
    await expect(abas).toBeHidden();
    await expect(page.locator("#entrarAssistencia")).toBeVisible();
    expect(erros).toEqual([]);
  });
