const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
const imagem =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==";
const principal = "f5tec_os_history_v1";
const dark = "f5tec_darktech_os_history_v1";
function ordem(numero, nome) {
  const os = fixture("Concluído");
  os.numero = numero;
  os.cliente.nome = nome;
  os.fotos.checkout = [imagem];
  return os;
}
async function iniciar(context, ambiente) {
  const page = await context.newPage();
  const erros = [],
    externos = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.route("https://**/*", (r) => {
    externos.push(r.request().url());
    return r.abort();
  });
  await page.goto(
    new URL(
      ambiente + "?sem-instrumentacao=1",
      "http://127.0.0.1:5174/f5tec-pages/",
    ).href,
  );
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  expect(
    await page.evaluate(() => "setHistorico" in window || "__f5guia" in window),
  ).toBe(false);
  // Somente navegação por orquestrador público intacto; não homologa senha visual.
  await page.evaluate(async () => {
    const base =
      document.documentElement.dataset.ambiente === "laboratorio"
        ? "../"
        : "./";
    const { alternarModo } = await import(
      new URL(
        base + "modules/aplicacao/acesso-navegacao.mjs?v=26",
        location.href,
      ).href
    );
    alternarModo("historico", true);
  });
  return { page, erros, externos };
}
async function semear(context, dados) {
  // Pré-condição declarada: apenas bases sintéticas, sem alterar módulos servidos.
  await context.addInitScript((dados) => {
    for (const [key, value] of Object.entries(dados))
      if (localStorage.getItem(key) === null)
        localStorage.setItem(key, JSON.stringify(value));
  }, dados);
}
async function ler(page, key) {
  return page.evaluate((key) => localStorage.getItem(key), key);
}
async function bases(page) {
  return page.evaluate(() =>
    Object.fromEntries(
      Object.entries(localStorage).filter(([k]) =>
        /^(f5tec_os_history_v1|f5tec_darktech_os_history_v1)/.test(k),
      ),
    ),
  );
}
async function confirmar(page, nome) {
  await page
    .locator("#dialogoBotoes")
    .getByRole("button", { name: nome, exact: true })
    .click();
}
async function mes(page) {
  await irParaAba(page, "financeiro");
  await page.locator("#finUnidade").selectOption("mes");
  await page.locator("#finAncoraBR").fill("01/12/2026");
  await page.locator("#finAncoraBR").dispatchEvent("change");
}
async function despesa(page) {
  await page.locator("#finManualTipo").selectOption("despesa");
  await page.locator("#finManualValor").fill("7");
  await page.locator("#finManualCategoria").fill("Insumo sintético");
  await page.locator("#finManualDataBR").fill("07/12/2026");
  await page.locator("#finManualSalvar").click();
  await confirmar(page, "Registrar");
  await expect(page.locator("#finAviso")).toContainText(
    "Lançamento efetivo registrado",
  );
}
async function exportar(page) {
  const download = page.waitForEvent("download");
  await page.locator("#backupCompletoExportar").click();
  return fs.readFile(await (await download).path());
}
async function importar(page, buffer) {
  await page.locator("#backupCompletoArquivo").setInputFiles({
    name: "sintetico.json",
    mimeType: "application/json",
    buffer,
  });
}
for (const [ambiente, key, outra] of [
  ["./", principal, dark],
  ["./dark-tech/", dark, principal],
]) {
  test(`Nativo: cartão 18x, cancelamentos, repasse, período e reabertura sem duplicação em ${ambiente}`, async ({
    context,
  }) => {
    test.setTimeout(150000);
    const os = ordem("2026-9601", "Pessoa sintética cartão");
    const sentinela = [ordem("2026-9602", "Base separada não exportável")];
    await semear(context, { [key]: [os], [outra]: sentinela });
    const { page, erros, externos } = await iniciar(context, ambiente);
    await mes(page);
    await page.locator("#finOS").selectOption(os.numero);
    await page.locator("#finForma").selectOption("Cartão de Crédito");
    await page.locator("#finParcelas").selectOption("18");
    await page.locator("#finDataBR").fill("04/12/2026");
    await page.locator("#finTaxa").fill("5");
    const antes = await bases(page);
    await page.locator("#finQuitar").click();
    await confirmar(page, "Cancelar");
    expect(await bases(page)).toEqual(antes);
    await page.locator("#finQuitar").click();
    await confirmar(page, "Confirmar quitação");
    await expect(page.locator("#finPendentes li")).toHaveCount(0);
    await expect(page.locator("#finLancamentos li")).toHaveCount(0);
    await expect(page.locator("#finResumo")).toContainText(
      "Entradas efetivas: R$ 0,00",
    );
    await expect(page.locator("#finRepasses")).toContainText("45,00");
    const quitada = JSON.parse(await ler(page, key))[0];
    expect(quitada.status).toBe(os.status);
    expect(quitada.checkout).toEqual(os.checkout);
    expect(quitada.financeiro.quitacao).toMatchObject({
      parcelas: 18,
      centavos: 5000,
      taxaOperadoraCentavos: 500,
    });
    await page
      .getByRole("button", {
        name: "Conferir repasse " + os.numero,
        exact: true,
      })
      .click();
    await page.locator("#finRepasseDataBR").fill("07/12/2026");
    const antesRepasse = await ler(page, key);
    await page.locator("#finRepasseSalvar").click();
    await confirmar(page, "Cancelar");
    expect(await ler(page, key)).toBe(antesRepasse);
    await page.locator("#finRepasseSalvar").click();
    await confirmar(page, "Registrar crédito");
    await expect(page.locator("#finResumo")).toContainText(
      "Entradas efetivas: R$ 45,00",
    );
    await page.locator("#finRepasseSalvar").click();
    await expect(page.locator("#finAviso")).toContainText(
      "Nenhum lançamento foi duplicado",
    );
    await expect(page.locator("#finLancamentos li")).toHaveCount(1);
    await despesa(page);
    await expect(page.locator("#finResumo")).toContainText(
      "Saldo do período: R$ 38,00",
    );
    const salvo = await bases(page);
    await page.locator("#finUnidade").selectOption("mes");
    await page.locator("#finAncoraBR").fill("01/11/2026");
    await page.locator("#finAncoraBR").dispatchEvent("change");
    await expect(page.locator("#finLancamentos li")).toHaveCount(0);
    await expect(page.locator("#finResumo")).toContainText(
      "Saldo do período: R$ 0,00",
    );
    // Reabertura real em outra aba do mesmo perfil, sem instrumentar o domínio.
    const reaberta = await iniciar(context, ambiente);
    await mes(reaberta.page);
    await expect(reaberta.page.locator("#finLancamentos li")).toHaveCount(2);
    await expect(reaberta.page.locator("#finResumo")).toContainText(
      "Saldo do período: R$ 38,00",
    );
    expect(await bases(reaberta.page)).toEqual(salvo);
    await irParaAba(reaberta.page, "backup");
    const backup = JSON.parse((await exportar(reaberta.page)).toString());
    expect(backup.payload.ordens).toHaveLength(1);
    expect(backup.payload.ordens[0].numero).toBe(os.numero);
    expect(backup.payload.manuais).toHaveLength(1);
    expect(backup.payload.manuais[0].centavos).toBe(700);
    expect(JSON.stringify(backup)).not.toContain(
      "Base separada não exportável",
    );
    expect(await ler(page, outra)).toBe(JSON.stringify(sentinela));
    expect([
      ...erros,
      ...reaberta.erros,
      ...externos,
      ...reaberta.externos,
    ]).toEqual([]);
  });

  test(`Nativo: backup adulterado/cancelado/concorrente preserva base e restauração guarda anterior em ${ambiente}`, async ({
    context,
    browser,
  }) => {
    test.setTimeout(180000);
    const os = ordem("2026-9501", "Origem sintética do backup");
    await semear(context, { [key]: [os] });
    const origem = await iniciar(context, ambiente);
    await irParaAba(origem.page, "backup");
    const buffer = await exportar(origem.page);
    const exportado = JSON.parse(buffer.toString());
    const destinoContext = await browser.newContext();
    try {
      const sentinela = ordem(
        "2026-9502",
        "Anterior sintética que deve ser protegida",
      );
      const separada = [ordem("2026-9503", "Outro ambiente intacto")];
      await semear(destinoContext, { [key]: [sentinela], [outra]: separada });
      const destino = await iniciar(destinoContext, ambiente);
      const p = destino.page;
      const downloads = [];
      p.on("download", (d) => downloads.push(d.suggestedFilename()));
      await irParaAba(p, "backup");
      const antes = await bases(p);
      const adulterado = structuredClone(exportado);
      adulterado.payload.ordens[0].cliente.nome =
        "Alterado sem atualizar integridade";
      await importar(p, Buffer.from(JSON.stringify(adulterado)));
      await expect(p.locator("#backupCompletoAviso")).toContainText(
        "Integridade do backup inválida",
      );
      expect(await bases(p)).toEqual(antes);
      await expect(p.locator("#dialogoBotoes")).toBeHidden();
      await importar(p, buffer);
      await confirmar(p, "Cancelar");
      expect(await bases(p)).toEqual(antes);
      expect(downloads).toEqual([]);
      // Enquanto a confirmação está aberta, uma segunda aba registra despesa
      // pela própria UI. A restauração não pode atropelar essa alteração.
      await importar(p, buffer);
      await expect(p.locator("#dialogoBotoes")).toBeVisible();
      const concorrente = await iniciar(destinoContext, ambiente);
      await mes(concorrente.page);
      await despesa(concorrente.page);
      const alterada = await bases(concorrente.page);
      await confirmar(p, "Restaurar conjunto");
      await expect(p.locator("#backupCompletoAviso")).toContainText(
        "A base mudou durante a operação",
      );
      expect(await bases(p)).toEqual(alterada);
      expect(downloads).toEqual([]);
      // Nova tentativa captura o estado atual e baixa a cópia anterior real.
      await importar(p, buffer);
      const baixaAnterior = p.waitForEvent("download");
      await confirmar(p, "Restaurar conjunto");
      const arquivo = await baixaAnterior;
      expect(arquivo.suggestedFilename()).toBe(
        "f5tec_completo_antes_restauracao.json",
      );
      const anterior = JSON.parse(
        await fs.readFile(await arquivo.path(), "utf8"),
      );
      expect(anterior.payload.ordens[0].numero).toBe(sentinela.numero);
      expect(anterior.payload.manuais[0].centavos).toBe(700);
      await expect(p.locator("#backupCompletoAviso")).toContainText(
        "Conjunto restaurado",
      );
      await expect(p.locator("#backupCompletoExportar")).toBeDisabled();
      expect(JSON.parse(await ler(p, key))).toEqual(exportado.payload.ordens);
      expect(await ler(p, outra)).toBe(JSON.stringify(separada));
      expect(await ler(origem.page, key)).toBe(JSON.stringify([os]));
      await p.locator("#backupCompletoRecarregar").click();
      await p.waitForFunction(
        () => window.F5TECBoot && !document.getElementById("bootScreen").open,
      );
      expect(JSON.parse(await ler(p, key))).toEqual(exportado.payload.ordens);
      expect([
        ...origem.erros,
        ...destino.erros,
        ...concorrente.erros,
        ...origem.externos,
        ...destino.externos,
        ...concorrente.externos,
      ]).toEqual([]);
    } finally {
      await destinoContext.close();
    }
  });
}
