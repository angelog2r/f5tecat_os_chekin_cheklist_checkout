const { test, expect } = require("@playwright/test");
async function abrir(page) {
  const erros = [];
  page.on("pageerror", (erro) => erros.push(erro.message));
  await page.route("https://**/*", (route) => route.abort());
  // Regressões do domínio no formulário completo (fallback sem guia).
  await page.route("**/f5tec-pages/modules/fluxo-guiado.mjs*", (route) =>
    route.abort(),
  );
  await page.goto("./");
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  return erros;
}
test("histórico paginado reutiliza cards, debounce pesquisa com acentos e storage real atualiza outra aba", async ({
  page,
  context,
}) => {
  const erros = await abrir(page);
  await page.evaluate(() => {
    setHistorico(
      Array.from({ length: 95 }, (_, i) => ({
        numero: `2026-${String(i + 1).padStart(4, "0")}`,
        status: i % 2 ? "Em Diagnóstico" : "Agendamento",
        criadoEm: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
        cliente: { nome: `João Cliente ${i}` },
        aparelho: { marca: "Samsung", modelo: "Galaxy", defeito: "Não liga" },
      })),
    );
    alternarModo("historico", true);
    window.primeiroCardTeste = document.querySelector(".os-card");
  });
  await expect(page.locator(".os-card")).toHaveCount(30);
  await page.locator(".btn-detalhes").first().click();
  await page.locator("#btnCarregarMaisHistorico").click();
  await expect(page.locator(".os-card")).toHaveCount(60);
  expect(
    await page.evaluate(
      () => document.querySelector(".os-card") === window.primeiroCardTeste,
    ),
  ).toBe(true);
  await page.locator("#buscaHistorico").fill("joao cliente");
  await expect(page.locator(".os-card")).toHaveCount(30);
  expect(
    await page.evaluate(
      () => document.querySelector(".os-card") === window.primeiroCardTeste,
    ),
  ).toBe(true);
  await expect(page.locator(".btn-detalhes").first()).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  await page.locator("#buscaHistorico").fill("cliente 94");
  await expect(page.locator(".os-card")).toHaveCount(1);
  await expect(page.locator("#btnCarregarMaisHistorico")).toBeHidden();
  await page.locator("#buscaHistorico").fill("inexistente");
  await expect(page.locator("#listaHistorico")).toHaveText(
    "Nenhuma OS encontrada.",
  );
  await page.locator("#buscaHistorico").fill("");
  await expect(page.locator(".os-card")).toHaveCount(30);
  const outra = await context.newPage();
  await abrir(outra);
  await outra.evaluate(() => {
    const h = getHistorico();
    h.at(-1).cliente.nome = "Editado em outra aba";
    setHistorico(h);
  });
  await expect(page.locator(".os-card").first()).toContainText(
    "Editado em outra aba",
  );
  // Sessão A aberta, B altera e A tenta gravar: o aviso continua imediato e bloqueante.
  await page.evaluate(() => carregarOSNoFormulario("2026-0001"));
  await outra.evaluate(() => {
    const h = getHistorico();
    h[0].cliente.nome = "Conflito real";
    setHistorico(h);
  });
  await expect.poll(() => page.evaluate(() => conflitoHistorico)).toBe(true);
  expect(
    await page.evaluate(async () => {
      try {
        await salvarOS("Em Diagnóstico");
        return "salvou";
      } catch (e) {
        return e.message;
      }
    }),
  ).toContain("outra aba");
  await outra.close();
  expect(erros).toEqual([]);
});

test("boot não requisita jsPDF/QRCode; lazy-load único no subdiretório gera QR e PDFs reais", async ({
  page,
}) => {
  const arquivos = [];
  await page.addInitScript(() => {
    window.violacoesCspTeste = [];
    document.addEventListener("securitypolicyviolation", (evento) => {
      window.violacoesCspTeste.push({
        diretiva: evento.effectiveDirective,
        bloqueado: evento.blockedURI,
      });
    });
  });
  page.on("request", (request) => {
    if (/vendor\/(jspdf|qrcode)/.test(request.url()))
      arquivos.push(request.url());
  });
  const erros = await abrir(page);
  expect(arquivos).toEqual([]);
  expect(await page.evaluate(() => Boolean(window.jspdf))).toBe(false);
  const resultado = await page.evaluate(async () => {
    const carregadas = await Promise.all([
      carregarJSPDF(),
      carregarJSPDF(),
      carregarJSPDF(),
    ]);
    const qr = await gerarQRCodeDataURL(CFG.linkAvaliacaoGoogle);
    const Original = window.jspdf.jsPDF,
      documentos = [];
    window.jspdf.jsPDF = function (op) {
      const doc = new Original(op);
      doc.save = (nome) =>
        documentos.push({ nome, valido: doc.output().startsWith("%PDF") });
      return doc;
    };
    try {
      const os = { numero: "2026-0001", fotos: { checkin: [], checkout: [] } };
      await gerarPDFA4(os.numero, os);
      await gerarPDFTermico(os.numero, 58, os);
    } finally {
      window.jspdf.jsPDF = Original;
    }
    return {
      carregadas,
      qr: Boolean(qr?.startsWith("data:image/")),
      documentos,
    };
  });
  expect(resultado.carregadas).toEqual([true, true, true]);
  expect(resultado.qr).toBe(true);
  expect(resultado.documentos).toHaveLength(2);
  for (const doc of resultado.documentos) expect(doc.valido).toBe(true);
  expect(arquivos.filter((url) => url.includes("jspdf"))).toHaveLength(1);
  expect(arquivos.filter((url) => url.includes("qrcode"))).toHaveLength(1);
  for (const url of arquivos)
    expect(new URL(url).pathname).toContain("/f5tec-pages/vendor/");
  // A política é aplicada de verdade pelo navegador; observe inclusive as
  // violações assíncronas geradas pela biblioteca ao produzir o QR e os PDFs.
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 100)));
  expect(await page.evaluate(() => window.violacoesCspTeste)).toEqual([]);
  expect(erros).toEqual([]);
});
