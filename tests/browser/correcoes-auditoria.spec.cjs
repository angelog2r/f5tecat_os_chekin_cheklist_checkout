const { test, expect } = require("@playwright/test");
const path = require("node:path");
async function abrir(page) {
  await page.route("https://**/*", (route) => route.abort());
  // Regressões do domínio no formulário completo (fallback sem guia).
  await page.route("**/f5tec-pages/modules/fluxo-guiado.mjs*", (route) =>
    route.abort(),
  );
  await page.goto("./");
  await page.waitForFunction(
    () => document.getElementById("parcelasCartao").options.length === 18,
  );
  // Esta suíte verifica integridade, não a duração do boot (coberta separadamente).
  await page.evaluate(() => document.getElementById("bootScreen").close());
}
async function salvar(page, nome) {
  return page.evaluate((nome) => {
    document.getElementById("cliente").value = nome;
    return salvarRascunho();
  }, nome);
}
async function id(page) {
  return page.evaluate(() => chaveRascunhoDaAba());
}

test("R01/R02: PDF somente consulta pagamento, rejeita atualização concorrente e não altera outra OS", async ({
  page,
  context,
}) => {
  await abrir(page);
  const b = await context.newPage();
  await abrir(b);
  await page.evaluate(() => {
    setHistorico([
      {
        numero: "2026-0001",
        status: "Concluído",
        cliente: { nome: "Original" },
        pagamento: {
          forma: "Cartão de Crédito",
          total: 110,
          taxa: 10,
          acrescimo: 10,
          parcelas: 2,
        },
        checkout: { financeiroAprovado: true },
      },
    ]);
    alternarModo("historico", true);
    abrirMenuPDF("2026-0001");
  });
  await expect(page.locator("#editFormaPagamento")).toBeDisabled();
  expect(
    await page.evaluate(async () => {
      document.getElementById("editFormaPagamento").value = "PIX";
      try {
        await aplicarEdicaoPDF();
        return "erro";
      } catch (e) {
        return e.message;
      }
    }),
  ).toContain("aba 3");
  await b.evaluate(() => {
    const h = getHistorico();
    h[0].cliente.nome = "Correção concorrente";
    setHistorico(h);
  });
  expect(
    await page.evaluate(async () => {
      document.getElementById("editFormaPagamento").value = "Cartão de Crédito";
      try {
        await aplicarEdicaoPDF();
        return "erro";
      } catch (e) {
        return e.message;
      }
    }),
  ).toContain("alterada ou excluída");
  const os = await b.evaluate(() => getHistorico()[0]);
  expect(os.cliente.nome).toBe("Correção concorrente");
  expect(os.pagamento).toMatchObject({
    forma: "Cartão de Crédito",
    total: 110,
    acrescimo: 10,
    parcelas: 2,
  });
  expect(os.checkout.financeiroAprovado).toBe(true);
  await b.close();
});

test("R03: duas abas mantêm rascunhos independentes após pagehide e reload", async ({
  page,
  context,
}) => {
  await abrir(page);
  const b = await context.newPage();
  await abrir(b);
  expect(await salvar(page, "Rascunho A")).toBe(true);
  expect(await salvar(b, "Rascunho B")).toBe(true);
  const chaveA = await id(page),
    chaveB = await id(b);
  expect(chaveA).not.toBe(chaveB);
  await page.evaluate(() => dispatchEvent(new Event("pagehide")));
  expect(
    await b.evaluate(
      (chave) => JSON.parse(localStorage.getItem(chave)).fields.cliente,
      chaveB,
    ),
  ).toBe("Rascunho B");
  await b.reload();
  await expect(b.locator("#cliente")).toHaveValue("Rascunho B");
  await page.reload();
  await expect(page.locator("#cliente")).toHaveValue("Rascunho A");
  await b.close();
});

test("R03: aba aberta com sessionStorage herdado separa identidade e fotos antes de editar", async ({
  page,
  context,
}) => {
  await abrir(page);
  await salvar(page, "Origem");
  await page.evaluate(() => alternarModo("tecnico", true));
  await page
    .locator("#fotoEntrada1")
    .setInputFiles(path.resolve("tests/fixtures/photo-probe.jpg"));
  await expect(page.locator("#avisoFotosRascunho")).toContainText(
    "salva neste navegador",
  );
  const fotosOrigem = await page.evaluate(() => chaveFotosRascunho),
    chaveOrigem = await id(page);
  const popup = context.waitForEvent("page");
  await page.evaluate(() => window.open(location.href, "_blank"));
  const b = await popup;
  await b.waitForLoadState();
  await b.waitForFunction(
    () => document.getElementById("fotoEntrada1").files.length === 1,
  );
  expect(await id(b)).not.toBe(chaveOrigem);
  expect(await b.evaluate(() => chaveFotosRascunho)).not.toBe(fotosOrigem);
  expect(await salvar(b, "Cópia separada")).toBe(true);
  const popupC = context.waitForEvent("page");
  await b.evaluate(() => window.open(location.href, "_blank"));
  const c = await popupC;
  await c.waitForFunction(
    () => document.getElementById("fotoEntrada1").files.length === 1,
  );
  expect(await id(c)).not.toBe(await id(b));
  await c.close();
  expect(
    await page.evaluate(
      (chave) => JSON.parse(localStorage.getItem(chave)).fields.cliente,
      chaveOrigem,
    ),
  ).toBe("Origem");
  await b.evaluate(() => reiniciarFormulario());
  expect(
    await page.evaluate(
      async (chave) => (await fotosRascunho.ler(chave)).length,
      fotosOrigem,
    ),
  ).toBe(1);
  await b.close();
});

