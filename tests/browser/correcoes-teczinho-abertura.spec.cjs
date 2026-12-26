const { test, expect } = require("@playwright/test");
const { bustLocalReferences } = require("../../scripts/cache-bust.cjs");
const { VERSAO_SISTEMA } = require("../helpers/versao.cjs");

async function termosCanonicos() {
  const { TERMOS_CANONICOS } =
    await import("../../modules/termos-canonicos.mjs");
  return TERMOS_CANONICOS;
}

// Correções do Teczinho (balão inteiro, arrasto real com mouse e toque),
// rodapé com o build publicado, termos do começo e abertura sem flash.

const CANTOS = [
  "superior esquerda",
  "superior direita",
  "inferior direita",
  "inferior esquerda",
];

async function abrirCliente(page, viewport) {
  await page.setViewportSize(viewport);
  await page.route("https://**/*", (route) => route.abort());
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
  await expect(page.locator("#teczinhoAvatar")).toBeVisible();
}

function alvoDoCanto(viewport, box, nome) {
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

async function arrastarComMouse(page, nome) {
  const viewport = page.viewportSize();
  const avatar = await page.locator("#teczinhoAvatar").boundingBox();
  const alvo = alvoDoCanto(viewport, avatar, nome);
  const inicio = {
    x: avatar.x + avatar.width / 2,
    y: avatar.y + avatar.height / 2,
  };
  await page.mouse.move(inicio.x, inicio.y);
  await page.mouse.down();
  await page.mouse.move(
    inicio.x + alvo.x - avatar.x,
    inicio.y + alvo.y - avatar.y,
  );
  await page.mouse.up();
}

async function arrastarComToque(page, cdp, nome) {
  const viewport = page.viewportSize();
  const avatar = await page.locator("#teczinhoAvatar").boundingBox();
  const alvo = alvoDoCanto(viewport, avatar, nome);
  const inicio = {
    x: avatar.x + avatar.width / 2,
    y: avatar.y + avatar.height / 2,
  };
  const fim = {
    x: inicio.x + alvo.x - avatar.x,
    y: inicio.y + alvo.y - avatar.y,
  };
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: inicio.x, y: inicio.y, id: 1 }],
  });
  for (let passo = 1; passo <= 8; passo++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        {
          x: inicio.x + ((fim.x - inicio.x) * passo) / 8,
          y: inicio.y + ((fim.y - inicio.y) * passo) / 8,
          id: 1,
        },
      ],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}

async function medirBalao(page) {
  return page.evaluate(() => {
    const caixa = (el) => {
      const b = el.getBoundingClientRect();
      return {
        left: b.left,
        top: b.top,
        right: b.right,
        bottom: b.bottom,
        width: b.width,
      };
    };
    const fala = document.getElementById("teczinhoFala");
    return {
      vw: innerWidth,
      vh: innerHeight,
      root: caixa(document.getElementById("teczinho")),
      avatar: caixa(document.getElementById("teczinhoAvatar")),
      fala: caixa(fala),
      visivel: getComputedStyle(fala).display !== "none",
      cauda: getComputedStyle(fala, "::before").content,
      vidro: (() => {
        const css = getComputedStyle(fala);
        return {
          desfoque: css.backdropFilter,
          fundo: css.backgroundColor,
          cor: css.color,
          raio: css.borderRadius,
        };
      })(),
      balao: document.getElementById("teczinho").dataset.balao,
    };
  });
}

