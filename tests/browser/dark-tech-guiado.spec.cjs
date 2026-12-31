const { test, expect } = require("@playwright/test");
const { fecharSobre } = require("../helpers/sobre.cjs");
const axe = require("axe-core");
const {
  configurarAcessoSintetico,
} = require("../helpers/acesso-sintetico.cjs");
async function abrir(page) {
  await page.route("https://**/*", (r) => r.abort());
  await page.goto("./");
  await page.waitForFunction(() => window.__f5guia);
  await fecharSobre(page);
}
async function revelar(page, id) {
  await page.evaluate(
    (id) => __f5guia.revelar(document.getElementById(id)),
    id,
  );
}

test("Marca e navegação Novo Atendimento permanecem completas em celular e desktop", async ({
  page,
}) => {
  test.setTimeout(120000);
  let viewportIndex = 0;
  for (const [width, height] of [
    [390, 844],
    [1280, 900],
  ]) {
    await page.setViewportSize({ width, height });
    if (viewportIndex++) {
      // Limpa as posições já na próxima abertura, antes de a aplicação lê-las.
      // Apagar no documento anterior perde a corrida: o autosave pendente
      // (350 ms) roda durante a navegação, o guia redesenha e regrava a posição
      // (CPF), escondendo #cliente na largura seguinte.
      await page.addInitScript(() => {
        sessionStorage.removeItem("f5tec:teczinho:posicao:v1");
        sessionStorage.removeItem(
          `f5tec:guia-posicao:${window.location.pathname}`,
        );
      });
    }
    await abrir(page);
    await expect(page.locator(".tech-header")).toBeVisible();
    await expect(page.locator("#linkPoliticaPrivacidade")).toBeVisible();
    await expect(page.locator("#acessoTecnico")).not.toHaveAttribute(
      "open",
      "",
    );
    const footerY = await page.evaluate(() =>
      [
        "#linkPoliticaPrivacidade",
        ".site-footer-ano",
        "#acessoTecnico",
        ".site-footer-versao",
      ].map(
        (selector) =>
          document.querySelector(selector).getBoundingClientRect().top,
      ),
    );
    expect(footerY[0]).toBeLessThan(footerY[1]);
    expect(footerY[1]).toBeLessThan(footerY[2]);
    expect(footerY[2]).toBeLessThan(footerY[3]);
    await expect(page.locator(".tech-edition strong")).toHaveText("F5 Tec");
    await expect(page.locator(".tech-eyebrow")).toContainText(
      "// ASSISTÊNCIA TÉCNICA · F5 Tec",
    );
    await expect(page.locator(".tech-brand-subtitle")).toHaveText(
      "Atualização Tecnológica",
    );
    await expect(page.locator(".tech-hero h1")).toHaveText(
      /Tecnologia em foco\.\s*Cuidado em cada etapa\./,
    );
    await expect(page.locator(".tech-hero-bottom")).toContainText(
      "GESTÃO DE ORDENS DE SERVIÇO",
    );
    await expect(page.locator("#flowNewService")).toBeVisible();
    await expect(page.locator("#teczinho")).toBeVisible();
    await expect(page.locator("#flowTitle")).toBeVisible();
    // O alinhamento do Teczinho com o título é medido com o balão recolhido
    // (posição de repouso). Com o balão aberto ele se reposiciona para abrir espaço.
    await expect(page.locator("#teczinhoFala")).toBeVisible();
    await page.locator("#teczinhoAvatar").click();
    await expect(page.locator("#teczinhoFala")).toBeHidden();
    const layout = await page.evaluate(() => {
      const ids = ["flowBack", "flowNewService", "flowNext"];
      const rects = ids.map((id) =>
        document.getElementById(id).getBoundingClientRect(),
      );
      const mascot = document
        .getElementById("teczinho")
        .getBoundingClientRect();
      const title = document
        .getElementById("flowTitle")
        .getBoundingClientRect();
      const speech = document
        .getElementById("teczinhoFala")
        .getBoundingClientRect();
      const overlaps = (a, b) =>
        a.left < b.right &&
        a.right > b.left &&
        a.top < b.bottom &&
        a.bottom > b.top;
      const protectedControls = [
        "#flowTitle",
        "#cliente",
        "#flowBack",
        "#flowNewService",
        "#flowNext",
      ]
        .map((selector) => document.querySelector(selector))
        .filter((element) => element?.getClientRects().length)
        .map((element) => element.getBoundingClientRect());
      return {
        heights: rects.map((r) => r.height),
        separated:
          rects[0].right <= rects[1].left && rects[1].right <= rects[2].left,
        inViewport:
          mascot.left >= 0 &&
          mascot.right <= innerWidth &&
          mascot.top >= 0 &&
          mascot.bottom <= innerHeight,
        titleDelta: Math.abs(mascot.top - title.top),
        mascotTop: mascot.top,
        titleTop: title.top,
        mascotAtCorner:
          (mascot.left <= 16 && mascot.top <= 16) ||
          (mascot.left <= 16 && mascot.bottom >= innerHeight - 16) ||
          (mascot.right >= innerWidth - 16 && mascot.top <= 16) ||
          (mascot.right >= innerWidth - 16 &&
            mascot.bottom >= innerHeight - 16),
        speechVisible:
          speech.left >= 0 &&
          speech.right <= innerWidth &&
          speech.top >= 0 &&
          speech.bottom <= innerHeight,
        speechCoversProtectedControl: protectedControls.some((control) =>
          overlaps(speech, control),
        ),
        mascotStyleTop: getComputedStyle(document.getElementById("teczinho"))
          .top,
        noOverflow: document.documentElement.scrollWidth <= innerWidth,
      };
    });
    expect(layout.heights[0]).toBe(layout.heights[1]);
    expect(layout.heights[1]).toBe(layout.heights[2]);
    expect(layout.separated).toBe(true);
    expect(layout.inViewport).toBe(true);
    await expect(page.locator("#teczinhoFala")).toBeHidden();
    // Com o balão aberto (padrão da etapa), ele abre do canto para dentro,
    // inteiro na tela; um clique o esconde (nada fica coberto para sempre).
    await page.locator("#teczinhoAvatar").click();
    await expect(page.locator("#teczinhoFala")).toBeVisible();
    const balaoDentro = await page.evaluate(() => {
      const fala = document
        .getElementById("teczinhoFala")
        .getBoundingClientRect();
      return (
        fala.left >= 0 &&
        fala.top >= 0 &&
        fala.right <= innerWidth &&
        fala.bottom <= innerHeight
      );
    });
    expect(balaoDentro).toBe(true);
    // Volta ao repouso (balão recolhido) para as checagens de alinhamento abaixo.
    await page.locator("#teczinhoAvatar").click();
    await expect(page.locator("#teczinhoFala")).toBeHidden();
    expect(await page.locator("#cliente").isVisible()).toBe(true);
    expect(
      layout.mascotAtCorner,
      `Teczinho fora do canto em ${width}px: ${JSON.stringify(layout)}`,
    ).toBe(true);
    expect(layout.noOverflow).toBe(true);
    if (width === 390) {
      await page.evaluate(() =>
        sessionStorage.setItem(
          "f5tec:teczinho:posicao:v1",
          JSON.stringify({ x: "inválido", y: 12 }),
        ),
      );
      await page.reload();
      await fecharSobre(page);
      // Alinhamento de repouso: balão recolhido (ele abre por padrão na etapa).
      await expect(page.locator("#teczinhoFala")).toBeVisible();
      await page.locator("#teczinhoAvatar").click();
      await expect(page.locator("#teczinhoFala")).toBeHidden();
      await page.waitForFunction(() => {
        const mascotElement = document.getElementById("teczinho");
        if (!mascotElement?.getClientRects().length) return false;
        const mascot = mascotElement.getBoundingClientRect();
        return (
          mascot.left >= 0 &&
          mascot.right <= innerWidth &&
          mascot.top >= 0 &&
          mascot.bottom <= innerHeight &&
          mascot.right >= innerWidth - 16 &&
          mascot.bottom >= innerHeight - 16
        );
      });
      expect(
        await page.evaluate(() =>
          JSON.parse(sessionStorage.getItem("f5tec:teczinho:posicao:v1")),
        ),
      ).toEqual(
        expect.objectContaining({
          x: expect.any(Number),
          y: expect.any(Number),
        }),
      );
    }
    const larguraAlternativa = width === 390 ? 1280 : 390;
    await page.setViewportSize({ width: larguraAlternativa, height });
    await page.waitForFunction(() => {
      const mascot = document
        .getElementById("teczinho")
        .getBoundingClientRect();
      const noCanto =
        (mascot.left <= 16 && mascot.top <= 16) ||
        (mascot.left <= 16 && mascot.bottom >= innerHeight - 16) ||
        (mascot.right >= innerWidth - 16 && mascot.top <= 16) ||
        (mascot.right >= innerWidth - 16 && mascot.bottom >= innerHeight - 16);
      return (
        mascot.left >= 0 &&
        mascot.right <= innerWidth &&
        mascot.top >= 0 &&
        mascot.bottom <= innerHeight &&
        noCanto
      );
    });
    await page.setViewportSize({ width, height });
    await page.waitForFunction(() => {
      const mascot = document
        .getElementById("teczinho")
        .getBoundingClientRect();
      return (
        (mascot.left <= 16 && mascot.top <= 16) ||
        (mascot.left <= 16 && mascot.bottom >= innerHeight - 16) ||
        (mascot.right >= innerWidth - 16 && mascot.top <= 16) ||
        (mascot.right >= innerWidth - 16 && mascot.bottom >= innerHeight - 16)
      );
    });
    await page.locator("#cliente").fill("Cliente teste de marca");
    await page.locator("#flowNext").click();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.locator(".tech-header")).toBeVisible();
    expect(
      await page
        .locator(".tech-header")
        .evaluate((el) => el.getBoundingClientRect().top),
    ).toBe(0);
  }
});

