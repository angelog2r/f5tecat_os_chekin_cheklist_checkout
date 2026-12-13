const { test, expect } = require("@playwright/test");

for (const ambiente of ["./", "./dark-tech/"])
  test(`Tipo antes de marca, modelo e cor no guia nativo em ${ambiente}`, async ({
    page,
  }) => {
    const erros = [];
    page.on("pageerror", (erro) => erros.push(erro.message));
    await page.route("https://**/*", (route) => route.abort());
    await page.goto(ambiente + "?sem-instrumentacao=1");
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    for (const [id, valor] of [
      ["cliente", "Cliente sintético"],
      ["cpf", "0"],
      ["telefone", "51999990000"],
    ]) {
      await expect(page.locator(`#${id}`)).toBeVisible();
      await page.locator(`#${id}`).fill(valor);
      await page.locator("#flowNext").click();
    }
    await expect(page.locator("#telefoneAdicional")).toBeVisible();
    await page.locator("#flowNext").click();
    await expect(page.locator("#tipo")).toBeVisible();
    await expect(page.locator("#tipo")).toHaveValue("Smartphone");
    await expect(page.locator("#marca")).toBeHidden();
    await page.locator("#tipo").selectOption("PC / Notebook");
    await page.locator("#flowNext").click();
    for (const [id, valor] of [
      ["marca", "Marca sintética"],
      ["modelo", "Notebook sintético"],
      ["cor", "Preto"],
    ]) {
      await expect(page.locator(`#${id}`)).toBeVisible();
      await page.locator(`#${id}`).fill(valor);
      await page.locator("#flowNext").click();
    }
    for (const id of ["estadoEntrada", "acessoriosEntrada"]) {
      await expect(page.locator(`#${id}`)).toBeVisible();
      await expect(page.locator(`#${id}`)).not.toHaveAttribute("required", "");
      await page.locator("#flowNext").click();
    }
    await expect(page.locator("#identificacaoAparelho")).toBeHidden();
    await expect(page.locator("#servicoEntrega")).toBeVisible();
    for (const id of [
      "acessoriosEntrada",
      "estadoEntrada",
      "cor",
      "modelo",
      "marca",
      "tipo",
    ]) {
      await page.locator("#flowBack").click();
      await expect(page.locator(`#${id}`)).toBeVisible();
    }
    await expect(page.locator("#tipo")).toHaveValue("PC / Notebook");
    await expect(page.locator("#marca")).toHaveValue("Marca sintética");
    await expect(page.locator("#modelo")).toHaveValue("Notebook sintético");
    await expect(page.locator("#cor")).toHaveValue("Preto");
    expect(erros).toEqual([]);
  });

for (const ambiente of ["./", "./dark-tech/"])
  test(`Ordem do formulário completo sem guia em ${ambiente}`, async ({
    page,
  }) => {
    await page.route("https://**/*", (route) => route.abort());
    await page.route("**/modules/fluxo-guiado.mjs*", (route) => route.abort());
    await page.goto(ambiente + "?sem-instrumentacao=1");
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    const ids = [
      "cliente",
      "cpf",
      "telefone",
      "telefoneAdicional",
      "tipo",
      "marca",
      "modelo",
      "cor",
    ];
    expect(
      await page
        .locator("#blocoDadosOS input, #blocoDadosOS select")
        .evaluateAll(
          (campos, ids) =>
            campos
              .filter((campo) => ids.includes(campo.id))
              .map((campo) => campo.id),
          ids,
        ),
    ).toEqual(ids);
    for (const id of ids) await expect(page.locator(`#${id}`)).toBeVisible();
    await expect(page.locator("#tipo")).toHaveValue("Smartphone");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  });
