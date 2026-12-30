const { test, expect } = require("@playwright/test");
const { fecharSobre } = require("../helpers/sobre.cjs");
const {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
} = require("../helpers/acesso-sintetico.cjs");

for (const ambiente of ["./", "./dark-tech/"])
  test(`Produção ES sem instrumentação: navegação, rascunho, bloqueio e reinício em ${ambiente}`, async ({
    page,
  }) => {
    const erros = [],
      carregados = [];
    page.on("pageerror", (error) => erros.push(error.message));
    page.on("response", (response) => carregados.push(response.url()));
    await page.route("https://**/*", (route) => route.abort());
    await configurarAcessoSintetico(page);
    await page.goto(ambiente + "?sem-instrumentacao=1");
    await fecharSobre(page);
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
    await fecharSobre(page);
    await expect(page.locator("#cliente")).toHaveValue(
      "Atendimento nativo sintético",
    );
    await page.locator("#acessoTecnico > summary").click();
    await expect(page.locator("#menuEtapas")).toBeHidden();
    await page.locator("#entrarAssistencia").click();
    await expect(page.locator("#dialogAcessoProtegido")).toBeVisible();
    await page.locator("#cancelarSenha").click();
    // Cancelar recolhe a área técnica: o foco vai para o resumo dela.
    await expect(page.locator("#acessoTecnico > summary")).toBeFocused();
    await page.locator("#acessoTecnico > summary").click();
    await entrarAssistenciaSintetica(page);
    if (
      !(await page
        .locator("body")
        .evaluate((el) => el.hasAttribute("data-menu-assistencia")))
    )
      await page.locator("#voltarMenuAssistencia").click();
    await expect(page.locator("#btnNovoAtendimento")).toBeVisible();
    await page.locator("#btnNovoAtendimento").click();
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

for (const ambiente of ["./", "./dark-tech/"])
  test(`CPF não informado: zero avança no fluxo nativo e outros inválidos continuam bloqueados em ${ambiente}`, async ({
    page,
  }) => {
    const erros = [];
    page.on("pageerror", (erro) => erros.push(erro.message));
    await page.route("https://**/*", (route) => route.abort());
    await page.goto(ambiente + "?sem-instrumentacao=1");
    await fecharSobre(page);
    await page.locator("#cliente").fill("Cliente sintético sem CPF");
    await page.locator("#flowNext").click();
    await expect(page.locator("#ajudaCPF")).toContainText("digite 0");
    for (const valor of ["", "00", "11111111111", "12345678900"]) {
      await page.locator("#cpf").fill(valor);
      await page.locator("#flowNext").click();
      await expect(page.locator("#cpf")).toBeVisible();
      await expect(page.locator("#telefone")).toBeHidden();
    }
    for (const valor of ["0", "00000000000", "000.000.000-00", "52998224725"]) {
      await page.locator("#cpf").fill(valor);
      await page.locator("#flowNext").click();
      await expect(page.locator("#telefone")).toBeVisible();
      await page.locator("#flowBack").click();
      await expect(page.locator("#cpf")).toHaveValue(
        valor === "0"
          ? "0"
          : valor === "52998224725"
            ? "529.982.247-25"
            : "000.000.000-00",
      );
    }
    expect(erros).toEqual([]);
  });
