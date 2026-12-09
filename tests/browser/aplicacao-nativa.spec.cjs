const { test, expect } = require("@playwright/test");

for (const ambiente of ["./", "./dark-tech/"])
  test(`Produção ES sem instrumentação: navegação, rascunho, bloqueio e reinício em ${ambiente}`, async ({
    page,
  }) => {
    const erros = [],
      carregados = [];
    page.on("pageerror", (error) => erros.push(error.message));
    page.on("response", (response) => carregados.push(response.url()));
    await page.route("https://**/*", (route) => route.abort());
    await page.goto(ambiente + "?sem-instrumentacao=1");
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    const nomes = [
      "alternarModo",
      "salvarRascunho",
      "registrosOS",
      "coordenadorRascunho",
      "F5TECModulos",
      "F5TECFotosRascunho",
      "F5TECFluxo",
      "F5TEC_CONFIG",
      "F5TECUtils",
      "__substituirTeste",
      "__f5guia",
    ];
    expect(
      await page.evaluate(
        (nomes) => nomes.filter((nome) => nome in window),
        nomes,
      ),
    ).toEqual([]);
    expect(
      carregados.some((url) =>
        /test-entry|instrumentado=1|\/(?:script|config|utils)\.js/.test(url),
      ),
    ).toBe(false);
    await expect(page.locator("#bootVersion")).toContainText(
      require("../../package.json").version,
    );
    await expect(page.locator("#cliente")).toBeVisible();
    await page.locator("#cliente").fill("Atendimento nativo sintético");
    await page.locator("#cliente").press("Enter");
    await expect(page.locator("#cpf")).toBeVisible();
    await page.locator("#cpf").fill("11111111111");
    await page.locator("#flowNext").click();
    await expect(page.locator("#flowFeedback")).toContainText("CPF inválido");
    await page.locator("#cpf").fill("52998224725");
    await page.locator("#flowNext").click();
    await expect(page.locator("#telefone")).toBeVisible();
    await page.locator("#telefone").fill("51999990000");
    await expect
      .poll(() =>
        page.evaluate(() => {
          const prefixo =
            document.documentElement.dataset.ambiente === "laboratorio"
              ? "f5tec_darktech_"
              : "f5tec_";
          return JSON.parse(localStorage.getItem(prefixo + "os_rascunho_v1"))
            ?.fields?.cliente;
        }),
      )
      .toBe("Atendimento nativo sintético");
    await page.reload();
    await page.waitForFunction(
      () => !document.getElementById("bootScreen").open,
    );
    await expect(page.locator("#cliente")).toHaveValue(
      "Atendimento nativo sintético",
    );
    await page.locator("#acessoTecnico summary").click();
    await page.locator("#menuEtapas").selectOption("historico");
    await expect(page.locator("#dialogAcessoProtegido")).toBeVisible();
    await page.locator("#cancelarSenha").click();
    await expect(page.locator("#menuEtapas")).toHaveValue("cliente");
    await page.locator("#btnNovoAtendimento").click();
    await page.locator('#dialogoBotoes button[value="ok"]').click();
    await expect(page.locator("#cliente")).toHaveValue("");
    expect(erros).toEqual([]);
  });

for (const modulo of [
  "config.mjs",
  "utils.mjs",
  "modules/aplicacao.mjs",
  "modules/aplicacao/mensagens.mjs",
  "modules/aplicacao/pdf.mjs",
  "modules/aplicacao/eventos-formulario.mjs",
])
  test(`Grafo nativo sem ${modulo} falha antes de registrar eventos ou alterar rascunho`, async ({
    page,
  }) => {
    await page.route("https://**/*", (route) => route.abort());
    await page.addInitScript(() =>
      localStorage.setItem(
        "f5tec_os_rascunho_v1",
        '{"fields":{"cliente":"Preservar original"}}',
      ),
    );
    await page.route(`**/${modulo}*`, (route) => route.abort());
    await page.goto("./?sem-instrumentacao=1");
    await expect(page.locator("#bootScreen")).toHaveAttribute(
      "data-state",
      "error",
      { timeout: 5000 },
    );
    await expect(page.locator("#bootRetry")).toBeVisible();
    expect(
      await page.evaluate(() => localStorage.getItem("f5tec_os_rascunho_v1")),
    ).toBe('{"fields":{"cliente":"Preservar original"}}');
    expect(await page.evaluate(() => "salvarRascunho" in window)).toBe(false);
  });
