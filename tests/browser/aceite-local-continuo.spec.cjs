const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const { test, expect } = require("@playwright/test");
const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const base = "f5tec_os_history_v1",
  senha = "aceite-local-sintetico";
const foto = "tests/fixtures/photo-probe.jpg";
async function abrir(page) {
  const erros = [],
    externos = [],
    popups = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("popup", (p) => popups.push(p.url()));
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
  await page.goto("./?sem-instrumentacao=1");
  await page.keyboard.press("Escape");
  await expect(page.locator("#flowTitle")).toBeVisible();
  await expect(page.locator("#acessoTecnico")).not.toHaveAttribute("open", "");
  await expect(page.locator("#conteudoAssistencia")).toBeHidden();
  return { erros, externos, popups };
}
async function entrar(page) {
  const area = page.locator("#acessoTecnico");
  if (!(await area.evaluate((e) => e.open))) {
    await area.locator(":scope > summary").click();
    // Este helper só autentica a jornada longa. O clique real do disclosure
    // é coberto pelos testes de navegação do rodapé; não acoplar a jornada ao
    // toggle do Chromium depois que o fluxo guiado já controlou o foco.
    if (!(await area.evaluate((e) => e.open)))
      await area.evaluate((e) => {
        e.open = true;
      });
  }
  await expect(area).toHaveAttribute("open", "");
  await expect(page.locator("#entrarAssistencia")).toBeVisible();
  await page.locator("#entrarAssistencia").click();
  await page.locator("#senhaAbas").fill(senha);
  await page.locator("#formAcessoProtegido button[type=submit]").click();
  await expect(page.locator("#conteudoAssistencia")).toBeVisible();
}
async function preencher(page, id, valor) {
  const el = page.locator("#" + id);
  if ((await el.isVisible()) && (await el.isEnabled())) {
    if ((await el.evaluate((e) => e.tagName)) === "SELECT") {
      if ((await el.inputValue()) !== valor) await el.selectOption(valor);
    } else if ((await el.inputValue()) !== valor) await el.fill(valor);
  }
}
async function radio(page, nome, valor) {
  const el = page.locator(`input[name="${nome}"][value="${valor}"]`);
  if ((await el.isVisible()) && (await el.isEnabled())) {
    await el.locator("..").click();
    await expect(el).toBeChecked();
  }
}
async function andar(page, responder, rotulo) {
  const passos = [];
  for (let i = 0; i < 100; i++) {
    const titulo = await page.locator("#flowTitle").textContent();
    passos.push(titulo);
    await responder(titulo);
    if (!(await page.locator("#flowNext").isVisible())) return passos;
    const antes = (await page.locator("#flowCount").textContent()) + titulo;
    await page.locator("#flowNext").click();
    await expect
      .poll(
        async () =>
          (await page.locator("#flowCount").textContent()) +
          (await page.locator("#flowTitle").textContent()),
        {
          timeout: 3000,
          message: `${rotulo}: ${titulo}; passos ${passos.join(" → ")}`,
        },
      )
      .not.toBe(antes);
  }
  throw new Error(`${rotulo}: guia não terminou: ${passos.join(" → ")}`);
}
async function salvar(page, trecho) {
  await expect
    .poll(async () => (await historico(page))?.[0]?.status)
    .toBe(trecho);
  await expect(page.locator("#salvarOSLocal")).toHaveCount(0);
  await expect(page.locator("#salvarOSLocalAviso")).toBeHidden();
  if (trecho === "Laudo Preliminar Concluído") {
    await expect
      .poll(async () => {
        const os = (await historico(page))?.[0];
        return Boolean(
          os?.preOrcamento?.salvoLocal && os?.workflow?.aparelhoRecebido,
        );
      })
      .toBe(true);
    await irParaAba(page, "os");
  }
  if (["Em Manutenção", "Reprovado"].includes(trecho)) {
    // A navegação livre não é mais um sinal de aprovação persistida.
    await expect
      .poll(
        async () => (await historico(page))?.[0]?.checkout?.financeiroAprovado,
      )
      .toBe(true);
    await irParaAba(page, "checkout");
  }
}

const historico = (page) =>
  page.evaluate((b) => JSON.parse(localStorage.getItem(b)), base);
