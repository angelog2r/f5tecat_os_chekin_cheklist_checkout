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
  await page.clock.runFor(5000);
  await expect(page.locator("#presentationPanel")).toBeVisible();
  await page.screenshot({ path: "evidencias-aceite/celular-sobre.png" });
  await page.getByRole("button", { name: "Começar atendimento" }).click();
  await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
  await expect(page.locator("#cliente")).toBeVisible();
  await page.screenshot({ path: "evidencias-aceite/celular-atendimento.png" });
  // Rodapé: versão e build sempre presentes.
  await expect(page.locator("#versaoSistema")).not.toHaveText("—");
  await expect(page.locator("#buildSistema")).toContainText("build");
  // Sobre reabre várias vezes na mesma carga, sem recarregar.
  for (let i = 0; i < 3; i++) {
    await page.locator("#btnSobreF5Tec").click();
    await expect(page.locator("#presentationPanel")).toBeVisible();
    await expect(page.locator("#presentationTitle")).toBeVisible();
    await page.locator("#fecharPresentation").click();
    await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
    await expect(page.locator("#cliente")).toBeVisible();
  }
  // Termos canônicos integrais por botão dedicado, sem senha.
  await page.locator("#btnTermosF5Tec").click();
  await expect(page.locator("#dialogoTermos")).toHaveAttribute("open", "");
  const caixa = page.locator("#dialogoTermos .terms-box");
  await expect(caixa).toContainText("2 CONDIÇÕES GERAIS DE SERVIÇO");
  await expect(caixa).toContainText("3 TERMO DE GARANTIA");
  await expect(caixa).toContainText(
    "4 DECLARAÇÃO DE RECEBIMENTO E ACEITE LEGAL",
  );
  await expect(caixa).toContainText("2.1 Pré-Orçamento e Avaliação Técnica");
  expect((await caixa.innerText()).length).toBeGreaterThan(2000);
  await page.locator("#fecharDialogoTermos").click();
  await expect(page.locator("#dialogoTermos")).not.toHaveAttribute("open", "");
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
  await page.getByRole("button", { name: "Começar atendimento" }).click();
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
  // Na posição inicial, o balão aberto não cobre título nem controles.
  await avatar.click();
  await expect(page.locator("#teczinhoFala")).toBeVisible();
  expect(
    await page.evaluate(() => {
      const a = document.getElementById("teczinhoFala").getBoundingClientRect();
      return ["#flowTitle", "#cliente", "#flowNext"].every((id) => {
        const b = document.querySelector(id).getBoundingClientRect();
        return (
          a.right <= b.left ||
          b.right <= a.left ||
          a.bottom <= b.top ||
          b.bottom <= a.top
        );
      });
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
      rabinho: getComputedStyle(el, "::after").position,
      fundo: getComputedStyle(el).backgroundColor,
      texto: getComputedStyle(el).color,
    }));
    expect(["esquerda", "direita"]).toContain(estilo.balao);
    expect(estilo.rabinho).toBe("absolute");
    expect(estilo.fundo).toBe("rgb(255, 255, 255)");
    expect(estilo.texto).toBe("rgb(0, 0, 0)");
    // O widget inteiro permanece dentro da tela neste canto (o balão fica
    // junto do avatar, arrastado pelo usuário para cá).
    if (nome === "superior esquerda")
      await page.screenshot({ path: "evidencias-aceite/computador-balao.png" });
    await page.keyboard.press("Escape");
    await expect(fala).toBeHidden();
  }
});
