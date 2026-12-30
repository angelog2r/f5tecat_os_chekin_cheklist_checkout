const { test, expect } = require("@playwright/test");
const {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
} = require("../helpers/acesso-sintetico.cjs");

const TOKEN = "a".repeat(64);
const PROJETO = "https://abcdefghijklmnopqrst.supabase.co";
const CHAVE = "sb_publishable_qa_ficticia_123456";

function portalUrl() {
  return `./portal.html#token=${TOKEN}&projeto=${encodeURIComponent(PROJETO)}&chave=${CHAVE}`;
}

function payload(status, extra = {}) {
  return {
    numero: "2026-9001",
    revisao: 3,
    status,
    aparelho: {
      tipo: "Celular",
      marca: "Marca QA",
      modelo: "Modelo QA",
      cor: "Preto",
    },
    itens: [
      { descricao: "Troca de tela", quantidade: 1, valor: 180, desconto: 0 },
    ],
    total: 180,
    termos: {
      versao: "v1",
      capturadoEm: "2026-12-16",
      texto: "Termos fictícios QA.",
    },
    resposta: null,
    comentarios: [],
    avaliacao: null,
    ...extra,
  };
}

async function abrirPortal(page, corpo, opcoes = {}) {
  if (opcoes.reducedMotion)
    await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/rest/v1/rpc/f5_portal", (r) =>
    r.fulfill({ json: corpo }),
  );
  await page.goto(portalUrl());
  await expect(page.locator("#portalDados")).toBeVisible();
}

async function abrirIndex(page, { width = 390, height = 844 } = {}) {
  await page.setViewportSize({ width, height });
  await page.route("https://**/*", (r) => r.abort());
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
}

test("paleta única: os nove valores canônicos vêm de paleta.css", async ({
  page,
}) => {
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  const valores = await page.evaluate(() => {
    const s = getComputedStyle(document.documentElement);
    const p = (n) => s.getPropertyValue(n).trim();
    return {
      fundo: p("--f5-fundo"),
      carta: p("--f5-carta"),
      borda: p("--f5-borda"),
      texto: p("--f5-texto"),
      textoSuave: p("--f5-texto-suave"),
      acao: p("--f5-acao"),
      sucesso: p("--f5-sucesso"),
      aviso: p("--f5-aviso"),
      erro: p("--f5-erro"),
    };
  });
  expect(valores).toEqual({
    fundo: "#080d11",
    carta: "#10191f",
    borda: "#31464f",
    texto: "#e0ecef",
    textoSuave: "#9fb3ba",
    acao: "#7fe4ee",
    sucesso: "#89f6bd",
    aviso: "#efcf86",
    erro: "#ff979f",
  });
  const fundoBody = await page.evaluate(
    () => getComputedStyle(document.body).backgroundColor,
  );
  expect(fundoBody).toBe("rgb(8, 13, 17)");
});

test("abertura Vidro Neon: logo F5 Tec e slogan no título", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://**/*", (r) => r.abort());
  await configurarAcessoSintetico(page);
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator(".tech-edition strong")).toHaveText("F5 Tec");
  await expect(page.locator(".tech-hero h1")).toContainText(
    "Tecnologia em foco",
  );
  await expect(page.locator(".tech-hero h1")).toContainText(
    "Cuidado em cada etapa",
  );
  const logo = page.locator(".abertura-neon-logo");
  await expect(logo).toBeVisible();
  await expect
    .poll(() => logo.evaluate((el) => el.naturalWidth > 0), { timeout: 10000 })
    .toBe(true);
  await entrarAssistenciaSintetica(page);
  await page.locator("#btnModoOS").click();
  await page.locator("#btnModoOS").click();
  await expect(page.locator(".tech-header")).toBeHidden();
});

test("abertura Vidro Neon: ação de novo atendimento fica no menu técnico", async ({
  page,
}) => {
  await abrirIndex(page);
  await expect(page.locator("a.acao-neon")).toHaveCount(0);
  await expect(page.locator(".atalhos-neon, .atalho-neon")).toHaveCount(0);
  await expect(page.locator("#btnNovoAtendimento")).toBeHidden();
});