async function escolherData(page) {
  const b = page.locator("#abrirCalendarioAgendamento");
  if (
    !(await b.isVisible()) ||
    (await page.locator("#dataHoraAgendamento").inputValue())
  )
    return;
  await b.click();
  const hoje = await page.evaluate(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  });
  for (let i = 0; i < 3; i++) {
    const dias = page.locator(
      "#calendarioRetirada button[data-data]:not([disabled])",
    );
    let achou = false;
    for (let j = 0; j < (await dias.count()); j++) {
      if ((await dias.nth(j).getAttribute("data-data")) > hoje) {
        await dias.nth(j).click();
        achou = true;
        break;
      }
    }
    if (achou) break;
    await page.locator("#mesSeguinteRetirada").click();
  }
  await page.locator("#horarioRetiradaRascunho").fill("14:30");
  await page.locator("#confirmarDataHoraRetirada").click();
  await expect(page.locator("#dialogoDataHoraRetirada")).not.toBeVisible();
}
const itensPCEsperados = [
  "Carcaça",
  "Dobradiças (notebook)",
  "Tela / Monitor",
  "Teclado",
  "Touchpad",
  "Bateria (notebook)",
  "Carregamento / Fonte",
  "Alto-falantes",
  "Microfone",
  "Webcam",
  "Wi-Fi",
  "Bluetooth",
  "Rede cabeada (Ethernet)",
  "Portas USB",
  "Saída de vídeo (HDMI / DisplayPort / VGA)",
  "Armazenamento (HD / SSD)",
  "Memória RAM",
  "Ventoinha / Aquecimento",
  "Sistema operacional",
];
async function conferirChecklistPC(page, prefixo, mobile, capturar) {
  const lista = page.locator(
    prefixo === "hw" ? "#listaHardware" : "#listaHardwareSaida",
  );
  await expect(lista.locator("fieldset")).toHaveCount(19);
  await expect(lista.locator("legend")).toHaveText(itensPCEsperados);
  for (let i = 0; i < 19; i++) {
    await expect(lista.locator("fieldset").nth(i)).toBeVisible();
    await lista.locator(`input[name="${prefixo}_${i}"][value="OK"]`).check();
    await expect(
      lista.locator(`input[name="${prefixo}_${i}"][value="OK"]`),
    ).toBeChecked();
  }
  expect(await lista.locator('input[type="radio"]:checked').count()).toBe(19);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
  if (capturar) {
    const pasta = require("node:os").tmpdir() + "/f5tec-evidencias/etapa-2";
    await fs.mkdir(pasta, { recursive: true });
    const path = `${pasta}/pc-${prefixo === "hw" ? "entrada" : "saida"}-${mobile ? "mobile" : "desktop"}.png`;
    await lista.screenshot({ path });
    await test
      .info()
      .attach(`checklist-${prefixo}`, { path, contentType: "image/png" });
  }
}
for (const { tipo, mobile } of [
  { tipo: "Smartphone", mobile: true },
  { tipo: "PC / Notebook", mobile: false },
  { tipo: "PC / Notebook", mobile: true },
])
  for (const resposta of ["Aprovado", "Cancelamento"])
    test(`aceite contínuo nativo: ${tipo}, ${mobile ? "mobile" : "desktop"}, ${resposta}, cadastro → diagnóstico → quitação → encerramento → backup`, async ({
      page,
      browser,
    }) => {
      test.setTimeout(180000);
      page.setDefaultTimeout(10000);
      await page.setViewportSize(
        mobile ? { width: 390, height: 844 } : { width: 1366, height: 900 },
      );
      const controle = await abrir(page),
        cancelada = resposta === "Cancelamento";
      // Não semeia OS, checklist ou flags em storage; só o hash sintético é roteado.
      expect(await historico(page)).toBeNull();
      const nome = `Cliente fictício contínuo ${tipo}`;
      const inicio = await andar(
        page,
        async () => {
          for (const [id, v] of Object.entries({
            cliente: nome,
            cpf: "0",
            telefone: "51999990000",
            tipo,
            marca: "Marca sintética",
            modelo: tipo === "Smartphone" ? "Telefone QA" : "Notebook QA",
            cor: "Preto",
            senha: "SEGREDO-TRANSITORIO-ACEITE",
            defeito: "Revisão solicitada pelo cliente fictício",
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
        },
        "Cadastro",
      );
      await salvar(page, "Pré-Check-in Recebido");
      let h = await historico(page);
      expect(h).toHaveLength(1);
      const numero = h[0].numero;
      expect(h[0].termosAceitos).toBe(true);
      const { TERMOS_CANONICOS } =
        await import("../../modules/termos-canonicos.mjs");
      expect(h[0].termosSnapshot.texto).toBe(TERMOS_CANONICOS);
      const termosRegistrados = h[0].termosSnapshot;
      expect(h[0].workflow.aparelhoRecebido).toBe(false);
      await expect(page.locator("body")).not.toHaveAttribute(
        "data-acesso-tecnico",
        "",
      );
      await expect(page.locator("#conteudoAssistencia")).toBeHidden();
      await entrar(page);
      await irParaAba(page, "historico");
      await page
        .locator(`.os-card`)
        .filter({ hasText: numero })
        .locator(".btn-os-edit")
        .click();
      await irParaAba(page, "tecnico");
      const tecnico = await andar(
        page,
        async () => {
          await radio(page, "ui_aparelhoRecebido", "Sim");
          for (const id of ["fotoEntrada1", "fotoEntrada2"]) {
            const f = page.locator("#" + id);
            if (
              (await f.isVisible()) &&
              !(await f.evaluate((e) => e.files.length))
            )
              await f.setInputFiles(foto);
          }
          if (await page.locator("#btnMarcarTodosOKHw").isVisible()) {
            if (tipo === "PC / Notebook")
              await conferirChecklistPC(page, "hw", mobile, !cancelada);
            else await page.locator("#btnMarcarTodosOKHw").click();
          }
        },
        "Diagnóstico",
      );
      await salvar(page, "Laudo Preliminar Concluído");
      h = await historico(page);
      expect(h[0].workflow.aparelhoRecebido).toBe(true);
      const entrada = h[0].evidencias.entrada;
      expect(entrada.dados.fotos.checkin.length).toBeGreaterThan(0);
      let adicionado = false;
      const orcamento = await andar(
        page,
        async () => {
          if (!adicionado) {
            for (const [id, v] of Object.entries({
              categoriaRegistro: "Serviço",
              descricaoRegistro: "Revisão sintética autorizável",
              quantidadeRegistro: "1",
              valorRegistro: "150,00",
              descontoRegistro: "0",
            }))
              await preencher(page, id, v);
            if (await page.locator("#btnAdicionarRegistro").isVisible()) {
              await page.locator("#btnAdicionarRegistro").click();
              adicionado = true;
            }
          }
          await preencher(
            page,
            "formaPagamento",
            cancelada ? "PIX" : "Cartão de Crédito",
          );
          await preencher(page, "parcelasCartao", "18");
          await preencher(page, "statusReparo", resposta);
        },
        "Orçamento",
      );
      expect(adicionado).toBe(true);
      await salvar(page, cancelada ? "Reprovado" : "Em Manutenção");
      h = await historico(page);
      expect(h[0].checkout.financeiroAprovado).toBe(true);
      expect(h[0].financeiro).toBeUndefined();
      await irParaAba(page, "historico");
      await irParaAba(page, "financeiro");
      await page.locator("#finOS").selectOption(numero);
      await page
        .locator("#finForma")
        .selectOption(cancelada ? "PIX" : "Cartão de Crédito");
      if (!cancelada) {
        await page.locator("#finParcelas").selectOption("18");
        await page.locator("#finTaxa").fill("10,00");
      }
      await page.locator("#finQuitar").click();
      await page
        .getByRole("button", { name: "Confirmar quitação", exact: true })
        .click();
      await expect(page.locator("#finAviso")).toContainText(
        "Quitação registrada",
      );
      h = await historico(page);
      expect(h[0].financeiro.quitacao.centavos).toBe(
        Math.round(h[0].pagamento.total * 100),
      );
      expect(h[0].status).toBe(cancelada ? "Reprovado" : "Em Manutenção");
      expect(h[0].financeiro.repasse).toBeUndefined();
      if (!cancelada) {
        expect(h[0].financeiro.quitacao.parcelas).toBe(18);
        await page.locator("#finRepasseOS").fill(numero);
        await page
          .locator("#finRepasseDataBR")
          .fill(await page.locator("#finDataBR").inputValue());
        const liquido = h[0].financeiro.quitacao.centavos - 1000;
        await page
          .locator("#finRepasseValor")
          .fill((liquido / 100).toFixed(2).replace(".", ","));
        await page.locator("#finRepasseSalvar").click();
        await page
          .getByRole("button", { name: "Registrar crédito", exact: true })
          .click();
        await expect
          .poll(
            async () => (await historico(page))[0].financeiro.repasse?.centavos,
          )
          .toBe(liquido);
      }

      await irParaAba(page, "historico");
      await page
        .locator(".os-card")
        .filter({ hasText: numero })
        .locator(".btn-os-edit")
        .click();
      await irParaAba(page, "checkout");
      let laudoSalvo = false,
        evidenciaSaida;
      const saida = await andar(
        page,
        async () => {
          for (const id of ["fotoSaida1", "fotoSaida2", "fotoSaida7"]) {
            const f = page.locator("#" + id);
            if (
              (await f.isVisible()) &&
              !(await f.evaluate((e) => e.files.length))
            )
              await f.setInputFiles(foto);
          }
          if (await page.locator("#btnMarcarTodosOKOut").isVisible()) {
            if (tipo === "PC / Notebook")
              await conferirChecklistPC(page, "out", mobile, !cancelada);
            else await page.locator("#btnMarcarTodosOKOut").click();
          }
          await preencher(
            page,
            "servicosRealizados",
            cancelada
              ? "Devolução sem reparo após diagnóstico sintético"
              : "Revisão sintética efetivamente realizada",
          );
          if (
            !laudoSalvo &&
            (await page.locator("#avisoEnviarLaudoSaida").isVisible())
          ) {
            await salvar(page, "Check-out Concluído");
            const salva = (await historico(page))[0];
            evidenciaSaida = salva.evidencias.saida;
            expect(evidenciaSaida).toBeTruthy();
            expect(evidenciaSaida.dados.checklist.out).toEqual(
              salva.checklist.out,
            );
            expect(salva.checkout.laudoSaidaSalvoLocal).toBe(true);
            expect(salva.checkout.laudoSaidaEnviado).toBe(false);
            laudoSalvo = true;
          }
          await preencher(page, "tipoEntregaFinal", "Retirada na loja");
          await escolherData(page);
          await preencher(page, "origemAgendamentoEntrega", "Cliente");
          await radio(page, "ui_respostaAgendamentoEntrega", "Sim");
          await radio(
            page,
            "ui_confirmacaoAparelhoTestado",
            cancelada ? "Não" : "Sim",
          );
          await radio(page, "solicitacaoPDF", "Não");
        },
        "Saída",
      );
      expect(laudoSalvo).toBe(true);
      await salvar(page, cancelada ? "Cancelado" : "Concluído");
      h = await historico(page);
      expect(h[0].status).toBe(cancelada ? "Cancelado" : "Concluído");
      expect(Number.isFinite(Date.parse(h[0].encerradoEm))).toBe(true);
      expect(h[0].checkout.laudoSaidaEnviado).toBe(false);
      expect(h[0].checkout.resumoFinalEnviado).toBe(false);
      expect(h[0].evidencias.entrada).toEqual(entrada);
      expect(h[0].evidencias.saida).toEqual(evidenciaSaida);
      expect(h[0].termosSnapshot).toEqual(termosRegistrados);
      const docs = await page.evaluate(async (b) => {
        const { gerarMensagemCheckout, calcularDataGarantia } =
          await import("./modules/aplicacao/mensagens.mjs?v=26");
        const os = JSON.parse(localStorage.getItem(b))[0];
        return {
          mensagem: gerarMensagemCheckout(os.numero, os.encerradoEm),
          garantia: calcularDataGarantia(os)?.toISOString(),
        };
      }, base);
      expect(docs.mensagem).not.toMatch(/1969|1970|\uFFFD/);
      if (cancelada)
        expect(docs.mensagem).not.toMatch(
          /Todos os itens listados foram incluídos|\*GARANTIA\*/,
        );
      else {
        const fim = new Date(h[0].encerradoEm);
        fim.setDate(fim.getDate() + 90);
        expect(docs.garantia).toBe(fim.toISOString());
      }
      expect(JSON.stringify(h)).not.toContain("SEGREDO-TRANSITORIO-ACEITE");
      const documentos = await page.evaluate(async (numero) => {
        const { gerarMensagemTermosCompletos } =
          await import("./modules/aplicacao/envio-mensagens.mjs?v=26");
        const { getHistorico } =
          await import("./modules/aplicacao/historico-repositorio.mjs?v=26");
        const { gerarPDFA4, gerarPDFTermico } =
          await import("./modules/aplicacao/pdf.mjs?v=26");
        const os = getHistorico().find((o) => o.numero === numero);
        const opcoes = { baixar: false, somenteSnapshot: true };
        const a4 = await gerarPDFA4(numero, null, opcoes);
        const termico = await gerarPDFTermico(numero, 58, null, opcoes);
        return {
          termos: gerarMensagemTermosCompletos(os),
          pdfs: JSON.stringify([
            a4.doc.internal.pages,
            termico.doc.internal.pages,
          ]),
        };
      }, numero);
      expect(documentos.termos).toContain(termosRegistrados.texto);
      // O snapshot canônico inclui a cláusula geral de comodato em todos os
      // equipamentos; a OS marcou "Não", então PDFs não incluem comodato
      // individualizado nem a mensagem de checkout declara aparelho reserva.
      expect(docs.mensagem).not.toMatch(/comodato|aparelho reserva/i);
      expect(documentos.termos).toContain(termosRegistrados.texto);
      expect(documentos.pdfs).not.toMatch(/aparelho reserva/i);
      // Saída congelada desde o primeiro laudo local, sem fingir envio.
      await test.info().attach("evidencia-saida-local", {
        body: JSON.stringify({
          congelada: Boolean(h[0].evidencias.saida),
          laudoSalvoLocal: h[0].checkout.laudoSaidaSalvoLocal,
        }),
        contentType: "application/json",
      });
      await test.info().attach("passos-da-interface", {
        body: JSON.stringify({ inicio, tecnico, orcamento, saida }, null, 2),
        contentType: "application/json",
      });
      expect(controle.erros).toEqual([]);
      expect(controle.externos).toEqual([]);
      expect(controle.popups).toEqual([]);
      await irParaAba(page, "historico");
      await irParaAba(page, "backup");
      const baixando = page.waitForEvent("download");
      await page.locator("#backupCompletoExportar").click();
      const arquivo = await baixando,
        buffer = await fs.readFile(await arquivo.path());
      expect(buffer.toString()).not.toContain("SEGREDO-TRANSITORIO-ACEITE");
      const contexto = await browser.newContext({
        baseURL: test.info().project.use.baseURL,
        reducedMotion: "reduce",
        viewport: { width: 1366, height: 900 },
      });
      try {
        const destino = await contexto.newPage(),
          controleDestino = await abrir(destino);
        expect(await historico(destino)).toBeNull();
        await entrar(destino);
        await irParaAba(destino, "backup");
        await destino.locator("#backupCompletoArquivo").setInputFiles({
          name: "aceite-ficticio.json",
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
        await destino.locator("#backupCompletoRecarregar").click();
        await destino.waitForLoadState("domcontentloaded");
        await expect.poll(() => historico(destino)).toEqual(h);
        if (await destino.locator("#bootScreen").evaluate((e) => e.open))
          await destino.keyboard.press("Escape");
        expect(await historico(page)).toEqual(h);
        expect(controleDestino.erros).toEqual([]);
        expect(controleDestino.externos).toEqual([]);
        expect(controleDestino.popups).toEqual([]);
      } finally {
        await contexto.close();
      }
    });

// Regressão do gatilho autorizado: salvar localmente não significa enviar.
test("laudo local congela a evidência de saída sem marcar envio", async ({
  page,
}) => {
  await abrir(page);
  const { fixture } = require("../helpers/qaqc-fixture.cjs");
  const os = fixture("Check-out Concluído");
  os.workflow = { aparelhoRecebido: true };
  os.checkout.laudoSaidaEnviado = false;
  os.checkout.laudoSaidaSalvoLocal = true;
  const comparar = async (os) =>
    page.evaluate(async (os) => {
      const { congelarEvidenciasOS } =
        await import("./modules/evidencias-os.mjs?v=26");
      return congelarEvidenciasOS(os, null, new Date().toISOString());
    }, os);
  const enviado = await comparar({
    ...os,
    checkout: { ...os.checkout, laudoSaidaEnviado: true },
  });
  expect(enviado.evidencias?.saida).toBeTruthy();
  const resultado = await comparar(os);
  expect(resultado.evidencias?.saida).toBeTruthy();
  expect(resultado.checkout.laudoSaidaEnviado).toBe(false);
  expect(resultado.checkout.laudoSaidaSalvoLocal).toBe(true);
  expect(resultado.evidencias.saida.dados.checklist.out).toEqual(
    os.checklist.out,
  );
});