function expectInteiro(medida, rotulo, cantoNome) {
  const tolerancia = 0.5;
  expect(medida.root.left, `${rotulo}: borda esquerda`).toBeGreaterThanOrEqual(
    0,
  );
  expect(medida.root.top, `${rotulo}: borda superior`).toBeGreaterThanOrEqual(
    0,
  );
  expect(medida.root.right, `${rotulo}: borda direita`).toBeLessThanOrEqual(
    medida.vw + tolerancia,
  );
  expect(medida.root.bottom, `${rotulo}: borda inferior`).toBeLessThanOrEqual(
    medida.vh + tolerancia,
  );
  // O avatar inteiro (nunca cortado) e o balão inteiro estão na tela.
  expect(medida.avatar.right).toBeLessThanOrEqual(medida.vw + tolerancia);
  expect(medida.avatar.left).toBeGreaterThanOrEqual(0);
  expect(medida.fala.left).toBeGreaterThanOrEqual(0);
  expect(medida.fala.right).toBeLessThanOrEqual(medida.vw + tolerancia);
  expect(medida.fala.top).toBeGreaterThanOrEqual(0);
  expect(medida.fala.bottom).toBeLessThanOrEqual(medida.vh + tolerancia);
  // Balão de quadrinho com rabinho (pseudo-elemento presente) e sem espremer.
  expect(medida.cauda, `${rotulo}: rabinho`).not.toBe("none");
  // Vidro líquido fosco: transparente de verdade, levemente embaçado,
  // com texto claro legível sobre o tom escuro translúcido.
  expect(medida.vidro.desfoque, `${rotulo}: embaçado`).toContain("blur(14px)");
  const alfa = Number(/[\d.]+\)$/.exec(medida.vidro.fundo)?.[0].slice(0, -1));
  expect(alfa, `${rotulo}: fundo transparente`).toBeGreaterThan(0.3);
  expect(alfa, `${rotulo}: fundo não opaco`).toBeLessThan(0.7);
  const [vermelho] = medida.vidro.cor
    .replace(/[^\d,]/g, "")
    .split(",")
    .map(Number);
  expect(vermelho, `${rotulo}: texto claro`).toBeGreaterThanOrEqual(220);
  expect(
    medida.fala.width,
    `${rotulo}: balão não espremido`,
  ).toBeGreaterThanOrEqual(150);
  // Avatar ancorado no canto nomeado; o balão abre para dentro a partir dele.
  const toleranciaCanto = 6;
  if (cantoNome.endsWith("esquerda"))
    expect(
      medida.avatar.left,
      `${rotulo}: avatar encostado à esquerda`,
    ).toBeLessThanOrEqual(toleranciaCanto);
  else
    expect(
      medida.vw - medida.avatar.right,
      `${rotulo}: avatar encostado à direita`,
    ).toBeLessThanOrEqual(toleranciaCanto);
  if (cantoNome.startsWith("inferior"))
    expect(
      medida.vh - medida.avatar.bottom,
      `${rotulo}: avatar encostado embaixo`,
    ).toBeLessThanOrEqual(toleranciaCanto);
  else
    expect(
      medida.avatar.top,
      `${rotulo}: avatar encostado em cima`,
    ).toBeLessThanOrEqual(toleranciaCanto);
}

for (const [rotulo, viewport, toque] of [
  ["computador 1280", { width: 1280, height: 900 }, false],
  ["celular 390", { width: 390, height: 844 }, true],
]) {
  test(`${rotulo}: balão inteiro e avatar inteiro nos quatro cantos, com mouse`, async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport,
      isMobile: toque,
      hasTouch: toque,
    });
    const page = await context.newPage();
    try {
      await abrirCliente(page, viewport);
      for (const canto of CANTOS) {
        await arrastarComMouse(page, canto);
        // O balão começa aberto: um clique esconde, outro reabre.
        await expect(page.locator("#teczinhoFala")).toBeVisible();
        await page.locator("#teczinhoAvatar").click();
        await expect(page.locator("#teczinhoFala")).toBeHidden();
        await page.locator("#teczinhoAvatar").click();
        await expect(page.locator("#teczinhoFala")).toBeVisible();
        expectInteiro(await medirBalao(page), `${rotulo} ${canto}`, canto);
      }
      await page.keyboard.press("Escape");
      await expect(page.locator("#teczinhoFala")).toBeHidden();
    } finally {
      await context.close();
    }
  });
}

test("celular: arrasto com toque real move o Teczinho; toque curto abre com um toque", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  try {
    await abrirCliente(page, { width: 390, height: 844 });
    const cdp = await context.newCDPSession(page);
    const antes = await page.locator("#teczinho").boundingBox();
    await arrastarComToque(page, cdp, "superior esquerda");
    const depois = await page.locator("#teczinho").boundingBox();
    expect(depois.x).toBeLessThan(antes.x);
    expect(depois.y).toBeLessThan(antes.y);
    // Após o arrasto o balão continua aberto (começa aberto em cada etapa).
    await expect(page.locator("#teczinhoFala")).toBeVisible();
    // Toque curto: um toque esconde a fala, outro toque reabre.
    const avatar = await page.locator("#teczinhoAvatar").boundingBox();
    const toque = () =>
      page.touchscreen.tap(
        avatar.x + avatar.width / 2,
        avatar.y + avatar.height / 2,
      );
    await toque();
    await expect(page.locator("#teczinhoFala")).toBeHidden();
    await toque();
    await expect(page.locator("#teczinhoFala")).toBeVisible();
    await expect(page.locator("#teczinhoFala")).not.toBeEmpty();
    await expect(page.locator("#teczinhoAvatar")).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  } finally {
    await context.close();
  }
});

