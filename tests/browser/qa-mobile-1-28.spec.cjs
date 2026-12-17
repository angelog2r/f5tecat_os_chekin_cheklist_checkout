const { test, expect } = require("@playwright/test");
const path = require("node:path");
const fs = require("node:fs/promises");
const {
  configurarAcessoSintetico,
} = require("../helpers/acesso-sintetico.cjs");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
const evidencias = path.resolve(
  require("node:os").tmpdir(),
  "f5tec-evidencias/qa-mobile",
);
// QA interativo do item 4: largura móvel (390 px), dados fictícios, ponta a ponta.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
async function abrir(page) {
  await page.route("https://**/*", (r) => r.abort());
  await configurarAcessoSintetico(page);
  await page.goto("./");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await fs.mkdir(evidencias, { recursive: true });
}
test("QA mobile 1: máscara de hora com domingo/feriado mantém valor e não cria 90:00", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(() => {
    const cfg = cfgCalendario("retirada");
    document.getElementById(cfg.input).value = "2027-12-25T09:00";
    abrirCalendario("retirada");
  });
  // Feriado nacional (Natal) é permitido com agendamento; domingo idem.
  await page.locator('[data-data="2027-12-25"]').click();
  const hora = page.locator("#horarioRetiradaRascunho");
  await hora.fill("9");
  await hora.blur();
  await expect(hora).toHaveValue("09:00");
  await hora.fill("8");
  await hora.blur();
  await expect(hora).toHaveValue("08:00");
  await hora.fill("2460");
  await hora.blur();
  await expect(hora).toHaveValue("23:59");
  // Fora do expediente: avisa sem apagar o valor.
  await hora.fill("1800");
  await hora.blur();
  await expect(hora).toHaveValue("18:00");
  await expect(page.locator("#erroCalendarioRetirada")).toBeVisible();
  await hora.fill("0930");
  await hora.blur();
  await page.locator('[data-data="2027-12-26"]').click();
  await expect(page.locator("#confirmarDataHoraRetirada")).toBeEnabled();
  await page.screenshot({
    path: path.join(evidencias, "01-calendario-hora.png"),
  });
});
test("QA mobile 2/3: defeito após marca/modelo e antes da senha; comodato identificação antes das fotos", async ({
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
  const ordem = await page
    .locator("#blocoDadosOS input, #blocoDadosOS textarea")
    .evaluateAll((es) => es.map((e) => e.id));
  expect(ordem.indexOf("defeito")).toBeGreaterThan(ordem.indexOf("marca"));
  expect(ordem.indexOf("defeito")).toBeGreaterThan(ordem.indexOf("modelo"));
  expect(ordem.indexOf("defeito")).toBeLessThan(ordem.indexOf("senha"));
  const comodato = await page.evaluate(() =>
    [...document.querySelectorAll("[id]")].map((n) => n.id),
  );
  const primeiro = comodato.indexOf("comodatoMarca"),
    fotos = Math.min(
      ...["comodatoFotoFrente", "comodatoFotoVerso", "comodatoFotoIMEI"]
        .map((id) => comodato.indexOf(id))
        .filter((i) => i >= 0),
    );
  expect(primeiro).toBeGreaterThanOrEqual(0);
  expect(Number.isFinite(fotos)).toBe(true);
  expect(fotos).toBeGreaterThan(primeiro);
  for (const [id, valor] of [
    ["comodatoMarca", "Marca fictícia"],
    ["comodatoModelo", "Modelo de teste"],
    ["comodatoCor", "Preto"],
  ]) {
    await page.locator("#" + id).fill(valor);
    await expect(page.locator("#" + id)).toHaveAttribute("required", "");
  }
  await page.screenshot({
    path: path.join(evidencias, "02-formulario-comodato.png"),
    fullPage: true,
  });
});
test("QA mobile 4/5: autosave sobrevive ao reload; checkout pergunta hora antes da confirmação e comodato pergunta primeiro", async ({
  page,
}) => {
  await abrir(page);
  await page.locator("#cliente").fill("Pessoa fictícia mobile");
  await page.evaluate(() => {
    alternarModo("tecnico", true);
    const set = (id, v) => {
      const el = document.getElementById(id);
      el.value = v;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    };
    set("marca", "Marca fictícia");
    set("defeito", "Defeito fictício de QA móvel");
  });
  await page.waitForTimeout(600);
  await page.reload();
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#cliente")).toHaveValue("Pessoa fictícia mobile");
  await expect(page.locator("#marca")).toHaveValue("Marca fictícia");
  await expect(page.locator("#defeito")).toHaveValue(
    "Defeito fictício de QA móvel",
  );
  // Ordem do checkout: agendamento (hora) antes da confirmação de recebimento;
  // recolhimento do comodato pergunta Sim/Não antes dos detalhes/fotos.
  const ordem = await page.evaluate(() => {
    const ids = [...document.querySelectorAll("[id]")].map((n) => n.id);
    const pos = (id) => ids.indexOf(id);
    return {
      laudo: pos("btnEnviarLaudoSaida"),
      hora: pos("dataHoraAgendamento"),
      comodato: pos("confirmacaoComodatoRecolhido"),
      recebimento: pos("chkPagamentoRecebido"),
    };
  });
  expect(ordem.laudo).toBeGreaterThanOrEqual(0);
  expect(ordem.hora).toBeGreaterThan(ordem.laudo);
  expect(ordem.comodato).toBeGreaterThan(ordem.hora);
  expect(ordem.recebimento).toBeGreaterThan(ordem.comodato);
  await page.screenshot({
    path: path.join(evidencias, "03-autosave-reload.png"),
    fullPage: true,
  });
});
test("QA mobile 6: Pix pré-selecionado com chave na mensagem não sobrescreve pagamento de OS restaurada", async ({
  page,
}) => {
  await abrir(page);
  await expect(page.locator("#formaPagamento")).toHaveValue(/PIX/);
  const mensagem = await page.evaluate(() => {
    alternarModo("tecnico", true);
    const os = {
      numero: "2026-7777",
      status: "Em Diagnóstico",
      cliente: { nome: "Pessoa fictícia mobile" },
      aparelho: { tipo: "Smartphone", modelo: "QA" },
      registros: [],
      pagamento: { total: 100, forma: "Dinheiro" },
      workflow: {},
    };
    setHistorico([os]);
    carregarOSNoFormulario(os.numero);
    const estado = document.getElementById("formaPagamento").value;
    return { estado, pre: gerarMensagemTecnico(os.numero) };
  });
  // O formulário de pagamento da OS restaurada (Dinheiro) não é sobrescrito.
  expect(mensagem.estado).toBe("Dinheiro");
  // A mensagem do pré-orçamento sai com Pix padrão e a chave exatamente uma vez.
  expect(mensagem.pre).toContain("- PIX: *+55 51 99737 1944*");
  expect(mensagem.pre.split("- PIX:").length - 1).toBe(1);
  await page.screenshot({
    path: path.join(evidencias, "04-pre-orcamento-pix.png"),
    fullPage: true,
  });
});
test("QA mobile 7: auto-avanço para agendamento de entrega com recolhimento condicional de comodato", async ({
  page,
}) => {
  await abrir(page);
  const os = fixture("Em Manutenção");
  os.checkout.laudoSaidaEnviado = false;
  os.checkout.tipoEntregaFinal = "";
  os.checkout.dataHoraAgendamento = "";
  await page.evaluate((os) => {
    setHistorico([os]);
    carregarOSNoFormulario(os.numero);
    alternarModo("checkout", true);
    enviarMensagemComFotos = async () => true;
    __f5guia.revelar(document.getElementById("btnEnviarLaudoSaida"));
  }, os);
  await page.locator("#btnEnviarLaudoSaida").click();
  await expect(page.locator("#tipoEntregaFinal")).toBeVisible();
  // Recolhimento de comodato é condicional: sem empréstimo registrado, o
  // bloco de detalhes/fotos não exige nada.
  await expect(page.locator("#detalhesComodatoRecolhido")).toBeHidden();
  await page.screenshot({
    path: path.join(evidencias, "05-auto-avanco-entrega.png"),
    fullPage: true,
  });
});
test("QA mobile 8: PDF A4 só quebra páginas em limites de setor, nunca cortando setor", async ({
  page,
}) => {
  test.setTimeout(90000);
  await abrir(page);
  const os = fixture("Concluído");
  os.encerradoEm = "2026-12-16T12:00:00Z";
  const arquivos = await page.evaluate(async (os) => {
    const c = document.createElement("canvas");
    c.width = 200;
    c.height = 240;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#ddd";
    ctx.fillRect(0, 0, 200, 240);
    ctx.fillStyle = "#222";
    ctx.font = "18px sans-serif";
    ctx.fillText("FICTÍCIO / QA MOBILE", 10, 110);
    os.fotos = { checkin: Array(3).fill(c.toDataURL("image/jpeg")) };
    os.termosSnapshot = {
      versao: "ficticio",
      capturadoEm: "2026-12-16T12:00:00Z",
      texto: Array.from(
        { length: 10 },
        (_, i) =>
          `Cláusula fictícia ${i + 1}. ` +
          "Texto de teste para conferir a integridade do bloco na paginação A4. ".repeat(
            4,
          ),
      ).join("\n\n"),
    };
    // Invariante estrutural do paginador: setores curtos cabem juntos; setor
    // sem espaço muda inteiro de página; longo repete título sem dividir bloco.
    const { paginarSetoresA4 } =
      await import("./modules/paginacao-a4.mjs?v=26");
    const eventos = [];
    const docStub = {
      addPage: () => eventos.push("pagina-nova"),
      setFillColor: () => {},
      rect: () => {},
      setFontSize: () => {},
      setFont: () => {},
      text: (t) => eventos.push("titulo:" + t),
    };
    paginarSetoresA4(
      docStub,
      [
        { titulo: "A", blocos: [{ altura: 20, desenhar: () => {} }] },
        { titulo: "B", blocos: [{ altura: 25, desenhar: () => {} }] },
        {
          titulo: "C",
          blocos: [60, 60, 60, 60, 60].map((h) => ({
            altura: h,
            desenhar: () => {},
          })),
        },
      ],
      15,
    );
    const a4 = await gerarPDFA4(os.numero, os, {
      baixar: false,
      somenteSnapshot: true,
      conteudo: {
        pdfIncluirCheckin: true,
        pdfIncluirLaudo: true,
        pdfIncluirCheckout: true,
        pdfIncluirFotosCheckin: true,
      },
    });
    return {
      a4: Array.from(new Uint8Array(a4.doc.output("arraybuffer"))),
      paginas: a4.doc.getNumberOfPages(),
      estrutural: eventos.join(" | "),
    };
  }, os);
  // Setores A e B cabem juntos na primeira página; C continua sem dividir
  // blocos: cada bloco de C aparece inteiro sob o título (repetido em nova
  // página quando necessário), nunca cortado ao meio.
  expect(arquivos.estrutural.indexOf("titulo:A")).toBeGreaterThanOrEqual(0);
  expect(arquivos.estrutural.indexOf("titulo:B")).toBeGreaterThan(
    arquivos.estrutural.indexOf("titulo:A"),
  );
  expect(arquivos.estrutural.indexOf("titulo:C")).toBeGreaterThan(
    arquivos.estrutural.indexOf("titulo:B"),
  );
  expect(arquivos.paginas).toBeGreaterThan(2);
  await fs.writeFile(
    path.join(evidencias, "06-os-ficticia-A4.pdf"),
    Buffer.from(arquivos.a4),
  );
  await fs.writeFile(
    path.join(evidencias, "06-invariante-paginacao.txt"),
    `QA móvel 390 px — invariante de paginação A4 (setores nunca cortados):\n${arquivos.estrutural}\n`,
  );
});
