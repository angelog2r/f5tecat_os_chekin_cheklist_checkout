const { test, expect } = require("@playwright/test");
const {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
} = require("../helpers/acesso-sintetico.cjs");
const { irParaAba } = require("../helpers/menu-navegacao.cjs");

for (const width of [390, 1280]) {
  test(`área técnica: abas, calendário e controles em ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(180000);
    await page.setViewportSize({ width, height: 844 });
    await configurarAcessoSintetico(page);
    await page.goto("./");
    await page.waitForFunction(() => window.F5TECBoot);
    await page.keyboard.press("Escape");
    await entrarAssistenciaSintetica(page);
    const modos = [
      "cliente",
      "tecnico",
      "os",
      "checkout",
      "historico",
      "financeiro",
      "catalogo",
      "quadro",
      "calendario",
      "cadastros",
      "interna",
      "lembretes",
      "contratos",
      "estoque",
      "importacao",
      "assinatura",
      "backup",
      "recuperacao",
      "equipe",
    ];
    const problemas = [];
    for (const modo of modos) {
      await irParaAba(page, modo);
      if (modo === "calendario") {
        const avatar = page.locator("#teczinhoAvatar");
        // Contrato atual: o balão já começa aberto ao entrar na aba.
        await expect(avatar).toHaveAttribute("aria-expanded", "true");
        await expect(page.locator("#teczinhoFala")).toBeVisible();
        const posicionamento = await page.evaluate(() => {
          const fala = document
            .getElementById("teczinhoFala")
            .getBoundingClientRect();
          const titulo = document
            .querySelector("#gestaoConteudo h2")
            .getBoundingClientRect();
          return {
            largura: fala.width,
            altura: fala.height,
            dentro: fala.left >= 0 && fala.right <= innerWidth,
            naoCobre: fala.bottom <= titulo.top || titulo.bottom <= fala.top,
          };
        });
        expect(posicionamento.dentro && posicionamento.naoCobre).toBe(true);
        expect(posicionamento.largura).toBeGreaterThan(150);
        expect(posicionamento.altura).toBeLessThan(150);
        await avatar.click();
        await expect(avatar).toHaveAttribute("aria-expanded", "false");
        await expect(page.locator("#teczinhoFala")).toBeHidden();
      }
      const resultado = await page.evaluate(() => {
        const visivel = (el) => {
          const css = getComputedStyle(el),
            rect = el.getBoundingClientRect();
          return (
            css.display !== "none" &&
            css.visibility !== "hidden" &&
            rect.width > 0 &&
            rect.height > 0 &&
            !el.closest("[hidden], [inert]")
          );
        };
        // O avatar do Teczinho entra no fluxo nas telas técnicas; imagem
        // transparente por design (travado em identidade-visual), fora da
        // varredura de controles de formulário.
        const naoMascote = (el) => el.id !== "teczinhoAvatar";
        const pequenos = [
          ...document.querySelectorAll(
            'main button, main select, main textarea, main input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"])',
          ),
        ]
          .filter(visivel)
          .filter(naoMascote)
          .filter((el) => el.getBoundingClientRect().height < 44)
          .map(
            (el) =>
              `${el.id || el.textContent.trim().slice(0, 35)}: ${Math.round(el.getBoundingClientRect().height)}px`,
          );
        const semEstilo = [...document.querySelectorAll("main button")]
          .filter(visivel)
          .filter(naoMascote)
          .filter(
            (el) =>
              (getComputedStyle(el).borderStyle === "none" &&
                getComputedStyle(el).backgroundColor === "rgba(0, 0, 0, 0)") ||
              (!el.disabled &&
                getComputedStyle(el).backgroundColor === "rgb(107, 107, 107)"),
          )
          .map((el) => el.id || el.textContent.trim().slice(0, 35));
        const grade = document.querySelector(".gestao-calendario");
        return {
          largura: document.documentElement.scrollWidth,
          viewport: innerWidth,
          pequenos,
          semEstilo,
          calendario:
            grade && visivel(grade)
              ? { largura: grade.scrollWidth, caixa: grade.clientWidth }
              : null,
        };
      });
      if (
        resultado.largura > resultado.viewport ||
        resultado.pequenos.length ||
        resultado.semEstilo.length ||
        (resultado.calendario &&
          resultado.calendario.largura > resultado.calendario.caixa)
      )
        problemas.push({ modo, ...resultado });
    }
    expect(problemas).toEqual([]);
  });
}