test("computador: arrasto real com mouse move o Teczinho, sem abrir a ajuda; clique curto abre com um clique", async ({
  page,
}) => {
  await abrirCliente(page, { width: 1280, height: 900 });
  // O navegador não pode cancelar o gesto (arrasto nativo da imagem).
  await page.evaluate(() => {
    window.__cancelamentos = 0;
    window.__arrastoNativo = 0;
    document.addEventListener("pointercancel", () => window.__cancelamentos++);
    document
      .getElementById("teczinhoAvatar")
      .addEventListener("dragstart", () => window.__arrastoNativo++);
  });
  const antes = await page.locator("#teczinho").boundingBox();
  await arrastarComMouse(page, "inferior esquerda");
  expect(await page.evaluate(() => window.__arrastoNativo)).toBe(0);
  expect(await page.evaluate(() => window.__cancelamentos)).toBe(0);
  const depois = await page.locator("#teczinho").boundingBox();
  expect(depois.x).toBeLessThan(antes.x - 20);
  // Solto no canto inferior esquerdo: mesma fileira, outra lateral.
  const avatarDepois = await page.locator("#teczinhoAvatar").boundingBox();
  expect(avatarDepois.x).toBeLessThanOrEqual(6);
  expect(avatarDepois.y + avatarDepois.height).toBeGreaterThanOrEqual(900 - 6);
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  await page.locator("#teczinhoAvatar").click();
  await expect(page.locator("#teczinhoFala")).toBeHidden();
  await page.locator("#teczinhoAvatar").click();
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  await expect(page.locator("#teczinhoAvatar")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
});

test("rodapé mostra a versão e o SHA (impressão) do build publicado", async ({
  page,
}) => {
  const build = "0123456789abcdef0123";
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://**/*", (route) => route.abort());
  await page.route("**/f5tec-pages/?sem-instrumentacao=1", async (route) => {
    const resposta = await route.fetch();
    const html = bustLocalReferences(await resposta.text(), build);
    await route.fulfill({
      status: 200,
      contentType: "text/html; charset=utf-8",
      body: html,
    });
  });
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#buildSistema")).toHaveText(` · build ${build}`);
  await expect(page.locator("#versaoSistema")).toHaveText(VERSAO_SISTEMA);
});

test("termos abrem do começo, texto integral e sem rolagem", async ({
  page,
}) => {
  await abrirCliente(page, { width: 390, height: 844 });
  // Sem botão de Termos no rodapé: o texto integral fica na etapa de aceite.
  await expect(page.locator("#btnTermosF5Tec")).toHaveCount(0);
  const TERMOS_CANONICOS = await termosCanonicos();
  const estado = await page.evaluate((TERMOS_CANONICOS) => {
    const caixa = document.querySelector("#blocoTermos .terms-box");
    const renderizados = [...caixa.children].flatMap((el) =>
      el.tagName === "UL"
        ? [...el.children].map((item) => item.textContent)
        : el.tagName === "P"
          ? [el.textContent]
          : [],
    );
    const canonicos = TERMOS_CANONICOS.trimEnd()
      .split("\n")
      .filter((linha) => linha.trim() && !/^-{3,}$/.test(linha.trim()))
      .map((linha) => linha.replace(/^• /, "").replace(/\*\*/g, ""));
    return {
      caixaScroll: caixa.scrollTop,
      integral: JSON.stringify(renderizados) === JSON.stringify(canonicos),
      primeiro: renderizados[0],
    };
  }, TERMOS_CANONICOS);
  expect(estado.caixaScroll).toBe(0);
  expect(estado.integral).toBe(true);
  expect(estado.primeiro).toContain("TERMOS DE SERVIÇO E GARANTIA");
});

test("computador: arrasto curto termina ancorado no canto padrão, sem arrasto nativo da imagem", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.route("https://**/*", (r) => r.abort());
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
  await page.evaluate(() => {
    window.__cancelamentos = 0;
    window.__arrastoNativo = 0;
    document.addEventListener("pointercancel", () => window.__cancelamentos++);
    document
      .getElementById("teczinhoAvatar")
      .addEventListener("dragstart", () => window.__arrastoNativo++);
  });
  const avatar = await page.locator("#teczinhoAvatar").boundingBox();
  const inicio = {
    x: avatar.x + avatar.width / 2,
    y: avatar.y + avatar.height / 2,
  };
  await page.mouse.move(inicio.x, inicio.y);
  await page.mouse.down();
  await page.mouse.move(inicio.x - 75, inicio.y + 55, { steps: 8 });
  await page.mouse.up();
  expect(await page.evaluate(() => window.__arrastoNativo)).toBe(0);
  expect(await page.evaluate(() => window.__cancelamentos)).toBe(0);
  // Arrasto curto termina ancorado no mesmo canto (inferior direito).
  const avatarDepois = await page.locator("#teczinhoAvatar").boundingBox();
  expect(avatarDepois.x + avatarDepois.width).toBeGreaterThanOrEqual(1280 - 6);
  expect(avatarDepois.y + avatarDepois.height).toBeGreaterThanOrEqual(900 - 6);
});