test("Guiado: uma pergunta, obrigatoriedade, CPF, Enter e voltar sem perder dados", async ({
  page,
}) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await abrir(page);
  await expect(page.locator("#cliente")).toBeVisible();
  await expect(page.locator("#cpf")).toBeHidden();
  await expect(page.locator(".btn-submit")).toBeHidden();
  await page.locator("#flowNext").click();
  await expect(page.locator("#cliente")).toBeVisible();
  await expect(page.locator("#flowFeedback")).not.toBeEmpty();
  await page.locator("#cliente").fill("Cliente sintético");
  await page.locator("#cliente").press("Enter");
  await expect(page.locator("#cpf")).toBeVisible();
  await expect(page.locator("#cliente")).toBeHidden();
  await page.locator("#cpf").fill("11111111111");
  await page.locator("#flowNext").click();
  await expect(page.locator("#flowFeedback")).toContainText("CPF inválido");
  await page.locator("#cpf").fill("52998224725");
  await page.locator("#flowNext").click();
  await expect(page.locator("#telefone")).toBeVisible();
  await page.locator("#flowBack").click();
  await expect(page.locator("#cpf")).toHaveValue("529.982.247-25");
  await page.locator("#flowBack").click();
  await expect(page.locator("#cliente")).toHaveValue("Cliente sintético");
  await expect(page.locator("#flowBack")).toBeDisabled();
  // Submit implícito também navega; nunca dispara WhatsApp durante a navegação.
  expect(
    await page.evaluate(() => {
      window.__envios = 0;
      abrirWhatsApp = () => {
        window.__envios++;
        return true;
      };
      document.getElementById("formOS").requestSubmit();
      return window.__envios;
    }),
  ).toBe(0);
  expect(errors).toEqual([]);
});

