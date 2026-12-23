const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
const dados = {
  identificacao: "QA-SERIAL-012345",
  estadoEntrada: "Tela riscada QA",
  acessoriosEntrada: "Fonte e cabo QA",
};
async function abrir(page, ambiente) {
  await page.route("https://**/*", (route) => route.abort());
  await page.goto(ambiente);
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
}
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Aparelho: check-in guiado leva dados à assistência sem senha no link em ${ambiente}`, async ({
    page,
    context,
  }) => {
    await abrir(page, ambiente);
    await page.evaluate(() => {
      window.__mensagensEntrada = [];
      abrirWhatsApp = (url) => {
        window.__mensagensEntrada.push(url);
        return true;
      };
      reservarJanelaWhatsApp = () => null;
    });
    const valores = {
      cliente: "Cliente QA fictício",
      cpf: "0",
      telefone: "51999990000",
      marca: "Marca QA",
      modelo: "Modelo QA",
      cor: "Preto",
      senha: "SEGREDO-APENAS-MENSAGEM",
      defeito: "Nao liga QA",
    };
    for (let i = 0; i < 40; i++) {
      const atual = page.locator("[data-flow-current]");
      for (const campo of await atual
        .locator(
          "input:not([type=radio]):not([type=checkbox]):not([type=file]),textarea",
        )
        .all()) {
        const id = await campo.getAttribute("id");
        if (valores[id]) await campo.fill(valores[id]);
      }
      for (const campo of await atual.locator("select").all())
        await campo.selectOption(
          (await campo.getAttribute("id")) === "tipo" ? "Smartphone" : "Não",
        );
      const nomes = await atual
        .locator("input[type=radio]")
        .evaluateAll((es) => [...new Set(es.map((e) => e.name))]);
      for (const nome of nomes) {
        const radios = atual.locator(`input[name="${nome}"]`);
        const nao = atual.locator(`input[name="${nome}"][value="Não"]`);
        await ((await nao.count()) ? nao : radios.first()).check();
      }
      if (await atual.locator("#aceiteTermos").count())
        await atual.locator("#aceiteTermos").check();
      if (await page.locator("#flowNext").isHidden()) break;
      await page.locator("#flowNext").click();
    }
    await expect(page.locator(".btn-submit")).toBeVisible();
    expect(await page.evaluate(() => window.__mensagensEntrada.length)).toBe(0);
    await page.locator(".btn-submit").click();
    await expect(page.locator("#flowRevisao")).toBeVisible();
    await expect(page.locator("#flowRevisaoDados")).not.toContainText(
      valores.senha,
    );
    expect(await page.evaluate(() => window.__mensagensEntrada.length)).toBe(0);
    await page
      .getByRole("button", { name: "Enviar pelo WhatsApp", exact: true })
      .click();
    await expect
      .poll(() => page.evaluate(() => window.__mensagensEntrada.length))
      .toBe(1);
    const mensagem = await page.evaluate(() =>
      new URL(window.__mensagensEntrada[0]).searchParams.get("text"),
    );
    for (const valor of [dados.estadoEntrada, dados.acessoriosEntrada])
      expect(mensagem).not.toContain(valor);
    expect(mensagem).not.toContain("IMEI / número de série:");
    expect(mensagem).toContain(valores.senha);
    const salvo = await page.evaluate(() => JSON.stringify(getHistorico()));
    expect(salvo).not.toContain(valores.senha);
    const os = JSON.parse(salvo)[0];
    expect(os.aparelho).toMatchObject({
      estadoEntrada: "",
      acessoriosEntrada: "",
      identificacao: "",
    });
    expect(os.status).toBe("Pré-Check-in Recebido");
    expect(os.workflow.aparelhoRecebido).toBe(false);
    const link = mensagem.match(/https?:\/\/[^\s]+#d=[^\s]+/)[0];
    const recebido = await context.newPage();
    await recebido.route("https://**/*", (route) => route.abort());
    // O link usa a URL pública configurada; só a origem/base é trocada para o servidor isolado.
    await recebido.goto(ambiente + new URL(link).hash);
    await recebido.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    await expect(recebido.locator("#identificacaoAparelho")).toBeHidden();
    await expect(recebido.locator("#identificacaoAparelho")).toHaveValue("");
    await expect(recebido.locator("#estadoEntrada")).toHaveValue("");
    await expect(recebido.locator("#acessoriosEntrada")).toHaveValue("");
    await expect(recebido.locator("#senha")).toHaveValue("");
    expect(
      await recebido.evaluate(
        () => sessao.obterEstado().abasProtegidasDesbloqueadas,
      ),
    ).toBe(false);
    expect(
      await recebido.evaluate(
        () => document.getElementById("aparelhoRecebido").checked,
      ),
    ).toBe(false);
  });

  test(`Aparelho: PDF A4/58mm e backup restaurado em contexto novo em ${ambiente}`, async ({
    page,
    browser,
  }) => {
    await abrir(page, ambiente);
    const os = fixture("Concluído");
    os.aparelho = { ...os.aparelho, ...dados };
    await page.evaluate((os) => {
      setHistorico([os]);
      alternarModo("historico", true);
    }, os);
    const antes = await page.evaluate(() => JSON.stringify(getHistorico()));
    for (const formato of ["a4", "58mm"]) {
      await page.locator(".btn-os-pdf").click();
      await page.locator("#pdfIncluirFotosCheckin").uncheck();
      await page.locator("#pdfIncluirFotosCheckout").uncheck();
      await page
        .locator(`input[name="formatoPDF"][value="${formato}"]`)
        .check();
      const aguardando = page.waitForEvent("download");
      await page.locator("#btnSalvarPDF").click();
      const arquivo = await aguardando;
      const bytes = fs.readFileSync(await arquivo.path());
      expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
      // O térmico pode quebrar um valor entre operadores Tj. Reconstruir as
      // linhas de texto é diferente de procurar bytes contíguos no arquivo.
      const textoPDF = [
        ...bytes.toString("latin1").matchAll(/\(((?:\\.|[^\\)])*)\)\s*Tj/g),
      ]
        .map((item) => item[1].replace(/\\([\\()])/g, "$1"))
        .join(" ")
        .replace(/\s+/g, " ");
      expect(textoPDF).toContain(dados.identificacao);
      expect(textoPDF).toContain(dados.estadoEntrada);
      expect(textoPDF).toContain(dados.acessoriosEntrada);
      expect(await page.evaluate(() => JSON.stringify(getHistorico()))).toBe(
        antes,
      );
    }
    const baixando = page.waitForEvent("download");
    await page.locator("#btnBackupHistorico").click();
    const backup = await baixando;
    const arquivo = await backup.path();
    const original = JSON.parse(fs.readFileSync(arquivo, "utf8"));
    expect(original[0].aparelho).toMatchObject(dados);
    const novo = await browser.newContext();
    try {
      const restaurado = await novo.newPage();
      await abrir(restaurado, ambiente);
      await restaurado.evaluate(() => alternarModo("historico", true));
      expect(await restaurado.evaluate(() => getHistorico().length)).toBe(0);
      await restaurado.locator("#inputImportar").setInputFiles(arquivo);
      await restaurado.locator("#dialogoBotoes button[value=ok]").click();
      await expect(restaurado.locator("#dialogoMensagem")).toContainText(
        "importadas com sucesso",
      );
      await restaurado.locator("#dialogoBotoes button[value=ok]").click();
      expect(
        await restaurado.evaluate(() => JSON.stringify(getHistorico())),
      ).toBe(antes);
      await restaurado.locator("#buscaHistorico").fill(dados.identificacao);
      await expect(restaurado.locator(".os-card")).toHaveCount(1);
      await restaurado.locator(".btn-detalhes").click();
      await expect(restaurado.locator(".detalhes-os")).toContainText(
        dados.estadoEntrada,
      );
      await expect(restaurado.locator(".detalhes-os")).toContainText(
        dados.acessoriosEntrada,
      );
    } finally {
      await novo.close();
    }
  });

  test(`Aparelho: rascunho nativo recupera cadastro novo sem campos legados nem IMEI e troca perfil sem perder dados em ${ambiente}`, async ({
    page,
  }) => {
    await abrir(page, ambiente + "?sem-instrumentacao=1");
    for (const [id, valor] of [
      ["cliente", "Cliente QA"],
      ["cpf", "0"],
      ["telefone", "51999990000"],
    ]) {
      await page.locator("#" + id).fill(valor);
      await page.locator("#flowNext").click();
    }
    await page.locator("#flowNext").click();
    await page.locator("#tipo").selectOption("PC / Notebook");
    await page.locator("#flowNext").click();
    for (const [id, valor] of [
      ["marca", "Marca QA"],
      ["modelo", "Notebook QA"],
      ["cor", "Preto"],
    ]) {
      await expect(page.locator("#" + id)).toBeVisible();
      await page.locator("#" + id).fill(valor);
      await page.locator("#flowNext").click();
    }
    await expect(page.locator("#identificacaoAparelho")).toBeHidden();
    await expect(page.locator('label[for="fotoEntrada6"]')).toHaveText(
      "Etiqueta / serial",
    );
    await expect(page.locator("#fotoEntrada6")).toHaveAttribute("type", "file");
    await page.reload();
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    for (const [id, valor] of [
      ["marca", "Marca QA"],
      ["modelo", "Notebook QA"],
      ["cor", "Preto"],
    ])
      await expect(page.locator("#" + id)).toHaveValue(valor);
    // Sem acessar bindings de teste: navegar de volta ao tipo pelo guia público.
    for (let i = 0; i < 6 && !(await page.locator("#tipo").isVisible()); i++)
      await page.locator("#flowBack").click();
    await expect(page.locator("#tipo")).toBeVisible();
    await page.locator("#tipo").selectOption("Smartphone");
    await expect(
      page.locator('label[for="identificacaoAparelho"]'),
    ).toHaveCount(0);
    await expect(page.locator("#identificacaoAparelho")).toBeHidden();
    await expect(page.locator("#identificacaoAparelho")).toHaveValue("");
    await expect(page.locator("#fotoEntrada6")).toHaveAttribute("type", "file");
  });
}
