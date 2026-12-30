const { test: base, expect } = require("@playwright/test");
const { fecharSobre } = require("../helpers/sobre.cjs");
const path = require("node:path");
const axe = require("axe-core");
const test = base.extend({
  page: async ({ page }, use) => {
    const erros = [],
      externos = [];
    page.on("pageerror", (erro) => erros.push(erro.message));
    await page.route("https://**/*", (route) => {
      externos.push(route.request().url());
      return route.abort();
    });
    await use(page);
    expect(erros).toEqual([]);
    expect(externos).toEqual([]);
  },
});
async function abrir(page) {
  // Regressões do domínio no formulário completo (fallback sem guia).
  await page.route("**/f5tec-pages/modules/fluxo-guiado.mjs*", (route) =>
    route.abort(),
  );
  await page.goto("./");
  await fecharSobre(page);
}
async function carregarAprovada(page) {
  await page.evaluate(() => {
    setHistorico([
      {
        numero: "2026-0001",
        status: "Em Manutenção",
        cliente: {
          nome: "Cliente Teste",
          cpf: "529.982.247-25",
          telefone: "(51) 99999-0000",
        },
        diagnostico: { statusReparo: "Aprovado" },
        checkout: { financeiroAprovado: true },
        checklist: { hw: { hw_3: "Defeito" } },
        registros: [
          {
            id: "checklist_hw_3",
            origem: "checklist",
            chave: "hw_3",
            categoria: "Peça",
            descricao: "Tela",
            quantidade: 1,
            valor: 100,
          },
        ],
      },
    ]);
    carregarOSNoFormulario("2026-0001");
  });
}
test("Pages em subdiretório: seletores, acessibilidade e layout das cinco abas", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(axe.source);
  expect(
    await page.evaluate(() => {
      const ids = [...document.querySelectorAll("[id]")].map((e) => e.id);
      return ids.filter((id, i) => ids.indexOf(id) !== i);
    }),
  ).toEqual([]);
  for (const modo of ["cliente", "tecnico", "os", "checkout", "historico"]) {
    await page.evaluate((m) => alternarModo(m, true), modo);
    for (const width of [320, 360, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    const falhas = await page.evaluate(async () =>
      (await axe.run(document)).violations.map((v) => ({
        id: v.id,
        alvos: v.nodes.map((n) => n.target),
      })),
    );
    expect(falhas).toEqual([]);
  }
});
test("QC-01/QC-06: aprovação e laudo revogados pelas edições individuais e em lote", async ({
  page,
}) => {
  await abrir(page);
  await carregarAprovada(page);
  await page.locator("input[name=hw_3][value=OK]").check();
  expect(await page.evaluate(() => financeiroAprovado)).toBe(false);
  await expect(page.locator("#btnModoCheckout")).toBeEnabled();
  await page.evaluate(() => {
    financeiroAprovado = true;
    alternarModo("checkout", true);
    marcarTodosOK("out");
    document.querySelector("input[name=out_3][value=Defeito]").checked = true;
    laudoSaidaEnviado = true;
    atualizarVisibilidadeEnviarLaudo();
  });
  await expect(page.locator("#btnEnviarLaudoSaida")).toBeEnabled();
  await expect(page.locator("#btnEnviarLaudoSaida")).toContainText("Reenviar");
  await page.locator("#btnMarcarTodosOKOut").click();
  await expect(page.locator("#btnEnviarLaudoSaida")).toBeEnabled();
  expect(await page.evaluate(() => laudoSaidaEnviado)).toBe(false);
});
test("QC-04: reenvio na aba 3 usa valores revisados e preserva original", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(() => {
    document.getElementById("telefone").value = "(51) 99999-0000";
    registrosOS = [
      {
        id: 1,
        categoria: "Peça",
        descricao: "Tela",
        quantidade: 1,
        valor: 100,
      },
    ];
    document.getElementById("aparelhoRecebido").checked = true;
    renderizarRegistrosOS();
    alternarModo("tecnico", true);
    obterPendenciasDiagnostico = () => [];
    reservarJanelaWhatsApp = () => null;
    window.mensagensTeste = [];
    enviarMensagemComFotos = async (n, msg) => {
      window.mensagensTeste.push(msg);
      return true;
    };
  });
  await page.evaluate(() => alternarModo("os", true));
  const botao = page.locator("#btnReenviarPreOrcamento");
  // Sincroniza pela evidência do envio: o botão só reabilita no fim do
  // envio assíncrono, e sob carga isso pode passar da espera padrão.
  const envios = () => page.evaluate(() => window.mensagensTeste.length);
  await botao.click();
  await expect.poll(envios, { timeout: 15000 }).toBe(1);
  await expect(botao).toBeEnabled();
  const valor = page.locator(".registro-valor-input").first();
  await valor.fill("200,00");
  await valor.press("Tab");
  await botao.click();
  await expect.poll(envios, { timeout: 15000 }).toBe(2);
  await expect(botao).toBeEnabled();
  expect(await page.evaluate(() => window.mensagensTeste[1])).toContain(
    "200,00",
  );
  expect(
    await page.evaluate(
      () => getHistorico()[0].preOrcamento.registrosOriginais[0].valor,
    ),
  ).toBe(100);
  expect(await page.evaluate(() => financeiroAprovado)).toBe(false);
});
test("QC-05: foto sobrevive ao refresh, senha não persiste e Novo Atendimento limpa a foto", async ({
  page,
}) => {
  await abrir(page);
  await page.locator("#cliente").fill("Cliente do rascunho");
  await page.locator("#senha").fill("SEGREDO-NAO-PERSISTIR");
  await page.evaluate(() => alternarModo("tecnico", true));
  await page
    .locator("#fotoEntrada1")
    .setInputFiles(path.resolve("tests/fixtures/photo-probe.jpg"));
  await expect(page.locator("#avisoFotosRascunho")).toContainText(
    "salva neste navegador",
  );
  expect(
    await page.evaluate(() => localStorage.getItem(CFG.rascunhoKey)),
  ).not.toContain("SEGREDO-NAO-PERSISTIR");
  await abrir(page);
  expect(await page.locator("#cliente").inputValue()).toBe(
    "Cliente do rascunho",
  );
  expect(await page.locator("#senha").inputValue()).toBe("");
  expect(
    await page.evaluate(
      () => document.getElementById("fotoEntrada1").files.length,
    ),
  ).toBe(1);
  await expect(page.locator("#avisoFotosRascunho")).toContainText(
    "recuperadas",
  );
  // Recarregar exige a senha de novo; este trecho testa o rascunho, não o bloqueio.
  await page.evaluate(() => alternarModo("tecnico", true));
  await page.evaluate(() => alternarModo("cliente", true));
  await page.locator("#voltarMenuAssistencia").click();
  await page.locator("#btnNovoAtendimento").click();
  await page.locator("#btnNovoAtendimento").click();
  await page.locator("#dialogoBotoes button[value=ok]").click();
  await expect(page.locator("#cliente")).toHaveValue("");
  await abrir(page);
  expect(
    await page.evaluate(
      () => document.getElementById("fotoEntrada1").files.length,
    ),
  ).toBe(0);
});
test("QC-05: falha de armazenamento avisa sem alegar que a foto foi salva", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(() => {
    window.fotosRascunho = {
      salvar: async () => {
        throw Error("Quota");
      },
    };
    alternarModo("tecnico", true);
  });
  await page
    .locator("#fotoEntrada1")
    .setInputFiles(path.resolve("tests/fixtures/photo-probe.jpg"));
  await expect(page.locator("#avisoFotosRascunho")).toContainText(
    "ainda não está salva",
  );
});
test("QC-02: duas abas preservam OS distintas e bloqueiam edição obsoleta da mesma OS", async ({
  page,
  context,
}) => {
  await abrir(page);
  await carregarAprovada(page);
  const outra = await context.newPage();
  await abrir(outra);
  await page.evaluate(() => {
    capturarFotosOS = () =>
      new Promise((resolve) => {
        window.liberarCaptura = () => resolve({});
      });
    window.salvamentoTeste = salvarOS("Em Manutenção").then(
      () => "salvo",
      (e) => e.message,
    );
  });
  await outra.evaluate(() =>
    setHistorico([
      ...getHistorico(),
      { numero: "2026-0002", cliente: { nome: "Outro cliente" } },
    ]),
  );
  await page.evaluate(() => window.liberarCaptura());
  expect(await page.evaluate(() => window.salvamentoTeste)).toBe("salvo");
  expect(await page.evaluate(() => getHistorico().length)).toBe(2);
  await outra.evaluate(() => {
    carregarOSNoFormulario("2026-0001");
    const h = getHistorico();
    h[0].cliente.nome = "Alterado em outra aba";
    setHistorico(h);
  });
  await expect.poll(() => page.evaluate(() => conflitoHistorico)).toBe(true);
  expect(
    await page.evaluate(() => {
      try {
        setHistorico(getHistorico());
        return "erro não bloqueado";
      } catch (e) {
        return e.message;
      }
    }),
  ).toContain("outra aba");
  await page.evaluate(() => carregarOSNoFormulario("2026-0001"));
  expect(await page.locator("#cliente").inputValue()).toBe(
    "Alterado em outra aba",
  );
  await outra.close();
});
test("QC-03/QC-08: importação elimina estado anterior; validação é recalculada ao carregar", async ({
  page,
}) => {
  await abrir(page);
  await carregarAprovada(page);
  await page.evaluate(() => {
    const cpf = document.getElementById("cpf");
    cpf.value = "111";
    cpf.dispatchEvent(new Event("input", { bubbles: true }));
    carregarOSNoFormulario("2026-0001");
    alternarModo("historico", true);
  });
  expect(
    await page.evaluate(
      () => document.getElementById("cpf").validity.customError,
    ),
  ).toBe(false);
  await page.locator("#inputImportar").setInputFiles({
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify([
        { numero: "2026-0001", cliente: { nome: "Cliente importado" } },
      ]),
    ),
  });
  await page.locator("#dialogoBotoes button[value=ok]").click();
  await expect(page.locator("#dialogoMensagem")).toContainText(
    "importadas com sucesso",
  );
  await page.locator("#dialogoBotoes button[value=ok]").click();
  expect(await page.evaluate(() => osSessaoNumero)).toBe(null);
  expect(await page.locator("#cliente").inputValue()).toBe("");
  expect(await page.evaluate(() => getHistorico()[0].cliente.nome)).toBe(
    "Cliente importado",
  );
});
test("PDFs jsPDF reais A4/58mm/80mm incluem 20 imagens paginadas, com opções marcadas", async ({
  page,
}) => {
  await abrir(page);
  const documentos = await page.evaluate(async () => {
    const fotos = Array.from({ length: 20 }, (_, i) => {
      const c = document.createElement("canvas");
      c.width = 32;
      c.height = 48;
      const ctx = c.getContext("2d");
      ctx.fillStyle = `hsl(${i * 17},80%,45%)`;
      ctx.fillRect(0, 0, 32, 48);
      return c.toDataURL("image/jpeg");
    });
    const os = {
      numero: "2026-0001",
      fotos: { checkin: fotos.slice(0, 10), checkout: fotos.slice(10) },
    };
    await carregarJSPDF(); // A biblioteca agora é carregada no primeiro uso.
    const salvos = [],
      Original = window.jspdf.jsPDF;
    gerarQRCodeDataURL = async () => null;
    window.jspdf.jsPDF = function (op) {
      const doc = new Original(op),
        imagens = [],
        add = doc.addImage.bind(doc);
      doc.addImage = (data, tipo, x, y, w, h, ...rest) => {
        imagens.push({ x, y, w, h });
        return add(data, tipo, x, y, w, h, ...rest);
      };
      doc.save = (nome) =>
        salvos.push({
          nome,
          imagens,
          paginas: doc.getNumberOfPages(),
          valido: doc.output().startsWith("%PDF"),
        });
      return doc;
    };
    try {
      document.getElementById("pdfIncluirFotosCheckin").checked = true;
      document.getElementById("pdfIncluirFotosCheckout").checked = true;
      await gerarPDFA4(os.numero, os);
      await gerarPDFTermico(os.numero, 58, os);
      await gerarPDFTermico(os.numero, 80, os);
    } finally {
      window.jspdf.jsPDF = Original;
    }
    return salvos;
  });
  expect(documentos).toHaveLength(3);
  for (const pdf of documentos) {
    expect(pdf.valido).toBe(true);
    expect(pdf.imagens).toHaveLength(20);
    expect(pdf.paginas).toBeGreaterThan(1);
    const a4 = pdf.nome.includes("A4"),
      largura = a4 ? 210 : pdf.nome.includes("58") ? 58 : 80;
    for (const img of pdf.imagens) {
      expect(img.y + img.h).toBeLessThanOrEqual(a4 ? 270 : 385);
      expect(img.x + img.w).toBeLessThanOrEqual(largura);
    }
  }
});