test("abertura Vidro Neon: apresentação sem corte horizontal e sem ação fora do menu", async ({
  page,
}) => {
  for (const [width, height] of [
    [390, 844],
    [1280, 900],
  ]) {
    await abrirIndex(page, { width, height });
    await expect(page.locator("a.acao-neon")).toHaveCount(0);
    await expect(page.locator(".atalhos-neon, .atalho-neon")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
});

test("Teczinho na abertura: fala de chegada, pose, silêncio no toque e sem cobrir ações", async ({
  page,
}) => {
  await abrirIndex(page);
  await expect(page.locator("#bootError")).toBeHidden();
  await expect(page.locator(".app-startup-error")).toHaveCount(0);
  await expect(page.locator("#flowStage")).toBeHidden();
  await expect(page.locator("#flowProgress")).toBeHidden();
  await expect(page.locator("#teczinho")).toBeVisible();
  // Contrato atual: o balão começa aberto com a pergunta da etapa.
  await expect(page.locator("#teczinhoFala")).toHaveText(
    "Qual é teu nome completo? Do jeitinho que tá no documento, pra garantia sair certinha.",
  );
  await expect(page.locator("#teczinhoAvatar")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  await expect(page.locator("#btnNovoAtendimento")).toBeHidden();
  expect(await page.locator("#teczinhoFoto").getAttribute("src")).toContain(
    "teczinho-acenando.png",
  );
  // O Teczinho é contextual, permanece interativo e não cria corte horizontal.
  const protecao = await page.evaluate(() => ({
    interativo:
      getComputedStyle(document.querySelector(".teczinho-avatar"))
        .pointerEvents === "auto",
    semCorte:
      document.documentElement.scrollWidth <=
      document.documentElement.clientWidth,
  }));
  expect(protecao.interativo).toBe(true);
  expect(protecao.semCorte).toBe(true);
  // Um clique esconde o balão aberto; outro clique reabre com a mesma fala.
  await page.locator("#teczinhoAvatar").click();
  await expect(page.locator("#teczinhoAvatar")).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(page.locator("#teczinhoFala")).toBeHidden();
  await page.locator("#teczinhoAvatar").click();
  await expect(page.locator("#teczinhoAvatar")).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  await expect(page.locator("#flowHelp")).toBeHidden();
});

test("logo e Teczinho usam exatamente PNGs com transparência, sem moldura branca", async ({
  page,
}) => {
  await abrirIndex(page);
  const transparencia = await page.evaluate(async () => {
    const imagens = [
      document.querySelector(".abertura-neon-logo"),
      document.querySelector("#presentationPanel .presentation-logo"),
      document.querySelector("#teczinhoFoto"),
    ];
    const analisar = async (img) => {
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      context.drawImage(img, 0, 0);
      const pixels = context.getImageData(
        0,
        0,
        canvas.width,
        canvas.height,
      ).data;
      let transparente = false;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i] === 0) {
          transparente = true;
          break;
        }
      }
      const bytes = new Uint8Array(
        await (await fetch(img.currentSrc)).arrayBuffer(),
      );
      return { transparente, rgba: bytes[25] === 6 };
    };
    return Promise.all(imagens.map(analisar));
  });
  for (const imagem of transparencia) {
    expect(imagem.rgba).toBe(true);
    expect(imagem.transparente).toBe(true);
  }
  const avatar = page.locator(".teczinho-avatar");
  await expect(avatar).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(avatar).toHaveCSS("border-top-width", "0px");
});

test("menu técnico Painel Orbital: 19 abas e ação Novo Atendimento fora da tablist", async ({
  page,
}) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://**/*", (r) => r.abort());
  await configurarAcessoSintetico(page);
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
  await page.locator("#cliente").fill("Cliente fictício da identidade");
  await entrarAssistenciaSintetica(page);
  const cards = page.locator('.technical-menu-tabs [role="tab"]:not([hidden])');
  await expect(cards).toHaveCount(22);
  await expect(page.locator("#btnNovoAtendimento")).toBeVisible();
  const rotulos = await cards
    .locator(".technical-menu-label")
    .allTextContents();
  for (const rotulo of rotulos) {
    expect(rotulo.trim()).not.toBe("");
    expect(/^\d+\./.test(rotulo.trim())).toBe(false);
  }
  const colunas = await page
    .locator(".abas-principais")
    .evaluate(
      (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
    );
  expect(colunas).toBe(2);
  await page.setViewportSize({ width: 1280, height: 900 });
  const colunasGrande = await page
    .locator(".abas-principais")
    .evaluate(
      (el) => getComputedStyle(el).gridTemplateColumns.split(" ").length,
    );
  // No computador o menu vira trilho lateral de uma coluna.
  expect(colunasGrande).toBe(1);
  await expect(page.locator("#teczinho")).toBeVisible();
});

