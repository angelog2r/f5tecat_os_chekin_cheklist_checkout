const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const { test, expect } = require("@playwright/test");
const { fecharSobre } = require("../helpers/sobre.cjs");
const fs = require("node:fs/promises");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
const imagem =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==";
async function abrir(page, ambiente, externos) {
  await page.route("https://**/*", (r) => {
    externos.push(new URL(r.request().url()).origin);
    return r.abort();
  });
  // Fallback de formulário completo suportado. Domínio instrumentado para fixture/orquestradores.
  await page.route("**/modules/fluxo-guiado.mjs*", (r) => r.abort());
  await page.goto(ambiente);
  await fecharSobre(page);
  await page.addStyleTag({ url: "/f5tec-pages/test-teczinho.css" });
}
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Jornada LOCAL integrada: evidências → orçamento/aprovação → cartão/caixa → encerramento/assinatura/PDF → restauração em ${ambiente}`, async ({
    page,
    browser,
  }) => {
    test.setTimeout(300000);
    page.setDefaultTimeout(15000);
    const externos = [];
    await abrir(page, ambiente, externos);
    const os = fixture("Em Diagnóstico");
    os.numero = "2026-9801";
    os.cliente.nome = "=Pessoa sintética da jornada local";
    os.aparelho.estadoEntrada = "Risco sintético registrado na entrada";
    os.aparelho.acessoriosEntrada = "Cabo sintético";
    os.checklist.hw = Object.fromEntries(
      Array.from({ length: 25 }, (_, i) => [`hw_${i}`, "OK"]),
    );
    os.checklist.out = Object.fromEntries(
      Array.from({ length: 25 }, (_, i) => [`out_${i}`, "OK"]),
    );
    os.fotos.checkin = [imagem];
    os.fotos.checkout = [imagem];
    os.fotos.indices.checkin = { fotoFrente: 0 };
    os.diagnostico = {
      statusReparo: "Pendente",
      solucaoCustom: "Serviço sintético da jornada",
    };
    os.registros = [
      {
        id: 1,
        categoria: "Serviço",
        descricao: "Reparo sintético",
        quantidade: 2,
        valor: 100,
        desconto: 10,
        selecionado: true,
      },
    ];
    os.pagamento = { forma: "PIX", total: 190 };
    Object.assign(os.checkout, {
      financeiroAprovado: false,
      laudoSaidaEnviado: false,
      aparelhoTestado: true,
      confirmacaoAparelhoTestado: "Sim",
      servicosRealizados: "Serviço sintético executado",
    });
    // Ponto de partida declarado: OS sintética já recebida; criação/remoto têm suítes próprias.
    const entrada = await page.evaluate(async (os) => {
      setHistorico([os]);
      carregarOSNoFormulario(os.numero);
      document.getElementById("senha").value = "CREDENCIAL-NAO-PERSISTIR";
      await salvarOS("Em Diagnóstico");
      alternarModo("historico", true);
      return getHistorico()[0].evidencias.entrada;
    }, os);
    expect(entrada.dados.fotos.checkin).toEqual([imagem]);
    expect(
      await page.evaluate(() => JSON.stringify(getHistorico())),
    ).not.toContain("CREDENCIAL-NAO-PERSISTIR");
    const card = page.locator(".os-card");
    await card.locator(".os-operacao summary").click();
    await card.locator('input[placeholder="DD/MM/AAAA"]').fill("01/01/2020");
    await card.locator(".btn-operacao-prazo").click();
    await expect(card.locator(".operacao-resumo")).toContainText("Atrasada");
    await card.locator(".os-operacao summary").click();
    await card.locator("textarea").fill("Aguardando autorização sintética");
    await card.locator(".btn-operacao-parar").click();
    await expect(card.locator(".operacao-resumo")).toContainText("Parada há");
    await card.locator(".status-select").selectOption("Em Manutenção");
    await expect(page.locator("#dialogoMensagem")).toContainText("aprovação");
    await page.locator('#dialogoBotoes button[value="ok"]').click();
    await card.locator(".os-operacao summary").click();
    await card.locator(".btn-operacao-retomar").click();
    await expect(card.locator(".operacao-resumo")).not.toContainText(
      "Parada há",
    );
    // Catálogo permanece uma base separada: copiar não aprova nem paga a OS.
    await page.evaluate(() => {
      carregarOSNoFormulario("2026-9801");
      alternarModo("os", true);
    });
    await test.step("Jornada: abrir catálogo", () =>
      irParaAba(page, "catalogo"));
    await page
      .locator("#catalogoDescricao")
      .fill("Serviço do catálogo sintético");
    await page.locator("#catalogoPreco").fill("100");
    await page.locator("#catalogoSalvar").click();
    const antesCopia = await page.evaluate(() =>
      JSON.stringify(getHistorico()),
    );
    await page
      .getByRole("button", { name: "Usar no orçamento", exact: true })
      .click();
    await expect(page.locator("#descricaoRegistro")).toHaveValue(
      "Serviço do catálogo sintético",
    );
    expect(await page.evaluate(() => JSON.stringify(getHistorico()))).toBe(
      antesCopia,
    );
    await page.evaluate(async () => {
      await salvarOS("Em Orçamento");
      alternarModo("historico", true);
      gerarQRCodeDataURL = async () => null;
    });
    const antesOrcamento = await page.evaluate(() =>
      JSON.stringify(getHistorico()),
    );
    for (const formato of ["a4"]) {
      await card
        .getByRole("button", { name: "📄 PDF do orçamento", exact: true })
        .click();
      await page
        .locator(`input[name="formatoPDF"][value="${formato}"]`)
        .check();
      const arquivoP = page.waitForEvent("download");
      await page.locator("#btnSalvarPDF").click();
      const arquivo = await arquivoP;
      expect(arquivo.suggestedFilename()).toContain("Orcamento_2026-9801");
      expect(
        (await fs.readFile(await arquivo.path())).subarray(0, 4).toString(),
      ).toBe("%PDF");
      expect(await page.evaluate(() => JSON.stringify(getHistorico()))).toBe(
        antesOrcamento,
      );
    }
    const proposta = await page.evaluate(async () => {
      const r = await gerarPDFA4("2026-9801", getHistorico()[0], {
        baixar: false,
        somenteSnapshot: true,
      });
      return r.doc.internal.pages.flat().join("\n");
    });
    expect(proposta).toContain("Proposta");
    expect(proposta).toContain("novo prazo");
    expect(proposta).not.toMatch(/Garantia: [0-9]{2}\/[0-9]{2}\/[0-9]{4}/);
    const aprovado = await page.evaluate(async () => {
      carregarOSNoFormulario("2026-9801");
      document.getElementById("statusReparo").value = "Aprovado";
      // Somente transporte simulado: não envia WhatsApp nem usa provedor de fotos.
      window.__mensagensJornada = [];
      abrirWhatsApp = (url) => {
        window.__mensagensJornada.push(new URL(url).searchParams.get("text"));
        return true;
      };
      reservarJanelaWhatsApp = () => null;
      const ok = await processarOrcamentoCliente(null);
      alternarModo("historico", true);
      return { ok, os: getHistorico()[0] };
    });
    expect(aprovado.ok).toBe(true);
    expect(aprovado.os.status).toBe("Em Manutenção");
    expect(aprovado.os.pagamento.total).toBe(190);
    expect(aprovado.os.financeiro).toBeUndefined();
    expect(aprovado.os.evidencias.entrada).toEqual(entrada);
    await test.step("Jornada: abrir financeiro", () =>
      irParaAba(page, "financeiro"));
    await page.locator("#finUnidade").selectOption("mes");
    await page.locator("#finAncoraBR").fill("01/12/2026");
    await page.locator("#finAncoraBR").dispatchEvent("change");
    await expect(page.locator("#finPendentes")).toContainText("190,00");
    await page.locator("#finOS").selectOption("2026-9801");
    await page.locator("#finForma").selectOption("Cartão de Crédito");
    await page.locator("#finParcelas").selectOption("18");
    await page.locator("#finDataBR").fill("04/12/2026");
    await page.locator("#finTaxa").fill("10");
    await page.locator("#finQuitar").click();
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: "Confirmar quitação", exact: true })
      .click();
    await expect(page.locator("#finPendentes li")).toHaveCount(0);
    await expect(page.locator("#finResumo")).toContainText(
      "Entradas efetivas: R$ 0,00",
    );
    await expect(page.locator("#finRepasses")).toContainText("180,00");
    await page
      .getByRole("button", { name: "Conferir repasse 2026-9801", exact: true })
      .click();
    await page.locator("#finRepasseDataBR").fill("07/12/2026");
    await page.locator("#finRepasseSalvar").click();
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: "Registrar crédito", exact: true })
      .click();
    await page.locator("#finRepasseSalvar").click();
    await expect(page.locator("#finLancamentos li")).toHaveCount(1);
    await page.locator("#finManualValor").fill("20");
    await page.locator("#finManualTipo").selectOption("despesa");
    await page.locator("#finManualCategoria").fill("Insumo sintético");
    await page.locator("#finManualDataBR").fill("07/12/2026");
    await page.locator("#finManualSalvar").click();
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: "Registrar", exact: true })
      .click();
    await expect(page.locator("#finResumo")).toContainText(
      "Saldo do período: R$ 160,00",
    );
    await page.evaluate(async () => {
      carregarOSNoFormulario("2026-9801");
      enviarMensagemComFotos = async (_telefone, msg) => {
        window.__mensagensJornada.push(msg);
        return true;
      };
      await enviarLaudoSaidaAntecipado();
      await salvarOS("Check-out Concluído");
      alternarModo("historico", true);
    });
    expect(
      await page.evaluate(
        () => getHistorico()[0].evidencias.saida.dados.fotos.checkout,
      ),
    ).toEqual([imagem]);
    await card.locator(".status-select").selectOption("Concluído");
    const encerramento = await page.evaluate(() => ({
      em: getHistorico()[0].encerradoEm,
      garantia: calcularDataGarantia(getHistorico()[0]).toISOString(),
    }));
    expect(
      Date.parse(encerramento.garantia) - Date.parse(encerramento.em),
    ).toBe(90 * 86400000);
    await card.locator(".status-select").selectOption("Entregue");
    expect(
      await page.evaluate(() =>
        calcularDataGarantia(getHistorico()[0]).toISOString(),
      ),
    ).toBe(encerramento.garantia);
    await test.step("Jornada: abrir assinatura", () =>
      irParaAba(page, "assinatura"));
    await page.locator("#assinaturaOS").selectOption("2026-9801");
    await page.locator("#assinaturaNome").fill("Signatário sintético");
    await page.locator("#assinaturaTela").scrollIntoViewIfNeeded();
    const box = await page.locator("#assinaturaTela").boundingBox();
    await page.mouse.move(box.x + 10, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.7, box.y + box.height * 0.6, {
      steps: 10,
    });
    await page.mouse.up();
    await page.locator("#assinaturaSalvar").click();
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: "Guardar assinatura", exact: true })
      .click();
    await expect(page.locator("#assinaturaAviso")).toContainText(
      "Evidência preservada",
    );
    await page.evaluate(() => {
      gerarQRCodeDataURL = async () => null;
    });
    const antesPdf = await page.evaluate(() => JSON.stringify(getHistorico()));
    await test.step("Jornada: retornar ao histórico", () =>
      irParaAba(page, "historico"));
    await page.locator(".btn-os-pdf").click();
    await page.locator('input[name="formatoPDF"][value="a4"]').check();
    const pdfP = page.waitForEvent("download");
    await page.locator("#btnSalvarPDF").click();
    const pdf = await pdfP;
    const bytes = await fs.readFile(await pdf.path());
    expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
    expect(bytes.length).toBeGreaterThan(1000);
    expect(await page.evaluate(() => JSON.stringify(getHistorico()))).toBe(
      antesPdf,
    );
    const mensagem = await page.evaluate(() =>
      gerarMensagemCheckout("2026-9801"),
    );
    expect(mensagem).toContain("HISTÓRICO DE ATENDIMENTO");
    if (!(await page.locator("#financeiroLocal").evaluate((el) => el.open)))
      await test.step("Jornada: reabrir financeiro", () =>
        irParaAba(page, "financeiro"));
    const csvP = page.waitForEvent("download");
    await page.locator("#finOSCSV").click();
    expect(await fs.readFile(await (await csvP).path(), "utf8")).toContain(
      "'=Pessoa sintética",
    );
    await test.step("Jornada: abrir backup", () => irParaAba(page, "backup"));
    const backupP = page.waitForEvent("download");
    await page.locator("#backupCompletoExportar").click();
    const buffer = await fs.readFile(await (await backupP).path());
    const backup = JSON.parse(buffer.toString());
    expect(backup.payload.ordens[0].evidencias.entrada).toEqual(entrada);
    expect(backup.payload.catalogo).toHaveLength(1);
    expect(backup.payload.ordens[0].financeiro.repasse.centavos).toBe(18000);
    expect(backup.payload.ordens[0].assinatura.contextoSHA256).toMatch(
      /^[a-f0-9]{64}$/,
    );
    expect(buffer.toString()).not.toContain("CREDENCIAL-NAO-PERSISTIR");
    const contexto = await browser.newContext();
    try {
      const destino = await contexto.newPage();
      await abrir(destino, page.url(), externos);
      await destino.evaluate(() => alternarModo("historico", true));
      await test.step("Restauração: abrir backup", () =>
        irParaAba(destino, "backup"));
      await destino.locator("#backupCompletoArquivo").setInputFiles({
        name: "jornada-local.json",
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
      const recarregou = destino.waitForEvent("load");
      await destino.locator("#backupCompletoRecarregar").click();
      await recarregou;
      await fecharSobre(destino);
      // Recarregar exige a senha de novo; este cenário valida a restauração, não o bloqueio.
      await destino.evaluate(() => alternarModo("historico", true));
      const storageBase = ambiente.includes("dark-tech")
        ? "f5tec_darktech_os_history_v1"
        : "f5tec_os_history_v1";
      expect(
        await destino.evaluate(
          (base) =>
            JSON.parse(localStorage.getItem(base + "_catalogo_v1")).itens,
          storageBase,
        ),
      ).toEqual(backup.payload.catalogo);
      await expect
        .poll(() =>
          destino.evaluate(
            async () =>
              (
                await import("/f5tec-pages/modules/aplicacao/historico-repositorio.mjs?v=26&instrumentado=1")
              ).getHistorico().length,
          ),
        )
        .toBe(1);
      const restaurado = await destino.evaluate(async () =>
        (
          await import("/f5tec-pages/modules/aplicacao/historico-repositorio.mjs?v=26&instrumentado=1")
        ).getHistorico(),
      );
      expect(restaurado.map((os) => os.numero)).toEqual(
        backup.payload.ordens.map((os) => os.numero),
      );
      expect(restaurado[0]).toMatchObject({
        numero: "2026-9801",
        status: "Entregue",
        aparelho: { estadoEntrada: "Risco sintético registrado na entrada" },
      });
      expect(
        await destino.evaluate(async () => {
          const { getHistorico } =
            await import("/f5tec-pages/modules/aplicacao/historico-repositorio.mjs?v=26&instrumentado=1");
          const { calcularDataGarantia } =
            await import("/f5tec-pages/modules/aplicacao/mensagens.mjs?v=26");
          return calcularDataGarantia(getHistorico()[0]).toISOString();
        }),
      ).toBe(encerramento.garantia);
      await test.step("Restauração: validar financeiro", () =>
        irParaAba(destino, "financeiro"));
      await destino.locator("#finUnidade").selectOption("mes");
      await destino.locator("#finAncoraBR").fill("01/12/2026");
      await destino.locator("#finAncoraBR").dispatchEvent("change");
      await expect(destino.locator("#finResumo")).toContainText(
        "Saldo do período: R$ 160,00",
      );
      await expect(destino.locator("#finLancamentos li")).toHaveCount(2);
    } finally {
      await contexto.close();
    }
    expect(externos).toEqual([]); // Nenhum login/Supabase, upload, WhatsApp ou banco real.
  });
}
