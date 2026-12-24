"use strict";
/* global window, document, getComputedStyle, innerWidth, innerHeight, location */
const assert = require("node:assert/strict");
const { chromium } = require("@playwright/test");
const { fixture } = require("../tests/helpers/qaqc-fixture.cjs");

async function main() {
  const publicUrl = process.env.F5TEC_PUBLIC_URL;
  if (!publicUrl) throw new Error("F5TEC_PUBLIC_URL não foi informado.");
  const url = new URL(publicUrl);
  if (url.protocol !== "https:")
    throw new Error("QA público exige a URL HTTPS do GitHub Pages.");

  const atendimento = fixture("Em Diagnóstico");
  atendimento.numero = "2026-9841";
  atendimento.cliente.nome = "QA sintético — visitante retornante";
  atendimento.fotos = { checkin: [], checkout: [], indices: {} };
  const chaveHistorico = "f5tec_os_history_v1";
  const errosPagina = [];
  const urlsScripts = [];
  const temposAbertura = [];
  const browser = await chromium.launch({ headless: true });
  try {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
      hasTouch: true,
    });
    await context.addInitScript(
      ({ chave, os }) => {
        window.__f5qaAtendimentoPronto = false;
        window.__f5qaAtendimentoProntoAt = null;
        document.addEventListener(
          "f5tec:atendimento-pronto",
          () => {
            window.__f5qaAtendimentoPronto = true;
            window.__f5qaAtendimentoProntoAt = performance.now();
          },
          { once: true },
        );
        const existente = JSON.parse(localStorage.getItem(chave) || "[]");
        if (!existente.some((item) => item.numero === os.numero))
          localStorage.setItem(chave, JSON.stringify([...existente, os]));
      },
      { chave: chaveHistorico, os: atendimento },
    );
    const page = await context.newPage();
    page.on("pageerror", (error) => errosPagina.push(error.message));
    page.on("console", (message) => {
      if (
        message.type() === "error" &&
        /Falha ao iniciar o sistema|INICIALIZACAO_FALHOU|Falha ao importar/i.test(
          message.text(),
        )
      )
        errosPagina.push(message.text());
    });
    page.on("request", (request) => {
      const requestUrl = new URL(request.url());
      if (
        requestUrl.origin === url.origin &&
        /\.(?:m?js|css)$/.test(requestUrl.pathname)
      )
        urlsScripts.push(requestUrl);
    });

    const destino = new URL(publicUrl);
    destino.searchParams.set("qa-live", String(Date.now()));
    await page.goto(destino.href, { waitUntil: "domcontentloaded" });
    await esperarInicializacao(page);
    temposAbertura.push(await medirAbertura(page));
    const buildId = urlsScripts
      .find((asset) => asset.pathname.endsWith("app-entry.mjs"))
      ?.searchParams.get("build");
    assert.ok(buildId, "o app-entry local precisa identificar o build");
    await verificarVisitaRetornante(
      page,
      chaveHistorico,
      atendimento.numero,
      buildId,
    );
    await verificarClienteSemLoginNemEtapas(page);
    assert.equal(
      await page.locator("#buildSistema").textContent(),
      ` · build ${buildId}`,
      "rodapé mostra o build realmente publicado (SHA do build)",
    );
    const { VERSAO_SISTEMA } = await import("../config.mjs");
    assert.equal(
      (await page.locator("#versaoSistema").textContent()).trim(),
      VERSAO_SISTEMA,
    );

    await page.reload({ waitUntil: "domcontentloaded" });
    await esperarInicializacao(page);
    temposAbertura.push(await medirAbertura(page));
    await verificarVisitaRetornante(
      page,
      chaveHistorico,
      atendimento.numero,
      buildId,
    );
    await verificarClienteSemLoginNemEtapas(page);

    assert.equal(errosPagina.length, 0, errosPagina.join("\n"));
    assert.ok(
      urlsScripts.some((asset) => asset.pathname.endsWith("app-entry.mjs")),
    );
    assert.ok(
      urlsScripts.every((asset) => asset.searchParams.has("build")),
      "cada JS/CSS local precisa usar a impressão do build nas duas navegações",
    );
    assert.ok(
      new Set(urlsScripts.map((asset) => asset.searchParams.get("build")))
        .size === 1,
      "toda a página precisa carregar um único grafo de build",
    );

    const { TERMOS_CANONICOS } =
      await import("../modules/termos-canonicos.mjs");
    await verificarTermosAjudaETeczinho(page, TERMOS_CANONICOS);
    await verificarNovoAtendimentoEResponsivo(page);
    await verificarArrastoTeczinho(page);
    await page.reload({ waitUntil: "domcontentloaded" });
    await esperarInicializacao(page);
    await verificarVisitaRetornante(
      page,
      chaveHistorico,
      atendimento.numero,
      buildId,
    );
    await verificarLimitePersistido(page);
    await page.evaluate(() =>
      sessionStorage.setItem(
        "f5tec:teczinho:posicao:v1",
        JSON.stringify({ x: "inválido", y: 12 }),
      ),
    );
    await page.reload({ waitUntil: "domcontentloaded" });
    await esperarInicializacao(page);
    await verificarVisitaRetornante(
      page,
      chaveHistorico,
      atendimento.numero,
      buildId,
    );
    await verificarPosicaoInvalida(page);
    assert.equal(errosPagina.length, 0, errosPagina.join("\\n"));
    assert.equal(temposAbertura.length, 2);
    assert.ok(
      temposAbertura.every(
        (medida) =>
          Number.isFinite(medida.appReadyMs) &&
          Number.isFinite(medida.screenReadyMs) &&
          Number.isFinite(medida.domContentLoadedMs),
      ),
      "medidas de abertura completas nas duas navegações",
    );
    console.log(
      `::notice title=Opening time::first open ${temposAbertura[0].screenReadyMs}ms; warm reload ${temposAbertura[1].screenReadyMs}ms; app ready ${temposAbertura[0].appReadyMs}ms; DOMContentLoaded ${temposAbertura[0].domContentLoadedMs}ms`,
    );
    await context.close();
    console.log(
      `QA público aprovado: visitante retornante abriu e recarregou sem erro; atendimento ${atendimento.numero} preservado; build ${urlsScripts[0].searchParams.get("build")}; cliente sem login e sem barra de etapas, termos, ajuda e Teczinho conferidos.`,
    );
  } finally {
    await browser.close();
  }
}

