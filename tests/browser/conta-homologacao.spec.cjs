const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const { test, expect } = require("@playwright/test");
const crypto = require("node:crypto");
const senha = "equipe-homologacao-sintetica";
async function preparar(page) {
  const externos = [];
  page.on("request", (r) => {
    if (r.url().startsWith("https:")) externos.push(r.url());
  });
  await page.route("https://**/*", (r) => r.abort());
  const hash = crypto.createHash("sha256").update(senha).digest("hex");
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
  return externos;
}
for (const parametroAntigo of [false, true])
  test(`área da equipe: uso real no endereço normal (sem opt-in)${parametroAntigo ? " e parâmetro antigo irrelevante" : ""}, desbloqueio local obrigatório e nenhum pedido externo`, async ({
    page,
  }) => {
    const externos = await preparar(page);
    await page.goto(
      "./?sem-instrumentacao=1" +
        (parametroAntigo ? "&equipe=homologacao" : ""),
    );
    await page.keyboard.press("Escape");
    await page.locator("#acessoTecnico > summary").click();
    // Sem desbloqueio local, o cliente não vê a aba Equipe nem a área da equipe.
    await expect(page.locator("#nuvemLocal")).toHaveAttribute("hidden", "");
    await expect(page.locator("#btnModoEquipe")).toHaveAttribute("hidden", "");
    await page.locator("#entrarAssistencia").click();
    await page.locator("#senhaAbas").fill(senha);
    await page.locator("#formAcessoProtegido button[type=submit]").click();
    await expect(page.locator("#conteudoAssistencia")).toBeVisible();
    // Uso real: com o desbloqueio local, a aba Equipe aparece no endereço
    // normal, sem parâmetro de URL (o parâmetro antigo não muda nada).
    await expect(page.locator("#nuvemLocal")).not.toHaveAttribute("hidden", "");
    await expect(page.locator("#btnModoEquipe")).not.toHaveAttribute(
      "hidden",
      "",
    );
    await irParaAba(page, "equipe");
    await expect(page.locator("#nuvemEntrar")).toBeVisible();
    expect(externos).toEqual([]);
  });
test("recuperação real no navegador com Auth simulado, fragmento retirado e sem tokens em storage", async ({
  page,
}) => {
  const pedidos = [],
    erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.route("https://**/*", async (r) => {
    const req = r.request();
    pedidos.push({ metodo: req.method(), url: req.url() });
    if (req.method() === "GET" && req.url().endsWith("/auth/v1/user"))
      return r.fulfill({
        json: {
          id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
          email: "qa@example.invalid",
        },
      });
    if (req.method() === "PUT" && req.url().endsWith("/auth/v1/user"))
      return r.fulfill({
        json: { id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" },
      });
    return r.abort();
  });
  await page.goto(
    "./conta.html#type=recovery&access_token=acesso-ficticio&refresh_token=refresh-ficticio",
  );
  await expect(page.locator("#contaRetorno")).toBeVisible();
  expect(new URL(page.url()).hash).toBe("");
  expect(pedidos).toEqual([]);
  await page
    .locator("#contaChave")
    .fill("sb_publishable_chave_ficticia_para_testes");
  await page.locator("#contaConfirmarLink").click();
  await expect(page.locator("#contaAlterar")).toBeVisible();
  await page.locator("#contaSenha").fill("Senha-ficticia-2026");
  await page.locator("#contaRepetir").fill("Senha-ficticia-2026");
  await page.locator("#contaAlterar button").click();
  await expect(page.locator("#contaAviso")).toContainText("Senha atualizada");
  expect(pedidos.map((p) => p.metodo)).toEqual(["GET", "PUT"]);
  expect(pedidos.every((p) => !p.url.includes("ficticio"))).toBe(true);
  expect(
    await page.evaluate(() => [localStorage.length, sessionStorage.length]),
  ).toEqual([0, 0]);
  expect(erros).toEqual([]);
});
