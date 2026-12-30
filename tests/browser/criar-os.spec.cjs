const { test, expect } = require("@playwright/test");
const {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
} = require("../helpers/acesso-sintetico.cjs");

test("Início: Criar nova OS salva OS fictícia e persiste após reload", async ({
  page,
}) => {
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.route("https://**/*", (r) => r.abort());
  await configurarAcessoSintetico(page);
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await page.locator("#cliente").fill("Cliente fictício da criação");
  await entrarAssistenciaSintetica(page);
  // Início pelo clique do menu (o primeiro toque real descreveria; o clique
  // via JS abre direto, como nos atalhos internos do app).
  await page.locator("#btnModoInicio").evaluate((e) => e.click());
  await expect(page.locator("#gestaoAviso")).toBeAttached();
  await page.getByRole("button", { name: "Criar nova OS" }).click();
  await expect(page.locator("#gestaoAviso")).toContainText("criada", {
    timeout: 15000,
  });
  const aviso = await page.locator("#gestaoAviso").textContent();
  const numero = /OS (\d{4}-\d{4,})/.exec(aviso || "")?.[1];
  expect(numero).toBeTruthy();
  // Persistiu no armazenamento local (sem apagar o que já existia).
  const persistiu = await page.evaluate(
    (n) =>
      Object.values(localStorage).some(
        (v) => typeof v === "string" && v.includes(n),
      ),
    numero,
  );
  expect(persistiu).toBe(true);
  // Reload: a OS continua lá, como pré-check-in recebido.
  await page.reload();
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await entrarAssistenciaSintetica(page);
  await page.locator("#btnModoQuadro").evaluate((e) => e.click());
  await expect(
    page.locator(`.gestao-kanban .gestao-os[data-numero="${numero}"]`),
  ).toBeVisible();
  await expect(
    page.locator(`.gestao-os[data-numero="${numero}"] p`).first(),
  ).toContainText("Pré-Check-in Recebido");
  // Criar de novo não pode falhar com o histórico já contendo a OS anterior.
  await page.locator("#btnModoInicio").evaluate((e) => e.click());
  await page.getByRole("button", { name: "Criar nova OS" }).click();
  await expect(page.locator("#gestaoAviso")).toContainText("criada", {
    timeout: 15000,
  });
  expect(erros).toEqual([]);
});
