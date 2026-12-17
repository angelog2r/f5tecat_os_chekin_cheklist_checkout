const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const { test, expect } = require("@playwright/test");
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Financeiro: correção auditável, filtro sem receber, legado conciliado e exclusão protegida em ${ambiente}`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    await page.route("https://**/*", (r) => r.abort());
    await page.goto(ambiente);
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    await page.evaluate(() => {
      const os = {
        numero: "2026-9901",
        status: "Em Manutenção",
        cliente: { nome: "QA fictício" },
        pagamento: { total: 100 },
        financeiro: {
          versao: 1,
          quitacao: {
            id: "q1",
            forma: "PIX",
            centavos: 10000,
            data: "2026-12-03",
            parcelas: 1,
            taxaOperadoraCentavos: 0,
          },
        },
      };
      setHistorico(
        [
          os,
          {
            ...os,
            numero: "2026-9902",
            financeiro: undefined,
            workflow: {
              recebimentos: [
                {
                  id: "legado1",
                  forma: "Cartão de Crédito",
                  centavos: 10000,
                  data: "2026-12-03T12:00:00Z",
                },
              ],
            },
          },
        ].map((o) => JSON.parse(JSON.stringify(o))),
      );
      localStorage.setItem(
        CFG.storageKey + "_financeiro_v1",
        JSON.stringify({
          formato: 1,
          itens: [
            {
              id: "m1",
              tipo: "despesa",
              centavos: 1000,
              forma: "PIX",
              data: "2026-12-03",
              categoria: "QA erro",
              vinculo: "",
              observacao: "Fictício",
            },
          ],
        }),
      );
      alternarModo("historico", true);
    });
    await irParaAba(page, "financeiro");
    await page.locator("#finUnidade").selectOption("mes");
    await page.locator("#finAncoraBR").fill("01/12/2026");
    await page.locator("#finAncoraBR").dispatchEvent("change");
    await expect(page.locator("#finResumo")).toContainText(
      "Saldo do período: R$ 90,00",
    );
    await page.locator("#finCorrecaoRegistro").selectOption("os:2026-9901");
    await page
      .locator("#finCorrecaoMotivo")
      .fill("Forma registrada por engano, deveria ser dinheiro");
    await page.locator("#finCorrecaoSalvar").click();
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: "Confirmar correção", exact: true })
      .click();
    await expect(page.locator("#finCorrecoes")).toContainText("q1");
    await expect(page.locator("#finPendentes")).toContainText("2026-9901");
    await irParaAba(page, "historico");
    await page.locator("#filtroSituacaoHistorico").selectOption("sem-receber");
    await expect(page.locator("#painelResultadoOS")).toContainText(
      "1 de 1 OS filtradas",
    );
    await irParaAba(page, "financeiro");
    await page.locator("#finOS").selectOption("2026-9901");
    await page.locator("#finForma").selectOption("Dinheiro");
    await page.locator("#finDataBR").fill("03/12/2026");
    await page.locator("#finQuitar").click();
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: "Confirmar quitação", exact: true })
      .click();
    await irParaAba(page, "historico");
    await expect(page.locator("#painelResultadoOS")).toContainText(
      "0 de 0 OS filtradas",
    );
    await irParaAba(page, "financeiro");
    await page.locator("#finCorrecaoRegistro").selectOption("manual:m1");
    await page
      .locator("#finCorrecaoMotivo")
      .fill("Despesa de teste registrada por engano");
    await page.locator("#finCorrecaoSalvar").click();
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: "Confirmar correção", exact: true })
      .click();
    await expect(page.locator("#finResumo")).toContainText(
      "Saldo do período: R$ 100,00",
    );
    await page
      .locator("#finLegadoRecebimento")
      .selectOption("2026-9902|legado1");
    await page.locator("#finRepasseDataBR").fill("04/12/2026");
    await page.locator("#finRepasseValor").fill("90");
    await page.locator("#finRepasseSalvar").click();
    await page
      .locator("#dialogoBotoes")
      .getByRole("button", { name: "Confirmar crédito legado", exact: true })
      .click();
    await expect(page.locator("#finResumo")).toContainText(
      "Saldo do período: R$ 190,00",
    );
    expect(
      await page.evaluate(async () => {
        try {
          await excluirOS("2026-9901");
          return "apagou";
        } catch (e) {
          return e.message;
        }
      }),
    ).toContain("histórico financeiro");
    await page.reload();
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    expect(
      await page.evaluate(() => ({
        correcoes: getHistorico()[0].financeiro.correcoes.length,
        forma: getHistorico()[0].financeiro.quitacao.forma,
        legado: getHistorico()[1].financeiro.conciliacoesLegadas[0].centavos,
      })),
    ).toEqual({ correcoes: 1, forma: "Dinheiro", legado: 9000 });
  });
}
