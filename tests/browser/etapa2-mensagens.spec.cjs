const { test, expect } = require("@playwright/test");
const crypto = require("node:crypto");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
const base = "f5tec_os_history_v1";
test("etapa 2: avisos locais de atraso/parada/pronto e prévias manuais sem enviar ou quitar", async ({
  page,
}) => {
  const erros = [],
    externos = [],
    popups = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("popup", (p) => popups.push(p.url()));
  page.on("request", (r) => {
    if (r.url().startsWith("https://")) externos.push(r.url());
  });
  await page.route("https://**/*", (r) => r.abort());
  const hash = crypto
    .createHash("sha256")
    .update("etapa2-sintetica")
    .digest("hex");
  await page.route("**/config.mjs*", async (r) => {
    const response = await r.fetch();
    await r.fulfill({
      response,
      body: (await response.text()).replace(
        /07334386287751ba02a4588c1a0875dbd074a61bd9e6ab7c48d244eacd0c99e0/g,
        hash,
      ),
    });
  });
  const pronta = fixture("Check-out Concluído"),
    parada = fixture("Em Manutenção");
  pronta.numero = "2026-0002";
  pronta.pagamento.total = 150;
  parada.operacao = {
    prazo: "2020-01-01",
    eventosEtapa: [],
    paradas: [
      { motivo: "Espera sintética de peça", inicio: "2020-01-01T12:00:00Z" },
    ],
  };
  for (const os of [pronta, parada]) {
    os.cliente.nome = "Cliente fictício etapa 2";
    os.fotos = {
      checkin: [],
      checkout: [],
      indices: { checkin: {}, checkout: {} },
    };
  }
  await page.addInitScript(
    ({ base, ordens }) => {
      if (!localStorage.getItem(base))
        localStorage.setItem(base, JSON.stringify(ordens));
    },
    { base, ordens: [parada, pronta] },
  );
  await page.goto("./?sem-instrumentacao=1");
  await page.locator("#bootDismiss").click();
  await page.locator("#acessoTecnico > summary").click();
  await page.locator("#entrarAssistencia").click();
  await page.locator("#senhaAbas").fill("etapa2-sintetica");
  await page.locator("#formAcessoProtegido button[type=submit]").click();
  await page.locator("#gestaoLocal > summary").click();
  await page
    .locator("#gestaoConteudo nav")
    .getByRole("button", { name: "Lembretes", exact: true })
    .click();
  const conteudo = page.locator("#gestaoConteudo");
  await expect(conteudo).toContainText("Parada: Espera sintética de peça");
  await expect(conteudo).toContainText("Atrasada");
  await expect(conteudo).toContainText("Pronta para combinar entrega");
  await expect(conteudo).toContainText("Nada é enviado automaticamente");
  const antes = await page.evaluate(
    (b) => JSON.stringify(localStorage.getItem(b)),
    base,
  );
  await page.locator("#gestao_osSelecionada").selectOption("2026-0002");
  for (const [botao, trecho] of [
    ["Preparar aviso de OS pronta", "não confirma pagamento nem entrega"],
    ["Preparar lembrete de pagamento", "quitação integral na entrega"],
  ]) {
    await page.getByRole("button", { name: botao, exact: true }).click();
    const previa = page.locator("#gestao_mensagem");
    await expect(previa).toHaveValue(new RegExp(trecho));
    await expect(previa).toHaveJSProperty("readOnly", true);
    const a = page.getByRole("link", {
      name: "Abrir WhatsApp para enviar manualmente",
      exact: true,
    });
    const url = new URL(await a.getAttribute("href"));
    expect(url.hostname).toBe("wa.me");
    expect(url.pathname).toBe("/5551999990000");
    expect(url.searchParams.get("text")).toBe(await previa.inputValue());
    expect(
      await page.evaluate((b) => JSON.stringify(localStorage.getItem(b)), base),
    ).toBe(antes);
  }
  await page.locator("#gestao_osSelecionada").selectOption("2026-0001");
  await page
    .getByRole("button", { name: "Preparar aviso de OS pronta", exact: true })
    .click();
  await expect(page.locator("#gestaoAviso")).toContainText("etapa Pronto");
  expect(erros).toEqual([]);
  expect(externos).toEqual([]);
  expect(popups).toEqual([]);
});
