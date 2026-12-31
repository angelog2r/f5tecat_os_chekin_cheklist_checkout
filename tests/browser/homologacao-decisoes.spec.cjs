const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const { VERSAO_SISTEMA } = require("../helpers/versao.cjs");
const { test, expect } = require("@playwright/test");
const crypto = require("node:crypto");
const fs = require("node:fs");
const pasta = ".cache/homologacao-local";

test.beforeEach(async ({ page }) => {
  await page.route("https://**/*", (r) => r.abort());
});

test("6/12/16: acesso local nativo, senha sintética, bloqueio e recarga sem expor nuvem", async ({
  page,
}) => {
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  // Troca SOMENTE o hash do build na resposta da fixture. Não é aceite da
  // senha real do Angelo. A UI, hash SHA-256 e comparação são o ES nativo.
  const hash = crypto
    .createHash("sha256")
    .update("senha-sintetica-homologacao")
    .digest("hex");
  await page.route("**/config.mjs*", async (route) => {
    const resposta = await route.fetch();
    await route.fulfill({
      response: resposta,
      body: (await resposta.text()).replace(
        /07334386287751ba02a4588c1a0875dbd074a61bd9e6ab7c48d244eacd0c99e0/g,
        hash,
      ),
    });
  });
  await page.goto("./?sem-instrumentacao=1");
  await page.keyboard.press("Escape");
  await expect(page.locator("#versaoSistema")).toHaveText(VERSAO_SISTEMA);
  await page.locator("#acessoTecnico > summary").click();
  await expect(page.locator("#clientesLocal")).toBeHidden();
  await expect(page.locator("#conteudoAssistencia")).toBeHidden();
  await expect(page.locator("#nuvemLocal")).toBeHidden();
  await page.locator("#entrarAssistencia").click();
  await expect(page.locator("#erroSenhaAbas")).toBeHidden();
  await page.locator("#senhaAbas").fill("senha-errada");
  await page.locator("#formAcessoProtegido button[type=submit]").click();
  await expect(page.locator("#erroSenhaAbas")).toBeVisible();
  await page.locator("#senhaAbas").fill("senha-sintetica-homologacao");
  await page.locator("#formAcessoProtegido button[type=submit]").click();
  await expect(page.locator("#tituloMenuAssistencia")).toBeVisible();
  await expect(page.locator("#clientesLocal")).toBeHidden();
  await irParaAba(page, "importacao");
  await expect(page.locator("#clientesLocal")).toBeVisible();
  await expect(page.locator("#nuvemLocal")).toBeHidden();
  await irParaAba(page, "os");
  await expect(page.locator("#dialogAcessoProtegido")).not.toBeVisible();
  await page.reload();
  if (await page.locator("#bootScreen").evaluate((e) => e.open))
    await page.keyboard.press("Escape");
  // Recarregar bloqueia a sessão técnica: a senha sintética é pedida de novo.
  await page.locator("#acessoTecnico > summary").click();
  await page.locator("#entrarAssistencia").click();
  await page.locator("#senhaAbas").fill("senha-sintetica-homologacao");
  await page.locator("#formAcessoProtegido button[type=submit]").click();
  await expect(page.locator("#tituloMenuAssistencia")).toBeVisible();
  await irParaAba(page, "os");
  await expect(page.locator("#blocoOS")).toBeVisible();
  await expect(page.locator("#dialogAcessoProtegido")).not.toBeVisible();
  await page.locator("#voltarMenuAssistencia").click();
  await page.locator("#sairAssistencia").click();
  await expect(page.locator("#conteudoAssistencia")).toBeHidden();
  await expect(page.locator("#blocoHistorico")).toBeHidden();
  await expect(page.locator("#nuvemLocal")).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  fs.mkdirSync(pasta, { recursive: true });
  await page.screenshot({
    path: pasta + "/cliente-bloqueado-mobile.png",
    fullPage: true,
  });
  expect(erros).toEqual([]);
});

