const { test, expect } = require("@playwright/test");

async function abrirCliente(page, viewport = { width: 390, height: 844 }) {
  await page.setViewportSize(viewport);
  await page.route("https://**/*", (route) => route.abort());
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#teczinhoAvatar")).toBeVisible();
}

test("celular: toque alterna a ajuda; arrasto mantém a página parada e não muda a ajuda", async ({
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
    // O balão começa aberto: um toque esconde, outro reabre.
    await expect(page.locator("#teczinhoFala")).toBeVisible();
    await page.touchscreen.tap(
      +(await avatar.boundingBox()).x + 10,
      +(await avatar.boundingBox()).y + 10,
    );
    await expect(page.locator("#teczinhoFala")).toBeHidden();
    await page.evaluate(() =>
      document.dispatchEvent(new CustomEvent("teczinho:ajuda")),
    );
    await expect(page.locator("#teczinhoFala")).toBeVisible();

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
    await expect(page.locator("#teczinhoFala")).toBeVisible();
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

test("computador: arrasto com mouse não alterna a ajuda; clique curto alterna e a posição persiste", async ({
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
  // Arrasta até o canto superior esquerdo: ao soltar, ancora nele.
  const alvo = canto(page.viewportSize(), before, "superior esquerda");
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(
    start.x + (alvo.x - before.x),
    start.y + (alvo.y - before.y),
    { steps: 5 },
  );
  await page.mouse.up();
  // Arrasto preserva o estado (aberto por padrão).
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  const moved = await page.locator("#teczinho").boundingBox();
  expect(moved.x).toBeLessThan(before.x);
  expect(moved.y).toBeLessThan(before.y);
  const saved = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem("f5tec:teczinho:posicao:v1")),
  );
  expect(saved).toBeTruthy();

  await avatar.click();
  await expect(page.locator("#teczinhoFala")).toBeHidden();
  await avatar.click();
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  await expect(page.locator("#teczinhoFala")).not.toBeEmpty();
  const baloes = await page.evaluate(() => {
    const help = document
      .getElementById("teczinhoFala")
      .getBoundingClientRect();
    const avatar = document
      .getElementById("teczinhoAvatar")
      .getBoundingClientRect();
    return {
      inside:
        help.left >= 0 &&
        help.top >= 0 &&
        help.right <= innerWidth &&
        help.bottom <= innerHeight,
      // Ancorado no canto superior esquerdo, balão abrindo para dentro.
      avatarNoCanto: avatar.left <= 6 && avatar.top <= 6,
      // Canto superior: o balão abre abaixo do avatar, para dentro.
      balaoParaDentro: help.top >= avatar.bottom - 2,
    };
  });
  expect(baloes.inside).toBe(true);
  expect(baloes.avatarNoCanto).toBe(true);
  expect(baloes.balaoParaDentro).toBe(true);
  // Fecha o balão: o avatar continua ancorado no mesmo canto.
  await page.keyboard.press("Escape");
  await expect(page.locator("#teczinhoFala")).toBeHidden();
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
  await page.mouse.move(90, 90, { steps: 5 });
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

async function verificarDentroDaTela(page) {
  const box = await page.locator("#teczinho").boundingBox();
  const viewport = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 0.5);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 0.5);
  return box;
}

async function aguardarDentroDaTela(page) {
  await expect
    .poll(async () => {
      const box = await page.locator("#teczinho").boundingBox();
      const viewport = page.viewportSize();
      return (
        box.x >= 0 &&
        box.y >= 0 &&
        box.x + box.width <= viewport.width + 0.5 &&
        box.y + box.height <= viewport.height + 0.5
      );
    })
    .toBe(true);
  return verificarDentroDaTela(page);
}

function canto(viewport, box, nome) {
  const margem = 4;
  return {
    x: nome.endsWith("direita")
      ? Math.max(margem, viewport.width - box.width - margem)
      : margem,
    y: nome.startsWith("inferior")
      ? Math.max(margem, viewport.height - box.height - margem)
      : margem,
  };
}

test("mouse: quatro cantos e redimensionamento mantêm o Teczinho inteiro na tela", async ({
  page,
}) => {
  await abrirCliente(page, { width: 1280, height: 900 });
  const avatar = page.locator("#teczinhoAvatar");
  const root = page.locator("#teczinho");
  for (const nome of [
    "superior esquerda",
    "superior direita",
    "inferior direita",
    "inferior esquerda",
  ]) {
    const inicio = await avatar.boundingBox();
    const antes = await root.boundingBox();
    const abertoAntes = await page.locator("#teczinhoFala").isVisible();
    const alvo = canto(page.viewportSize(), antes, nome);
    const dx = alvo.x - antes.x;
    const dy = alvo.y - antes.y;
    await page.mouse.move(
      inicio.x + inicio.width / 2,
      inicio.y + inicio.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      inicio.x + inicio.width / 2 + dx,
      inicio.y + inicio.height / 2 + dy,
      { steps: 6 },
    );
    await page.mouse.up();
    const depois = await verificarDentroDaTela(page);
    expect(Math.abs(depois.x - alvo.x)).toBeLessThanOrEqual(3);
    expect(Math.abs(depois.y - alvo.y)).toBeLessThanOrEqual(3);
    // Arrasto não alterna a ajuda: o estado é o mesmo de antes.
    expect(await page.locator("#teczinhoFala").isVisible()).toBe(abertoAntes);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    const ajuda = page.locator("#teczinhoFala");
    if (!(await ajuda.isVisible())) await avatar.click();
    await expect(ajuda).toBeVisible();
    const caixa = await ajuda.boundingBox();
    const viewport = page.viewportSize();
    expect(caixa.x).toBeGreaterThanOrEqual(0);
    expect(caixa.y).toBeGreaterThanOrEqual(0);
    expect(caixa.x + caixa.width).toBeLessThanOrEqual(viewport.width);
    expect(caixa.y + caixa.height).toBeLessThanOrEqual(viewport.height);
    await page.keyboard.press("Escape");
    await expect(ajuda).toBeHidden();
  }
  await page.setViewportSize({ width: 720, height: 520 });
  await aguardarDentroDaTela(page);
  const salvo = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem("f5tec:teczinho:posicao:v1")),
  );
  expect(salvo).toBeTruthy();
});