// Abertura: boas-vindas → Sobre → atendimento, sem flash do conteúdo antigo.
// Usa o código de produção (?sem-instrumentacao=1): o harness de testes libera
// o conteúdo sozinho e não representa a abertura real.
async function linhaDoTempo(page) {
  return page.evaluate(() => window.__linhaAbertura || []);
}

for (const comOS of [false, true]) {
  test(`recarga ${comOS ? "com" : "sem"} OS salva: boas-vindas → Sobre → atendimento, sem pular nem flash`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route("https://**/*", (r) => r.abort());
    await page.clock.install();
    await page.addInitScript(() => {
      window.__linhaAbertura = [];
      const registrar = () => {
        const boot = document.getElementById("bootScreen");
        if (!boot) return;
        const pres = document.getElementById("presentationPanel");
        const cliente = document.getElementById("cliente");
        const estado = {
          aberta: boot.open,
          fase: boot.dataset.phase || "carregando",
          apresentacao: Boolean(pres && !pres.hidden),
          conteudoLiberado: document.body.classList.contains("f5tec-pronto"),
          clienteVisivel: cliente
            ? cliente.checkVisibility({ visibilityProperty: true })
            : false,
        };
        const ultimo = window.__linhaAbertura.at(-1);
        if (!ultimo || JSON.stringify(ultimo) !== JSON.stringify(estado))
          window.__linhaAbertura.push(estado);
      };
      document.addEventListener("DOMContentLoaded", () => {
        new MutationObserver(registrar).observe(document.body, {
          subtree: true,
          attributes: true,
          childList: true,
        });
        registrar();
      });
    });
    await page.goto("./?sem-instrumentacao=1");
    await page.waitForFunction(() => window.F5TECBoot);
    await page.clock.runFor(200);
    // Primeira abertura: conclui o fluxo e grava uma OS de teste.
    await page.clock.runFor(5000);
    await page.keyboard.press("Escape");
    await expect(page.locator("#cliente")).toBeVisible();
    if (comOS)
      await page.evaluate(() =>
        localStorage.setItem(
          "f5tec_os_history_v1",
          JSON.stringify([{ numero: "2026-0001" }]),
        ),
      );

    await page.reload();
    await page.waitForFunction(() => window.F5TECBoot);
    await expect(page.locator("#bootScreen")).toHaveAttribute("open", "");
    await expect(page.locator("#bootLoadingPanel")).toBeVisible();
    // Sem flash: nada do atendimento liberado enquanto a abertura está aberta.
    expect(
      await page.evaluate(() =>
        document.body.classList.contains("f5tec-pronto"),
      ),
    ).toBe(false);
    await page.clock.runFor(5000);
    await expect(page.locator("#presentationPanel")).toBeVisible();
    expect(
      await page.evaluate(() =>
        document.body.classList.contains("f5tec-pronto"),
      ),
    ).toBe(false);
    // O Sobre avança sozinho ao fim dos seus 10s: nenhum clique ou Esc.
    await page.clock.runFor(8000);
    await expect(page.locator("#bootScreen")).toHaveAttribute("open", "");
    await page.clock.runFor(2500);
    await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
    await expect(page.locator("#cliente")).toBeVisible();

    const linha = await linhaDoTempo(page);
    const primeiroSobre = linha.findIndex((e) => e.apresentacao);
    const primeiroAtendimento = linha.findIndex(
      (e) => !e.aberta && e.clienteVisivel,
    );
    const boasVindas = linha.findIndex((e) => e.aberta && !e.apresentacao);
    expect(boasVindas).toBeGreaterThan(-1);
    expect(primeiroSobre).toBeGreaterThan(boasVindas);
    expect(primeiroAtendimento).toBeGreaterThan(primeiroSobre);
    // Nunca conteúdo liberado nem visível enquanto a abertura está aberta.
    expect(linha.filter((e) => e.aberta && e.conteudoLiberado)).toEqual([]);
    expect(linha.filter((e) => e.aberta && e.clienteVisivel)).toEqual([]);

    // Sobre reabre pelo caminho permanente, com e sem OS salva.
    await page.locator("#btnSobreF5Tec").click();
    await expect(page.locator("#presentationPanel")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
    await expect(page.locator("#cliente")).toBeVisible();
    const osSalvas = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("f5tec_os_history_v1") || "[]").length,
    );
    expect(osSalvas).toBe(comOS ? 1 : 0);
  });
}

