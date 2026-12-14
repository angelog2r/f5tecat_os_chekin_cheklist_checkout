const { abrirNuvemLegadaSimulada } = require("../helpers/area-tecnica.cjs");
const { test, expect } = require("@playwright/test");
const { execFileSync } = require("node:child_process");
// Somente credencial sintética; as requisições nunca chegam ao Auth real.
const senhaFicticia = "  QA ç🔒  ";
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Auth legado simulado (fora do escopo local): senha exata no payload, entrar falho seguido de cadastro, validação e limpeza em ${ambiente}`, async ({
    page,
  }) => {
    const pedidos = [];
    await page.route("https://**/*", async (route) => {
      const req = route.request(),
        u = new URL(req.url());
      if (u.origin !== "https://abcdefghijklmnopqrst.supabase.co")
        return route.abort();
      const body = req.postDataJSON();
      // Guardar apenas resultado de comparação, nunca corpo/senha em log/arquivo.
      pedidos.push({
        caminho: u.pathname,
        senhaCorreta: body.password === senhaFicticia,
        emailCorreto: body.email === "qa@example.invalid",
      });
      if (u.pathname === "/auth/v1/token")
        return route.fulfill({
          status: 400,
          json: {
            code: "invalid_credentials",
            message: "Invalid login credentials",
          },
        });
      if (u.pathname === "/auth/v1/signup")
        return route.fulfill({
          json: { user: { id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa" } },
        });
      return route.abort();
    });
    // Reprodução opcional contra o handler publicado anteriormente, sem editar a aplicação.
    if (process.env.F5TEC_TESTE_AUTH_ANTES === "1") {
      const antigo = execFileSync(
        "git",
        ["show", "1d805b9:modules/aplicacao/nuvem-interface.mjs"],
        { encoding: "utf8" },
      );
      await page.route("**/modules/aplicacao/nuvem-interface.mjs*", (r) =>
        r.fulfill({ contentType: "text/javascript", body: antigo }),
      );
    }
    await page.goto(ambiente + "?sem-instrumentacao=1");
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    await abrirNuvemLegadaSimulada(page);
    await page
      .locator("#nuvemURL")
      .fill("https://abcdefghijklmnopqrst.supabase.co");
    await page
      .locator("#nuvemChave")
      .fill("sb_publishable_chave_ficticia_para_testes");
    await page.locator("#nuvemEmail").fill("qa@example.invalid");
    // Falha de entrar não pode esvaziar silenciosamente a senha usada no cadastro seguinte.
    await page.locator("#nuvemSenha").fill(senhaFicticia);
    await page.locator("#nuvemEntrar").click();
    await expect(page.locator("#nuvemAviso")).toContainText(
      "Email ou senha inválidos",
    );
    await expect(page.locator("#nuvemSenha")).toHaveValue(senhaFicticia);
    await page.locator("#nuvemCadastrar").click();
    await expect(page.locator("#nuvemAviso")).toContainText(
      "Cadastro solicitado",
    );
    await expect(page.locator("#nuvemSenha")).toHaveValue("");
    expect(pedidos).toEqual([
      { caminho: "/auth/v1/token", senhaCorreta: true, emailCorreto: true },
      { caminho: "/auth/v1/signup", senhaCorreta: true, emailCorreto: true },
    ]);
    await page.locator("#nuvemCadastrar").click();
    await expect(page.locator("#nuvemAviso")).toContainText(
      "pelo menos 6 caracteres",
    );
    await expect(page.locator("#nuvemSenha")).toBeFocused();
    await page.locator("#nuvemSenha").fill("12345");
    await page.locator("#nuvemCadastrar").click();
    await expect(page.locator("#nuvemAviso")).toContainText("Nada foi enviado");
    await page.locator("#nuvemSenha").fill("");
    await page.locator("#nuvemEntrar").click();
    await expect(page.locator("#nuvemAviso")).toContainText("Digite a senha");
    expect(pedidos).toHaveLength(2);
    // Cadastro direto com senha preenchida também envia o valor exato.
    await page.locator("#nuvemSenha").fill(senhaFicticia);
    await page.locator("#nuvemCadastrar").click();
    await expect(page.locator("#nuvemAviso")).toContainText(
      "Cadastro solicitado",
    );
    await expect(page.locator("#nuvemSenha")).toHaveValue("");
    expect(pedidos).toHaveLength(3);
    expect(pedidos[2]).toEqual({
      caminho: "/auth/v1/signup",
      senhaCorreta: true,
      emailCorreto: true,
    });
    expect(
      await page.evaluate(() =>
        JSON.stringify({ ...localStorage, ...sessionStorage }),
      ),
    ).not.toContain(senhaFicticia);
  });
}