test("Guiado: condicionais, preservação ao voltar, calendário e selecionado neutro", async ({
  page,
}) => {
  await abrir(page);
  await revelar(page, "servicoEntrega");
  await page.locator("#servicoEntrega").selectOption("Sim");
  await page.locator("#flowNext").click();
  await expect(page.locator("#enderecoEntrega")).toBeVisible();
  await expect(page.locator("#pontoReferencia")).toBeHidden();
  await page.locator("#enderecoEntrega").fill("Rua de teste 123");
  await page.locator("#flowNext").click();
  await expect(page.locator("#pontoReferencia")).toBeVisible();
  await page.locator("#flowNext").click();
  await expect(page.locator("#abrirCalendarioRetirada")).toBeVisible();
  await page.locator("#flowNext").click();
  await expect(page.locator("#flowFeedback")).toContainText(
    "data e um horário",
  );
  await page.evaluate(() => __f5guia.atualizar());
  await expect(page.locator("#flowFeedback")).toContainText(
    "data e um horário",
  );
  await expect(page.locator("#abrirCalendarioRetirada")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await revelar(page, "servicoEntrega");
  expect(await page.locator("#enderecoEntrega").inputValue()).toBe(
    "Rua de teste 123",
  );
  await page.locator("#servicoEntrega").selectOption("Não");
  await page.locator("#flowNext").click();
  await expect(page.locator("#senha")).toBeVisible();
  const name = await page.evaluate(
    () => document.querySelector("#perguntasTriagem input[type=radio]").name,
  );
  await page.evaluate(
    (name) => __f5guia.revelar(document.querySelector(`input[name="${name}"]`)),
    name,
  );
  const positive = page.locator(`input[name="${name}"][value="Sim"]`);
  await positive.check();
  const sombraPositivo = await positive.evaluate(
    (el) => getComputedStyle(el.closest("label")).boxShadow,
  );
  const negative = page.locator(`input[name="${name}"][value="Não"]`);
  await negative.check();
  const sombraNegativo = await negative.evaluate(
    (el) => getComputedStyle(el.closest("label")).boxShadow,
  );
  // Selecionado neutro: mesmo anel interno (ação) nos dois lados — sem
  // verde de acerto num lado e vermelho de erro no outro.
  expect(sombraPositivo).not.toBe("none");
  expect(sombraPositivo).toContain("inset");
  expect(sombraNegativo).toBe(sombraPositivo);
});

test("Guiado: Novo Atendimento confirma, cancela sem perder dados e reinicia no check-in", async ({
  page,
}) => {
  await configurarAcessoSintetico(page);
  await abrir(page);
  await revelar(page, "aceiteTermos");
  await page.locator("#aceiteTermos").check();
  await expect(page.locator("#flowNext")).toBeHidden();
  await expect(page.locator(".flow-review")).toBeHidden();
  await expect(page.locator(".btn-submit")).toBeVisible();
  expect(await page.evaluate(() => formularioValidoVisivel())).toBe(false);
  await page.evaluate(() => {
    validacaoIniciada = true;
    atualizarEstadoEnvio();
    irParaPrimeiraPendencia();
  });
  await expect(page.locator("#cliente")).toBeVisible();
  await page.locator("#cliente").fill("Não perder");
  await expect(page.locator("#flowNewService")).toBeVisible();
  await page.locator("#flowNewService").click();
  await expect(
    page.locator("#dialogoBotoes button").filter({ hasText: "Cancelar" }),
  ).toBeVisible();
  await page
    .locator("#dialogoBotoes button")
    .filter({ hasText: "Cancelar" })
    .click();
  await expect(page.locator("#cliente")).toHaveValue("Não perder");
  await page.locator("#flowNext").click();
  await expect(page.locator("#flowNewService")).toBeVisible();
  await page.locator("#flowNewService").click();
  await page
    .locator("#dialogoBotoes button")
    .filter({ hasText: "Sim, reiniciar" })
    .click();
  await expect(page.locator("#cliente")).toBeVisible();
  await expect(page.locator("#cliente")).toHaveValue("");
  await expect(page.locator("#flowCount")).toHaveCount(0);
  await expect(page.locator("#flowProgress")).toHaveCount(0);
});

test("Guiado: bloqueios da bancada, modo, pagamento condicional e histórico fora do questionário", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(() => alternarModo("tecnico", true));
  await expect(
    page.locator('[data-confirmacao="aparelhoRecebido"]'),
  ).toBeVisible();
  await expect(page.locator("#fotoEntrada1")).toBeHidden();
  await page
    .locator('[data-confirmacao="aparelhoRecebido"] input[value="Sim"]')
    .check();
  await expect(page.locator("#fotoEntrada1")).toBeHidden();
  await page.locator("#flowNext").click();
  await expect(page.locator("#fotoEntrada1")).toBeVisible();
  await expect(page.locator("#fotoEntrada2")).toBeVisible();
  await expect(page.locator("#listaHardware")).toBeHidden();
  await page.locator("#flowNext").click();
  await expect(page.locator("#flowFeedback")).not.toBeEmpty();
  await page.evaluate(() => alternarModo("os", true));
  await revelar(page, "formaPagamento");
  await page.locator("#formaPagamento").selectOption("Cartão de Crédito");
  await expect(page.locator("#parcelasCartao")).toBeVisible();
  await revelar(page, "formaPagamento");
  await page.locator("#formaPagamento").selectOption("PIX");
  await expect(page.locator("#parcelasCartao")).toBeHidden();
  await expect(page.locator("#totalComPagamento")).toBeVisible();
  await page.evaluate(() => alternarModo("historico", true));
  await expect(page.locator("#flowHeader")).toBeHidden();
  await expect(page.locator("#buscaHistorico")).toBeVisible();
});

