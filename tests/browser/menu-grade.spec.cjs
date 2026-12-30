const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const path = require("node:path");
const {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
} = require("../helpers/acesso-sintetico.cjs");

for (const width of [320, 390, 1280]) {
  test(`home técnica em grade, 19 destinos, retorno e bloqueio — ${width}px`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    const erros = [];
    page.on("pageerror", (e) => erros.push(e.message));
    await page.setViewportSize({ width, height: 844 });
    await page.route("https://**/*", (r) => r.abort());
    await configurarAcessoSintetico(page);
    await page.goto("./?sem-instrumentacao=1");
    await page.waitForFunction(() => window.F5TECBoot);
    await page.addStyleTag({ url: "/f5tec-pages/test-teczinho.css" });
    await page.keyboard.press("Escape");
    await expect(page.locator(".abas-principais")).toBeHidden();
    await expect(page.locator("#retornoMenuAssistencia")).toBeHidden();
    await page.locator("#cliente").fill("Cliente fictício da grade");
    await entrarAssistenciaSintetica(page);
    await expect(page.locator("body")).toHaveAttribute(
      "data-menu-assistencia",
      "",
    );
    await expect(page.locator("#tituloMenuAssistencia")).toBeFocused();
    await expect(page.locator("#blocoTecnico")).toBeHidden();
    const cards = page.locator(
      '.technical-menu-tabs [role="tab"]:not([hidden])',
    );
    const acaoNovo = page.locator("#btnNovoAtendimento");
    await expect(cards).toHaveCount(22);
    await expect(acaoNovo).toBeVisible();
    await expect(acaoNovo).not.toHaveAttribute("role", "tab");
    const labels = await cards
      .locator(".technical-menu-label")
      .allTextContents();
    labels.forEach((label) => {
      expect(label.trim()).not.toBe("");
      expect(/^\d+\./.test(label.trim())).toBe(false);
    });
    const medidas = await page.locator(".abas-principais").evaluate((el) => {
      const conteudo = document.querySelector(".site-footer-content");
      const conteudoRect = conteudo.getBoundingClientRect();
      const conteudoCss = getComputedStyle(conteudo);
      const larguraUtil =
        conteudoRect.width -
        parseFloat(conteudoCss.paddingLeft) -
        parseFloat(conteudoCss.paddingRight);
      return {
        colunas: getComputedStyle(el).gridTemplateColumns.split(" ").length,
        largura: el.scrollWidth <= el.clientWidth,
        nomesInteiros: [
          ...el.querySelectorAll(".mode-btn:not([hidden])"),
        ].every(
          (b) =>
            b.scrollHeight <= b.clientHeight + 1 &&
            b.scrollWidth <= b.clientWidth + 1,
        ),
        // A grade ocupa a tela inteira disponível, sem sobra dos lados.
        larguraGrade: el.getBoundingClientRect().width,
        larguraUtil,
        esquerdaGrade: el.getBoundingClientRect().left,
        esquerdaUtil: conteudoRect.left + parseFloat(conteudoCss.paddingLeft),
      };
    });
    expect(medidas.largura).toBe(true);
    expect(medidas.nomesInteiros).toBe(true);
    if (width === 1280) {
      // Computador: trilho lateral de uma coluna (mesmo do painel aberto).
      expect(medidas.colunas).toBe(1);
      expect(medidas.larguraGrade).toBeLessThanOrEqual(300);
      expect(medidas.esquerdaGrade).toBeLessThanOrEqual(28);
    } else {
      // Celular: grade de dois por linha ocupando a tela inteira.
      expect(medidas.colunas).toBe(2);
      expect(medidas.larguraGrade).toBeGreaterThan(medidas.larguraUtil * 0.9);
      expect(
        Math.abs(medidas.esquerdaGrade - medidas.esquerdaUtil),
      ).toBeLessThanOrEqual(28);
    }
    const pasta = path.resolve(
      require("node:os").tmpdir(),
      "f5tec-evidencias/menu-grade",
    );
    await fs.mkdir(pasta, { recursive: true });
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(0, 0);
    await page.screenshot({
      path: path.join(pasta, `grade-${width}.png`),
      fullPage: false,
    });
    const modos = await cards.evaluateAll((es) =>
      es.map((e) => e.dataset.modo),
    );
    for (const modo of modos) {
      const cartao = page.locator(`.mode-btn[data-modo="${modo}"]`);
      // Primeiro toque só descreve: a grade continua e o texto aparece.
      await cartao.click();
      await expect(page.locator("body")).toHaveAttribute(
        "data-menu-assistencia",
        "",
      );
      await expect(page.locator("#menuAssistenciaDescricao")).toBeVisible();
      await expect(cartao).toHaveAttribute(
        "aria-describedby",
        "menuAssistenciaDescricao",
      );
      // Segundo toque no mesmo item abre a aba.
      await cartao.click();
      await expect(page.locator("body")).not.toHaveAttribute(
        "data-menu-assistencia",
        "",
      );
      await expect(
        page.locator(`.mode-btn[data-modo="${modo}"]`),
      ).toHaveAttribute("aria-selected", "true");
      // Em desktop técnico, as mesmas abas formam um trilho fixo; no cliente e no celular ficam recolhidas.
      const acesso = page.locator("#acessoTecnico");
      const abas = page.locator(".abas-principais");
      if (width >= 1024 && modo !== "cliente") {
        await expect(acesso).toBeVisible();
        await expect(abas).toBeVisible();
        const box = await acesso.boundingBox();
        expect(box.x).toBe(0);
        expect(box.y).toBeGreaterThanOrEqual(60);
        expect(box.y).toBeLessThan(100);
        expect(
          await acesso.evaluate((el) => getComputedStyle(el).position),
        ).toBe("fixed");
      } else {
        await expect(acesso).toBeHidden();
        await expect(abas).toBeHidden();
      }
      const retorno = page.locator("#voltarMenuAssistencia");
      await expect(retorno).toBeVisible();
      expect(
        await retorno.evaluate((e) => {
          const r = e.getBoundingClientRect();
          return r.top >= 0 && r.bottom <= innerHeight;
        }),
      ).toBe(true);
      // Acesso fixo no topo da aba: um toque sem rolar até o fim.
      expect(
        await retorno.evaluate(
          (e) =>
            getComputedStyle(e.parentElement).position === "fixed" &&
            e.parentElement.getBoundingClientRect().top <= 1,
        ),
      ).toBe(true);
      await retorno.click();
      await expect(page.locator("#tituloMenuAssistencia")).toBeFocused();
      await expect(cards).toHaveCount(22);
    }
    // Só a navegação mudou: a aba 4 não aprova nem envia o atendimento.
    expect(
      await page.evaluate(
        async () =>
          (await import("./modules/aplicacao/estado.mjs?v=26")).estado
            .financeiroAprovado,
      ),
    ).toBe(false);
    await page.locator("#btnModoCheckout").evaluate((e) => {
      e.disabled = true;
    });
    await expect(cards).toHaveCount(22);
    await expect(page.locator("#btnModoCheckout")).toBeVisible();
    await expect(page.locator("#btnModoCheckout")).toBeDisabled();
    await page.locator("#btnModoCheckout").evaluate((e) => {
      e.disabled = false;
    });
    await page.reload();
    await page.waitForFunction(() => window.F5TECBoot);
    await page.keyboard.press("Escape");
    // Recarregar bloqueia a sessão técnica: a senha é pedida de novo.
    await entrarAssistenciaSintetica(page);
    await expect(page.locator("body")).toHaveAttribute(
      "data-menu-assistencia",
      "",
    );
    await page.locator("#btnModoCliente").click();
    await page.locator("#btnModoCliente").click();
    await expect(page.locator("#cliente")).toHaveValue(
      "Cliente fictício da grade",
    );
    await page.locator("#voltarMenuAssistencia").click();
    await page.locator("#sairAssistencia").click();
    await expect(page.locator("#conteudoAssistencia")).toBeHidden();
    await expect(page.locator("#retornoMenuAssistencia")).toBeHidden();
    await expect(page.locator("body")).not.toHaveAttribute(
      "data-acesso-tecnico",
      "",
    );
    await expect(page.locator("#acessoTecnico")).not.toHaveAttribute(
      "open",
      "",
    );
    await page.locator("#acessoTecnico > summary").click();
    await page
      .locator("#entrarAssistencia")
      .evaluate((elemento) => elemento.click());
    await expect(page.locator("#dialogAcessoProtegido")).toBeVisible();
    expect(erros).toEqual([]);
  });
}

