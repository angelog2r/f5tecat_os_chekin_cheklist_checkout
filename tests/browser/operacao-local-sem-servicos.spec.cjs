const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
const imagem =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==";
for (const [ambiente, forma] of [
  ["./", "PIX"],
  ["./dark-tech/", "Dinheiro"],
]) {
  test(`Operação nativa sem serviços: legado → ${forma} → PDFs/QR locais → CSV/backup/restauração em ${ambiente}`, async ({
    page,
    browser,
  }) => {
    test.setTimeout(180000);
    const externos = [],
      erros = [];
    const bloquear = async (p) => {
      p.on("pageerror", (e) => erros.push(e.message));
      await p.route("https://**/*", (r) => {
        externos.push(r.request().url());
        return r.abort();
      });
    };
    await bloquear(page);
    const os = fixture("Concluído");
    os.numero = "2026-9701";
    os.cliente.nome = "Pessoa sintética de operação local";
    os.fotos = {
      checkin: [imagem],
      checkout: [imagem],
      indices: { checkout: { fotoSaida1: 0, fotoSaida2: 0, fotoSaida7: 0 } },
    };
    const key = ambiente.includes("dark-tech")
      ? "f5tec_darktech_os_history_v1"
      : "f5tec_os_history_v1";
    await page.addInitScript(
      ({ key, os }) => {
        if (localStorage.getItem(key) === null)
          localStorage.setItem(key, JSON.stringify([os]));
      },
      { key, os },
    );
    await page.goto(ambiente + "?sem-instrumentacao=1");
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(
      JSON.stringify([os]),
    );
    expect(
      await page.evaluate(
        () => "setHistorico" in window || "__f5guia" in window,
      ),
    ).toBe(false);
    // Pré-condição explícita: base legada sintética. Importa orquestrador público
    // intacto para abrir o histórico; não testa senha real nem modifica fontes.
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
    await expect(page.locator(".os-card")).toContainText(os.cliente.nome);
    await irParaAba(page, "financeiro");
    await page.locator("#finUnidade").selectOption("mes");
    await page.locator("#finAncoraBR").fill("01/12/2026");
    await page.locator("#finAncoraBR").dispatchEvent("change");
    await page.locator("#finOS").selectOption(os.numero);
    await page.locator("#finForma").selectOption(forma);
    await page.locator("#finDataBR").fill("03/12/2026");
    await page.locator("#finQuitar").click();
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: "Confirmar quitação", exact: true })
      .click();
    await expect(page.locator("#finResumo")).toContainText(
      "Entradas efetivas: R$ 50,00",
    );
    await expect(page.locator("#finLancamentos li")).toHaveCount(1);
    const salvo = await page.evaluate((key) => localStorage.getItem(key), key);
    // Sem stub de QR, jsPDF, download, foto, rede de banco ou serviço remoto.
    await irParaAba(page, "historico");
    for (const formato of ["a4", "58mm"]) {
      await page.locator(".btn-os-pdf").click();
      await page
        .locator(`input[name="formatoPDF"][value="${formato}"]`)
        .check();
      const baixa = page.waitForEvent("download");
      await page.locator("#btnSalvarPDF").click();
      const bytes = await fs.readFile(await (await baixa).path());
      expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
      expect(bytes.length).toBeGreaterThan(2000);
      expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe(
        salvo,
      );
    }
    await irParaAba(page, "financeiro");
    const csv = page.waitForEvent("download");
    await page.locator("#finOSCSV").click();
    expect(await fs.readFile(await (await csv).path(), "utf8")).toContain(
      os.numero,
    );
    await irParaAba(page, "backup");
    const baixa = page.waitForEvent("download");
    await page.locator("#backupCompletoExportar").click();
    const buffer = await fs.readFile(await (await baixa).path()),
      backup = JSON.parse(buffer.toString());
    expect(backup.payload.ordens[0].financeiro.quitacao.forma).toBe(forma);
    expect(backup.payload.ordens[0].fotos.checkout).toEqual([imagem]);
    const contexto = await browser.newContext();
    try {
      const destino = await contexto.newPage();
      await bloquear(destino);
      await destino.goto(page.url());
      await destino.waitForFunction(
        () => window.F5TECBoot && !document.getElementById("bootScreen").open,
      );
      await destino.evaluate(async () => {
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
      await expect(destino.locator(".os-card")).toHaveCount(0);
      await irParaAba(destino, "backup");
      await destino.locator("#backupCompletoArquivo").setInputFiles({
        name: "operacao-local.json",
        mimeType: "application/json",
        buffer,
      });
      await destino
        .locator("#dialogoBotoes")
        .getByRole("button", { name: "Restaurar conjunto", exact: true })
        .click();
      await expect(destino.locator("#backupCompletoAviso")).toContainText(
        "Conjunto restaurado",
      );
      await destino.locator("#backupCompletoRecarregar").click();
      await destino.waitForFunction(
        () => window.F5TECBoot && !document.getElementById("bootScreen").open,
      );
      expect(
        JSON.parse(
          await destino.evaluate((key) => localStorage.getItem(key), key),
        ),
      ).toEqual(backup.payload.ordens);
    } finally {
      await contexto.close();
    }
    expect(externos).toEqual([]);
    expect(erros).toEqual([]);
  });
}
