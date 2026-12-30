const { test, expect } = require("@playwright/test");
const {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
} = require("../helpers/acesso-sintetico.cjs");

// PNG 1x1 transparente (dado fictício de teste).
const PNG_1X1 = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=",
  "base64",
);

test("criação assistida: texto extrai campos, foto anexa, salvar só após revisar", async ({
  page,
}) => {
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.route("https://**/*", (r) => r.abort());
  await configurarAcessoSintetico(page);
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await page.locator("#cliente").fill("Cliente fictício assistido");
  await entrarAssistenciaSintetica(page);
  await page.locator("#btnModoInicio").evaluate((e) => e.click());
  await page.getByRole("button", { name: "Criar OS assistida" }).click();
  const dialogo = page.locator(".assistida-dialog");
  await expect(dialogo).toBeVisible();
  await page
    .locator("#assistidaTexto")
    .fill(
      "Cliente: Maria Exemplo, tel (51) 99999-0001, Samsung Galaxy A54, tela trincada",
    );
  // Voz: sem microfone utilizável no teste, o diálogo avisa e segue manual.
  await page.getByRole("button", { name: "Falar descrição" }).click();
  await expect(page.locator(".assistida-aviso")).toContainText(
    /microfone|Voz não disponível|não deu para ouvir/i,
    { timeout: 10000 },
  );
  // Foto do aparelho é anexada com prévia, sem salvar nada ainda.
  await page.locator("#assistidaFoto").setInputFiles({
    name: "aparelho-ficticio.png",
    mimeType: "image/png",
    buffer: PNG_1X1,
  });
  await expect(page.locator("img.assistida-foto-preview")).toBeVisible();
  // Extração preenche os campos para revisão.
  await page.getByRole("button", { name: "Extrair campos do texto" }).click();
  await expect(page.locator("#assistidaNome")).toHaveValue("Maria Exemplo");
  await expect(page.locator("#assistidaTelefone")).toHaveValue(
    "(51) 99999-0001",
  );
  await expect(page.locator("#assistidaMarca")).toHaveValue("Samsung");
  await expect(page.locator("#assistidaModelo")).toHaveValue("Galaxy A54");
  await expect(page.locator("#assistidaDefeito")).toHaveValue("tela trincada");
  // Revisão humana antes de salvar: o nome editado é o que persiste.
  await page.locator("#assistidaNome").fill("Maria Exemplo Revisada");
  await page.getByRole("button", { name: "Salvar OS" }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.locator("#gestaoAviso")).toContainText(
    "criada pela criação assistida",
    { timeout: 15000 },
  );
  const aviso = await page.locator("#gestaoAviso").textContent();
  const numero = /OS (\d{4}-\d{4,})/.exec(aviso || "")?.[1];
  expect(numero).toBeTruthy();
  const gravado = await page.evaluate(
    (n) =>
      Object.values(localStorage).find(
        (v) => typeof v === "string" && v.includes(n),
      ) || "",
    numero,
  );
  expect(gravado).toContain("Maria Exemplo Revisada");
  expect(gravado).toContain("data:image/jpeg");
  expect(gravado).toContain("Pré-Check-in Recebido");
  // Cancelar não salva nada.
  await page.getByRole("button", { name: "Criar OS assistida" }).click();
  await expect(dialogo).toBeVisible();
  await page.locator("#assistidaTexto").fill("não deve salvar");
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialogo).toBeHidden();
  const semCancelar = await page.evaluate(() =>
    Object.values(localStorage).some(
      (v) => typeof v === "string" && v.includes("não deve salvar"),
    ),
  );
  expect(semCancelar).toBe(false);
  expect(erros).toEqual([]);
});
