const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const { test, expect } = require("@playwright/test");
const crypto = require("node:crypto");
const fs = require("node:fs");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
const base = "f5tec_os_history_v1";
async function iniciar(page) {
  const externos = [],
    erros = [];
  page.on("request", (r) => {
    if (r.url().startsWith("https://")) externos.push(r.url());
  });
  page.on("pageerror", (e) => erros.push(e.message));
  await page.route("https://**/*", (r) => r.abort());
  const hash = crypto
    .createHash("sha256")
    .update("fase2-sintetica")
    .digest("hex");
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
  const a = fixture("Recebido na Bancada"),
    b = fixture("Concluído");
  b.numero = "2026-0002";
  a.checkout.financeiroAprovado = false;
  const foto =
    "data:image/jpeg;base64," +
    fs.readFileSync("tests/fixtures/photo-probe.jpg").toString("base64");
  for (const os of [a, b])
    os.fotos = {
      checkin: [foto],
      checkout: [foto],
      indices: {
        checkin: { fotoEntrada1: 0 },
        checkout: { fotoSaida1: 0, fotoSaida2: 0, fotoSaida7: 0 },
      },
    };
  await page.addInitScript(
    ({ base, ordens }) => {
      if (!localStorage.getItem(base))
        localStorage.setItem(base, JSON.stringify(ordens));
    },
    { base, ordens: [a, b] },
  );
  await page.goto("./?sem-instrumentacao=1");
  await page.keyboard.press("Escape");
  await page.locator("#acessoTecnico > summary").click();
  await expect(page.locator("#gestaoLocal")).toBeHidden();
  await page.locator("#entrarAssistencia").click();
  await page.locator("#senhaAbas").fill("fase2-sintetica");
  await page.locator("#formAcessoProtegido button[type=submit]").click();
  await irParaAba(page, "quadro");
  await expect(page.locator(".gestao-coluna")).toHaveCount(15);
  const quadro = await page.locator(".gestao-kanban").evaluate((el) => ({
    display: getComputedStyle(el).display,
    largura: el.clientWidth,
    rolagem: el.scrollWidth,
    colunas: [...el.children].map((coluna) => {
      const { x, y, width } = coluna.getBoundingClientRect();
      return { x, y, width };
    }),
  }));
  expect(quadro.display).toBe("grid");
  expect(quadro.rolagem).toBeLessThanOrEqual(quadro.largura + 1);
  expect(
    quadro.colunas.every((c) => Math.abs(c.x - quadro.colunas[0].x) < 1),
  ).toBe(true);
  expect(
    quadro.colunas.every(
      (c) => Math.abs(c.width - quadro.colunas[0].width) < 1,
    ),
  ).toBe(true);
  expect(
    quadro.colunas.every((c, i) => i === 0 || c.y > quadro.colunas[i - 1].y),
  ).toBe(true);
  return { externos, erros };
}
const aba = (p, texto) =>
  irParaAba(
    p,
    {
      Quadro: "quadro",
      Calendário: "calendario",
      "Clientes e aparelhos": "cadastros",
      "OS interna": "interna",
      Lembretes: "lembretes",
      Contratos: "contratos",
      Estoque: "estoque",
    }[texto],
  );
const salvar = (p, id) => p.locator(`#${id} button[type=submit]`).click();
const gestao = (p) =>
  p.evaluate(
    (b) => JSON.parse(localStorage.getItem(b + "_gestao_local_v1")),
    base,
  );

