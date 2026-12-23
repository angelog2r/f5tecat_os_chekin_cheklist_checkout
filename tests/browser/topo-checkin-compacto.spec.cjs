const { test, expect } = require("@playwright/test");
const { fecharSobre } = require("../helpers/sobre.cjs");

for (const width of [390, 1280]) {
  test(`topo compacto preserva marca e não cobre a etapa em ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("./?sem-instrumentacao=1");
    await fecharSobre(page);
    await expect(
      page.locator(".tech-header .abertura-neon-logo"),
    ).toBeVisible();
    await expect(page.locator("#flowTitle")).toBeVisible();
    const inicial = await page.evaluate(() => {
      const cabecalho = document
        .querySelector(".tech-header")
        .getBoundingClientRect();
      const titulo = document
        .getElementById("flowTitle")
        .getBoundingClientRect();
      return {
        altura: cabecalho.height,
        largura: cabecalho.width,
        inferior: cabecalho.bottom,
        titulo: titulo.top,
      };
    });
    expect(inicial.largura).toBe(width);
    expect(inicial.altura).toBeLessThanOrEqual(72);
    expect(inicial.inferior).toBeLessThanOrEqual(inicial.titulo);
    await page.locator("#cliente").focus();
    await expect(page.locator("#cliente")).toBeVisible();
    await page.evaluate(() =>
      document.getElementById("flowTitle").scrollIntoView({ block: "start" }),
    );
    const aposRolagem = await page.evaluate(() => ({
      inferior: document.querySelector(".tech-header").getBoundingClientRect()
        .bottom,
      titulo: document.getElementById("flowTitle").getBoundingClientRect().top,
    }));
    expect(aposRolagem.titulo).toBeGreaterThanOrEqual(aposRolagem.inferior);
  });
}

test("balão contextual tem contraste alto e fecha com Escape", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./?sem-instrumentacao=1");
  await fecharSobre(page);
  // Aberto por padrão na etapa.
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  const cores = await page.locator("#teczinhoFala").evaluate((el) => ({
    fundo: getComputedStyle(el).backgroundColor,
    texto: getComputedStyle(el).color,
  }));
  expect(cores).toEqual({ fundo: "rgb(255, 255, 255)", texto: "rgb(0, 0, 0)" });
  await page.keyboard.press("Escape");
  await expect(page.locator("#teczinhoFala")).toBeHidden();
  await expect(page.locator("#teczinhoAvatar")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
});

test("rodapé começa com contatos expandidos em grade compacta", async ({
  page,
}) => {
  await page.goto("./?sem-instrumentacao=1");
  await fecharSobre(page);
  const contatos = page.locator(".site-footer-extra");
  await expect(contatos).toHaveAttribute("open", "");
  await expect(contatos.locator("a")).toHaveCount(6);
  expect(
    await contatos
      .locator(".site-footer-links")
      .evaluate(
        (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
      ),
  ).toBe(3);
  const linhas = await contatos
    .locator(".site-footer-links a")
    .evaluateAll(
      (links) =>
        new Set(links.map((link) => link.getBoundingClientRect().top)).size,
    );
  expect(linhas).toBe(2);
  const ordem = await page.evaluate(() =>
    [
      ".site-footer-extra",
      "#linkPoliticaPrivacidade",
      ".site-footer-ano",
      "#acessoTecnico",
    ].map((s) => document.querySelector(s).getBoundingClientRect().top),
  );
  expect(ordem[0]).toBeLessThan(ordem[1]);
  expect(ordem[1]).toBeLessThan(ordem[2]);
  expect(ordem[2]).toBeLessThan(ordem[3]);
});

for (const url of ["./conta.html", "./politica-privacidade.html"]) {
  test(`ajuda acessível na página ${url}`, async ({ page }) => {
    await page.goto(url);
    const avatar = page.locator("#teczinhoAvatar");
    await expect(avatar).toBeVisible();
    await avatar.click();
    await expect(avatar).toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("#teczinhoFala")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(avatar).toHaveAttribute("aria-expanded", "false");
    await expect(page.locator("#teczinhoFala")).toBeHidden();
  });
}

test("mascote acompanha a abertura sem alterar o diálogo", async ({ page }) => {
  await page.goto("./?sem-instrumentacao=1");
  const abertura = page.locator("#bootScreen");
  await expect(abertura).toHaveAttribute("open", "");
  const avatar = abertura.locator("#teczinhoAvatar");
  await expect(avatar).toBeVisible();
  // O balão já abre com o Sobre; um clique esconde e outro reabre, sem fechar o Sobre.
  await expect(avatar).toHaveAttribute("aria-expanded", "true");
  await avatar.click();
  await expect(avatar).toHaveAttribute("aria-expanded", "false");
  await avatar.click();
  await expect(avatar).toHaveAttribute("aria-expanded", "true");
  await expect(abertura.locator("#teczinhoFala")).toBeVisible();
  // Esc fecha o Sobre (o diálogo), não só o balão.
  await page.keyboard.press("Escape");
  await expect(abertura).not.toHaveAttribute("open", "");
});

test("ajuda acompanha navegação da área técnica", async ({ page }) => {
  const {
    configurarAcessoSintetico,
    entrarAssistenciaSintetica,
  } = require("../helpers/acesso-sintetico.cjs");
  await configurarAcessoSintetico(page);
  await page.goto("./?sem-instrumentacao=1");
  await fecharSobre(page);
  await entrarAssistenciaSintetica(page);
  const avatar = page.locator("#teczinhoAvatar");
  await expect(avatar).toBeVisible();
  // Aberto ao chegar na área técnica; um clique esconde, outro reabre.
  await expect(avatar).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  await avatar.click();
  await expect(avatar).toHaveAttribute("aria-expanded", "false");
  await avatar.click();
  await expect(avatar).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(avatar).toHaveAttribute("aria-expanded", "false");
});
