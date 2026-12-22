const { chromium, expect } = require("@playwright/test");
const {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
} = require("../tests/helpers/acesso-sintetico.cjs");
const { irParaAba } = require("../tests/helpers/menu-navegacao.cjs");
async function preencher(page, id, valor) {
  const e = page.locator("#" + id);
  if ((await e.isVisible()) && (await e.isEnabled())) {
    if ((await e.evaluate((el) => el.tagName)) === "SELECT") {
      if ((await e.inputValue()) !== valor) await e.selectOption(valor);
    } else if ((await e.inputValue()) !== valor) await e.fill(valor);
  }
}
async function radio(page, nome, valor) {
  const e = page.locator(`input[name="${nome}"][value="${valor}"]`);
  if ((await e.isVisible()) && (await e.isEnabled())) {
    await e.locator("..").click();
    await expect(e).toBeChecked();
  }
}
async function andar(page, responder) {
  for (let i = 0; i < 100; i++) {
    const titulo = await page.locator("#flowTitle").textContent();
    await responder();
    if (!(await page.locator("#flowNext").isVisible())) return;
    const antes = (await page.locator("#flowCount").textContent()) + titulo;
    await page.locator("#flowNext").click();
    await expect
      .poll(
        async () =>
          (await page.locator("#flowCount").textContent()) +
          (await page.locator("#flowTitle").textContent()),
        { timeout: 5000, message: `Etapa ${titulo}` },
      )
      .not.toBe(antes);
  }
  throw Error("Guia não terminou");
}
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    args: ["--no-sandbox"],
  });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 844 },
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(10000);
  const uploads = [],
    erros = [],
    bloqueadas = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.addInitScript(() => {
    window.__destinosSinteticos = [];
    window.open = () => ({
      closed: false,
      opener: null,
      close() {
        this.closed = true;
      },
      location: {
        set href(value) {
          window.__destinosSinteticos.push(value);
        },
      },
    });
  });
  await page.route("https://**/*", async (route) => {
    const req = route.request();
    if (req.url() === "https://api.onlyfiles.com/v1/upload") {
      uploads.push({ method: req.method(), body: req.postDataBuffer() });
      return route.fulfill({
        status: 200,
        headers: { "access-control-allow-origin": "*" },
        json: {
          status: true,
          data: {
            file: {
              url: { full: "https://onlyfiles.com/synthetic12/foto.jpg" },
            },
          },
        },
      });
    }
    bloqueadas.push(req.url());
    return route.abort();
  });
  await configurarAcessoSintetico(page);
  const historico = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem("f5tec_os_history_v1")),
    );
  try {
    await page.goto("http://127.0.0.1:5174/f5tec-pages/?sem-instrumentacao=1");
    await page.waitForFunction(() => window.F5TECBoot);
    await page.keyboard.press("Escape");
    await andar(page, async () => {
      for (const [id, v] of Object.entries({
        cliente: "Cliente sintético",
        cpf: "0",
        telefone: "51999990000",
        tipo: "Smartphone",
        marca: "Marca sintética",
        modelo: "Modelo sintético",
        cor: "Preto",
        senha: "Sem senha",
        defeito: "Avaliação fictícia",
        servicoEntrega: "Não",
      }))
        await preencher(page, id, v);
      for (const nome of await page
        .locator("#perguntasTriagem input[type=radio]:visible")
        .evaluateAll((es) => [...new Set(es.map((e) => e.name))]))
        await radio(page, nome, "Não");
      await radio(page, "comodato", "Não");
      if (await page.locator("#aceiteTermos").isVisible())
        await page.locator("#aceiteTermos").check();
    });
    await expect
      .poll(async () => (await historico())?.[0]?.status, { timeout: 15000 })
      .toBe("Pré-Check-in Recebido");
    const numero = (await historico())[0].numero;
    await entrarAssistenciaSintetica(page);
    await irParaAba(page, "historico");
    await page
      .locator(".os-card")
      .filter({ hasText: numero })
      .locator(".btn-os-edit")
      .click();
    await irParaAba(page, "tecnico");
    await andar(page, async () => {
      await radio(page, "ui_aparelhoRecebido", "Sim");
      for (const id of ["fotoEntrada1", "fotoEntrada2"]) {
        const f = page.locator("#" + id);
        if ((await f.isVisible()) && !(await f.evaluate((e) => e.files.length)))
          await f.setInputFiles("tests/fixtures/photo-probe.jpg");
      }
      if (await page.locator("#btnMarcarTodosOKHw").isVisible())
        await page.locator("#btnMarcarTodosOKHw").click();
    });
    await expect
      .poll(async () => (await historico())?.[0]?.status, { timeout: 15000 })
      .toBe("Laudo Preliminar Concluído");
    await expect(page.locator("#avisoFotosRascunho")).toContainText(
      "salva neste navegador",
    );
    await page.reload();
    await page.waitForFunction(() => window.F5TECBoot);
    await page.keyboard.press("Escape");
    await expect
      .poll(
        () => page.locator("#fotoEntrada1").evaluate((e) => e.files.length),
        { timeout: 15000 },
      )
      .toBe(1);
    await expect(
      page.locator("#fotoEntrada1").locator("..").locator(".foto-preview img"),
    ).toHaveAttribute("src", /^data:image\/jpeg;base64,/);
    const normalizada = await page.evaluate(async () => {
      const { processarFotoArquivo } =
        await import("./modules/aplicacao/fotos-processamento.mjs?v=26");
      const { arquivoDeFotoSalva } =
        await import("./modules/aplicacao/acesso-navegacao.mjs?v=27");
      const primeira = await processarFotoArquivo(
        document.getElementById("fotoEntrada1").files[0],
        "teste",
      );
      return processarFotoArquivo(
        arquivoDeFotoSalva(primeira, "fotoEntrada1"),
        "teste",
      );
    });
    await irParaAba(page, "os");
    expect(uploads).toHaveLength(0);
    await page.locator("#btnReenviarPreOrcamento").click();
    await expect
      .poll(() => uploads.length, { timeout: 15000 })
      .toBeGreaterThan(0);
    await expect
      .poll(async () => (await historico())?.[0]?.preOrcamento?.enviado, {
        timeout: 15000,
      })
      .toBe(true);
    const destinos = await page.evaluate(() => window.__destinosSinteticos);
    expect(destinos).toHaveLength(1);
    const destino = new URL(destinos[0]);
    expect(destino.hostname).toBe("wa.me");
    expect(destino.searchParams.get("text")).toContain(
      "https://onlyfiles.com/synthetic12/foto.jpg",
    );
    expect(uploads[0].method).toBe("POST");
    expect(
      uploads[0].body.includes(
        Buffer.from(normalizada.split(",")[1], "base64"),
      ),
    ).toBe(true);
    expect((await historico())[0].fotos.checkin.length).toBeGreaterThan(0);
    expect(bloqueadas).toEqual([]);
    expect(erros).toEqual([]);
    console.log(
      JSON.stringify({
        resultado: "aprovado",
        foto: "arquivo JPEG sintético recuperado após reload e enviado pelo botão",
        metodo: uploads[0].method,
        uploads: uploads.length,
        linkNaMensagem: true,
        historicoEnviado: true,
        externosBloqueados: bloqueadas,
        erros,
      }),
    );
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