test("R03: sem Web Locks preserva cópias por documento e oferece recuperação explícita", async ({
  page,
  context,
}) => {
  await context.addInitScript(() =>
    Object.defineProperty(navigator, "locks", {
      value: undefined,
      configurable: true,
    }),
  );
  await abrir(page);
  const b = await context.newPage();
  await abrir(b);
  await salvar(page, "Sem locks A");
  await salvar(b, "Sem locks B");
  const chaveB = await id(b);
  await page.evaluate(() => dispatchEvent(new Event("pagehide")));
  await b.reload();
  await expect(b.locator("#cliente")).toHaveValue("Sem locks B");
  await page.evaluate((chave) => {
    alternarModo("historico", true);
    atualizarOutrosRascunhos();
    document.getElementById("rascunhoParaRecuperar").value = chave;
  }, chaveB);
  await page.locator("#btnRecuperarRascunho").click();
  await expect(page.locator("#cliente")).toHaveValue("Sem locks B");
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage)
        .filter((k) => k.startsWith(PREFIXO_RASCUNHOS))
        .map((k) => JSON.parse(localStorage.getItem(k)).fields.cliente),
    ),
  ).toContain("Sem locks A");
  await b.close();
});

test("R03: limpeza global remove cópias e outra aba não recria dados no pagehide", async ({
  page,
  context,
}) => {
  await abrir(page);
  const b = await context.newPage();
  await abrir(b);
  await salvar(page, "Apagar A");
  await salvar(b, "Apagar B");
  await page.evaluate(async () => {
    mostrarOpcoesDialogo = async () => "ok";
    await limparHistorico();
  });
  expect(await b.evaluate(() => salvarRascunho())).toBe(false);
  await b.evaluate(() => dispatchEvent(new Event("pagehide")));
  expect(
    await page.evaluate(
      () =>
        Object.keys(localStorage).filter((k) => k.startsWith(PREFIXO_RASCUNHOS))
          .length,
    ),
  ).toBe(0);
  expect(await page.evaluate(() => localStorage.getItem(CFG.rascunhoKey))).toBe(
    null,
  );
  await b.close();
});

test("R06: imagem com cabeçalho excessivo não chega à prévia, IndexedDB ou upload", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(() => alternarModo("tecnico", true));
  const bytes = Buffer.alloc(24);
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(bytes);
  bytes.writeUInt32BE(13, 8);
  bytes.write("IHDR", 12);
  bytes.writeUInt32BE(8000, 16);
  bytes.writeUInt32BE(8000, 20);
  await page
    .locator("#fotoEntrada1")
    .setInputFiles({
      name: "resolucao-invalida.png",
      mimeType: "image/png",
      buffer: bytes,
    });
  await expect(page.locator("#avisoFotosRascunho")).toContainText(
    "32 megapixels",
  );
  await expect(page.locator(".foto-preview img")).toHaveCount(0);
  expect(
    await page.evaluate(
      async () => (await fotosRascunho.ler(chaveFotosRascunho)).length,
    ),
  ).toBe(0);
});

test("R04: criação simultânea reserva números distintos e exclusão não libera o maior", async ({
  page,
  context,
}) => {
  await abrir(page);
  const b = await context.newPage();
  await abrir(b);
  const numeros = await Promise.all([
    page.evaluate(() => salvarOS("Em Diagnóstico")),
    b.evaluate(() => salvarOS("Em Diagnóstico")),
  ]);
  expect(new Set(numeros).size).toBe(2);
  const maior = [...numeros].sort().at(-1);
  // Nova página sem sessão evita confundir revisão obsoleta com o teste do contador.
  const c = await context.newPage();
  await abrir(c);
  await c.evaluate((maior) => {
    const h = getHistorico().filter((o) => o.numero !== maior);
    setHistorico(h);
  }, maior);
  const proximo = await c.evaluate(() => gerarNumeroOS());
  expect(Number(proximo.split("-")[1])).toBe(Number(maior.split("-")[1]) + 1);
  await b.close();
  await c.close();
});

test("R06: JPEG, PNG e WebP reais continuam normalizando em JPEG sem upload", async ({
  page,
}) => {
  await abrir(page);
  expect(
    await page.evaluate(async () => {
      const c = document.createElement("canvas");
      c.width = 20;
      c.height = 30;
      c.getContext("2d").fillRect(0, 0, 20, 30);
      const formatos = [];
      for (const tipo of ["image/jpeg", "image/png", "image/webp"]) {
        const blob = await new Promise((r) => c.toBlob(r, tipo));
        const normalizada = await processarFotoArquivo(
          new File([blob], "sintetica", { type: tipo }),
        );
        formatos.push(normalizada.startsWith("data:image/jpeg;base64,"));
      }
      return formatos;
    }),
  ).toEqual([true, true, true]);
});