test("Guiado: acessível, sem overflow e sem animação obrigatória em celular", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(axe.source);
  // Contatos nascem recolhidos no fluxo; o resumo expande sob demanda.
  await expect(page.locator(".site-footer-extra")).not.toHaveAttribute(
    "open",
    "",
  );
  await page.locator(".site-footer-extra summary").click();
  await expect(page.locator(".site-footer-extra")).toHaveAttribute("open", "");
  const youtube = page
    .getByRole("contentinfo")
    .getByRole("link", { name: "YouTube", exact: true });
  await expect(youtube).toHaveAttribute(
    "href",
    "https://www.youtube.com/@F5Tecat",
  );
  await expect(youtube).toHaveAttribute("target", "_blank");
  await youtube.focus();
  await expect(youtube).toBeFocused();
  expect(
    await youtube.evaluate((el) => {
      const original = document.querySelector(
        '.site-footer-links a[href="https://instagram.com/f5tecat"]',
      );
      return [
        "display",
        "color",
        "fontSize",
        "gap",
        "minHeight",
        "padding",
      ].every(
        (prop) =>
          getComputedStyle(el)[prop] === getComputedStyle(original)[prop],
      );
    }),
  ).toBe(true);
  expect(
    await youtube
      .locator("svg")
      .evaluate((el) => el.getBoundingClientRect().width),
  ).toBe(16);
  for (const modo of ["cliente", "tecnico", "os", "checkout", "historico"]) {
    await page.evaluate((m) => alternarModo(m, true), modo);
    if (modo === "cliente") {
      await expect(page.locator(".tech-header")).toBeVisible();
      await expect(page.locator("#flowNewService")).toBeVisible();
    } else {
      await expect(page.locator(".tech-header")).toBeHidden();
      await expect(page.locator("#flowNewService")).toBeHidden();
    }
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
});

test("Guiado: check-in completo percorre perguntas e só compartilha no envio explícito", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrir(page);
  await page.evaluate(() => {
    window.__envios = [];
    abrirWhatsApp = (url) => {
      window.__envios.push(url);
      return true;
    };
    reservarJanelaWhatsApp = () => null;
  });
  const values = {
    cliente: "Cliente sintético",
    cpf: "52998224725",
    telefone: "51999990000",
    marca: "Teste",
    modelo: "Modelo teste",
    cor: "Preto",
    senha: "Sem senha",
    defeito: "Teste de defeito",
  };
  for (let i = 0; i < 35; i++) {
    const current = page.locator("[data-flow-current]");
    for (const input of await current
      .locator(
        "input:not([type=radio]):not([type=checkbox]):not([type=file]),textarea",
      )
      .all()) {
      const id = await input.getAttribute("id");
      if (values[id]) {
        await input.fill(values[id]);
      } else if (await input.getAttribute("required")) {
        const type = await input.getAttribute("type");
        const fallback =
          type === "number"
            ? "1"
            : type === "email"
              ? "qa@example.test"
              : type === "date"
                ? "2026-12-10"
                : "Dado sintético";
        await input.fill(fallback);
      }
    }
    for (const select of await current.locator("select").all()) {
      const id = await select.getAttribute("id");
      await select.selectOption(id === "tipo" ? "Smartphone" : "Não");
    }
    const nomes = await current
      .locator("input[type=radio]")
      .evaluateAll((es) => [...new Set(es.map((e) => e.name))]);
    for (const nome of nomes) {
      const radios = current.locator(`input[name="${nome}"]`);
      const nao = current.locator(`input[name="${nome}"][value="Não"]`);
      await ((await nao.count()) ? nao : radios.first()).check();
    }
    if (await current.locator("#aceiteTermos").count())
      await current.locator("#aceiteTermos").check();
    if (await page.locator("#flowNext").isHidden()) break;
    await page.locator("#flowNext").click();
    await expect(page.locator(".tech-header")).toBeVisible();
    await expect(page.locator(".tech-brand-subtitle")).toHaveText(
      "Atualização Tecnológica",
    );
  }
  await expect(page.locator(".flow-review")).toBeHidden();
  await expect(page.locator(".btn-submit")).toBeVisible();
  expect(await page.evaluate(() => window.__envios.length)).toBe(0);
  await page.locator(".btn-submit").click();
  await expect(page.locator(".flow-review")).toBeVisible();
  await expect(page.locator("#flowRevisaoDados")).toContainText(
    "Cliente sintético",
  );
  await expect(page.locator("#flowRevisaoDados")).toContainText("Smartphone");
  await expect(page.locator("#flowRevisaoDados")).toContainText(
    "Informada (oculta)",
  );
  await expect(page.locator("#flowRevisaoDados")).not.toContainText(
    "Sem senha",
  );
  expect(await page.evaluate(() => window.__envios.length)).toBe(0);
  await page
    .getByRole("button", { name: "Enviar pelo WhatsApp", exact: true })
    .click();
  await expect.poll(() => page.evaluate(() => window.__envios.length)).toBe(1);
  expect(await page.evaluate(() => getHistorico().length)).toBe(1);
  // Nem o navegador nem o guia criam uma segunda cópia do desbloqueio.
  expect(
    await page.evaluate(() => localStorage.getItem(CFG.storageKey)),
  ).not.toContain("Sem senha");
});

