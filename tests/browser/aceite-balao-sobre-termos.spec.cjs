const { test, expect } = require("@playwright/test");

// Aceite das correções urgentes: fluxo de abertura, Sobre permanente,
// Termos dedicados, build no rodapé e balão-quadrinho junto ao Teczinho.

test("celular: boas-vindas, Sobre, atendimento, Sobre reabre e Termos", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://**/*", (r) => r.abort());
  await page.clock.install();
  await page.goto("./");
  await page.waitForFunction(() => window.__f5guia);
  // Boas-vindas primeiro, Sobre só depois.
  await expect(page.locator("#bootLoadingPanel")).toBeVisible();
  await expect(page.locator("#presentationPanel")).toBeHidden();
  // Boas-vindas sem Teczinho.
  await expect(page.locator("#teczinho")).toBeHidden();
  await page.clock.runFor(5000);
  await expect(page.locator("#presentationPanel")).toBeVisible();
  // Sobre também sem Teczinho.
  await expect(page.locator("#teczinho")).toBeHidden();
  await page.screenshot({ path: "evidencias-aceite/celular-sobre.png" });
  // Sobre sem botões: fecha pelo tempo da apresentação (ou Esc).
  await page.keyboard.press("Escape");
  await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
  await expect(page.locator("#cliente")).toBeVisible();
  // A partir do atendimento, o Teczinho aparece.
  await expect(page.locator("#teczinhoAvatar")).toBeVisible();
  await page.screenshot({ path: "evidencias-aceite/celular-atendimento.png" });
  // Rodapé: versão e build sempre presentes.
  await expect(page.locator("#versaoSistema")).not.toHaveText("—");
  await expect(page.locator("#buildSistema")).toContainText("build");
  // Sobre reabre várias vezes na mesma carga, sem recarregar.
  for (let i = 0; i < 3; i++) {
    await page.locator("#btnSobreF5Tec").click();
    await expect(page.locator("#presentationPanel")).toBeVisible();
    await expect(page.locator("#presentationTitle")).toBeVisible();
    // Sobre reaberto continua sem Teczinho.
    await expect(page.locator("#teczinho")).toBeHidden();
    await page.keyboard.press("Escape");
    await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
    await expect(page.locator("#cliente")).toBeVisible();
  }
  // Termos canônicos integrais ficam na etapa de aceite (sem botão no rodapé).
  await expect(page.locator("#btnTermosF5Tec")).toHaveCount(0);
  const caixa = page.locator("#blocoTermos .terms-box");
  await expect(caixa).toContainText("2 CONDIÇÕES GERAIS DE SERVIÇO");
  await expect(caixa).toContainText("3 TERMO DE GARANTIA");
  await expect(caixa).toContainText(
    "4 DECLARAÇÃO DE RECEBIMENTO E ACEITE LEGAL",
  );
  await expect(caixa).toContainText("2.1 Pré-Orçamento e Avaliação Técnica");
  expect((await caixa.textContent()).length).toBeGreaterThan(2000);
  // Termos integrais direto na etapa de aceite, sem botão nem diálogo:
  // caixa rolável aberta no começo (§1), com a caixa de aceite logo abaixo.
  await expect(page.locator("#btnLerTermosDialogo")).toHaveCount(0);
  await expect(page.locator("#dialogoTermos")).toHaveCount(0);
  await page.evaluate(() =>
    window.__f5guia.revelar(document.getElementById("aceiteTermos")),
  );
  await expect(caixa).toBeVisible();
  await expect(caixa).toContainText(
    "1 Pedimos que leia com atenção nossas políticas de atendimento:",
  );
  expect(await caixa.evaluate((el) => el.scrollTop)).toBe(0);
  // Uma rolagem só: a caixa não rola por dentro; quem rola é a página.
  expect(await caixa.evaluate((el) => getComputedStyle(el).overflowY)).toBe(
    "visible",
  );
  await expect(page.locator("#aceiteTermos")).toBeVisible();
  // Volta à primeira etapa antes da recarga: a posição da etapa persiste na
  // sessão, e a recarga abaixo espera o campo de nome visível ao abrir.
  await page.evaluate(() =>
    window.__f5guia.revelar(document.getElementById("cliente")),
  );
  // Recarga com OS salva repete o fluxo (não pula por histórico/autosave).
  await page.evaluate(() => {
    localStorage.setItem(
      "f5tec_os_history_v1",
      JSON.stringify([{ numero: "2026-0001" }]),
    );
  });
  await page.reload();
  await page.waitForFunction(() => window.__f5guia);
  await expect(page.locator("#bootScreen")).toHaveAttribute("open", "");
  await expect(page.locator("#bootLoadingPanel")).toBeVisible();
  await page.clock.runFor(5000);
  await expect(page.locator("#presentationPanel")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
  await expect(page.locator("#cliente")).toBeVisible();
});