async function medirAbertura(page) {
  return page.evaluate(() => {
    const navegacao = performance.getEntriesByType("navigation")[0];
    return {
      domContentLoadedMs: Math.round(navegacao.domContentLoadedEventEnd),
      appReadyMs: Math.round(window.__f5qaAtendimentoProntoAt),
      screenReadyMs: Math.round(performance.now()),
    };
  });
}

async function esperarInicializacao(page) {
  await page.waitForFunction(() => window.__f5qaAtendimentoPronto === true, {
    timeout: 60000,
  });
  // A abertura (boas-vindas → Sobre) não fecha sozinha: Esc dispensa, como
  // faria o visitante, antes de esperar o boot encerrado.
  const aberta = await page.evaluate(
    () => document.getElementById("bootScreen")?.open === true,
  );
  if (aberta) await page.keyboard.press("Escape");
  await page.waitForFunction(
    () => !document.getElementById("bootScreen")?.open,
    { timeout: 60000 },
  );
}

async function verificarVisitaRetornante(page, chave, numero, buildId) {
  assert.equal(await page.locator("#bootScreen").getAttribute("open"), null);
  assert.equal(await page.locator("#bootError").isVisible(), false);
  assert.equal(await page.locator(".app-startup-error").count(), 0);
  const dados = await page.evaluate(
    async ({ key, build }) => {
      const raw = localStorage.getItem(key);
      const armazenados =
        raw === null ? [] : JSON.parse(raw).map((item) => item.numero);
      const url = new URL(
        "./modules/aplicacao/historico-repositorio.mjs?v=26",
        location.href,
      );
      url.searchParams.set("build", build);
      const { getHistorico } = await import(url.href);
      return {
        armazenados,
        restaurados: getHistorico().map((item) => item.numero),
      };
    },
    { key: chave, build: buildId },
  );
  assert.ok(
    dados.armazenados.includes(numero),
    "o atendimento salvo foi preservado no armazenamento",
  );
  assert.ok(
    dados.restaurados.includes(numero),
    "o atendimento salvo foi restaurado pelo repositório da aplicação",
  );
}