test("toque: quatro cantos, recarga, posição inválida e giro ficam totalmente visíveis", async ({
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
    const nomes = [
      "superior esquerda",
      "superior direita",
      "inferior direita",
      "inferior esquerda",
    ];
    // Cantos exatos: balão fechado (com balão aberto ele se reposiciona para
    // não cobrir campos; isso é coberto nos testes do balão).
    await page.keyboard.press("Escape");
    await expect(page.locator("#teczinhoFala")).toBeHidden();
    for (let i = 0; i < nomes.length; i++) {
      const avatar = await page.locator("#teczinhoAvatar").boundingBox();
      const antes = await page.locator("#teczinho").boundingBox();
      const alvo = canto(page.viewportSize(), antes, nomes[i]);
      const x = avatar.x + avatar.width / 2;
      const y = avatar.y + avatar.height / 2;
      await page.evaluate(
        ({ x, y, dx, dy, pointerId }) => {
          const avatar = document.querySelector("#teczinhoAvatar");
          const enviar = (target, type, clientX, clientY) =>
            target.dispatchEvent(
              new PointerEvent(type, {
                bubbles: true,
                cancelable: true,
                pointerId,
                pointerType: "touch",
                clientX,
                clientY,
              }),
            );
          enviar(avatar, "pointerdown", x, y);
          enviar(document, "pointermove", x + dx, y + dy);
          enviar(document, "pointerup", x + dx, y + dy);
        },
        { x, y, dx: alvo.x - antes.x, dy: alvo.y - antes.y, pointerId: i + 1 },
      );
      const depois = await verificarDentroDaTela(page);
      expect(Math.abs(depois.x - alvo.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(depois.y - alvo.y)).toBeLessThanOrEqual(1);
      await expect(page.locator("#teczinhoFala")).toBeHidden();
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    }

    await page.reload();
    await page.waitForFunction(() => window.F5TECBoot);
    await verificarDentroDaTela(page);
    // Na abertura o Teczinho fica escondido; ao dispensar, aparece com o
    // balão aberto da etapa.
    await page.keyboard.press("Escape");
    await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
    await expect(page.locator("#teczinhoFala")).toBeVisible();
    await expect(page.locator("#teczinhoAvatar")).toHaveAttribute(
      "aria-expanded",
      "true",
    );

    await page.setViewportSize({ width: 844, height: 390 });
    await aguardarDentroDaTela(page);
    const redimensionado = await page.locator("#teczinhoAvatar").boundingBox();
    const salvo = await page.evaluate(() =>
      JSON.parse(sessionStorage.getItem("f5tec:teczinho:posicao:v1")),
    );
    expect(salvo.x).toBeCloseTo(redimensionado.x, 0);
    expect(salvo.y).toBeCloseTo(redimensionado.y, 0);
    await page.reload();
    await page.waitForFunction(() => window.F5TECBoot);
    await verificarDentroDaTela(page);

    await page.evaluate(() =>
      sessionStorage.setItem(
        "f5tec:teczinho:posicao:v1",
        JSON.stringify({ x: 99999, y: 99999 }),
      ),
    );
    await page.reload();
    await page.waitForFunction(() => window.F5TECBoot);
    const normalizada = await page.locator("#teczinhoAvatar").boundingBox();
    const normalizadaSalva = await page.evaluate(() =>
      JSON.parse(sessionStorage.getItem("f5tec:teczinho:posicao:v1")),
    );
    expect(normalizadaSalva.x).toBeCloseTo(normalizada.x, 0);
    expect(normalizadaSalva.y).toBeCloseTo(normalizada.y, 0);

    await page.evaluate(() =>
      sessionStorage.setItem(
        "f5tec:teczinho:posicao:v1",
        JSON.stringify({ x: "inválido", y: 12 }),
      ),
    );
    await page.reload();
    await page.waitForFunction(() => window.F5TECBoot);
    const cantoInicial = await verificarDentroDaTela(page);
    const dimensoes = page.viewportSize();
    expect(cantoInicial.x + cantoInicial.width).toBeGreaterThan(
      dimensoes.width / 2,
    );
    expect(cantoInicial.y).toBeGreaterThanOrEqual(0);
    expect(cantoInicial.y + cantoInicial.height).toBeLessThanOrEqual(
      dimensoes.height,
    );
    await page.keyboard.press("Escape");
    await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
    // Posição inválida descartada: volta ao canto padrão (inferior direito).
    const dimensoesFinais = page.viewportSize();
    await expect
      .poll(async () => {
        const avatarFinal = await page.locator("#teczinhoAvatar").boundingBox();
        return (
          avatarFinal.x + avatarFinal.width >= dimensoesFinais.width - 6 &&
          avatarFinal.y + avatarFinal.height >= dimensoesFinais.height - 6
        );
      })
      .toBe(true);
    // Esc fecha só o diálogo Sobre; o balão continua aberto.
    await expect(page.locator("#teczinhoFala")).toBeVisible();
    await expect(page.locator("#teczinhoAvatar")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  } finally {
    await context.close();
  }
});

test("avançar de etapa abre o balão da nova etapa", async ({ page }) => {
  await abrirCliente(page, { width: 1280, height: 900 });
  const avatar = page.locator("#teczinhoAvatar");
  // Aberto por padrão; um clique esconde.
  await expect(avatar).toHaveAttribute("aria-expanded", "true");
  await avatar.click();
  await expect(avatar).toHaveAttribute("aria-expanded", "false");
  await page.locator("#cliente").fill("Cliente teste de etapa");
  await page.locator("#flowNext").click();
  await expect(avatar).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#teczinhoFala")).toBeVisible();
});
