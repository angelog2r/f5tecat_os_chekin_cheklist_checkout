const { test, expect } = require("@playwright/test");
const path = require("node:path");
const fs = require("node:fs/promises");
const {
  configurarAcessoSintetico,
} = require("../helpers/acesso-sintetico.cjs");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
const { VERSAO_SISTEMA } = require("../helpers/versao.cjs");
const evidencias = path.resolve(
  require("node:os").tmpdir(),
  "f5tec-evidencias/correcoes-1512",
);
async function abrir(page, nativo = false) {
  await page.route("https://**/*", (r) => r.abort());
  await configurarAcessoSintetico(page);
  await page.goto("./" + (nativo ? "?sem-instrumentacao=1" : ""));
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await fs.mkdir(evidencias, { recursive: true });
}
async function tecnico(page) {
  // O balão aberto por padrão pode cobrir o rodapé: esconde antes do clique.
  if (await page.locator("#teczinhoFala").isVisible()) {
    await page.locator("#teczinhoAvatar").click();
    await expect(page.locator("#teczinhoFala")).toBeHidden();
  }
  await page.locator("#acessoTecnico > summary").click();
  await page.locator("#entrarAssistencia").click();
  await page.locator("#senhaAbas").fill("regressao-acesso-sintetico");
  await page.locator("#formAcessoProtegido button[type=submit]").click();
  await expect(page.locator(".abas-principais")).toBeVisible();
}
test("15/12 itens 1/3/5: cliente isolado, recuperação automática e acesso por senha no rodapé", async ({
  page,
}) => {
  await abrir(page, true);
  await expect(page.locator(".mode-switch")).toBeHidden();
  await expect(page.locator("#flowProgress")).toBeHidden();
  await expect(page.locator("#flowStage")).toBeHidden();
  await expect(page.locator("#entrarAssistencia")).toBeHidden();
  await expect(page.locator("#acessoTecnico")).not.toHaveAttribute("open", "");
  await expect(page.locator("#salvarOSLocal")).toHaveCount(0);
  await page.locator("#cliente").fill("Pessoa fictícia de homologação");
  await page.locator("#flowNext").click();
  await page.waitForTimeout(600);
  await page.reload();
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#cpf")).toBeVisible();
  await expect(page.locator("#cliente")).toHaveValue(
    "Pessoa fictícia de homologação",
  );
  const ordem = await page
    .locator("#blocoDadosOS input, #blocoDadosOS textarea")
    .evaluateAll((es) => es.map((e) => e.id));
  expect(ordem.indexOf("defeito")).toBeGreaterThan(ordem.indexOf("cor"));
  expect(ordem.indexOf("defeito")).toBeLessThan(ordem.indexOf("senha"));
  await page.screenshot({
    path: path.join(evidencias, "01-cliente-sem-barra.png"),
    fullPage: true,
  });
  await tecnico(page);
  await expect(page.locator("#versaoSistema")).toHaveText(VERSAO_SISTEMA);
});
test("15/12 item 2: três calendários, domingo/feriado, máscara, limites e erros sem resumo inválido", async ({
  page,
}) => {
  await abrir(page);
  for (const chave of ["retirada", "coleta", "agendamento"]) {
    await page.evaluate((chave) => {
      const cfg = cfgCalendario(chave);
      document.getElementById(cfg.input).value = "2027-12-25T09:00";
      abrirCalendario(chave);
    }, chave);
    await page.locator('[data-data="2027-12-25"]').click();
    const hora = page.locator("#horarioRetiradaRascunho"),
      confirmar = page.locator("#confirmarDataHoraRetirada");
    for (const [entrada, esperado] of [
      ["9", "09:00"],
      ["930", "09:30"],
      ["0930", "09:30"],
    ]) {
      await hora.fill(entrada);
      await hora.blur();
      await expect(hora).toHaveValue(esperado);
      await expect(confirmar).toBeEnabled();
    }
    for (const entrada of ["0859", "1701", "2460"]) {
      await hora.fill(entrada);
      await hora.blur();
      await expect(confirmar).toBeDisabled();
      await expect(page.locator("#erroCalendarioRetirada")).toBeVisible();
      await expect(
        page.locator("#diaSemanaRetiradaRascunho"),
      ).not.toContainText(entrada.slice(0, 2) + ":" + entrada.slice(2));
    }
    await hora.fill("9");
    await hora.pressSequentially("0000000000");
    expect(
      (await hora.inputValue()).replace(/\D/g, "").length,
    ).toBeLessThanOrEqual(4);
    // Digitar 9 seguido de zeros completa 09:00 — nunca sobra 90:00.
    await expect(hora).toHaveValue("09:00");
    await expect(confirmar).toBeEnabled();
    await hora.fill("0930");
    await hora.blur();
    await page.locator('[data-data="2027-12-26"]').click();
    await expect(confirmar).toBeEnabled();
    if (chave === "retirada")
      await page.screenshot({
        path: path.join(evidencias, "02-calendario-domingo.png"),
      });
    await confirmar.click();
    expect(
      await page.evaluate(
        (chave) => document.getElementById(cfgCalendario(chave).input).value,
        chave,
      ),
    ).toBe("2027-12-26T09:30");
  }
});
test("15/12 itens 4/6/8: identificação existente, bancada travada e devolução começa por Sim/Não", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(() => {
    document.querySelector('input[name="comodato"][value^="Sim"]').checked =
      true;
    document.querySelector(
      'input[name="disponibilidadeComodato"][value="Sim"]',
    ).checked = true;
    alternarModo("tecnico", true);
    __f5guia.revelar(document.getElementById("comodatoMarca"));
  });
  await expect(page.locator("#comodatoMarca")).toBeVisible();
  for (const [id, valor] of [
    ["comodatoMarca", "Marca fictícia"],
    ["comodatoModelo", "Modelo de teste"],
    ["comodatoCor", "Preto"],
  ]) {
    await page.locator("#" + id).fill(valor);
    await expect(page.locator("#" + id)).toHaveAttribute("required", "");
  }
  await expect(page.locator("#comodatoObservacao")).not.toHaveAttribute(
    "required",
    "",
  );
  expect(await page.evaluate(() => isBancadaLiberada())).toBe(false);
  await page.screenshot({
    path: path.join(evidencias, "04-identificacao-comodato.png"),
    fullPage: true,
  });
  await page.evaluate(() => {
    alternarModo("checkout", true);
    __f5guia.revelar(document.getElementById("confirmacaoComodatoRecolhido"));
  });
  await page
    .locator('input[name="ui_confirmacaoComodatoRecolhido"][value="Não"]')
    .locator("..")
    .click();
  await expect(page.locator("#detalhesComodatoRecolhido")).toBeHidden();
  await expect(page.locator("#comodatoDevFrente")).not.toHaveAttribute(
    "required",
    "",
  );
  await page.screenshot({
    path: path.join(evidencias, "08-recolhimento-primeiro.png"),
    fullPage: true,
  });
});
test("15/12 item 9: A4 real completo com anexos fictícios, termos longos e assinatura; térmico também gera", async ({
  page,
}) => {
  test.setTimeout(90000);
  await abrir(page);
  const os = fixture("Concluído");
  os.encerradoEm = "2026-12-15T12:00:00Z";
  const arquivos = await page.evaluate(async (os) => {
    const c = document.createElement("canvas");
    c.width = 200;
    c.height = 240;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ddd";
    ctx.fillRect(0, 0, 200, 240);
    ctx.fillStyle = "#222";
    ctx.font = "18px sans-serif";
    ctx.fillText("FICTÍCIO / TESTE", 10, 110);
    const foto = c.toDataURL("image/jpeg");
    os.fotos = { checkin: Array(6).fill(foto), checkout: Array(6).fill(foto) };
    os.termosSnapshot = {
      versao: "ficticio",
      capturadoEm: "2026-12-15T12:00:00Z",
      texto: Array.from(
        { length: 18 },
        (_, i) =>
          `Cláusula fictícia ${i + 1}. ` +
          "Texto de teste para conferir a integridade do bloco na paginação A4. ".repeat(
            5,
          ),
      ).join("\n\n"),
    };
    const { contextoDocumentoOS, criarAssinaturaOS } =
      await import("./modules/assinatura-os.mjs?v=26");
    os.assinatura = criarAssinaturaOS(os, {
      nome: "Signatário fictício",
      data: "2026-12-15T12:00:00Z",
      contextoSHA256: await __f5utils.sha256(contextoDocumentoOS(os)),
      imagem: c.toDataURL("image/png"),
    });
    const opcoes = {
      baixar: false,
      somenteSnapshot: true,
      conteudo: {
        pdfIncluirCheckin: true,
        pdfIncluirLaudo: true,
        pdfIncluirCheckout: true,
        pdfIncluirFotosCheckin: true,
        pdfIncluirFotosCheckout: true,
      },
    };
    const a4 = await gerarPDFA4(os.numero, os, opcoes);
    const termico = await gerarPDFTermico(os.numero, 58, os, opcoes);
    return {
      a4: Array.from(new Uint8Array(a4.doc.output("arraybuffer"))),
      termico: Array.from(new Uint8Array(termico.doc.output("arraybuffer"))),
      paginas: a4.doc.getNumberOfPages(),
    };
  }, os);
  expect(arquivos.paginas).toBeGreaterThan(4);
  await fs.writeFile(
    path.join(evidencias, "09-os-ficticia-A4.pdf"),
    Buffer.from(arquivos.a4),
  );
  await fs.writeFile(
    path.join(evidencias, "09-os-ficticia-58mm.pdf"),
    Buffer.from(arquivos.termico),
  );
});
for (const resultado of [false, true, "erro"])
  test(`15/12 item 8: compartilhamento ${resultado === "erro" ? "falho não avança" : resultado ? "concluído avança e permite voltar" : "cancelado não avança"}`, async ({
    page,
  }) => {
    await abrir(page);
    const os = fixture("Em Manutenção");
    os.checkout.laudoSaidaEnviado = false;
    os.checkout.tipoEntregaFinal = "";
    os.checkout.dataHoraAgendamento = "";
    os.checkout.respostaAgendamentoEntrega = "Aguardando";
    await page.evaluate(
      ({ os, resultado }) => {
        setHistorico([os]);
        carregarOSNoFormulario(os.numero);
        alternarModo("checkout", true);
        enviarMensagemComFotos = async () => {
          if (resultado === "erro")
            throw new Error("Falha fictícia de compartilhamento");
          return resultado;
        };
        __f5guia.revelar(document.getElementById("btnEnviarLaudoSaida"));
      },
      { os, resultado },
    );
    await expect(page.locator("#btnEnviarLaudoSaida")).toBeVisible();
    await page.locator("#btnEnviarLaudoSaida").click();
    if (resultado === true) {
      await expect(page.locator("#tipoEntregaFinal")).toBeVisible();
      await expect(page.locator("#tipoEntregaFinal")).toHaveValue("");
      await expect(page.locator("#dataHoraAgendamento")).toHaveValue("");
      await page.screenshot({
        path: path.join(evidencias, "08-avanco-para-entrega.png"),
        fullPage: true,
      });
      await page.locator("#flowBack").click();
      await expect(page.locator("#btnEnviarLaudoSaida")).toBeVisible();
      await page.locator("#btnEnviarLaudoSaida").click();
      await expect(page.locator("#tipoEntregaFinal")).toBeVisible();
      await expect(page.locator("#tipoEntregaFinal")).toHaveValue("");
    } else {
      await expect(page.locator("#btnEnviarLaudoSaida")).toBeVisible();
      await expect(page.locator("#tipoEntregaFinal")).toBeHidden();
      await expect(page.locator("#retornoEnvioCheckout")).toContainText(
        resultado === "erro" ? "Falha fictícia" : "cancelado",
      );
    }
  });
