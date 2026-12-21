const { test, expect } = require("@playwright/test");
const {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
} = require("../helpers/acesso-sintetico.cjs");
const { irParaAba } = require("../helpers/menu-navegacao.cjs");

test("sem Web Locks, duas abas recusam restauração e preservam as bases", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  const outra = await context.newPage();
  const abas = [page, outra];
  await Promise.all(
    abas.map(async (aba) => {
      await aba.addInitScript(() => {
        Object.defineProperty(navigator, "locks", {
          value: undefined,
          configurable: true,
        });
      });
      await aba.route("https://**/*", (rota) => rota.abort());
      await configurarAcessoSintetico(aba);
      await aba.goto("./?sem-instrumentacao=1");
      await aba.waitForFunction(
        () => window.F5TECBoot && !document.getElementById("bootScreen").open,
      );
      await entrarAssistenciaSintetica(aba);
      await expect(aba.locator("#avisoConcorrenciaAbas")).toBeVisible();
      await expect(aba.locator("#avisoConcorrenciaAbas")).toContainText(
        "use apenas uma aba ou janela",
      );
      await expect(aba.locator("#avisoConcorrenciaSemTrava")).toBeVisible();
      await expect(aba.locator("#avisoConcorrenciaSemTrava")).toContainText(
        "outras não protegem gravações simultâneas",
      );
      await irParaAba(aba, "backup");
    }),
  );
  await Promise.all(
    abas.map((aba) =>
      expect(aba.locator("#backupCompletoAviso")).toContainText(
        "Você ainda pode baixar o backup",
      ),
    ),
  );
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#backupCompletoExportar").click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^f5tec_completo_.*\.json$/);
  await expect(page.locator("#backupCompletoAviso")).toContainText(
    "Download solicitado",
  );
  const { arquivo, antes } = await page.evaluate(async () => {
    const modulo = await import("./modules/backup-completo.mjs?v=26");
    const base = "f5tec_os_history_v1";
    const chaves = [
      ...modulo.chavesBackupCompleto(base),
      base + ":restauracao-completa",
    ];
    const antes = Object.fromEntries(
      chaves.map((chave) => [chave, localStorage.getItem(chave)]),
    );
    const dados = JSON.stringify([
      {
        numero: "2026-9876",
        status: "Concluído",
        cliente: { nome: "Fictício" },
        fotos: {},
      },
    ]);
    const arquivo = await modulo.criarBackupCompleto(
      [dados, null, null, null, null],
      "QA",
    );
    return { arquivo, antes };
  });
  await Promise.all(
    abas.map((aba) =>
      aba.locator("#backupCompletoArquivo").setInputFiles({
        name: "ficticio.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(arquivo)),
      }),
    ),
  );
  await Promise.all(
    abas.map((aba) =>
      expect(aba.locator("#backupCompletoAviso")).toContainText(
        "exige navegador com Web Locks",
      ),
    ),
  );
  for (const aba of abas) {
    const depois = await aba.evaluate(
      (chaves) =>
        Object.fromEntries(
          chaves.map((chave) => [chave, localStorage.getItem(chave)]),
        ),
      Object.keys(antes),
    );
    expect(depois).toEqual(antes);
    await expect(
      aba
        .locator("#dialogoBotoes")
        .getByRole("button", { name: "Restaurar conjunto" }),
    ).toHaveCount(0);
  }
});