async function abrirCliente(page, viewport) {
  await page.setViewportSize(viewport);
  await page.route("https://**/*", (route) => route.abort());
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#teczinhoAvatar")).toBeVisible();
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

test("computador: arrastar aos quatro cantos move o balão junto, dentro da tela", async ({
  page,
}) => {
  await abrirCliente(page, { width: 1280, height: 900 });
  const avatar = page.locator("#teczinhoAvatar");
  const root = page.locator("#teczinho");
  // Na posição inicial, o avatar está ancorado no canto inferior direito
  // e o balão (aberto por padrão) abre para dentro, inteiro na tela.
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  expect(
    await page.evaluate(() => {
      const a = document.getElementById("teczinhoFala").getBoundingClientRect();
      const avatar = document
        .getElementById("teczinhoAvatar")
        .getBoundingClientRect();
      return (
        a.left >= 0 &&
        a.top >= 0 &&
        a.right <= innerWidth &&
        a.bottom <= innerHeight &&
        avatar.right >= innerWidth - 6 &&
        avatar.bottom >= innerHeight - 6 &&
        a.bottom <= avatar.top + 1
      );
    }),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page.locator("#teczinhoFala")).toBeHidden();
  for (const nome of [
    "superior esquerda",
    "superior direita",
    "inferior direita",
    "inferior esquerda",
  ]) {
    const inicio = await avatar.boundingBox();
    const antes = await root.boundingBox();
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
    // Widget inteiro (avatar + balão) dentro da viewport.
    const depois = await root.boundingBox();
    const vp = page.viewportSize();
    expect(depois.x).toBeGreaterThanOrEqual(0);
    expect(depois.y).toBeGreaterThanOrEqual(0);
    expect(depois.x + depois.width).toBeLessThanOrEqual(vp.width + 0.5);
    expect(depois.y + depois.height).toBeLessThanOrEqual(vp.height + 0.5);
    // Abre o balão: rabinho presente, lado definido, balão dentro da tela.
    await avatar.click();
    const fala = page.locator("#teczinhoFala");
    await expect(fala).toBeVisible();
    const balao = await fala.boundingBox();
    expect(balao.x).toBeGreaterThanOrEqual(0);
    expect(balao.y).toBeGreaterThanOrEqual(0);
    expect(balao.x + balao.width).toBeLessThanOrEqual(vp.width + 0.5);
    expect(balao.y + balao.height).toBeLessThanOrEqual(vp.height + 0.5);
    const estilo = await fala.evaluate((el) => ({
      balao: el.closest("#teczinho").dataset.balao,
      rabinho: getComputedStyle(el, "::before").position,
      fundo: getComputedStyle(el).backgroundColor,
      texto: getComputedStyle(el).color,
    }));
    expect(["esquerda", "direita"]).toContain(estilo.balao);
    expect(estilo.rabinho).toBe("absolute");
    // Vidro fosco translúcido escuro, texto claro (nunca fundo opaco claro).
    expect(estilo.fundo).toBe("rgba(8, 22, 18, 0.34)");
    expect(estilo.texto).toBe("rgb(242, 248, 245)");
    // O widget inteiro permanece dentro da tela neste canto (o balão fica
    // junto do avatar, arrastado pelo usuário para cá).
    if (nome === "superior esquerda")
      await page.screenshot({ path: "evidencias-aceite/computador-balao.png" });
    await page.keyboard.press("Escape");
    await expect(fala).toBeHidden();
  }
});
