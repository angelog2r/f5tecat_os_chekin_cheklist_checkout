const {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
} = require("../helpers/acesso-sintetico.cjs");
const { test, expect } = require("@playwright/test");
const axe = require("axe-core");
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Layout nativo: check-in direto, equipe/agenda somente na Área técnica do rodapé em ${ambiente}`, async ({
    page,
  }) => {
    const erros = [];
    page.on("pageerror", (e) => erros.push(e.message));
    await page.route("https://**/*", (r) => r.abort());
    await configurarAcessoSintetico(page);
    await page.goto(ambiente + "?sem-instrumentacao=1");
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    const area = page.locator("footer #acessoTecnico");
    const acesso = area.locator(":scope > summary");
    await expect(area).not.toHaveAttribute("open");
    await expect(page.locator("#cliente")).toBeVisible();
    for (const id of ["nuvemLocal", "clientesLocal"]) {
      await expect(page.locator(`main #${id}`)).toHaveCount(0);
      await expect(area.locator(`#${id}`)).toHaveCount(1);
      await expect(area.locator(`#${id} > summary`)).toBeHidden();
      await expect(area.locator(`#${id}`)).not.toHaveAttribute("open");
    }
    // Tanto fora da primeira dobra quanto fora da árvore visual/foco do cliente.
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => scrollTo(0, 0));
      await expect(page.locator("#nuvemLocal > summary")).toBeHidden();
      await expect(page.locator("#clientesLocal > summary")).toBeHidden();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await acesso.focus();
    await acesso.press("Enter");
    await expect(page.locator("#menuEtapas")).toBeHidden();
    await expect(page.locator("#clientesLocal > summary")).toBeHidden();
    await entrarAssistenciaSintetica(page);
    await expect(page.locator("#menuEtapas")).toBeVisible();
    await expect(page.locator("#nuvemLocal")).toBeHidden();
    for (const [id, campo] of [["clientesLocal", "clientesArquivo"]]) {
      const resumo = area.locator(`#${id} > summary`);
      await expect(resumo).toBeVisible();
      await expect(page.locator("#" + campo)).toBeHidden();
      await resumo.focus();
      await resumo.press("Enter");
      await expect(page.locator("#" + campo)).toBeVisible();
    }
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await page.evaluate(axe.source);
    expect(
      await page.evaluate(async () =>
        (
          await axe.run(document.getElementById("acessoTecnico"))
        ).violations.map((v) => v.id),
      ),
    ).toEqual([]);
    // Recolher o pai oculta até ferramentas internas deixadas abertas.
    await acesso.click();
    await expect(page.locator("#nuvemEmail")).toBeHidden();
    await expect(page.locator("#clientesArquivo")).toBeHidden();
    await page.reload();
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    // A sessão técnica válida é restaurada na recarga; não abre nuvem.
    await expect(area).toHaveAttribute("open", "");
    await expect(page.locator("#nuvemLocal > summary")).toBeHidden();
    await expect(page.locator("#clientesLocal > summary")).toBeVisible();
    await page.locator("#sairAssistencia").click();
    await expect(page.locator("#clientesLocal > summary")).toBeHidden();
    expect(erros).toEqual([]);
  });
}
