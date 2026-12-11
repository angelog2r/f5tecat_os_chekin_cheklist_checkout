const { test, expect } = require("@playwright/test");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
async function abrir(page, ambiente) {
  await page.route("https://**/*", (route) => route.abort());
  await page.goto(ambiente);
  await page.waitForFunction(
    () =>
      window.__f5guia &&
      window.F5TECBoot &&
      !document.getElementById("bootScreen").open,
  );
}
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`QA cancelamento: Não fecha sem mentir, só uma vez em ${ambiente}`, async ({
    page,
  }) => {
    await abrir(page, ambiente);
    await page.evaluate((os) => {
      setHistorico([os]);
      carregarOSNoFormulario(os.numero);
      alternarModo("checkout", true);
      window.__resumosQA = [];
      reservarJanelaWhatsApp = () => null;
      enviarMensagemComFotos = async (_telefone, mensagem) => {
        window.__resumosQA.push(mensagem);
        return true;
      };
      window.__f5guia.revelar(
        document.getElementById("confirmacaoAparelhoTestado"),
      );
    }, fixture());
    const nao = page.locator(
      'input[name="ui_confirmacaoAparelhoTestado"][value="Não"]',
    );
    await expect(nao).toBeVisible();
    await page
      .locator('input[name="ui_confirmacaoAparelhoTestado"][value="Sim"]')
      .check();
    await nao.check();
    await expect(nao).toBeChecked();
    await page.locator("#flowNext").click();
    await expect(page.locator(".btn-submit")).toContainText(
      "Finalizar OS e enviar resumo final",
    );
    await page.locator(".btn-submit").click();
    await expect
      .poll(() => page.evaluate(() => getHistorico()[0].status))
      .toBe("Concluído");
    expect(
      await page.evaluate(
        () => getHistorico()[0].checkout.confirmacaoAparelhoTestado,
      ),
    ).toBe("Não");
    expect(
      await page.evaluate(() => getHistorico()[0].checkout.aparelhoTestado),
    ).toBe(false);
    expect(await page.evaluate(() => window.__resumosQA.length)).toBe(1);
    expect(await page.evaluate(() => window.__resumosQA[0])).toContain(
      "funcionando plenamente: *Não*",
    );
    await page.evaluate(() => enviarWhatsApp());
    expect(await page.evaluate(() => window.__resumosQA.length)).toBe(1);
  });

  test(`QA cadastro: Editar salva telefone após reload e mantém status em ${ambiente}`, async ({
    page,
  }) => {
    await abrir(page, ambiente);
    const os = fixture("Concluído");
    os.checkout.resumoFinalEnviado = true;
    await page.evaluate((os) => {
      setHistorico([os]);
      alternarModo("historico", true);
    }, os);
    await page.locator(".btn-os-edit").click();
    await expect(page.locator("#dialogoEditarCadastro")).toBeVisible();
    await expect(page.locator(".status-select")).toHaveValue("Concluído");
    await page.locator("#cadastroTelefone").fill("(51) 98888-0000");
    await page.locator("#btnSalvarCadastro").click();
    await expect(page.locator("#dialogoEditarCadastro")).not.toBeVisible();
    await expect(page.locator(".status-select")).toHaveValue("Concluído");
    await page.reload();
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    await page.evaluate(() => alternarModo("historico", true));
    await expect(page.locator(".status-select")).toHaveValue("Concluído");
    expect(await page.evaluate(() => getHistorico()[0].cliente.telefone)).toBe(
      "(51) 98888-0000",
    );
    expect(await page.evaluate(() => getHistorico()[0].atualizadoEm)).toBe(
      os.atualizadoEm,
    );
    expect(
      await page.evaluate(() => getHistorico()[0].checkout.resumoFinalEnviado),
    ).toBe(true);
    await page.locator(".btn-os-edit").click();
    await expect(page.locator("#cadastroTelefone")).toHaveValue(
      "(51) 98888-0000",
    );
    await page.locator("#btnCancelarCadastro").click();
  });
}