test("Orçamento em página única: taxas, pagamento e resposta aparecem juntos; recusa volta à edição", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(() => {
    window.__envios = 0;
    abrirWhatsApp = () => {
      window.__envios++;
      return true;
    };
    alternarModo("os", true);
  });
  await expect(page.locator("#flowNavigation")).toBeHidden();
  for (const id of ["descricaoRegistro", "formaPagamento", "statusReparo"])
    await expect(page.locator("#" + id)).toBeVisible();
  await page.locator("#statusReparo").selectOption("Cancelamento");
  for (const id of [
    "chkTaxaDeslocamento",
    "chkTaxaDiagnostico",
    "areaComprovanteReprovado",
  ])
    await expect(page.locator("#" + id)).toBeVisible();
  await page.locator("#chkTaxaDeslocamento").check();
  await page.locator("#localidadeDeslocamento").selectOption("km");
  await page.locator("#inputDistancia").fill("12");
  await expect(page.locator("#statusReparo")).toBeVisible();
  await page.locator("#statusReparo").selectOption("Reprovado");
  await expect(page.locator("#descricaoRegistro")).toBeFocused();
  await expect(page.locator("#avisoReprovadoModo")).toContainText(
    "Vamos ajustar",
  );
  await page.locator(".btn-submit").click();
  expect(await page.evaluate(() => window.__envios)).toBe(0);
  await expect(page.locator("#menuEtapas")).toHaveValue("os");
  await expect(
    page.locator('#menuEtapas option[value="checkout"]'),
  ).toBeEnabled();
});

test("Menu nativo protege acesso e aviso de rascunho fica abaixo do formulário", async ({
  page,
}) => {
  await abrir(page);
  await expect(page.locator(".mode-btn").first()).toBeHidden();
  await expect(page.locator("#menuEtapas")).toBeHidden();
  await expect(page.locator("#acessoTecnico")).not.toHaveAttribute("open", "");
  await expect(page.locator("footer #acessoTecnico")).toHaveCount(1);
  await page.locator("#acessoTecnico > summary").focus();
  await page.locator("#acessoTecnico > summary").press("Enter");
  await expect(page.locator("#menuEtapas")).toBeHidden();
  await page.locator("#entrarAssistencia").click();
  await expect(page.locator("#dialogAcessoProtegido")).toBeVisible();
  await expect(page.locator("#menuEtapas")).toBeHidden();
  await page.locator("#cancelarSenha").click();
  await expect(page.locator("#acessoTecnico")).not.toHaveAttribute("open", "");
  await expect(page.locator("#acessoTecnico > summary")).toBeFocused();
  await page.locator("#cliente").fill("Cliente sintético");
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("f5tec_os_rascunho_v1"))?.fields
            ?.cliente,
      ),
    )
    .toBe("Cliente sintético");
  await expect(page.locator("#avisoRascunho")).toBeHidden();
  expect(
    await page.evaluate(() =>
      Boolean(
        document
          .getElementById("formOS")
          .compareDocumentPosition(document.getElementById("avisoRascunho")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ),
  ).toBe(true);
});

test("Guiado: falha de carregamento do guia mantém o formulário funcional completo", async ({
  page,
}) => {
  await page.route("**/modules/fluxo-guiado.mjs*", (route) => route.abort());
  await page.goto("./");
  await fecharSobre(page);
  await expect(page.locator("#cliente")).toBeVisible();
  await expect(page.locator("#cpf")).toBeVisible();
  await expect(page.locator("#flowHeader")).toHaveCount(0);
  await expect(page.locator(".btn-submit")).toBeVisible();
  expect(await page.evaluate(() => typeof __f5guia)).toBe("undefined");
});

