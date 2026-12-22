const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const { test, expect } = require("@playwright/test");
const crypto = require("node:crypto"),
  fs = require("node:fs/promises");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
const base = "f5tec_os_history_v1",
  senha = "pendencias-sinteticas";
test.use({ locale: "en-US" });
function ordens() {
  const pix = fixture("Em Manutenção");
  pix.diagnostico.statusReparo = "Aprovado";
  pix.cliente.nome = "Pix fictício";
  pix.pagamento.total = 100;
  pix.fotos = {
    checkin: [],
    checkout: [],
    indices: { checkin: {}, checkout: {} },
  };
  pix.financeiro = {
    versao: 1,
    quitacao: {
      id: "q1",
      forma: "PIX",
      centavos: 10000,
      data: "2026-11-30",
      parcelas: 1,
      taxaOperadoraCentavos: 0,
    },
  };
  pix.registros = [
    {
      id: "r1",
      categoria: "Serviço",
      descricao: "Revisão QA",
      quantidade: 1,
      valor: 100,
    },
  ];
  const cartao = structuredClone(pix);
  cartao.numero = "2026-0002";
  cartao.cliente.nome = "Cartão fictício";
  cartao.pagamento.total = 200;
  cartao.registros[0].valor = 200;
  cartao.financeiro = {
    versao: 1,
    quitacao: {
      id: "q2",
      forma: "Cartão de Crédito",
      centavos: 20000,
      data: "2026-11-30",
      parcelas: 18,
      taxaOperadoraCentavos: 1000,
      repassePrevisto: "2026-12-01",
    },
    repasse: { data: "2026-12-01", centavos: 19000 },
  };
  const pendente = structuredClone(pix);
  pendente.numero = "2026-0003";
  pendente.cliente.nome = "Pendente fictício";
  delete pendente.financeiro;
  return [pix, cartao, pendente];
}
async function abrir(page, seed = []) {
  const erros = [],
    externos = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("request", (r) => {
    if (r.url().startsWith("https://")) externos.push(r.url());
  });
  await page.route("https://**/*", (r) => r.abort());
  const hash = crypto.createHash("sha256").update(senha).digest("hex");
  await page.route("**/config.mjs*", async (r) => {
    const response = await r.fetch();
    await r.fulfill({
      response,
      body: (await response.text()).replace(
        /07334386287751ba02a4588c1a0875dbd074a61bd9e6ab7c48d244eacd0c99e0/g,
        hash,
      ),
    });
  });
  await page.addInitScript(
    ({ base, seed }) => {
      if (localStorage.getItem(base) === null)
        localStorage.setItem(base, JSON.stringify(seed));
    },
    { base, seed },
  );
  await page.goto("./?sem-instrumentacao=1");
  await page.keyboard.press("Escape");
  await page.locator("#acessoTecnico > summary").click();
  await page.locator("#entrarAssistencia").click();
  await page.locator("#senhaAbas").fill(senha);
  await page.locator("#formAcessoProtegido button[type=submit]").click();
  await expect(page.locator("#tituloMenuAssistencia")).toBeVisible();
  await irParaAba(page, "historico");
  await expect(page.locator("#blocoHistorico")).toBeVisible();
  return { erros, externos };
}
async function baixar(page, id) {
  const p = page.waitForEvent("download");
  await page.locator(id).click();
  return fs.readFile(await (await p).path());
}
async function mes(page, valor) {
  await page.locator("#finUnidade").selectOption("mes");
  // Âncora é data (DD/MM/AAAA); "MM/AAAA" vira o dia 1º do mês.
  const ancora = /^\d{2}\/\d{4}$/.test(valor) ? "01/" + valor : valor;
  await page.locator("#finAncoraBR").fill(ancora);
  await page.locator("#finAtualizar").click();
}
test("10/17: caixa mensal, ticket, ranking, CSVs e exclusão ao vivo, mesmo com navegador inglês", async ({
  page,
}) => {
  const c = await abrir(page, ordens());
  await irParaAba(page, "financeiro");
  await mes(page, "11/2026");
  await expect(page.locator("#finResumo")).toContainText("100,00");
  await expect(page.locator("#finRelatorio")).toContainText("150,00");
  await expect(page.locator("#finRanking")).toContainText("300,00");
  await expect(page.locator("#finPendentes")).toContainText("2026-0003");
  const nov = (await baixar(page, "#finCSV")).toString();
  expect(nov).toContain("2026-11-30");
  expect(nov).not.toContain("Repasse líquido");
  await mes(page, "12/2026");
  await expect(page.locator("#finResumo")).toContainText("190,00");
  await expect(page.locator("#finRelatorio")).toContainText(
    "sem quitações no período",
  );
  const dez = (await baixar(page, "#finCSV")).toString();
  expect(dez).toContain('"190,00"');
  expect(dez).not.toContain("2026-11-30");
  const resumo = (await baixar(page, "#finResumoCSV")).toString();
  expect(resumo).toContain('"2026-12-01 (mes)"');
  expect(resumo).toContain("Pendências — toda a base");
  const todas = (await baixar(page, "#finOSCSV")).toString();
  expect(todas).toContain("Pix fictício");
  expect(todas).toContain("2026-0003");
  const itens = (await baixar(page, "#finItensCSV")).toString();
  expect(itens).toContain("Revisão QA");
  expect(itens).toContain('"200,00"');
  await irParaAba(page, "historico");
  await page
    .locator(".os-card")
    .filter({ hasText: "2026-0003" })
    .locator(".btn-os-delete")
    .click();
  await page
    .locator("#dialogoBotoes")
    .getByRole("button", { name: "Excluir", exact: true })
    .click();
  await irParaAba(page, "financeiro");
  await expect(page.locator("#finPendentes")).not.toContainText("2026-0003");
  expect(c.erros).toEqual([]);
  expect(c.externos).toEqual([]);
});
test("13/17: dinheiro inválido fica junto ao campo e não grava; datas BR rejeitam dia impossível", async ({
  page,
}) => {
  const c = await abrir(page, ordens());
  await irParaAba(page, "financeiro");
  const antes = await page.evaluate(
    (b) => localStorage.getItem(b + "_financeiro_v1"),
    base,
  );
  await page.locator("#finManualValor").fill("1,234");
  await page.locator("#finManualSalvar").click();
  await expect(page.locator("#finManualValor")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.locator("#dialogoBotoes")).not.toBeVisible();
  expect(
    await page.evaluate(
      (b) => localStorage.getItem(b + "_financeiro_v1"),
      base,
    ),
  ).toBe(antes);
  await page.locator("#finManualDataBR").fill("31/02/2026");
  await page.locator("#finManualValor").click();
  await expect(page.locator("#finManualDataBR")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.locator("#finManualData")).toHaveValue("");
  await page.locator("#finManualDataBR").fill("18/12/2026");
  await page.locator("#finManualValor").click();
  await expect(page.locator("#finManualData")).toHaveValue("2026-12-18");
  expect(c.erros).toEqual([]);
  expect(c.externos).toEqual([]);
});
test("15/17: cadastro offline de feriado anual/móvel, validação de agenda e backup isolado", async ({
  page,
  browser,
}) => {
  test.setTimeout(90000);
  const c = await abrir(page, ordens());
  await irParaAba(page, "quadro");
  await irParaAba(page, "calendario");
  await page
    .getByText("Feriados e fechamentos locais (offline)", { exact: true })
    .click();
  await page
    .locator("#gestaoFeriadoForm [name=nome]")
    .fill("Feriado estadual conferido QA");
  await page.locator("#gestao_dataBR").fill("20/09/2026");
  await page.locator("#gestaoFeriadoForm [name=anual]").selectOption("Sim");
  await page.locator("#gestaoFeriadoForm button[type=submit]").click();
  await expect(page.locator("#gestaoConteudo")).toContainText(
    "Feriado estadual conferido QA",
  );
  await page
    .getByText("Feriados e fechamentos locais (offline)", { exact: true })
    .click();
  await page
    .locator("#gestaoFeriadoForm [name=nome]")
    .fill("Carnaval municipal QA");
  await page
    .locator("#gestaoFeriadoForm [name=regra]")
    .selectOption("carnaval-terca");
  await page.locator("#gestaoFeriadoForm button[type=submit]").click();
  await expect(page.locator("#gestaoConteudo")).toContainText(
    "Carnaval municipal QA",
  );
  const avisos = await page.evaluate(async () => {
    const { avisoDiaComercial } =
      await import("./modules/aplicacao/calendario.mjs?v=26");
    return [
      avisoDiaComercial("2027-09-20"),
      avisoDiaComercial("2027-02-09"),
      avisoDiaComercial("2027-03-26"),
    ];
  });
  expect(avisos).toEqual(["", "", ""]);
  const origem = await page.evaluate(
    (b) => JSON.parse(localStorage.getItem(b + "_gestao_local_v1")),
    base,
  );
  expect(origem.feriados).toHaveLength(2);
  await page.locator("#gestao_osSelecionada").selectOption("2026-0001");
  await page.locator("#gestao_inicioBR").fill("20/09/2027 10:00");
  // Os feriados deixaram na tela este mesmo aviso. Sem limpá-lo, a espera
  // abaixo passa antes de o agendamento gravar (a gravação aguarda a Web Lock).
  await page.locator("#gestaoAviso").evaluate((el) => (el.textContent = ""));
  await page.locator("#gestaoAgendaForm button[type=submit]").click();
  await expect(page.locator("#gestaoAviso")).toContainText(
    "salva somente neste navegador",
  );
  expect(
    await page.evaluate(
      (b) =>
        JSON.parse(localStorage.getItem(b + "_gestao_local_v1")).agenda.length,
      base,
    ),
  ).toBe(1);
  origem.agenda = await page.evaluate(
    (b) => JSON.parse(localStorage.getItem(b + "_gestao_local_v1")).agenda,
    base,
  );
  await irParaAba(page, "backup");
  const buffer = await baixar(page, "#backupCompletoExportar");
  const contexto = await browser.newContext({
    baseURL: test.info().project.use.baseURL,
    locale: "en-US",
  });
  try {
    const destino = await contexto.newPage();
    await abrir(destino);
    await irParaAba(destino, "backup");
    await destino.locator("#backupCompletoArquivo").setInputFiles({
      name: "feriados-qa.json",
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
    expect(
      await destino.evaluate(
        (b) => JSON.parse(localStorage.getItem(b + "_gestao_local_v1")),
        base,
      ),
    ).toEqual(origem);
  } finally {
    await contexto.close();
  }
  expect(c.erros).toEqual([]);
  expect(c.externos).toEqual([]);
});
