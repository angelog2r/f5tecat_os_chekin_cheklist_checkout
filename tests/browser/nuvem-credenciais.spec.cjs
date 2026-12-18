const { abrirNuvemLegadaSimulada } = require("../helpers/area-tecnica.cjs");
const { test, expect } = require("@playwright/test");
// Somente credencial sintética; as requisições nunca chegam ao Auth real.
const senhaFicticia = "  QA ç🔒  ";
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Auth simulado (fora do escopo local): cadastro público desligado, senha exata no payload, sessão persistente e sair em ${ambiente}`, async ({
    page,
  }) => {
    const pedidos = [];
    let tentativas = 0;
    await page.route("https://**/*", async (route) => {
      const req = route.request(),
        u = new URL(req.url());
      if (u.origin !== "https://abcdefghijklmnopqrst.supabase.co")
        return route.abort();
      const body = req.postDataJSON();
      // Guardar apenas resultado de comparação, nunca corpo/senha em log/arquivo.
      pedidos.push({
        caminho: u.pathname,
        consulta: u.search.replace(/\?.*grant_type=/, "grant_type="),
        senhaCorreta:
          body?.password === undefined ? null : body.password === senhaFicticia,
        emailCorreto:
          body?.email === undefined
            ? null
            : body.email === "qa@example.invalid",
      });
      if (u.pathname === "/auth/v1/token" && u.search.includes("password")) {
        tentativas++;
        if (
          tentativas === 1 ||
          body.password !== senhaFicticia ||
          body.email !== "qa@example.invalid"
        )
          return route.fulfill({
            status: 400,
            json: {
              code: "invalid_credentials",
              message: "Invalid login credentials",
            },
          });
        return route.fulfill({
          json: {
            access_token: "acesso-ficticio-qa-1",
            refresh_token: "refresh-ficticio-qa-1",
            token_type: "bearer",
            user: {
              id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
              email: "qa@example.invalid",
            },
          },
        });
      }
      if (u.pathname === "/auth/v1/user")
        return route.fulfill({
          json: {
            id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
            email: "qa@example.invalid",
          },
        });
      if (u.pathname === "/auth/v1/logout")
        return route.fulfill({ status: 204 });
      if (u.pathname === "/rest/v1/rpc/f5_minhas_empresas")
        return route.fulfill({
          json: [
            {
              id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
              nome: "F5 Tec QA",
              papel: "administrador",
            },
          ],
        });
      return route.abort();
    });
    await page.goto(ambiente + "?sem-instrumentacao=1");
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    await abrirNuvemLegadaSimulada(page);
    await expect(page.locator("#nuvemLoginForm")).toBeVisible();
    await expect(page.locator("#nuvemConfiguracaoConexao")).not.toHaveAttribute(
      "open",
      "",
    );
    await expect(page.getByRole("textbox", { name: "E-mail" })).toBeVisible();
    await expect(page.getByLabel("Senha", { exact: true })).toBeVisible();
    await page
      .locator("#nuvemConfiguracaoConexao")
      .evaluate((e) => (e.open = true));
    await page
      .locator("#nuvemURL")
      .fill("https://abcdefghijklmnopqrst.supabase.co");
    await page
      .locator("#nuvemChave")
      .fill("sb_publishable_chave_ficticia_para_testes");
    await page.locator("#nuvemEmail").fill("qa@example.invalid");
    // Cadastro público desligado: a conta do técnico é criada pelo administrador.
    await expect(page.locator("#nuvemCadastrar")).toHaveCount(0);
    // Falha de entrar não pode esvaziar silenciosamente a senha usada depois.
    await page.locator("#nuvemSenha").fill(senhaFicticia);
    await page.locator("#nuvemEntrar").click();
    await expect(page.locator("#nuvemAviso")).toContainText(
      "E-mail ou senha não conferem",
    );
    await expect(page.locator("#nuvemSenha")).toHaveValue(senhaFicticia);
    // Nova tentativa com a mesma senha exata autentica.
    await page.locator("#nuvemEntrar").click();
    await expect(page.locator("#nuvemIdentidade")).toContainText(
      "Conectado como qa@example.invalid",
    );
    await expect(page.locator("#nuvemSair")).toBeVisible();
    await expect(page.locator("#nuvemLoginForm")).toBeHidden();
    await expect(page.locator("#nuvemAcoesEquipe")).toBeVisible();
    await expect(page.locator("#nuvemSenha")).toHaveValue("");
    expect(pedidos.filter((p) => p.caminho === "/auth/v1/token")).toEqual([
      {
        caminho: "/auth/v1/token",
        consulta: "grant_type=password",
        senhaCorreta: true,
        emailCorreto: true,
      },
      {
        caminho: "/auth/v1/token",
        consulta: "grant_type=password",
        senhaCorreta: true,
        emailCorreto: true,
      },
    ]);
    // Sessão persistente: os tokens da conta ficam guardados (nunca a senha).
    const sessaoGuardada = await page.evaluate(() =>
      Object.entries({ ...localStorage }).find(([k]) =>
        k.endsWith(":nuvem-sessao"),
      ),
    );
    expect(sessaoGuardada).toBeTruthy();
    expect(sessaoGuardada[1]).toContain("acesso-ficticio-qa-1");
    expect(sessaoGuardada[1]).not.toContain(senhaFicticia);
    // Recarregar mantém a conta sem digitar senha de novo (restauração via token).
    await page.reload();
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    await abrirNuvemLegadaSimulada(page);
    await expect(page.locator("#nuvemIdentidade")).toContainText(
      "Conectado como",
    );
    expect(pedidos.filter((p) => p.caminho === "/auth/v1/user")).toHaveLength(
      1,
    );
    expect(
      pedidos.filter((p) => p.consulta === "grant_type=password"),
    ).toHaveLength(2);
    // Botão de sair encerra a sessão e apaga os tokens guardados.
    await page.locator("#nuvemSair").click();
    await expect(page.locator("#nuvemIdentidade")).toContainText(
      "Você ainda não entrou",
    );
    expect(
      await page.evaluate(() =>
        Object.keys({ ...localStorage }).some((k) =>
          k.endsWith(":nuvem-sessao"),
        ),
      ),
    ).toBe(false);
    expect(
      await page.evaluate(() =>
        JSON.stringify({ ...localStorage, ...sessionStorage }),
      ),
    ).not.toContain(senhaFicticia);
  });
}