// Cliente isolado: abre direto no check-in, sem senha e sem barra de etapas.
async function verificarClienteSemLoginNemEtapas(page) {
  const estado = await page.evaluate(() => {
    const visivel = (seletor) =>
      [...document.querySelectorAll(seletor)].some((el) =>
        el.checkVisibility({ visibilityProperty: true }),
      );
    return {
      checkin: visivel("#cliente"),
      senha: visivel("#dialogAcessoProtegido"),
      areaTecnicaAberta: document.getElementById("acessoTecnico").open,
      barraDeEtapas: [
        ".mode-switch",
        "#flowHeader .flow-meta",
        "#flowProgress",
      ].filter(visivel),
    };
  });
  assert.equal(estado.checkin, true, "cliente chega ao check-in sem login");
  assert.equal(estado.senha, false, "senha da assistência nasce fechada");
  assert.equal(estado.areaTecnicaAberta, false, "área técnica nasce recolhida");
  assert.deepEqual(estado.barraDeEtapas, [], "cliente sem barra de etapas");
}

async function verificarNovoAtendimentoEResponsivo(page) {
  const confirmarMarca = async (mascoteNoCanto = true) => {
    // A marca é conferida com o mascote em repouso, ancorado num canto da
    // tela (o balão abre para dentro a partir dele). A medição é feita com
    // a ajuda escondida e sincronizada pela própria ancoragem no canto.
    if (await page.locator("#teczinhoFala").isVisible()) {
      await page.locator("#teczinhoAvatar").click();
      assert.equal(
        await page.locator("#teczinhoFala").isVisible(),
        false,
        "um clique esconde a ajuda antes de conferir a marca",
      );
    }
    if (mascoteNoCanto) {
      await page.waitForFunction(() => {
        const mascot = document
          .getElementById("teczinho")
          .getBoundingClientRect();
        const noCanto =
          (mascot.left <= 16 && mascot.top <= 16) ||
          (mascot.left <= 16 && mascot.bottom >= innerHeight - 16) ||
          (mascot.right >= innerWidth - 16 && mascot.top <= 16) ||
          (mascot.right >= innerWidth - 16 &&
            mascot.bottom >= innerHeight - 16);
        return (
          mascot.left >= 0 &&
          mascot.right <= innerWidth &&
          mascot.top >= 0 &&
          mascot.bottom <= innerHeight &&
          noCanto
        );
      });
    }
    assert.equal(await page.locator(".tech-header").isVisible(), true);
    assert.equal(
      await page.locator(".tech-edition strong").textContent(),
      "F5 Tec",
    );
    assert.match(
      await page.locator(".tech-eyebrow").innerText(),
      /\/\/ ASSISTÊNCIA TÉCNICA · F5 Tec/,
    );
    assert.equal(
      await page.locator(".tech-brand-subtitle").textContent(),
      "Atualização Tecnológica",
    );
    assert.match(
      await page.locator(".tech-hero h1").innerText(),
      /Tecnologia em foco\.\s*Cuidado em cada etapa\./,
    );
    assert.match(
      await page.locator(".tech-hero-bottom").innerText(),
      /GESTÃO DE ORDENS DE SERVIÇO/,
    );
    assert.equal(await page.locator("#flowNewService").isVisible(), true);
    const layout = await page.evaluate(() => {
      const buttons = ["flowBack", "flowNewService", "flowNext"].map((id) =>
        document.getElementById(id).getBoundingClientRect(),
      );
      const mascot = document
        .getElementById("teczinho")
        .getBoundingClientRect();
      const title = document
        .getElementById("flowTitle")
        .getBoundingClientRect();
      const policy = document
        .getElementById("linkPoliticaPrivacidade")
        .getBoundingClientRect();
      const year = document
        .querySelector(".site-footer-ano")
        .getBoundingClientRect();
      const access = document
        .getElementById("acessoTecnico")
        .getBoundingClientRect();
      const version = document
        .querySelector(".site-footer-versao")
        .getBoundingClientRect();
      return {
        heights: buttons.map((box) => box.height),
        buttonsInOrder:
          buttons[0].right <= buttons[1].left &&
          buttons[1].right <= buttons[2].left,
        mascotInViewport:
          mascot.left >= 0 &&
          mascot.top >= 0 &&
          mascot.right <= innerWidth &&
          mascot.bottom <= innerHeight,
        mascotAtCorner:
          (mascot.left <= 16 && mascot.top <= 16) ||
          (mascot.left <= 16 && mascot.bottom >= innerHeight - 16) ||
          (mascot.right >= innerWidth - 16 && mascot.top <= 16) ||
          (mascot.right >= innerWidth - 16 &&
            mascot.bottom >= innerHeight - 16),
        footerStacked:
          policy.top < year.top &&
          year.top < access.top &&
          access.top < version.top,
        footerTechnicalClosed: !document.getElementById("acessoTecnico").open,
        noHorizontalScroll: document.documentElement.scrollWidth <= innerWidth,
      };
    });
    assert.equal(layout.heights[0], layout.heights[1]);
    assert.equal(layout.heights[1], layout.heights[2]);
    assert.equal(layout.buttonsInOrder, true);
    assert.equal(layout.mascotInViewport, true);
    if (mascoteNoTitulo) assert.equal(layout.mascotAtTitle, true);
    assert.equal(layout.footerStacked, true);
    assert.equal(layout.footerTechnicalClosed, true);
    assert.equal(layout.noHorizontalScroll, true);
  };

  await confirmarMarca();
  // confirmarMarca conferiu a marca com a ajuda escondida; para a geometria
  // do balão aberto, reabrimos explicitamente (o clique seguinte esconde).
  await page.locator("#teczinhoAvatar").click();
  assert.equal(await page.locator("#teczinhoFala").isVisible(), true);
  assert.equal(
    await page.locator("#teczinhoAvatar").getAttribute("aria-expanded"),
    "true",
  );
  // Novo contrato: avatar ancorado no canto, balão abrindo para dentro e
  // inteiro na tela; um clique no avatar o esconde (nada fica coberto de
  // forma permanente).
  const ajudaDentroDaTela = await page
    .locator("#teczinhoFala")
    .evaluate((el) => {
      const box = el.getBoundingClientRect();
      const avatar = document
        .getElementById("teczinhoAvatar")
        .getBoundingClientRect();
      const avatarNoCanto =
        (avatar.left <= 16 && avatar.top <= 16) ||
        (avatar.left <= 16 && avatar.bottom >= innerHeight - 16) ||
        (avatar.right >= innerWidth - 16 && avatar.top <= 16) ||
        (avatar.right >= innerWidth - 16 && avatar.bottom >= innerHeight - 16);
      return {
        within:
          box.left >= 0 &&
          box.top >= 0 &&
          box.right <= innerWidth &&
          box.bottom <= innerHeight,
        avatarNoCanto,
      };
    });
  assert.equal(ajudaDentroDaTela.within, true);
  assert.equal(ajudaDentroDaTela.avatarNoCanto, true);
  await page.locator("#teczinhoAvatar").click();
  assert.equal(await page.locator("#teczinhoFala").isVisible(), false);
  assert.equal(
    await page.locator("#teczinhoAvatar").getAttribute("aria-expanded"),
    "false",
  );
  await page.locator("#cliente").fill("QA sintético — cancelamento");
  await page.locator("#flowNewService").click();
  assert.equal(await page.locator("#dialogoBotoes").isVisible(), true);
  await page
    .locator("#dialogoBotoes button")
    .filter({ hasText: "Cancelar" })
    .click();
  assert.equal(
    await page.locator("#cliente").inputValue(),
    "QA sintético — cancelamento",
  );
  await page.locator("#flowNewService").click();
  await page
    .locator("#dialogoBotoes button")
    .filter({ hasText: "Sim, reiniciar" })
    .click();
  await page.waitForFunction(
    () => document.getElementById("cliente")?.value === "",
    { timeout: 10000 },
  );
  await page.waitForFunction(() =>
    /Pergunta 1/.test(document.getElementById("flowCount")?.textContent || ""),
  );
  assert.equal(await page.locator("#cliente").inputValue(), "");
  assert.match(await page.locator("#flowCount").textContent(), /Pergunta 1/);

  await page.setViewportSize({ width: 1280, height: 900 });
  // confirmarMarca esconde o balão se a reinicialização o reabriu e espera
  // a âncora no canto na nova largura antes de medir.
  await confirmarMarca();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  assert.equal(
    await page
      .locator(".tech-header")
      .evaluate((el) => el.getBoundingClientRect().top),
    0,
    "a marca permanece visível enquanto o cliente percorre o formulário",
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() => {
    const mascot = document.getElementById("teczinho").getBoundingClientRect();
    return (
      mascot.left >= 0 &&
      mascot.right <= innerWidth &&
      mascot.bottom <= innerHeight
    );
  });
  await confirmarMarca();
}