test("sem Web Locks, duas abas podem pré-visualizar clientes mas não gravar importações", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  const outra = await context.newPage();
  const abas = [page, outra];
  await Promise.all(
    abas.map(async (aba) => {
      await aba.addInitScript(() => {
        Object.defineProperty(navigator, "locks", {
          value: undefined,
          configurable: true,
        });
      });
      await aba.route("https://**/*", (rota) => rota.abort());
      await configurarAcessoSintetico(aba);
      await aba.goto("./?sem-instrumentacao=1");
      await aba.waitForFunction(
        () => window.F5TECBoot && !document.getElementById("bootScreen").open,
      );
      await entrarAssistenciaSintetica(aba);
      await irParaAba(aba, "importacao");
    }),
  );
  await page.evaluate(() => {
    localStorage.setItem(
      "f5tec_os_history_v1_clientes_v1",
      JSON.stringify({
        formato: 1,
        itens: [
          {
            id: "cliente-existente",
            nome: "Cadastro preservado",
            cpf: "0",
            telefone: "51988880000",
            telefoneAdicional: "",
            endereco: "",
          },
        ],
      }),
    );
  });
  const antes = await page.evaluate(() => ({
    agenda: localStorage.getItem("f5tec_os_history_v1_clientes_v1"),
    historico: localStorage.getItem("f5tec_os_history_v1"),
  }));
  await Promise.all(
    abas.map(async (aba, indice) => {
      await aba.locator("#clientesArquivo").setInputFiles({
        name: "clientes.csv",
        mimeType: "text/csv",
        buffer: Buffer.from(
          `Nome;Telefone\nPessoa Fictícia ${indice};5199999000${indice}`,
        ),
      });
      await expect(aba.locator("#clientesAviso")).toContainText(
        "1 linhas lidas",
      );
      await aba.locator("#clientesColuna_nome").selectOption("0");
      await aba.locator("#clientesColuna_telefone").selectOption("1");
      await aba.locator("#clientesPrever").click();
      await expect(aba.locator("#clientesAviso")).toContainText(
        "1 novos, 0 ignorados",
      );
      await aba.locator("#clientesAplicar").click();
      await expect(aba.locator("#clientesAviso")).toContainText(
        "Importação exige Web Locks",
      );
    }),
  );
  for (const aba of abas) {
    expect(
      await aba.evaluate(() => ({
        agenda: localStorage.getItem("f5tec_os_history_v1_clientes_v1"),
        historico: localStorage.getItem("f5tec_os_history_v1"),
      })),
    ).toEqual(antes);
    await expect(
      aba
        .locator("#dialogoBotoes")
        .getByRole("button", { name: "Adicionar cadastros" }),
    ).toHaveCount(0);
  }
});

test("sem Web Locks, edição concorrente de cadastro preserva a agenda existente", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  const outra = await context.newPage();
  const abas = [page, outra];
  await Promise.all(
    abas.map(async (aba) => {
      await aba.addInitScript(() => {
        Object.defineProperty(navigator, "locks", {
          value: undefined,
          configurable: true,
        });
      });
      await aba.route("https://**/*", (rota) => rota.abort());
      await configurarAcessoSintetico(aba);
      await aba.goto("./?sem-instrumentacao=1");
      await aba.waitForFunction(
        () => window.F5TECBoot && !document.getElementById("bootScreen").open,
      );
      await entrarAssistenciaSintetica(aba);
    }),
  );
  const original = JSON.stringify({
    formato: 1,
    itens: [
      {
        id: "cliente-existente",
        nome: "Cadastro preservado",
        cpf: "0",
        telefone: "51988880000",
        telefoneAdicional: "",
        endereco: "",
      },
    ],
  });
  await page.evaluate((raw) => {
    localStorage.setItem("f5tec_os_history_v1_clientes_v1", raw);
  }, original);
  await Promise.all(
    abas.map(async (aba, indice) => {
      await irParaAba(aba, "cadastros");
      await aba
        .locator("#gestao_clienteAtual")
        .selectOption("cliente-existente");
      await aba
        .locator("#gestaoClienteForm [name=nome]")
        .fill(`Nome alterado ${indice}`);
      await aba.locator("#gestaoClienteForm button[type=submit]").click();
      await expect(aba.locator("#gestaoAviso")).toContainText(
        "Alterar cadastros exige Web Locks",
      );
      await expect(aba.locator("#gestaoClienteForm [name=nome]")).toHaveValue(
        `Nome alterado ${indice}`,
      );
    }),
  );
  for (const aba of abas)
    expect(
      await aba.evaluate(() =>
        localStorage.getItem("f5tec_os_history_v1_clientes_v1"),
      ),
    ).toBe(original);
});