test("Sem revisão em nenhuma etapa: ação final na última pergunta e voltar sem envio", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(() => {
    window.__envios = 0;
    abrirWhatsApp = () => {
      window.__envios++;
      return true;
    };
    reservarJanelaWhatsApp = () => null;
  });
  for (const [modo, painel] of [
    ["cliente", "painelCliente"],
    ["tecnico", "blocoTecnico"],
    ["checkout", "blocoCheckout"],
  ]) {
    await page.evaluate((m) => alternarModo(m, true), modo);
    if (modo === "tecnico")
      await page
        .locator('[data-confirmacao="aparelhoRecebido"] input[value="Sim"]')
        .check();
    const ultima = await page.evaluate((id) => {
      const controls = [
        ...document
          .getElementById(id)
          .querySelectorAll("input,select,textarea,button"),
      ].filter(__f5guia.visivelNoNegocio);
      for (const control of controls.reverse()) {
        if (
          __f5guia.revelar(control) &&
          !document
            .querySelector(".btn-submit")
            .hasAttribute("data-flow-action-off")
        )
          return true;
      }
      return false;
    }, painel);
    expect(ultima).toBe(true);
    await expect(page.locator(".flow-review")).toBeHidden();
    await expect(page.locator("#flowNext")).toBeHidden();
    await expect(page.locator(".btn-submit")).toBeVisible();
    await expect(page.locator("[data-flow-current]")).toHaveCount(1);
    await page.locator("#flowBack").click();
    await expect(page.locator(".btn-submit")).toBeHidden();
    expect(await page.evaluate(() => window.__envios)).toBe(0);
  }
  await page.evaluate(() => alternarModo("os", true));
  await expect(page.locator(".flow-review")).toBeHidden();
  await expect(page.locator("#flowHeader")).toBeHidden();
  await page.evaluate(() => alternarModo("historico", true));
  await expect(page.locator(".flow-review")).toBeHidden();
  await expect(page.locator("#buscaHistorico")).toBeVisible();
});

test("Blocos: recebimento, fotos e checklist de entrada separados, sem perder campos", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(() => alternarModo("tecnico", true));
  await page
    .locator('[data-confirmacao="aparelhoRecebido"] input[value="Sim"]')
    .check();
  await expect(page.locator("#fotosEntrada")).toBeHidden();
  await expect(page.locator("#listaHardware")).toBeHidden();
  await page.locator("#flowNext").click();
  await expect(page.locator("#fotosEntrada")).toBeVisible();
  await expect(page.locator("#listaHardware")).toBeHidden();
  for (const id of ["fotoEntrada1", "fotoEntrada2"])
    await page
      .locator("#" + id)
      .setInputFiles("tests/fixtures/photo-probe.jpg");
  await page.locator("#flowNext").click();
  await expect(page.locator("#fotosEntrada")).toBeHidden();
  await expect(page.locator("#listaHardware")).toBeVisible();
  await expect(page.locator('input[name="hw_24"][value="OK"]')).toBeVisible();
  await page.locator("#btnMarcarTodosOKHw").click();
  await expect(page.locator('input[name="hw_24"][value="OK"]')).toBeChecked();
  // Um defeito gera a proposta; bancada totalmente OK pode não ter itens de reparo.
  await page.locator('input[name="hw_3"][value="Defeito"]').check();
  await revelar(page, "preOrcamentoObs");
  await expect(page.locator("#areaPreOrcamento")).toBeVisible();
  await expect(page.locator("#preOrcamentoObs")).toBeVisible();
  await page.locator("#preOrcamentoObs").fill("Observação preservada");
  await revelar(page, "fotoEntrada2");
  await expect(page.locator("#fotoEntrada1")).toBeVisible();
  await expect(page.locator("#fotoEntrada6")).toBeVisible();
  await expect(page.locator("#listaHardware")).toBeHidden();
  await expect(page.locator("#confirmacaoRecebimentoBancada")).toBeHidden();
  expect(
    await page.locator("#fotoEntrada2").evaluate((el) => el.files.length),
  ).toBe(1);
  await revelar(page, "preOrcamentoObs");
  await expect(page.locator("#preOrcamentoObs")).toHaveValue(
    "Observação preservada",
  );
});

test("Blocos: saída, calendário/respostas e confirmações Sim/Não", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(() => {
    document.getElementById("telefone").value = "(51) 99999-0000";
    financeiroAprovado = true;
    alternarModo("checkout", true);
  });
  await revelar(page, "fotoSaida1");
  await expect(page.locator("#fotoSaida2")).toBeVisible();
  await expect(page.locator("#fotoSaida7")).toBeVisible();
  await expect(page.locator('input[name="out_24"][value="OK"]')).toBeHidden();
  for (const id of ["fotoSaida1", "fotoSaida2", "fotoSaida7"])
    await page
      .locator("#" + id)
      .setInputFiles("tests/fixtures/photo-probe.jpg");
  await revelar(page, "btnMarcarTodosOKOut");
  await expect(page.locator("#fotosSaida")).toBeHidden();
  await expect(page.locator('input[name="out_24"][value="OK"]')).toBeVisible();
  await page.locator("#btnMarcarTodosOKOut").click();
  await page.evaluate(() => {
    laudoSaidaEnviado = true;
    document.getElementById("tipoEntregaFinal").value = "Retirada na loja";
    atualizarCamposEntregaFinal();
    atualizarEstadoEnvio();
  });
  await revelar(page, "dataHoraAgendamento");
  await expect(page.locator("#abrirCalendarioAgendamento")).toBeVisible();
  await expect(page.locator("#origemAgendamentoEntrega")).toBeVisible();
  await expect(
    page.locator('[data-confirmacao="respostaAgendamentoEntrega"]'),
  ).toBeVisible();
  await expect(page.locator("#btnEnviarConfirmacaoAgendamento")).toBeVisible();
  await page.evaluate(() => {
    document.getElementById("dataHoraAgendamento").value = "2027-01-15T10:00";
    document.getElementById("respostaAgendamentoEntrega").value = "Sim";
    atualizarEstadoEnvio();
  });
  await revelar(page, "confirmacaoAparelhoTestado");
  await page
    .locator(
      '[data-confirmacao="confirmacaoAparelhoTestado"] input[value="Não"]',
    )
    .check();
  expect(
    await page.evaluate(
      () => document.getElementById("chkAparelhoTestado").checked,
    ),
  ).toBe(false);
  await page
    .locator(
      '[data-confirmacao="confirmacaoAparelhoTestado"] input[value="Sim"]',
    )
    .check();
  expect(
    await page.evaluate(
      () => document.getElementById("chkAparelhoTestado").checked,
    ),
  ).toBe(true);
});