// Arrasto de verdade: mouse real nos cantos pares e toque real (CDP) nos
// ímpares. Eventos sintéticos não reproduzem o arrasto nativo do navegador.
async function verificarArrastoTeczinho(page) {
  const viewport = page.viewportSize();
  const cdp = await page.context().newCDPSession(page);
  for (const [indice, canto] of [
    "superior esquerda",
    "superior direita",
    "inferior direita",
    "inferior esquerda",
  ].entries()) {
    const antes = await page.locator("#teczinho").boundingBox();
    const avatar = await page.locator("#teczinhoAvatar").boundingBox();
    const margem = 4;
    const alvo = {
      x: canto.endsWith("direita")
        ? Math.max(margem, viewport.width - antes.width - margem)
        : margem,
      y: canto.startsWith("inferior")
        ? Math.max(margem, viewport.height - antes.height - margem)
        : margem,
    };
    const inicio = {
      x: avatar.x + avatar.width / 2,
      y: avatar.y + avatar.height / 2,
    };
    const destino = {
      x: inicio.x + (alvo.x - antes.x),
      y: inicio.y + (alvo.y - antes.y),
    };
    if (indice % 2 === 0) {
      await page.mouse.move(inicio.x, inicio.y);
      await page.mouse.down();
      await page.mouse.move(destino.x, destino.y, { steps: 8 });
      await page.mouse.up();
    } else {
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: inicio.x, y: inicio.y, id: 1 }],
      });
      for (let passo = 1; passo <= 8; passo++)
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [
            {
              x: inicio.x + ((destino.x - inicio.x) * passo) / 8,
              y: inicio.y + ((destino.y - inicio.y) * passo) / 8,
              id: 1,
            },
          ],
        });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    }
    const depois = await page.locator("#teczinho").boundingBox();
    assert.ok(depois.x >= 0 && depois.y >= 0, `${canto} sem corte`);
    assert.ok(
      depois.x + depois.width <= viewport.width &&
        depois.y + depois.height <= viewport.height,
      `${canto} permanece dentro da área visível`,
    );
    assert.ok(
      Math.abs(depois.x - alvo.x) <= 1 && Math.abs(depois.y - alvo.y) <= 1,
      `${canto} alcançado pelo ${indice % 2 === 0 ? "mouse" : "toque"} real`,
    );
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    assert.equal(await page.locator("#teczinhoFala").isVisible(), false);
  }
}