test("PDF real respeita entrada/saída independentes, inclusive sem fotos, sem apagar originais", async ({
  page,
}) => {
  await abrir(page);
  const resultados = await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 20;
    c.height = 20;
    c.getContext("2d").fillRect(0, 0, 20, 20);
    const f = c.toDataURL("image/jpeg");
    const os = {
      numero: "2026-0001",
      fotos: { checkin: [f], checkout: [f, f] },
    };
    setHistorico([os]);
    const antes = JSON.stringify(getHistorico());
    await carregarJSPDF();
    const Original = window.jspdf.jsPDF,
      salvos = [];
    gerarQRCodeDataURL = async () => null;
    window.jspdf.jsPDF = function (op) {
      const doc = new Original(op);
      let fotos = 0;
      const add = doc.addImage.bind(doc);
      doc.addImage = (...args) => {
        fotos++;
        return add(...args);
      };
      doc.save = () =>
        salvos.push({ fotos, valido: doc.output().startsWith("%PDF") });
      return doc;
    };
    try {
      for (const formato of ["a4", 58, 80])
        for (const [entrada, saida] of [
          [false, false],
          [true, false],
          [false, true],
        ]) {
          document.getElementById("pdfIncluirFotosCheckin").checked = entrada;
          document.getElementById("pdfIncluirFotosCheckout").checked = saida;
          if (formato === "a4") await gerarPDFA4(os.numero);
          else await gerarPDFTermico(os.numero, formato);
        }
    } finally {
      window.jspdf.jsPDF = Original;
    }
    return {
      salvos,
      preservado: antes === JSON.stringify(getHistorico()),
      habilitados:
        !document.getElementById("pdfIncluirFotosCheckin").disabled &&
        !document.getElementById("pdfIncluirFotosCheckout").disabled,
    };
  });
  expect(resultados.salvos.map((p) => p.fotos)).toEqual([
    0, 1, 2, 0, 1, 2, 0, 1, 2,
  ]);
  expect(resultados.salvos.every((p) => p.valido)).toBe(true);
  expect(resultados.preservado).toBe(true);
  expect(resultados.habilitados).toBe(true);
});