test("descrição do item tocado aparece na tela sem rolar (topo e fim da grade)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://**/*", (r) => r.abort());
  await configurarAcessoSintetico(page);
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await page.locator("#cliente").fill("Cliente fictício da descrição");
  await entrarAssistenciaSintetica(page);
  const descricao = page.locator("#menuAssistenciaDescricao");
  async function descreverEMedirNaTela(seletor) {
    await page.locator(seletor).click();
    await expect(descricao).toBeVisible();
    return descricao.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { top: r.top, bottom: r.bottom, alturaViewport: innerHeight };
    });
  }
  // Primeiro item da grade: a descrição fica na tela, sem rolagem.
  const noTopo = await descreverEMedirNaTela("#btnModoInicio");
  expect(noTopo.top).toBeGreaterThanOrEqual(0);
  expect(noTopo.bottom).toBeLessThanOrEqual(noTopo.alturaViewport);
  // Último item (depois da grade): idem, sem rolar até o fim da página.
  const noFim = await descreverEMedirNaTela("#btnNovoAtendimento");
  expect(noFim.top).toBeGreaterThanOrEqual(0);
  expect(noFim.bottom).toBeLessThanOrEqual(noFim.alturaViewport);
});

test("senha, teclado da grade e retorno fixo preservam acesso local", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://**/*", (r) => r.abort());
  await configurarAcessoSintetico(page);
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await page.locator("#voltarMenuAssistencia").evaluate((e) => e.click());
  await expect(page.locator("body")).not.toHaveAttribute(
    "data-menu-assistencia",
    "",
  );
  await page.locator("#acessoTecnico > summary").click();
  await page.locator("#entrarAssistencia").click();
  await page.locator("#senhaAbas").fill("senha-incorreta-ficticia");
  await page.locator("#formAcessoProtegido button[type=submit]").click();
  await expect(page.locator("#erroSenhaAbas")).toBeVisible();
  await expect(page.locator(".abas-principais")).toBeHidden();
  await page.locator("#senhaAbas").fill("regressao-acesso-sintetico");
  await page.locator("#formAcessoProtegido button[type=submit]").click();
  await expect(page.locator("#tituloMenuAssistencia")).toBeFocused();
  await page.locator("#btnModoTecnico").focus();
  // Grade de 2 em 2: ArrowDown salta uma linha (duas posições).
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#btnModoCheckout")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#btnModoOS")).toBeFocused();
  // Primeiro Enter descreve sem abrir; o segundo abre.
  await page.keyboard.press("Enter");
  await expect(page.locator("#menuAssistenciaDescricao")).toBeVisible();
  await expect(page.locator("#blocoOS")).toBeHidden();
  await page.keyboard.press("Enter");
  await expect(page.locator("#blocoOS")).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(page.locator("#voltarMenuAssistencia")).toBeInViewport();
  await page.locator("#voltarMenuAssistencia").click();
  await expect(page.locator("#btnModoOS")).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await page.locator("#acessoTecnico > summary").click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-menu-assistencia",
    "",
  );
  await expect(page.locator(".abas-principais")).toBeVisible();
  await page.locator("#btnModoHistorico").click();
  await page.locator("#btnModoHistorico").click();
  await expect(page.locator("#blocoHistorico")).toBeVisible();
  await expect(page.locator("#acessoTecnico")).toBeHidden();
  await page.locator("#voltarMenuAssistencia").click();
  await expect(page.locator(".abas-principais")).toBeVisible();
});