async function verificarLimitePersistido(page) {
  const box = await page.locator("#teczinho").boundingBox();
  const viewport = page.viewportSize();
  assert.ok(
    box.x >= 0 &&
      box.y >= 0 &&
      box.x + box.width <= viewport.width &&
      box.y + box.height <= viewport.height,
    "a posição de sessão continua totalmente visível após recarregar",
  );
  const salvo = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem("f5tec:teczinho:posicao:v1")),
  );
  assert.ok(salvo, "posição do Teczinho mantida na sessão");
}

async function verificarPosicaoInvalida(page) {
  const box = await page.locator("#teczinhoAvatar").boundingBox();
  const viewport = page.viewportSize();
  assert.ok(
    box.x >= 0 &&
      box.y >= 0 &&
      box.x + box.width <= viewport.width &&
      box.y + box.height <= viewport.height,
    "a posição inválida é descartada sem cortar o Teczinho",
  );
  assert.ok(
    box.x + box.width >= viewport.width - 16 &&
      box.y + box.height >= viewport.height - 16,
    "a posição inválida volta ao canto inferior direito",
  );
  assert.equal(
    await page.locator("#teczinhoFala").textContent(),
    "Qual é teu nome completo? Do jeitinho que tá no documento, pra garantia sair certinha.",
  );
  assert.equal(
    await page.locator("#teczinhoAvatar").getAttribute("aria-expanded"),
    "true",
  );
  const salvo = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem("f5tec:teczinho:posicao:v1")),
  );
  assert.ok(
    Number.isFinite(salvo?.x) && Number.isFinite(salvo?.y),
    "a posição inválida é substituída pela âncora válida da sessão",
  );
  assert.ok(Math.abs(salvo.x - box.x) <= 1);
  assert.ok(Math.abs(salvo.y - box.y) <= 1);
}