test("fase 2 nativa: CRUD cliente/aparelho, vínculo imutável, comentário/avaliação, agenda e backup sem rede", async ({
  page,
}) => {
  const { externos, erros } = await iniciar(page);
  const antes = await page.evaluate(
    (b) => JSON.parse(localStorage.getItem(b)),
    base,
  );
  await aba(page, "Clientes e aparelhos");
  await page
    .locator("#gestaoClienteForm [name=nome]")
    .fill("Cliente fase 2 sintético");
  await page.locator("#gestaoClienteForm [name=telefone]").fill("51999990000");
  await page
    .locator("#gestaoClienteForm [name=email]")
    .fill("fase2@example.invalid");
  await salvar(page, "gestaoClienteForm");
  await expect(page.locator("#gestaoAviso")).toContainText("Cadastro salvo");
  const cliente = await page.evaluate(
    (b) => JSON.parse(localStorage.getItem(b + "_clientes_v1")).itens[0],
    base,
  );
  await page.locator("#gestao_clienteAtual").selectOption(cliente.id);
  await page
    .locator("#gestaoAparelhoForm [name=tipo]")
    .selectOption("PC / Notebook");
  await page.locator("#gestaoAparelhoForm [name=marca]").fill("Marca QA");
  await page.locator("#gestaoAparelhoForm [name=modelo]").fill("Notebook QA");
  await page
    .locator("#gestaoAparelhoForm [name=estadoEntrada]")
    .fill("Risco na tampa");
  await salvar(page, "gestaoAparelhoForm");
  await expect(page.locator("#gestaoAviso")).toContainText("Alteração salva");
  const aparelho = (await gestao(page)).aparelhos[0];
  await aba(page, "OS interna");
  await page.locator("#gestao_osSelecionada").selectOption("2026-0002");
  await page
    .locator("#gestaoVinculoForm [name=clienteId]")
    .selectOption(cliente.id);
  await page
    .locator("#gestaoVinculoForm [name=aparelhoId]")
    .selectOption(aparelho.id);
  await salvar(page, "gestaoVinculoForm");
  await expect(page.locator("#gestaoVinculoForm")).toHaveCount(0);
  await page
    .locator("#gestaoComentarioForm textarea")
    .fill("INTERNO-NAO-ENVIAR-FASE2");
  await salvar(page, "gestaoComentarioForm");
  await expect(page.locator("#gestaoConteudo")).toContainText(
    "INTERNO-NAO-ENVIAR-FASE2",
  );
  await page.locator("#gestaoAvaliacaoForm [name=nota]").selectOption("5");
  await page
    .locator("#gestaoAvaliacaoForm [name=comentario]")
    .fill("Nota informada pelo cliente fictício");
  await salvar(page, "gestaoAvaliacaoForm");
  await expect(page.locator("#gestaoConteudo")).toContainText(
    "Avaliação registrada: 5/5",
  );
  await aba(page, "Clientes e aparelhos");
  await page
    .locator("#gestaoClienteForm [name=nome]")
    .fill("Nome atualizado somente no cadastro");
  await salvar(page, "gestaoClienteForm");
  await page.locator("#gestao_aparelhoAtual").selectOption(aparelho.id);
  await page
    .locator("#gestaoAparelhoForm [name=modelo]")
    .fill("Modelo atualizado só no cadastro");
  await salvar(page, "gestaoAparelhoForm");
  await expect(page.locator("#gestaoConteudo")).toContainText("2026-0002");
  await aba(page, "Calendário");
  await page.locator("#gestao_mesBR").fill("12/2026");
  await page.locator("#gestaoAgendaForm [name=tipo]").selectOption("Visita");
  await page.locator("#gestao_inicioBR").fill("18/12/2026 10:00");
  await page
    .locator("#gestaoAgendaForm [name=observacao]")
    .fill("Visita sintética");
  await salvar(page, "gestaoAgendaForm");
  await expect(page.locator(".gestao-dia")).toHaveCount(31);
  await expect(page.locator(".gestao-calendario")).toContainText(
    "10:00 · Visita · OS 2026-0002",
  );
  await aba(page, "Lembretes");
  await page
    .getByRole("button", { name: "Preparar aviso de OS pronta", exact: true })
    .click();
  await expect(page.locator("#gestao_mensagem")).not.toContainText(
    "INTERNO-NAO-ENVIAR-FASE2",
  );
  const msg = await page.locator("#gestao_mensagem").inputValue();
  expect(msg).not.toContain("INTERNO-NAO-ENVIAR-FASE2");
  // Preparar não abre a URL de WhatsApp.
  expect(externos).toEqual([]);
  const depois = await page.evaluate(
    (b) => JSON.parse(localStorage.getItem(b)),
    base,
  );
  expect(depois).toEqual(antes);
  const completo = await page.evaluate(async (b) => {
    const {
      criarBackupCompleto,
      lerBaseCompleta,
      validarBackupCompleto,
      restaurarBaseCompleta,
    } = await import("./modules/backup-completo.mjs?v=26");
    const backup = await criarBackupCompleto(
      lerBaseCompleta(localStorage, b),
      "homologacao-fase2",
    );
    const payload = await validarBackupCompleto(backup);
    // Origem de teste separada no mesmo navegador; não toca a base sendo exercitada.
    restaurarBaseCompleta(
      localStorage,
      b + "_restauracao_sintetica",
      payload,
      lerBaseCompleta(localStorage, b + "_restauracao_sintetica"),
    );
    const recuperado = await criarBackupCompleto(
      lerBaseCompleta(localStorage, b + "_restauracao_sintetica"),
      "homologacao-fase2",
    );
    return { backup, recuperado };
  }, base);
  expect(completo.backup.payload.gestaoLocal).toEqual(
    completo.recuperado.payload.gestaoLocal,
  );
  expect(completo.backup.payload.gestaoLocal.comentarios[0].texto).toBe(
    "INTERNO-NAO-ENVIAR-FASE2",
  );
  expect(completo.backup.payload.ordens).toEqual(
    completo.recuperado.payload.ordens,
  );
  await page.screenshot({
    path: ".cache/homologacao-local/fase2-lembretes-mobile.png",
    fullPage: true,
  });
  await page.locator("#voltarMenuAssistencia").click();
  await page.locator("#sairAssistencia").click();
  await expect(page.locator("#gestaoConteudo")).toBeEmpty();
  await expect(page.locator("#gestaoLocal")).toBeHidden();
  expect(erros).toEqual([]);
  expect(externos).toEqual([]);
});

