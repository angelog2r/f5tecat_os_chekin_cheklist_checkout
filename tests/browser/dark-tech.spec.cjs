const { test, expect } = require("@playwright/test");
const { fecharSobre } = require("../helpers/sobre.cjs");
const path = require("node:path");
const axe = require("axe-core");
async function abrir(page, url = "./dark-tech/") {
  await page.route("https://**/*", (r) => r.abort());
  await page.goto(url);
  await fecharSobre(page);
}

test("Dark Tech: cinco abas responsivas, acessibilidade, foco e diálogos", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await abrir(page);
  await page.evaluate(axe.source);
  await expect(page).toHaveTitle(/Dark Tech/);
  await expect(page.locator(".experiment-bar a")).toHaveAttribute(
    "href",
    "../index.html",
  );
  for (const modo of ["cliente", "tecnico", "os", "checkout", "historico"]) {
    await page.evaluate((m) => alternarModo(m, true), modo);
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    expect(
      await page.evaluate(async () =>
        (await axe.run(document)).violations.map((v) => ({
          id: v.id,
          targets: v.nodes.map((n) => n.target),
        })),
      ),
    ).toEqual([]);
  }
  await page.evaluate(() => {
    alternarModo("cliente", true);
    document.getElementById("cliente").focus();
  });
  expect(
    await page
      .locator("#cliente")
      .evaluate((el) => getComputedStyle(el).outlineStyle),
  ).not.toBe("none");
  await page.evaluate(() => {
    mostrarAlerta("Teste visual, sem envio externo.", "Dark Tech");
  });
  await expect(page.locator("#dialogoModal")).toBeVisible();
  expect(
    await page.evaluate(async () =>
      (await axe.run(document)).violations.map((v) => v.id),
    ),
  ).toEqual([]);
  expect(errors).toEqual([]);
});

test("Dark Tech: salvar e limpar não altera histórico, rascunhos ou fotos da original", async ({
  page,
  context,
}) => {
  await abrir(page, "./");
  const original = await page.evaluate(async () => {
    document.getElementById("cliente").value = "Original sintético";
    setHistorico([
      {
        numero: "2026-0001",
        status: "Em Diagnóstico",
        cliente: { nome: "Original sintético" },
      },
    ]);
    salvarRascunho();
    await fotosRascunho.salvar(
      "original-foto",
      "fotoEntrada1",
      new File(["teste"], "sintetica.jpg", { type: "image/jpeg" }),
    );
    return {
      historico: localStorage.getItem(CFG.storageKey),
      rascunho: localStorage.getItem(CFG.rascunhoKey),
      key: CFG.storageKey,
    };
  });
  const dark = await context.newPage();
  await abrir(dark);
  expect(await dark.evaluate(() => getHistorico())).toEqual([]);
  await expect(dark.locator("#cliente")).toHaveValue("");
  await dark.evaluate(async () => {
    document.getElementById("cliente").value = "Dark sintético";
    setHistorico([
      {
        numero: "2026-0001",
        status: "Em Diagnóstico",
        cliente: { nome: "Dark sintético" },
      },
    ]);
    salvarRascunho();
    await fotosRascunho.salvar(
      "dark-foto",
      "fotoEntrada1",
      new File(["teste"], "sintetica.jpg", { type: "image/jpeg" }),
    );
  });
  expect(await page.evaluate(() => getHistorico()[0].cliente.nome)).toBe(
    "Original sintético",
  );
  await dark.evaluate(async () => {
    mostrarOpcoesDialogo = async () => "ok";
    await limparHistorico();
  });
  expect(
    await page.evaluate((k) => localStorage.getItem(k), original.key),
  ).toBe(original.historico);
  // A página dona pode ressalvar o próprio rascunho na sincronia entre
  // abas: id da aba, chave de fotos e instante mudam; o conteúdo fica.
  const rascunhoComparado = (bruto) => {
    const dados = JSON.parse(bruto);
    delete dados.abaRascunho;
    delete dados.chaveFotosRascunho;
    delete dados.salvoEm;
    return dados;
  };
  expect(
    rascunhoComparado(
      await page.evaluate(() => localStorage.getItem(CFG.rascunhoKey)),
    ),
  ).toEqual(rascunhoComparado(original.rascunho));
  expect(
    await page.evaluate(
      async () => (await fotosRascunho.ler("original-foto")).length,
    ),
  ).toBe(1);
  expect(
    await dark.evaluate(
      async () => (await fotosRascunho.ler("dark-foto")).length,
    ),
  ).toBe(0);
  // A limpeza da original também não apaga os dados da cópia.
  await dark.evaluate(() => {
    setHistorico([
      {
        numero: "2026-0002",
        status: "Em Diagnóstico",
        cliente: { nome: "Preservado" },
      },
    ]);
    salvarRascunho();
  });
  await page.evaluate(async () => {
    mostrarOpcoesDialogo = async () => "ok";
    await limparHistorico();
  });
  expect(await dark.evaluate(() => getHistorico()[0].cliente.nome)).toBe(
    "Preservado",
  );
  await dark.close();
});

test("Dark Tech: fotos e PDF reais locais, link técnico permanece na cópia e política temática", async ({
  page,
}) => {
  const externos = [];
  await page.route("https://**/*", (route) => {
    externos.push(route.request().url());
    return route.abort();
  });
  await abrir(page);
  await page.evaluate(() => {
    document.getElementById("cliente").value = "Teste";
    alternarModo("tecnico", true);
  });
  await page
    .locator("#fotoEntrada1")
    .setInputFiles(path.resolve("tests/fixtures/photo-probe.jpg"));
  await expect(page.locator("#avisoFotosRascunho")).toContainText(
    "salva neste navegador",
  );
  const link = await page.evaluate(() => gerarLinkCheckin("tecnico"));
  expect(new URL(link).pathname).toBe("/f5tec-pages/dark-tech/");
  await page.evaluate(async () => {
    setHistorico([
      {
        numero: "2026-0001",
        status: "Concluído",
        cliente: { nome: "Teste sintético" },
        aparelho: { modelo: "Teste" },
        registros: [],
        pagamento: { forma: "PIX", total: 0 },
      },
    ]);
    // jsPDF real e carregamento local da cópia, sem baixar documento no teste.
    await carregarJSPDF();
  });
  const pdfs = await page.evaluate(async () => {
    const salvos = [],
      Original = window.jspdf.jsPDF;
    window.jspdf.jsPDF = function (options) {
      const doc = new Original(options);
      doc.save = (nome) =>
        salvos.push({ nome, valido: doc.output().startsWith("%PDF-") });
      return doc;
    };
    try {
      await gerarPDFA4("2026-0001");
      await gerarPDFTermico("2026-0001", 58);
    } finally {
      window.jspdf.jsPDF = Original;
    }
    return salvos;
  });
  expect(pdfs).toHaveLength(2);
  expect(pdfs.every((pdf) => pdf.valido)).toBe(true);
  await page.goto("./dark-tech/politica-privacidade.html");
  await expect(page.locator("h1")).toHaveText("Política de Privacidade");
  await expect(page.locator(".aviso-info")).toContainText("Não lê nem remove");
  expect(externos).toEqual([]);
});