async function verificarTermosAjudaETeczinho(page, textoTermosCanonicos) {
  assert.equal(await page.locator("#formOS").isVisible(), true);
  assert.equal(
    await page.locator("#acessoTecnico").evaluate((area) => area.open),
    false,
    "a área técnica não abre nem exige login para o cliente",
  );
  assert.equal(
    await page.locator(".technical-menu-tabs").isVisible(),
    false,
    "as abas de etapas técnicas não aparecem ao cliente",
  );
  const progresso = await page.locator("#flowProgress").evaluate((el) => ({
    valor: Number(el.value),
    maximo: Number(el.max),
  }));
  assert.ok(
    progresso.valor > 0 && progresso.maximo > 0,
    "a barra de progresso não pode nascer vazia",
  );

  const canonicos = textoTermosCanonicos
    .trimEnd()
    .split("\n")
    .filter((linha) => linha.trim() && !/^-{3,}$/.test(linha.trim()))
    .map((linha) => linha.replace(/^• /, "").replace(/\*\*/g, ""));
  const termos = await page.evaluate((canonicos) => {
    const caixa = document.querySelector("#blocoTermos .terms-box");
    const renderizados = [...caixa.children].flatMap((el) =>
      el.tagName === "UL"
        ? [...el.children].map((item) => item.textContent)
        : el.tagName === "P"
          ? [el.textContent]
          : [],
    );
    return {
      dentroDoCheckin:
        caixa.closest("#blocoTermos")?.closest("#painelCliente") ===
        document.querySelector("#painelCliente"),
      correspondem: JSON.stringify(renderizados) === JSON.stringify(canonicos),
      linhas: renderizados.length,
      camposRestritosVisiveis: [
        ...document.querySelectorAll(
          "#painelCliente input, #painelCliente select, #painelCliente textarea",
        ),
      ].some((campo) => {
        if (
          campo.hidden ||
          campo.disabled ||
          campo.closest("[hidden], [inert], .hidden, dialog:not([open])")
        )
          return false;
        const estilo = getComputedStyle(campo);
        if (estilo.display === "none" || estilo.visibility === "hidden")
          return false;
        const rotulo = [...(campo.labels || [])]
          .map((label) => label.textContent)
          .join(" ");
        return /e-?mail|imei/i.test(
          `${campo.id} ${campo.name} ${campo.placeholder} ${rotulo}`,
        );
      }),
    };
  }, canonicos);
  assert.equal(termos.dentroDoCheckin, true);
  assert.equal(
    termos.correspondem,
    true,
    `termos do check-in diferem do texto canônico (${termos.linhas} blocos)`,
  );
  assert.equal(
    termos.camposRestritosVisiveis,
    false,
    "check-in não expõe campo de e-mail nem IMEI",
  );

  const ajuda = await page.evaluate(() => {
    const botao = document.getElementById("flowTechHelpButton");
    const painel = document.getElementById("flowHelp");
    return {
      disponivel: Boolean(botao && !botao.hidden),
      painelOculto: !painel || painel.hidden,
      detalhesAbertos: [
        ...document.querySelectorAll("details[data-help-details]"),
      ].filter((detalhe) => detalhe.open).length,
    };
  });
  assert.equal(ajuda.painelOculto, true, "ajuda não aparece antes do clique");
  assert.equal(
    await page.locator("#teczinhoFala").isVisible(),
    true,
    "balão do Teczinho começa aberto por etapa",
  );
  assert.equal(
    ajuda.detalhesAbertos,
    0,
    "explicações de ajuda iniciam recolhidas",
  );
  if (ajuda.disponivel) {
    await page.locator("#flowTechHelpButton").click();
    assert.equal(await page.locator("#teczinhoFala").isVisible(), false);
    await page.locator("#flowTechHelpButton").click();
    assert.equal(await page.locator("#teczinhoFala").isVisible(), true);
  }

  await page.locator("#teczinho").waitFor({ state: "visible" });
  const cobertura = await page.evaluate(() => {
    const widget = document.getElementById("teczinho");
    const r = widget.getBoundingClientRect();
    const estilo = getComputedStyle(widget);
    const sobreposicoes = [
      ...document.querySelectorAll("input,select,textarea,button"),
    ]
      .filter((el) => !widget.contains(el))
      .filter(
        (el) =>
          !el.closest(
            "[hidden], [inert], details:not([open]), dialog:not([open])",
          ),
      )
      .filter((el) => {
        const css = getComputedStyle(el);
        const b = el.getBoundingClientRect();
        return (
          css.display !== "none" &&
          css.visibility !== "hidden" &&
          b.width &&
          b.height &&
          b.right > 0 &&
          b.left < innerWidth &&
          b.bottom > 0 &&
          b.top < innerHeight &&
          !(
            b.right <= r.left ||
            r.right <= b.left ||
            b.bottom <= r.top ||
            r.bottom <= b.top
          )
        );
      })
      .map((el) => el.id || el.tagName.toLowerCase());
    return {
      position: estilo.position,
      falaVisivel:
        getComputedStyle(document.getElementById("teczinhoFala")).display !==
        "none",
      sobreposicoes,
    };
  });
  assert.equal(cobertura.position, "fixed", "Teczinho deve permanecer fixo");
  assert.equal(cobertura.falaVisivel, true, "balão começa aberto por etapa");
  assert.equal(
    await page.locator("#teczinhoAvatar").getAttribute("aria-expanded"),
    "true",
  );
  await page.locator("#teczinhoAvatar").click();
  assert.equal(
    await page.locator("#teczinhoFala").isVisible(),
    false,
    "um clique esconde a ajuda",
  );
  assert.equal(
    await page.locator("#teczinhoAvatar").getAttribute("aria-expanded"),
    "false",
  );
  await page.locator("#teczinhoAvatar").click();
  assert.equal(
    await page.locator("#teczinhoFala").isVisible(),
    true,
    "outro clique reabre a ajuda",
  );
  assert.notEqual(
    (await page.locator("#teczinhoFala").textContent()).trim(),
    "",
    "o balão reabre com o texto da ajuda",
  );
  assert.equal(
    await page.locator("#teczinhoAvatar").getAttribute("aria-expanded"),
    "true",
  );
  assert.deepEqual(
    cobertura.sobreposicoes,
    [],
    "Teczinho não cobre campos nem botões",
  );
}

main().catch((error) => {
  const detalle = error?.stack || String(error);
  console.error(detalle);
  if (process.env.GITHUB_ACTIONS) {
    const anotacion = detalle
      .replaceAll("%", "%25")
      .replaceAll("\r", "%0D")
      .replaceAll("\n", "%0A")
      .replaceAll(":", "%3A")
      .replaceAll(",", "%2C");
    console.log(`::error title=QA público detalhado::${anotacion}`);
  }
  process.exitCode = 1;
});
