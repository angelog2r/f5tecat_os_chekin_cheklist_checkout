const { test, expect } = require("@playwright/test");
const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const {
  configurarAcessoSintetico,
} = require("../helpers/acesso-sintetico.cjs");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
// QA interativo móvel da 1.29: fechamento caindo sozinho no financeiro,
// gráfico trocando períodos/visões, quebra conferindo com os itens e revenda
// completa. Dados fictícios; largura de celular (390 px).
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

async function abrir(page) {
  await page.route("https://**/*", (r) => r.abort());
  await configurarAcessoSintetico(page);
  await page.goto("./");
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    alternarModo("historico", true);
  });
}
function osComVenda() {
  const os = fixture("Em Diagnóstico");
  os.numero = "2026-9810";
  os.cliente.nome = "=Pessoa sintética QA 1.29";
  os.diagnostico = {
    statusReparo: "Pendente",
    solucaoCustom: "Serviço sintético da QA 1.29",
  };
  os.fotos.checkin = [os.fotos.checkout[0]];
  os.fotos.indices.checkin = { fotoFrente: 0 };
  os.checklist.hw = Object.fromEntries(
    Array.from({ length: 25 }, (_, i) => [`hw_${i}`, "OK"]),
  );
  os.registros = [
    {
      id: 1,
      categoria: "Peça",
      descricao: "Tela sintética",
      quantidade: 1,
      valor: 250,
      selecionado: true,
    },
    {
      id: 2,
      categoria: "Serviço",
      descricao: "Troca de tela (mão de obra)",
      quantidade: 1,
      valor: 120,
      naturezaRegistro: "mao-de-obra",
      selecionado: true,
    },
    {
      id: 3,
      categoria: "Serviço",
      descricao: "Reballing terceirizado",
      quantidade: 1,
      valor: 80,
      naturezaRegistro: "custo-repassado",
      selecionado: true,
    },
  ];
  os.pagamento = { forma: "PIX", total: 450 };
  os.checkout = {
    ...os.checkout,
    financeiroAprovado: false,
    laudoSaidaEnviado: false,
    servicosRealizados: "Serviços sintéticos executados",
  };
  return os;
}

test("QA 1.29-1/3: fechamento cai sozinho no financeiro; gráfico troca períodos/visões; quebra confere com itens", async ({
  page,
}) => {
  test.setTimeout(120000);
  await abrir(page);
  const resultado = await page.evaluate(async (os) => {
    setHistorico([os]);
    carregarOSNoFormulario(os.numero);
    document.getElementById("senha").value = "CREDENCIAL-NAO-PERSISTIR";
    await salvarOS("Em Diagnóstico");
    await salvarOS("Em Orçamento");
    alternarModo("historico", true);
    carregarOSNoFormulario(os.numero);
    document.getElementById("statusReparo").value = "Aprovado";
    window.__mensagensQA = [];
    abrirWhatsApp = (url) => {
      window.__mensagensQA.push(url);
      return true;
    };
    reservarJanelaWhatsApp = () => null;
    const ok = await processarOrcamentoCliente(null);
    const noFechamento = getHistorico()[0].venda;
    await salvarOS("Check-out Concluído");
    alternarModo("historico", true);
    return { ok, noFechamento, depois: getHistorico()[0].venda };
  }, osComVenda());
  expect(resultado.ok).toBe(true);
  // Venda espelhada automaticamente no fechamento do orçamento final, sem
  // lançamento manual: peças + terceirizado = custo; mão de obra = lucro.
  expect(resultado.noFechamento.dataVenda).toBeTruthy();
  expect(resultado.noFechamento.itens).toHaveLength(3);
  expect(resultado.noFechamento.totalCentavos).toBe(45000);
  expect(resultado.noFechamento.custoRepassadoCentavos).toBe(33000);
  expect(resultado.noFechamento.lucroMaoDeObraCentavos).toBe(12000);
  // O salvo posterior preserva a mesma venda.
  expect(resultado.depois.dataVenda).toBe(resultado.noFechamento.dataVenda);
  await irParaAba(page, "financeiro");
  await page.locator("#finUnidade").selectOption("dia");
  const agora = new Date();
  const ancoraHoje = `${String(agora.getDate()).padStart(2, "0")}/${String(agora.getMonth() + 1).padStart(2, "0")}/${agora.getFullYear()}`;
  await page.locator("#finAncoraBR").fill(ancoraHoje);
  await page.locator("#finAncoraBR").dispatchEvent("change");
  await expect(page.locator("#finResumoVendas")).toContainText("450,00");
  await expect(page.locator("#finResumoVendas")).toContainText("330,00");
  await expect(page.locator("#finResumoVendas")).toContainText("120,00");
  // Gráfico presente; períodos e visões trocam sem erro e voltam iguais.
  await expect(
    page.locator("#finGrafico .grafico-barra").first(),
  ).toBeVisible();
  const barrasDia = await page.locator("#finGrafico .grafico-barra").count();
  // 1 dia = 1 barra empilhada (um retângulo por segmento: custo/lucro).
  expect(barrasDia).toBeGreaterThanOrEqual(1);
  await page.locator("#finUnidade").selectOption("ano");
  await page.locator("#finUnidade").dispatchEvent("change");
  await expect(
    page.locator("#finGrafico .grafico-barra").first(),
  ).toBeVisible();
  expect(
    await page.locator("#finGrafico .grafico-barra").count(),
  ).toBeGreaterThanOrEqual(1);
  await page.locator("#finVisao").selectOption("recebido");
  await page.locator("#finVisao").dispatchEvent("change");
  await expect(
    page.locator("#finGrafico .grafico-barra").first(),
  ).toBeVisible();
  await page.locator("#finVisao").selectOption("vendido");
  await page.locator("#finVisao").dispatchEvent("change");
  await page.locator("#finUnidade").selectOption("dia");
  await page.locator("#finUnidade").dispatchEvent("change");
  expect(await page.locator("#finGrafico .grafico-barra").count()).toBe(
    barrasDia,
  );
  // Quebra por clique confere com os itens autorizados.
  await page.locator("#finGrafico .grafico-barra").first().click();
  await expect(page.locator("#finGrafico .grafico-detalhe")).toContainText(
    "450,00",
  );
  await expect(page.locator("#finGrafico .grafico-detalhe")).toContainText(
    "330,00",
  );
  await expect(page.locator("#finGrafico .grafico-detalhe")).toContainText(
    "120,00",
  );
});

