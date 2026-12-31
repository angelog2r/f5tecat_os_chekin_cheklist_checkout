const { test, expect } = require("@playwright/test");
const { fecharSobre } = require("../helpers/sobre.cjs");

async function abrir(page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
  await expect(page.locator("#cliente")).toBeVisible();
}

test("ajuda abre ao trocar etapa, alterna em um clique e aceita teclado", async ({
  page,
}) => {
  await abrir(page);
  const avatar = page.locator("#teczinhoAvatar");
  const ajuda = page.locator("#teczinhoFala");
  // Aberto por padrão; um clique esconde e o próximo clique reabre.
  await expect(avatar).toHaveAttribute("aria-expanded", "true");
  await expect(ajuda).toBeVisible();
  await avatar.click();
  await expect(avatar).toHaveAttribute("aria-expanded", "false");
  await expect(ajuda).toBeHidden();
  await avatar.click();
  await expect(avatar).toHaveAttribute("aria-expanded", "true");
  await expect(ajuda).toBeVisible();
  // No celular, o balão ao lado do avatar é largo demais para não tocar em
  // nenhum retângulo da página; o requisito verificável é ficar inteiro na
  // viewport (o slot livre minimiza sobreposições; no desktop, o aceite
  // confere ausência de sobreposição com título e controles).
  const dentro = await ajuda.evaluate((el) => {
    const a = el.getBoundingClientRect();
    return (
      a.left >= 0 &&
      a.top >= 0 &&
      a.right <= innerWidth &&
      a.bottom <= innerHeight
    );
  });
  expect(dentro).toBe(true);
  await avatar.click();
  await expect(avatar).toHaveAttribute("aria-expanded", "false");
  await expect(ajuda).toBeHidden();
  await page.locator("#cliente").fill("Cliente de teste");
  await page.locator("#flowNext").click();
  // Nova etapa: o balão abre de novo.
  await expect(avatar).toHaveAttribute("aria-expanded", "true");
  await expect(ajuda).toBeVisible();
  const antes = await avatar.boundingBox();
  expect(antes.width).toBeGreaterThanOrEqual(44);
  expect(antes.height).toBeGreaterThanOrEqual(44);
  await avatar.focus();
  await page.keyboard.press("ArrowLeft");
  const depois = await avatar.boundingBox();
  expect(depois.x).toBeLessThan(antes.x);
  // Mover pelo teclado não altera o estado do balão.
  await expect(ajuda).toBeVisible();
});

test("rodapé e espaçamento mantêm ordem, grade compacta e alvos acessíveis", async ({
  page,
}) => {
  await abrir(page);
  // Contatos nascem recolhidos no fluxo: expande para medir a grade.
  await page.locator(".site-footer-extra summary").click();
  await expect(page.locator(".site-footer-extra")).toHaveAttribute("open", "");
  const layout = await page.evaluate(() => {
    const box = (seletor) =>
      document.querySelector(seletor).getBoundingClientRect();
    const cartao = box("#blocoDadosOS");
    const nav = box("#flowNavigation");
    const rodape = box(".site-footer");
    const links = [...document.querySelectorAll(".site-footer-links a")];
    const b = links.map((el) => el.getBoundingClientRect());
    return {
      gap1: nav.top - cartao.bottom,
      gap2: rodape.top - nav.bottom,
      aval: b[5].top,
      youtube: b[4].top,
      minimum: b.every((r) => r.width >= 44 && r.height >= 44),
      order: document.querySelector(".site-footer-content").firstElementChild
        .className,
      logo: box(".tech-header .abertura-neon-logo").width,
    };
  });
  expect(layout.gap1).toBeLessThanOrEqual(24);
  expect(layout.gap2).toBeLessThanOrEqual(24);
  expect(layout.aval).toBe(layout.youtube);
  expect(layout.minimum).toBe(true);
  expect(layout.order).toBe("site-footer-extra");
  expect(layout.logo).toBeGreaterThan(110);
});

test("ao recarregar sem senha persistida, aceite não permanece marcado", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(() =>
    window.__f5guia.revelar(document.getElementById("aceiteTermos")),
  );
  await page.locator("#aceiteTermos").check();
  await expect(page.locator("#aceiteTermos")).toBeChecked();
  expect(await page.evaluate(() => salvarRascunho())).toBe(true);
  await page.reload();
  await fecharSobre(page);
  await expect(page.locator("#aceiteTermos")).not.toBeChecked();
  await expect(page.locator("#senha")).toHaveValue("");
});
