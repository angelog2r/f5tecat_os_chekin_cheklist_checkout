const { test, expect } = require("@playwright/test");
const esperados =
  require("../../modules/atendimento-dados.mjs").itensHardwarePC;
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`PC nativo: seleção imediata, fotos, rascunho e volta ao Smartphone em ${ambiente}`, async ({
    page,
  }) => {
    const erros = [];
    page.on("pageerror", (e) => erros.push(e.message));
    await page.route("https://**/*", (r) => r.abort());
    await page.goto(ambiente + "?sem-instrumentacao=1");
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    await expect(page.locator("#tipo")).toHaveValue("Smartphone");
    // O select está numa pergunta posterior do guia; força apenas a visibilidade,
    // sem substituir eventos, estado ou funções do grafo nativo.
    await page.locator("#tipo").selectOption("PC / Notebook", { force: true });
    await expect(page.locator("#listaHardware legend")).toHaveText(esperados);
    await expect(page.locator("#listaHardwareSaida legend")).toHaveText(
      esperados,
    );
    await expect(page.locator('label[for="fotoEntrada3"]')).toHaveText(
      "Tela / Monitor",
    );
    await expect(page.locator('label[for="fotoEntrada4"]')).toHaveText(
      "Teclado",
    );
    await expect(page.locator('label[for="fotoEntrada5"]')).toHaveText(
      "Portas e laterais",
    );
    await expect(page.locator('label[for="fotoEntrada6"]')).toHaveText(
      "Etiqueta / serial",
    );
    expect(
      await page
        .locator("#grp_comodato")
        .evaluate((el) => el.closest("fieldset").classList.contains("hidden")),
    ).toBe(true);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const prefixo =
            document.documentElement.dataset.ambiente === "laboratorio"
              ? "f5tec_darktech_"
              : "f5tec_";
          return JSON.parse(localStorage.getItem(prefixo + "os_rascunho_v1"))
            ?.fields?.tipo;
        }),
      )
      .toBe("PC / Notebook");
    await page.reload();
    await page.waitForFunction(
      () => !document.getElementById("bootScreen").open,
    );
    await expect(page.locator("#tipo")).toHaveValue("PC / Notebook");
    await expect(page.locator("#listaHardware legend")).toHaveText(esperados);
    await page.locator("#tipo").selectOption("Smartphone", { force: true });
    await expect(page.locator("#listaHardware legend")).toHaveCount(25);
    await expect(page.locator('label[for="fotoEntrada4"]')).toHaveText(
      "Foto 4",
    );
    expect(
      await page.evaluate(() =>
        ["alternarModo", "hardwareAtual", "estado"].filter((n) => n in window),
      ),
    ).toEqual([]);
    expect(erros).toEqual([]);
  });
  test(`PC guiado: bancada, coleta, saída e histórico sem reserva em ${ambiente}`, async ({
    page,
  }) => {
    const erros = [];
    page.on("pageerror", (e) => erros.push(e.message));
    await page.route("https://**/*", (r) => r.abort());
    await page.goto(ambiente);
    await page.waitForFunction(
      () => window.__f5guia && !document.getElementById("bootScreen").open,
    );
    await page.evaluate(() =>
      __f5guia.revelar(document.getElementById("tipo")),
    );
    await page.locator("#tipo").selectOption("PC / Notebook");
    await page.evaluate(() => {
      document.getElementById("aparelhoRecebido").checked = true;
      document.getElementById("servicoEntrega").value = "Sim";
      document.querySelector(
        'input[name="confirmacaoAgendamento"][value="Sim"]',
      ).checked = true;
      alternarModo("tecnico", true);
      atualizarCamposEntrega();
      __f5guia.revelar(document.getElementById("fotoEntrada1"));
    });
    await expect(page.locator('label[for="fotoEntrada6"]')).toBeVisible();
    await expect(page.locator("#areaComodato")).toBeHidden();
    await page.evaluate(() =>
      __f5guia.revelar(document.querySelector('input[name="hw_18"]')),
    );
    await expect(page.locator("#listaHardware legend")).toHaveText(esperados);
    await page.locator("#btnMarcarTodosOKHw").click();
    await page.locator('input[name="hw_18"][value="Defeito"]').check();
    expect(
      await page.evaluate(() => gerarRelatorioDiagnostico("hw_").defeitos),
    ).toEqual(["Sistema operacional"]);
    expect(
      await page.evaluate(
        () => registrosOS.find((r) => r.id === "checklist_hw_18").descricao,
      ),
    ).toBe("Sistema operacional");
    await page.evaluate(() => {
      const os = coletarDadosOS();
      os.numero = "2026-0001";
      setHistorico([os]);
      carregarOSNoFormulario(os.numero);
      alternarModo("checkout", true);
      __f5guia.revelar(document.getElementById("btnMarcarTodosOKOut"));
    });
    await expect(page.locator("#areaComodatoDevolucao")).toBeHidden();
    await expect(page.locator("#listaHardwareSaida legend")).toHaveText(
      esperados,
    );
    await page.locator("#btnMarcarTodosOKOut").click();
    expect(
      await page.evaluate(() => gerarRelatorioDiagnostico("out_").ok.length),
    ).toBe(19);
    await page.evaluate(() =>
      __f5guia.revelar(document.getElementById("tipoEntregaFinal")),
    );
    await page
      .locator("#tipoEntregaFinal")
      .selectOption("Tele-busca e Entrega");
    await page.evaluate(() =>
      __f5guia.revelar(document.getElementById("enderecoEntregaFinal")),
    );
    await expect(page.locator("#enderecoEntregaFinal")).toBeVisible();
    await page.evaluate(() =>
      __f5guia.revelar(document.getElementById("tipoEntregaFinal")),
    );
    await page.locator("#tipoEntregaFinal").selectOption("Retirada na loja");
    expect(
      await page.evaluate(() => coletarDadosOS().comodato.disponivel),
    ).toBe(false);
    expect(erros).toEqual([]);
  });
}