test("QA 1.29-4: revenda completa entra no estoque, na venda e no mesmo gráfico", async ({
  page,
}) => {
  test.setTimeout(120000);
  await abrir(page);
  await irParaAba(page, "financeiro");
  await page.locator("#finUnidade").selectOption("dia");
  await page.locator("#finAncoraBR").fill("01/12/2026");
  await page.locator("#finAncoraBR").dispatchEvent("change");
  // Compra + custo (peça) + preços de mercado/pretendido.
  await page.locator("#RevNome").fill("Aparelho revenda QA 1.29");
  await page.locator("#RevCompraDataBR").fill("02/11/2026");
  await page.locator("#RevCompraValor").fill("350,00");
  await page.locator("#RevMercado").fill("900,00");
  await page.locator("#RevPretendido").fill("850,00");
  await page.locator("#RevCustoTipo").selectOption("peca");
  await page.locator("#RevCustoDesc").fill("Placa sintética");
  await page.locator("#RevCustoValor").fill("120,00");
  await page.locator("#RevCustoDataBR").fill("05/11/2026");
  await page.locator("#RevCustoAdicionar").click();
  await expect(page.locator("#RevCustos li")).toHaveCount(1);
  await page.locator("#RevSalvar").click();
  await expect(page.locator("#RevAviso")).toContainText("Aparelho registrado");
  // Não vendida = estoque com custo acumulado (350 + 120 = 470,00).
  await expect(page.locator("#RevEstoque li")).toHaveCount(1);
  await expect(page.locator("#RevEstoque li")).toContainText("470,00");
  // Registrar a venda (Pix, 01/12/2026).
  await page
    .locator("#RevEstoque")
    .getByRole("button", { name: "Registrar venda" })
    .click();
  await expect(page.locator("#RevVendaForm")).toBeVisible();
  await page.locator("#RevVendaDataBR").fill("01/12/2026");
  await page.locator("#RevVendaForma").selectOption("PIX");
  await page.locator("#RevVendaValor").fill("900,00");
  await page.locator("#RevVendaSalvar").click();
  await expect(page.locator("#RevAviso")).toContainText("Venda registrada");
  await expect(page.locator("#RevVendidas li")).toHaveCount(1);
  // Lucro = 900 − 470 = 430,00; entra no MESMO gráfico como revenda.
  await expect(page.locator("#RevVendidas li")).toContainText("430,00");
  await expect(page.locator("#finGrafico .grafico-ponto-revenda")).toHaveCount(
    1,
  );
  await page.locator("#finGrafico .grafico-barra").first().click();
  await expect(page.locator("#finGrafico .grafico-detalhe")).toContainText(
    "900,00",
  );
  await expect(page.locator("#finGrafico .grafico-detalhe")).toContainText(
    "revenda",
  );
  // Persistência: recarrega e a revenda continua lá.
  await page.reload();
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    alternarModo("historico", true);
  });
  await irParaAba(page, "financeiro");
  await expect(page.locator("#RevVendidas li")).toHaveCount(1);
});
