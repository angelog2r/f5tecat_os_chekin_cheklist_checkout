const { test, expect } = require("@playwright/test");

for (const blocked of [
  "app-entry.mjs",
  "modules/fotos-upload.mjs",
  "modules/sessao.mjs",
  "modules/historico.mjs",
  "modules/contador-os.mjs",
  "modules/rascunhos.mjs",
  "modules/rascunho-fotos.mjs",
  "modules/rascunho-formulario.mjs",
  "modules/rascunho-posse.mjs",
  "modules/aplicacao/rascunho.mjs",
])
  test(`Falha de ${blocked} impede inicialização parcial e mantém recuperação/dados`, async ({
    page,
  }) => {
    await page.route("https://**/*", (r) => r.abort());
    await page.route(`**/${blocked}*`, (r) => r.abort());
    await page.goto("./?sem-instrumentacao=1");
    await expect(page.locator("#bootScreen")).toHaveAttribute(
      "data-state",
      "error",
      { timeout: 5000 },
    );
    await expect(page.locator("#bootRetry")).toBeVisible();
    await expect(page.locator("#bootError")).not.toBeEmpty();
    expect(await page.evaluate(() => typeof alternarModo)).toBe("undefined");
    const registro = [
      { numero: "2026-0042", cliente: { nome: "Legado sintético" } },
    ];
    await page.evaluate((dados) => {
      localStorage.setItem("f5tec_os_history_v1", JSON.stringify(dados));
    }, registro);
    await page.unroute(`**/${blocked}*`);
    await page.locator("#bootRetry").click();
    await expect(page.locator("#versaoSistema")).not.toHaveText("", {
      timeout: 10000,
    });
    expect(
      await page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("f5tec_os_history_v1"))[0].cliente
            .nome,
      ),
    ).toBe("Legado sintético");
  });

test("Grafo ES de compatibilidade tem MIME correto e exclui entradas independentes de conta/portal/encaminhamento", async ({
  page,
}) => {
  const loaded = [];
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (new URL(r.url()).pathname.endsWith(".mjs"))
      loaded.push({
        path: new URL(r.url()).pathname,
        type: r.headers()["content-type"],
      });
  });
  await page.route("https://**/*", (r) => r.abort());
  await page.goto("./dark-tech/");
  await page.waitForFunction(
    () =>
      window.__f5guia &&
      window.F5TECBoot &&
      !document.getElementById("bootScreen").open,
  );
  // Entradas de páginas independentes não pertencem ao grafo do aplicativo.
  // O encaminhamento é exercitado pelo smoke do build público real.
  const entradasSeparadas = new Set([
    "modules/portal-interface.mjs",
    "modules/conta-interface.mjs",
    "modules/endereco-principal.mjs",
  ]);
  const esperados = require("../../scripts/public-files.cjs")
    .filter((f) => f.endsWith(".mjs") && !entradasSeparadas.has(f))
    .map(
      (f) => "/f5tec-pages/" + (f === "app-entry.mjs" ? "test-entry.mjs" : f),
    )
    .sort();
  const total = esperados.length;
  expect([...new Set(loaded.map((r) => r.path))].sort()).toEqual(esperados);
  expect(loaded.some((r) => r.path.endsWith("/portal-interface.mjs"))).toBe(
    false,
  );
  expect(loaded.some((r) => r.path.endsWith("/conta-interface.mjs"))).toBe(
    false,
  );
  for (const resource of loaded) {
    expect(resource.type).toContain("text/javascript");
    expect(resource.path).not.toContain("/dark-tech/");
  }
  expect(new Set(loaded.map((r) => r.path)).size).toBe(total);
  expect(
    await page.evaluate(() => ({
      hardware: __f5dados.itensHardware.length,
      key: CFG.storageKey,
    })),
  ).toEqual({ hardware: 25, key: "f5tec_darktech_os_history_v1" });
  await expect(page.locator("#cliente")).toBeVisible();
  await expect(page.locator("#cpf")).toBeHidden();
  expect(errors).toEqual([]);
});

for (const ambiente of ["./", "./dark-tech/"])
  test(`Sessão e guia ES compartilham leitura, bloqueiam envio duplicado e liberam após falha em ${ambiente}`, async ({
    page,
  }) => {
    await page.route("https://**/*", (r) => r.abort());
    await page.goto(ambiente);
    await page.waitForFunction(
      () => window.__f5guia && !document.getElementById("bootScreen").open,
    );
    expect(
      await page.evaluate(() => [typeof modoAtual, typeof enviando]),
    ).toEqual(["undefined", "undefined"]);
    await page.locator("#cliente").fill("Cliente sintético");
    await page.evaluate(() => {
      window.chamadasSinteticas = 0;
      window.envioSintetico = executarEnvioWhatsApp(async () => {
        window.chamadasSinteticas++;
        await new Promise((resolve) => {
          window.liberarEnvioSintetico = resolve;
        });
        throw new Error("falha sintética");
      }, false);
      __f5guia.atualizar();
    });
    await expect(page.locator("#flowNext")).toBeDisabled();
    expect(
      await page.evaluate(() =>
        executarEnvioWhatsApp(async () => {
          window.chamadasSinteticas++;
          return true;
        }, false),
      ),
    ).toBe(false);
    expect(await page.evaluate(() => window.chamadasSinteticas)).toBe(1);
    await page.evaluate(() => {
      window.liberarEnvioSintetico();
    });
    await expect(page.locator("#dialogoModal")).toBeVisible();
    expect(await page.evaluate(() => sessao.obterEstado().enviando)).toBe(true);
    await page
      .locator("#dialogoModal")
      .getByRole("button", { name: "OK", exact: true })
      .click();
    await page.evaluate(async () => {
      await window.envioSintetico;
      __f5guia.atualizar();
    });
    await expect(page.locator("#flowNext")).toBeEnabled();
    await expect(page.locator("#cliente")).toHaveValue("Cliente sintético");
    expect(await page.evaluate(() => sessao.obterEstado().enviando)).toBe(
      false,
    );
    await page.evaluate(() => alternarModo("tecnico"));
    await expect(page.locator("#dialogAcessoProtegido")).toBeVisible();
    expect(await page.evaluate(() => sessao.obterEstado().modoAtual)).toBe(
      "cliente",
    );
    await page.locator("#cancelarSenha").click();
    expect(
      await page.evaluate(() => sessao.obterEstado().modoProtegidoPendente),
    ).toBe(null);
  });
