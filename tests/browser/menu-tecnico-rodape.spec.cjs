const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const path = require("node:path");
const {
  configurarAcessoSintetico,
} = require("../helpers/acesso-sintetico.cjs");

for (const largura of [390, 1280])
  test(`menu técnico fica somente no rodapé, enumerado e protegido — ${largura}px`, async ({
    page,
  }) => {
    const erros = [];
    page.on("pageerror", (e) => erros.push(e.message));
    await page.setViewportSize({ width: largura, height: 844 });
    await page.route("https://**/*", (r) => r.abort());
    await configurarAcessoSintetico(page);
    await page.goto("./?sem-instrumentacao=1");
    await page.waitForFunction(() => window.F5TECBoot);
    await page.keyboard.press("Escape");
    const menu = page.locator("#acessoTecnico");
    const abas = menu.locator("#conteudoAssistencia .abas-principais");
    const pasta = path.resolve("docs/homologacao/menu-tecnico-rodape");
    await fs.mkdir(pasta, { recursive: true });
    await expect(page.locator("main .mode-switch")).toHaveCount(0);
    await expect(page.locator("footer .mode-switch")).toHaveCount(1);
    await expect(menu).not.toHaveAttribute("open", "");
    await expect(abas).toBeHidden();
    await page.locator("#cliente").fill("Cliente fictício do menu");
    await menu.locator(":scope > summary").click();
    await page.locator("#entrarAssistencia").click();
    await page.locator("#senhaAbas").fill("senha-ficticia-incorreta");
    await page.locator("#formAcessoProtegido button[type=submit]").click();
    await expect(page.locator("#erroSenhaAbas")).toBeVisible();
    await expect(abas).toBeHidden();
    await page.locator("#senhaAbas").fill("regressao-acesso-sintetico");
    await page.locator("#formAcessoProtegido button[type=submit]").click();
    await expect(abas).toBeVisible();
    await expect(page.locator("#btnModoTecnico")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.locator("#tituloMenuAssistencia")).toBeVisible();
    await expect(page.locator("#blocoTecnico")).toBeHidden();
    await expect(page.locator("#btnModoCheckout")).toBeEnabled();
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
    const botoes = abas.locator('[role="tab"]:not([hidden])');
    await expect(botoes).toHaveCount(18);
    const rotulos = await botoes.allTextContents();
    rotulos.forEach((rotulo, i) =>
      expect(rotulo.trim().startsWith(`${i + 1}. `)).toBe(true),
    );
    expect(
      await abas.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    ).toBe(true);
    await menu.screenshot({
      path: path.join(pasta, `menu-desbloqueado-${largura}.png`),
    });
    await page.locator("#btnModoFinanceiro").click();
    await expect(page.locator("#abaFinanceiro")).toBeVisible();
    await page.locator("#btnModoCliente").click();
    await expect(page.locator("#cliente")).toHaveValue(
      "Cliente fictício do menu",
    );
    await expect(menu).toHaveAttribute("open", "");
    await menu.locator(":scope > summary").click();
    await expect(abas).toBeHidden();
    await page.screenshot({
      path: path.join(pasta, `menu-recolhido-${largura}.png`),
      fullPage: true,
    });
    await menu.locator(":scope > summary").click();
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