test("Aceite pendente no fim das fotos leva aos botões, aceita e envia o resumo uma única vez", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(() => {
    const f = "data:image/jpeg;base64,YWJj";
    setHistorico([
      {
        numero: "2026-0001",
        status: "Check-out Concluído",
        cliente: { nome: "Cliente de teste", telefone: "(51) 99999-0000" },
        diagnostico: { statusReparo: "Aprovado" },
        registros: [
          {
            id: 1,
            categoria: "Serviço",
            descricao: "Reparo",
            quantidade: 1,
            valor: 100,
          },
        ],
        pagamento: { forma: "PIX", total: 100 },
        preOrcamento: { enviado: true },
        checkout: {
          financeiroAprovado: true,
          laudoSaidaEnviado: true,
          aparelhoTestado: false,
          servicosRealizados: "Reparo realizado",
          tipoEntregaFinal: "Retirada na loja",
          dataHoraAgendamento: "2027-01-15T10:00",
          respostaAgendamentoEntrega: "Aguardando",
        },
        checklist: {
          out: Object.fromEntries(
            Array.from({ length: 25 }, (_, i) => ["out_" + i, "OK"]),
          ),
        },
        comodato: {
          solicitado: true,
          disponivel: true,
          disponibilidade: "Sim",
          marca: "Samsung",
          modelo: "A10",
          cor: "Azul",
          recolhido: true,
          devolucao: { estado: "OK" },
        },
        workflow: {
          confirmacaoRecebimentoExplicita: true,
          aparelhoRecebido: true,
          recebimentos: [],
        },
        fotos: {
          checkin: [f, f, f, f, f],
          checkout: [f, f, f, f, f, f],
          indices: {
            checkin: {
              fotoEntrada1: 0,
              fotoEntrada2: 1,
              comodatoFotoFrente: 2,
              comodatoFotoVerso: 3,
              comodatoFotoIMEI: 4,
            },
            checkout: {
              fotoSaida1: 0,
              fotoSaida2: 1,
              fotoSaida7: 2,
              comodatoDevFrente: 3,
              comodatoDevVerso: 4,
              comodatoDevIMEI: 5,
            },
          },
        },
      },
    ]);
    carregarOSNoFormulario("2026-0001");
    alternarModo("checkout", true);
    window.__envios = 0;
    reservarJanelaWhatsApp = () => null;
    enviarMensagemComFotos = async () => {
      window.__envios++;
      return true;
    };
  });
  await revelar(page, "comodatoDevIMEI");
  await revelar(page, "solicitacaoComprovantePDF");
  await expect(page.locator(".btn-submit")).toContainText("Registre o aceite");
  await page.locator(".btn-submit").click();
  const aceite = page.locator(
    '[data-confirmacao="respostaAgendamentoEntrega"]',
  );
  await expect(aceite).toBeVisible();
  await aceite.locator('input[value="Não"]').check();
  expect(
    await page.evaluate(
      () => document.getElementById("respostaAgendamentoEntrega").value,
    ),
  ).toBe("Não");
  expect(await page.evaluate(() => atualizarEstadoEnvio())).toBe(false);
  await aceite.locator('input[value="Sim"]').check();
  expect(
    await page.evaluate(
      () => document.getElementById("respostaAgendamentoEntrega").value,
    ),
  ).toBe("Sim");
  await revelar(page, "confirmacaoAparelhoTestado");
  await page
    .locator(
      '[data-confirmacao="confirmacaoAparelhoTestado"] input[value="Sim"]',
    )
    .check();
  await revelar(page, "solicitacaoComprovantePDF");
  await page.locator('input[name="solicitacaoPDF"][value="Não"]').check();
  await expect(page.locator(".btn-submit")).toContainText(
    "Finalizar OS e enviar resumo final",
  );
  await page.locator(".btn-submit").click();
  expect(await page.evaluate(() => window.__envios)).toBe(1);
  expect(await page.evaluate(() => getHistorico().length)).toBe(1);
  expect(
    await page.evaluate(
      () => getHistorico()[0].checkout.respostaAgendamentoEntrega,
    ),
  ).toBe("Sim");
  expect(await page.evaluate(() => getHistorico()[0].status)).toBe("Concluído");
  await expect(page.locator(".btn-submit")).toBeDisabled();
  await page.evaluate(() => enviarWhatsApp());
  expect(await page.evaluate(() => window.__envios)).toBe(1);
});

