const { test, expect } = require("@playwright/test");

async function abrirCliente(page, viewport = { width: 390, height: 844 }) {
  await page.setViewportSize(viewport);
  await page.route("https://**/*", (route) => route.abort());
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#teczinhoAvatar")).toBeVisible();
}

test("celular: toque abre ajuda; arrasto mantém a página parada e não abre ajuda", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  try {
    await abrirCliente(page);
    const avatar = page.locator("#teczinhoAvatar");
    await expect(page.locator("#teczinhoFala")).toHaveText("Ajuda?");
    await page.touchscreen.tap(
      +(await avatar.boundingBox()).x + 10,
      +(await avatar.boundingBox()).y + 10,
    );
    await expect(page.locator("#flowHelp")).toBeVisible();
    await page.evaluate(() =>
      document.dispatchEvent(new CustomEvent("teczinho:ajuda")),
    );
    await expect(page.locator("#flowHelp")).toBeHidden();

    const box = await avatar.boundingBox();
    await page.evaluate(
      ({ x, y, toX, toY }) => {
        const target = document.querySelector("#teczinhoAvatar");
        const enviar = (type, clientX, clientY) =>
          target.dispatchEvent(
            new PointerEvent(type, {
              bubbles: true,
              cancelable: true,
              pointerId: 3,
              pointerType: "touch",
              clientX,
              clientY,
            }),
          );
        enviar("pointerdown", x, y);
        enviar("pointermove", toX, toY);
        enviar("pointerup", toX, toY);
      },
      {
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
        toX: Math.max(12, box.x + box.width / 2 - 65),
        toY: Math.max(12, box.y + box.height / 2 - 55),
      },
    );
    await expect(page.locator("#flowHelp")).toBeHidden();
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const pos = await page.locator("#teczinho").evaluate((el) => ({
      left: parseFloat(el.dataset.x),
      top: parseFloat(el.dataset.y),
      touchAction: getComputedStyle(document.querySelector("#teczinhoAvatar"))
        .touchAction,
    }));
    expect(pos.left).toBeGreaterThanOrEqual(0);
    expect(pos.top).toBeGreaterThanOrEqual(0);
    expect(pos.touchAction).toBe("none");
    await expect(page.locator("#cliente")).toBeVisible();
    await page.locator("#cliente").fill("Cliente teste móvel");
    await expect(page.locator("#teczinho")).toBeVisible();
  } finally {
    await context.close();
  }
});

test("computador: arrasto com mouse não abre ajuda; clique curto abre e a posição persiste", async ({
  page,
}) => {
  await abrirCliente(page, { width: 1280, height: 900 });
  const avatar = page.locator("#teczinhoAvatar");
  const before = await page.locator("#teczinho").boundingBox();
  const avatarBox = await avatar.boundingBox();
  const start = {
    x: avatarBox.x + avatarBox.width / 2,
    y: avatarBox.y + avatarBox.height / 2,
  };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 75, start.y - 55, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator("#flowHelp")).toBeHidden();
  const moved = await page.locator("#teczinho").boundingBox();
  expect(moved.x).toBeLessThan(before.x);
  expect(moved.y).toBeLessThan(before.y);
  const saved = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem("f5tec:teczinho:posicao:v1")),
  );
  expect(saved).toBeTruthy();

  await avatar.click();
  await expect(page.locator("#flowHelp")).toBeVisible();
  await expect(page.locator("#flowHelp")).not.toBeEmpty();
  await page.locator("#cliente").fill("Cliente QA persistente");
  await page.reload();
  await page.waitForFunction(() => window.F5TECBoot);
  await expect(page.locator("#bootError")).toBeHidden();
  await expect(page.locator(".app-startup-error")).toHaveCount(0);
  await expect(page.locator("#cliente")).toHaveValue("Cliente QA persistente");
  const restored = await page.locator("#teczinho").evaluate((el) => ({
    left: parseFloat(el.dataset.x),
    top: parseFloat(el.dataset.y),
  }));
  expect(restored.left).toBeCloseTo(saved.x, 0);
  expect(restored.top).toBeCloseTo(saved.y, 0);
});

test("portal do cliente: CSS protegido não impede arrasto nem ajuda contextual", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.route("**/rest/v1/rpc/f5_portal", (route) =>
    route.fulfill({
      json: {
        numero: "2026-9002",
        revisao: 1,
        status: "Em Diagnóstico",
        aparelho: {
          tipo: "Celular",
          marca: "QA",
          modelo: "Modelo",
          cor: "Preto",
        },
        itens: [],
        total: 0,
        termos: { versao: "v1", capturadoEm: "2026-12-18", texto: "QA" },
        resposta: null,
        comentarios: [],
      },
    }),
  );
  await page.goto(
    `./portal.html#token=${"a".repeat(64)}&projeto=${encodeURIComponent("https://abcdefghijklmnopqrst.supabase.co")}&chave=sb_publishable_qa_ficticia_123456`,
  );
  await expect(page.locator("#portalDados")).toBeVisible();
  const avatar = page.locator("#teczinhoAvatar");
  const before = await page.locator("#teczinho").boundingBox();
  const avatarBox = await avatar.boundingBox();
  const start = {
    x: avatarBox.x + avatarBox.width / 2,
    y: avatarBox.y + avatarBox.height / 2,
  };
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(start.x - 55, start.y - 45, { steps: 5 });
  await page.mouse.up();
  const after = await page.locator("#teczinho").boundingBox();
  expect(after.x).toBeLessThan(before.x);
  expect(after.y).toBeLessThan(before.y);
  await expect
    .poll(() =>
      page.evaluate(() => sessionStorage.getItem("f5tec:teczinho:posicao:v1")),
    )
    .not.toBeNull();
  await avatar.click();
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  await expect(page.locator("#teczinhoFala")).toHaveText(
    "Aqui você acompanha o atendimento, confere o orçamento e envia sua resposta.",
  );
});