test("4/9/14/16: triagem uma pergunta por vez e Salvar OS sem janela/rede, senha não persistida e posição restaurada", async ({
  page,
}) => {
  let popups = 0;
  const erros = [];
  page.on("popup", () => popups++);
  page.on("pageerror", (e) => erros.push(e.message));
  await page.goto("./?sem-instrumentacao=1");
  await page.keyboard.press("Escape");
  await expect(page.locator("#flowTitle")).toBeVisible();
  const valores = {
    cliente: "Cliente fictício homologação",
    cpf: "0",
    telefone: "51999990000",
    telefoneAdicional: "",
    marca: "Marca sintética",
    modelo: "Modelo sintético",
    cor: "Preto",
    senha: "segredo-nao-persistir",
    defeito: "Defeito sintético",
    observacao: "",
    servicoEntrega: "Não",
  };
  let checklistUnido = false;
  for (let i = 0; i < 35; i++) {
    if (await page.locator("#blocoTermos").isVisible()) break;
    for (const [id, valor] of Object.entries(valores)) {
      const campo = page.locator("#" + id);
      if (await campo.isVisible()) {
        if ((await campo.evaluate((e) => e.tagName)) === "SELECT")
          await campo.selectOption(valor);
        else await campo.fill(valor);
      }
    }
    if (await page.locator("#perguntasTriagem").isVisible()) {
      // Uma pergunta por vez: só o fieldset da pergunta atual está visível;
      // o laço responde e avança até a próxima.
      await expect(
        page.locator("#perguntasTriagem fieldset:visible"),
      ).toHaveCount(1);
      const visivel = page.locator("#perguntasTriagem fieldset:visible");
      const nao = visivel.locator('input[value="Não"]');
      await (
        (await nao.count()) ? nao : visivel.locator("input[type=radio]").first()
      ).check();
      checklistUnido = true;
    }
    await page.locator("#flowNext").click();
  }
  expect(checklistUnido).toBe(true);
  await expect(page.locator("#blocoTermos")).toBeVisible();
  await page.locator("#aceiteTermos").check();
  const titulo = await page.locator("#flowTitle").textContent();
  await expect
    .poll(() =>
      page.evaluate(
        () => JSON.parse(localStorage.getItem("f5tec_os_history_v1"))?.length,
      ),
    )
    .toBe(1);
  const raw = await page.evaluate(() =>
    localStorage.getItem("f5tec_os_history_v1"),
  );
  expect(JSON.parse(raw)).toHaveLength(1);
  expect(raw).not.toContain("segredo-nao-persistir");
  expect(JSON.parse(raw)[0].preOrcamento.enviado).toBe(false);
  expect(JSON.parse(raw)[0].checkout.financeiroAprovado).toBe(false);
  expect(popups).toBe(0);
  await page.reload();
  if (await page.locator("#bootScreen").evaluate((e) => e.open))
    await page.keyboard.press("Escape");
  await expect(page.locator("#flowTitle")).toHaveText(titulo);
  await expect(page.locator("#senha")).toHaveValue("");
  fs.mkdirSync(pasta, { recursive: true });
  await page.screenshot({
    path: pasta + "/os-inicial-salva-local.png",
    fullPage: true,
  });
  expect(erros).toEqual([]);
});

for (const tipo of ["Smartphone", "PC / Notebook"])
  for (const resposta of ["Aprovado", "Cancelamento"])
    test(`9: nativo offline salva saída e encerra ${tipo}, ${resposta}`, async ({
      page,
    }) => {
      const { fixture } = require("../helpers/qaqc-fixture.cjs");
      const {
        obterItensHardware,
      } = require("../../modules/atendimento-dados.mjs");
      const os = fixture("Em Manutenção");
      const foto =
        "data:image/jpeg;base64," +
        fs.readFileSync("tests/fixtures/photo-probe.jpg").toString("base64");
      os.aparelho.tipo = tipo;
      os.diagnostico.statusReparo = resposta;
      const perfil = tipo === "PC / Notebook" ? "pc" : "movel";
      os.checklist = { perfil, hw: {}, out: {} };
      obterItensHardware(perfil).forEach((_, i) => {
        os.checklist.hw["hw_" + i] = "OK";
        os.checklist.out["out_" + i] = "OK";
      });
      os.checkout.laudoSaidaEnviado = false;
      os.checkout.resumoFinalEnviado = false;
      os.checkout.aparelhoTestado = resposta === "Aprovado";
      os.checkout.confirmacaoAparelhoTestado =
        resposta === "Aprovado" ? "Sim" : "Não";
      os.fotos = {
        checkin: [foto],
        checkout: [foto],
        indices: {
          checkin: { fotoEntrada1: 0, fotoEntrada2: 0 },
          checkout: { fotoSaida1: 0, fotoSaida2: 0, fotoSaida7: 0 },
        },
      };
      const externos = [],
        erros = [];
      let janelas = 0;
      page.on("popup", () => janelas++);
      page.on("pageerror", (e) => erros.push(e.message));
      page.on("request", (r) => {
        if (r.url().startsWith("https://")) externos.push(r.url());
      });
      const hash = crypto
        .createHash("sha256")
        .update("senha-sintetica-homologacao")
        .digest("hex");
      await page.route("**/config.mjs*", async (route) => {
        const response = await route.fetch();
        await route.fulfill({
          response,
          body: (await response.text()).replace(
            /07334386287751ba02a4588c1a0875dbd074a61bd9e6ab7c48d244eacd0c99e0/g,
            hash,
          ),
        });
      });
      await page.addInitScript((os) => {
        if (localStorage.getItem("f5tec_os_history_v1") === null)
          localStorage.setItem("f5tec_os_history_v1", JSON.stringify([os]));
      }, os);
      await page.goto("./?sem-instrumentacao=1");
      await page.keyboard.press("Escape");
      await page.locator("#acessoTecnico > summary").click();
      await page.locator("#entrarAssistencia").click();
      await page.locator("#senhaAbas").fill("senha-sintetica-homologacao");
      await page.locator("#formAcessoProtegido button[type=submit]").click();
      await irParaAba(page, "historico");
      await page.locator(".btn-os-edit").click();
      await irParaAba(page, "checkout");
      const esperado = resposta === "Cancelamento" ? "Cancelado" : "Concluído";
      await expect
        .poll(() =>
          page.evaluate(
            () =>
              JSON.parse(localStorage.getItem("f5tec_os_history_v1"))[0].status,
          ),
        )
        .toBe(esperado);
      const final = await page.evaluate(
        () => JSON.parse(localStorage.getItem("f5tec_os_history_v1"))[0],
      );
      expect(final.status).toBe(esperado);
      expect(final.checkout.resumoFinalEnviado).toBe(false);
      expect(final.fotos).toEqual(os.fotos);
      expect(Number.isFinite(Date.parse(final.encerradoEm))).toBe(true);
      expect(externos).toEqual([]);
      expect(erros).toEqual([]);
      expect(janelas).toBe(0);
    });