test("Comodato: identificação agrupada, fotos e envio separados, disponibilidade sem perder dados", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(() => {
    document.querySelector(
      'input[name="comodato"][value="Sim (Sujeito a disponibilidade)"]',
    ).checked = true;
    alternarModo("tecnico", true);
  });
  await revelar(page, "comodatoObservacao");
  // Sem disponibilidade, revelar um campo oculto não avança: o grupo começa pela pergunta.
  await expect(
    page.locator('input[name="disponibilidadeComodato"][value="Sim"]'),
  ).toBeVisible();
  await page
    .locator('input[name="disponibilidadeComodato"][value="Sim"]')
    .check();
  for (const [id, value] of [
    ["comodatoMarca", "Marca fictícia"],
    ["comodatoModelo", "Modelo teste"],
    ["comodatoCor", "Preto"],
    ["comodatoObservacao", "Marcas de uso"],
  ]) {
    await expect(page.locator("#" + id)).toBeVisible();
    await page.locator("#" + id).fill(value);
  }
  await expect(page.locator("#comodatoFotoFrente")).toBeHidden();
  await expect(page.locator("#btnEnviarConfirmacaoColeta")).toBeHidden();
  await page.locator("#flowNext").click();
  for (const id of [
    "comodatoFotoFrente",
    "comodatoFotoVerso",
    "comodatoFotoIMEI",
  ])
    await expect(page.locator("#" + id)).toBeVisible();
  await expect(page.locator("#comodatoMarca")).toBeHidden();
  await expect(page.locator("#btnEnviarConfirmacaoColeta")).toBeHidden();
  await page.locator("#flowNext").click();
  await expect(page.locator("#flowFeedback")).not.toBeEmpty();
  await page.locator("#flowBack").click();
  await expect(page.locator("#comodatoObservacao")).toHaveValue(
    "Marcas de uso",
  );
  await page
    .locator('input[name="disponibilidadeComodato"][value="Não"]')
    .check();
  await expect(page.locator("#comodatoMarca")).toBeHidden();
  await expect(page.locator("#avisoComodatoIndisponivel")).toBeVisible();
  await page.locator("#flowNext").click();
  await expect(page.locator("#comodatoFotoFrente")).toBeHidden();
  await revelar(page, "btnEnviarConfirmacaoColeta");
  await expect(page.locator("#btnEnviarConfirmacaoColeta")).toBeVisible();
  await page.evaluate(() =>
    __f5guia.revelar(
      document.querySelector('input[name="disponibilidadeComodato"]'),
    ),
  );
  await page
    .locator('input[name="disponibilidadeComodato"][value="Sim"]')
    .check();
  await expect(page.locator("#comodatoObservacao")).toHaveValue(
    "Marcas de uso",
  );
});

test("Navegação começa no topo ao continuar, voltar, revelar e trocar qualquer aba", async ({
  page,
}) => {
  await abrir(page);
  await page.setViewportSize({ width: 390, height: 420 });
  await page.locator("#cliente").fill("Cliente preservado");
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.locator("#flowNext").click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.locator("#flowBack").click();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator("#cliente")).toHaveValue("Cliente preservado");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  for (const modo of ["tecnico", "os", "checkout", "historico", "cliente"]) {
    await page.evaluate((m) => {
      window.scrollTo(0, document.body.scrollHeight);
      alternarModo(m, true);
    }, modo);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  }
  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
    __f5guia.revelar(document.getElementById("aceiteTermos"));
  });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.locator("#aceiteTermos")).toBeVisible();
  // Atualizar a mesma página por digitação não pode jogar o operador para o topo.
  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
    document
      .getElementById("aceiteTermos")
      .dispatchEvent(new Event("change", { bubbles: true }));
  });
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test("Aba 4: fotos de saída, serviços realizados e checklist em sequência, mantendo dados e topo", async ({
  page,
}) => {
  await abrir(page);
  await page.evaluate(() => alternarModo("checkout", true));
  await expect(page.locator("#flowTitle")).toHaveText("Fotos de saída");
  await expect(page.locator("#servicosRealizados")).toBeHidden();
  await expect(page.locator("#listaHardwareSaida")).toBeHidden();
  await page.locator("#flowNext").click();
  await expect(page.locator("#flowFeedback")).not.toBeEmpty();
  for (const id of ["fotoSaida1", "fotoSaida2", "fotoSaida7"])
    await page
      .locator("#" + id)
      .setInputFiles("tests/fixtures/photo-probe.jpg");
  await page.locator("#flowNext").click();
  await expect(page.locator("#servicosRealizados")).toBeVisible();
  await expect(page.locator("#fotosSaida")).toBeHidden();
  await expect(page.locator("#listaHardwareSaida")).toBeHidden();
  await page
    .locator("#servicosRealizados")
    .fill("Serviço executado conforme autorização");
  await page.locator("#flowNext").click();
  await expect(page.locator("#flowTitle")).toHaveText("Checklist de saída");
  await expect(page.locator("#listaHardwareSaida")).toBeVisible();
  await expect(page.locator("#servicosRealizados")).toBeHidden();
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.locator("#btnMarcarTodosOKOut").click();
  await expect(page.locator('input[name="out_24"][value="OK"]')).toBeChecked();
  await page.locator("#flowBack").click();
  await expect(page.locator("#servicosRealizados")).toHaveValue(
    "Serviço executado conforme autorização",
  );
  await page.locator("#flowBack").click();
  await expect(page.locator("#flowTitle")).toHaveText("Fotos de saída");
  expect(
    await page.locator("#fotoSaida7").evaluate((el) => el.files.length),
  ).toBe(1);
});