// Novo contrato: avatar ancorado no canto, balão abrindo para dentro e
// inteiro na tela; um clique no balão o esconde — nada fica coberto de
// forma permanente.
test("celular 390: balão abre do canto para dentro e um clique no balão o esconde", async ({
  page,
}) => {
  await abrirCliente(page, { width: 390, height: 844 });
  // Começa aberto: um clique esconde e o próximo reabre a ajuda.
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  await page.locator("#teczinhoAvatar").click();
  await expect(page.locator("#teczinhoFala")).toBeHidden();
  await page.locator("#teczinhoAvatar").click();
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  const medida = await page.locator("#teczinhoFala").evaluate((el) => {
    const box = el.getBoundingClientRect();
    const avatar = document
      .getElementById("teczinhoAvatar")
      .getBoundingClientRect();
    return {
      dentro:
        box.left >= 0 &&
        box.top >= 0 &&
        box.right <= document.documentElement.clientWidth &&
        box.bottom <= innerHeight,
      // Canto padrão: inferior direito, encostado nas duas bordas.
      avatarNoCanto:
        avatar.right >= innerWidth - 6 && avatar.bottom >= innerHeight - 6,
      // Balão para dentro: abre acima do avatar ancorado embaixo.
      balaoParaDentro: box.bottom <= avatar.top + 1,
    };
  });
  expect(medida.dentro).toBe(true);
  expect(medida.avatarNoCanto).toBe(true);
  expect(medida.balaoParaDentro).toBe(true);
  // O balão não bloqueia a tela: o clique atravessa (não esconde);
  // esconder/reabrir continua sendo só pelo avatar.
  await page.evaluate(() =>
    document
      .getElementById("linkPoliticaPrivacidade")
      ?.addEventListener("click", (e) => e.preventDefault()),
  );
  await page.locator("#teczinhoFala").click({ force: true });
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  await page.locator("#teczinhoAvatar").click();
  await expect(page.locator("#teczinhoFala")).toBeHidden();
});

// Escondido nas boas-vindas e no Sobre (inclusive reaberto); aparece só no
// atendimento. Arrastado, fica onde foi solto ao trocar de etapa e ao
// voltar do Sobre, com o balão aberto junto e dentro da tela.
test("celular 390: sem Teczinho no Sobre; arrasto persiste entre etapas e ao voltar do Sobre", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://**/*", (route) => route.abort());
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.locator("#teczinho").waitFor({ state: "attached" });
  await expect(page.locator("#teczinho")).toBeHidden();
  await expect(page.locator("#presentationPanel")).toBeVisible({
    timeout: 15000,
  });
  await expect(page.locator("#teczinho")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
  await expect(page.locator("#teczinhoAvatar")).toBeVisible();
  await arrastarComMouse(page, "superior esquerda");
  const solto = await page.locator("#teczinho").boundingBox();
  await page.locator("#cliente").fill("Cliente sintético do arrasto");
  await page.locator("#flowNext").click();
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  const depoisDaEtapa = await page.locator("#teczinho").boundingBox();
  expect(Math.abs(depoisDaEtapa.x - solto.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(depoisDaEtapa.y - solto.y)).toBeLessThanOrEqual(1);
  const balao = await page.locator("#teczinhoFala").boundingBox();
  expect(balao.x).toBeGreaterThanOrEqual(0);
  expect(balao.y).toBeGreaterThanOrEqual(0);
  expect(balao.x + balao.width).toBeLessThanOrEqual(390.5);
  expect(balao.y + balao.height).toBeLessThanOrEqual(844.5);
  await page.locator("#btnSobreF5Tec").click();
  await expect(page.locator("#presentationPanel")).toBeVisible();
  await expect(page.locator("#teczinho")).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
  await expect(page.locator("#teczinhoAvatar")).toBeVisible();
  const depoisDoSobre = await page.locator("#teczinho").boundingBox();
  expect(Math.abs(depoisDoSobre.x - depoisDaEtapa.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(depoisDoSobre.y - depoisDaEtapa.y)).toBeLessThanOrEqual(1);
});