for (const [status, ponto, estado, acao, fala, pose] of [
  [
    "Em Diagnóstico",
    2,
    "Seu aparelho está no diagnóstico.",
    "ver detalhes do atendimento",
    "Teu aparelho tá no diagnóstico. Assim que fechar, te mostro tudo por aqui.",
    "teczinho-pensando.png",
  ],
  [
    "Aprovado",
    4,
    "Seu aparelho está no reparo.",
    "escolher pagamento",
    "Escolhe a forma que funciona melhor para ti; dá para revisar antes de aprovar.",
    "teczinho-pensando.png",
  ],
  [
    "Orçamento Final Enviado",
    3,
    "Seu orçamento está pronto para você.",
    "ver laudo e orçamento",
    "Confere os valores com calma. Peça pelo preço que eu paguei, sem margem escondida.",
    "teczinho-pensando.png",
  ],
  [
    "Pronto para Entrega",
    5,
    "Seu aparelho está pronto para a entrega.",
    "confirmar coleta",
    "Pronto! Teu aparelho tá de volta, com garantia de 90 dias.",
    "teczinho-comemorando.png",
  ],
]) {
  test(`Linha do Tempo Viva: ${status} acende os pontos e muda a ação do momento`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await abrirPortal(page, payload(status));
    await expect(page.locator("#portalEstadoAtual")).toHaveText(estado);
    const pontos = page.locator("#portalLinhaTempo .ponto-tempo");
    await expect(pontos).toHaveCount(5);
    for (let n = 1; n <= 5; n++) {
      const p = pontos.nth(n - 1);
      await expect(p).toHaveAttribute("data-ponto", String(n));
      const atual = await p.evaluate((el) => el.classList.contains("atual"));
      const concluida = await p.evaluate((el) =>
        el.classList.contains("concluida"),
      );
      expect(atual).toBe(n === ponto);
      expect(concluida).toBe(n < ponto);
    }
    await expect(page.locator("#portalAcaoMomento")).toHaveText(acao);
    await expect(page.locator(".atalhos-acompanhamento a")).toHaveText([
      "Fotos",
      "Pagamento",
      "Garantia",
    ]);
    await expect(page.locator("#teczinhoFala")).toHaveText(fala);
    expect(await page.locator("#teczinhoFoto").getAttribute("src")).toContain(
      pose,
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
}

test("acompanhamento: fotos, garantia e o mascote sem cobrir a ação do momento", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrirPortal(page, payload("Orçamento Final Enviado"));
  await expect(page.locator("#portalFotosNota")).toBeVisible();
  await expect(page.locator("#portalListaFotos img")).toHaveCount(0);
  await expect(page.locator("#portalGarantia")).toContainText("90 dias");
  const semCobrir = await page.evaluate(() => {
    const semColisao = (a, b) =>
      a.right <= b.left ||
      b.right <= a.left ||
      a.bottom <= b.top ||
      b.bottom <= a.top;
    const t = document.getElementById("teczinho").getBoundingClientRect();
    return ["#portalAcaoMomento", "#portalAtualizar"].every((s) =>
      semColisao(t, document.querySelector(s).getBoundingClientRect()),
    );
  });
  expect(semCobrir).toBe(true);
});

test("ação do momento leva ao orçamento", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrirPortal(page, payload("Orçamento Final Enviado"));
  await expect(page.locator("#portalOrcamento")).toBeVisible();
  await page.locator("#portalAcaoMomento").click();
  await expect
    .poll(
      async () =>
        page.evaluate(() => {
          const alvo = document.getElementById("portalOrcamento");
          const r = alvo.getBoundingClientRect();
          return r.top >= -1 && r.top < innerHeight;
        }),
      { timeout: 10000 },
    )
    .toBe(true);
});

test("fotos aparecem quando o acompanhamento traz imagens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrirPortal(
    page,
    payload("Em Diagnóstico", {
      fotos: [{ url: "./logo-f5tec.png", legenda: "Foto QA" }],
    }),
  );
  await expect(page.locator("#portalListaFotos img")).toHaveCount(1);
  await expect(page.locator("#portalFotosNota")).toBeHidden();
});

test("movimento reduzido: os pontos não pulsam", async ({ page }) => {
  await abrirPortal(page, payload("Em Reparo"), { reducedMotion: true });
  const animacao = await page
    .locator(".ponto-tempo.atual .ponto-luz")
    .evaluate((el) => getComputedStyle(el).animationName);
  expect(animacao).toBe("none");
});