test("fase 2 nativa: quadro move usando regras existentes e mantém fotos/parada", async ({
  page,
}) => {
  const { externos, erros } = await iniciar(page);
  const card = page
    .locator(".gestao-os")
    .filter({ has: page.getByRole("heading", { name: /2026-0001/ }) });
  const fotos = await page.evaluate(
    (b) => JSON.parse(localStorage.getItem(b))[0].fotos,
    base,
  );
  await card.getByLabel("Mover para etapa").selectOption("Em análise");
  await card.getByRole("button", { name: "Mover OS", exact: true }).click();
  await page.getByRole("button", { name: "Mover", exact: true }).click();
  await expect(page.locator("#gestaoAviso")).toContainText("Etapa atualizada");
  await expect(
    page
      .locator(".gestao-coluna")
      .filter({ has: page.getByRole("heading", { name: "Em análise · 1" }) }),
  ).toContainText("2026-0001");
  const atual = await page.evaluate(
    (b) => JSON.parse(localStorage.getItem(b))[0],
    base,
  );
  expect(atual.status).toBe("Em Diagnóstico");
  expect(atual.fotos).toEqual(fotos);
  const atualizado = page
    .locator(".gestao-os")
    .filter({ has: page.getByRole("heading", { name: /2026-0001/ }) });
  await atualizado.getByLabel("Mover para etapa").selectOption("Em reparo");
  await atualizado
    .getByRole("button", { name: "Mover OS", exact: true })
    .click();
  await page.getByRole("button", { name: "Mover", exact: true }).click();
  await expect(page.locator("#gestaoAviso")).toContainText(
    "Registre a aprovação",
  );
  expect(
    await page.evaluate(
      (b) => JSON.parse(localStorage.getItem(b))[0].status,
      base,
    ),
  ).toBe("Em Diagnóstico");
  expect(erros).toEqual([]);
  expect(externos).toEqual([]);
});

test("fase 2 nativa: comentário concorrente é recusado sem perder formulário e sem vazamento nos PDFs", async ({
  page,
}) => {
  const { externos, erros } = await iniciar(page);
  await aba(page, "OS interna");
  await page.locator("#gestao_osSelecionada").selectOption("2026-0002");
  await page
    .locator("#gestaoComentarioForm textarea")
    .fill("NÃO PERDER O FORMULÁRIO");
  await page.evaluate(
    (base) =>
      localStorage.setItem(
        base + "_gestao_local_v1",
        JSON.stringify({
          formato: 1,
          aparelhos: [],
          vinculos: [],
          agenda: [],
          avaliacoes: [],
          comentarios: [
            {
              id: "concorrente",
              numero: "2026-0002",
              texto: "SEGREDO-INTERNO-FICTICIO-FASE2",
              em: "2026-12-03T12:00:00Z",
            },
          ],
        }),
      ),
    base,
  );
  await salvar(page, "gestaoComentarioForm");
  await expect(page.locator("#gestaoAviso")).toContainText("A gestão mudou");
  await expect(page.locator("#gestaoComentarioForm textarea")).toHaveValue(
    "NÃO PERDER O FORMULÁRIO",
  );
  const estado = await gestao(page);
  expect(estado.comentarios).toHaveLength(1);
  const textosPDF = await page.evaluate(async () => {
    const { gerarPDFA4, gerarPDFTermico } =
      await import("./modules/aplicacao/pdf.mjs?v=26");
    const opts = { baixar: false, somenteSnapshot: true };
    const a4 = await gerarPDFA4("2026-0002", null, opts);
    const termico = await gerarPDFTermico("2026-0002", 58, null, opts);
    return JSON.stringify([a4.doc.internal.pages, termico.doc.internal.pages]);
  });
  expect(textosPDF).not.toContain("SEGREDO-INTERNO-FICTICIO-FASE2");
  expect(textosPDF).not.toContain("NÃO PERDER O FORMULÁRIO");
  expect(externos).toEqual([]);
  expect(erros).toEqual([]);
});

test("fase 2 nativa: acessibilidade do bloco técnico e largura mobile", async ({
  page,
}) => {
  const { erros } = await iniciar(page);
  await page.route("**/axe-test.js", (r) =>
    r.fulfill({
      contentType: "text/javascript",
      body: fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"),
    }),
  );
  await page.addScriptTag({ url: "./axe-test.js" });
  for (const nome of [
    "Quadro",
    "Calendário",
    "Clientes e aparelhos",
    "OS interna",
    "Lembretes",
    "Contratos",
    "Estoque",
  ]) {
    await aba(page, nome);
    if (["OS interna", "Lembretes"].includes(nome))
      await page.locator("#gestao_osSelecionada").selectOption("2026-0002");
    const violacoes = await page.evaluate(async () =>
      (
        await window.axe.run(document.getElementById("gestaoLocal"), {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        })
      ).violations.map((v) => ({ id: v.id, nos: v.nodes.map((n) => n.html) })),
    );
    expect(violacoes, nome).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      nome + " sem rolagem lateral da página",
    ).toBe(true);
  }
  await page
    .locator("#gestaoLocal")
    .screenshot({ path: ".cache/homologacao-local/fase2-bloco-mobile.png" });
  expect(erros).toEqual([]);
});
