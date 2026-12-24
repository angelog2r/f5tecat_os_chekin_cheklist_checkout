const { abrirNuvemLegadaSimulada } = require("../helpers/area-tecnica.cjs");
const { test, expect } = require("@playwright/test");
const { fecharSobre } = require("../helpers/sobre.cjs");
const { criarBancoNuvem } = require("../helpers/nuvem-banco.cjs");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
const chave = "sb_publishable_chave_ficticia_para_testes";
async function rede(context, banco) {
  await context.route("https://**/*", async (route) => {
    const req = route.request(),
      u = new URL(req.url());
    if (u.origin !== banco.api.projeto) return route.abort();
    const body = req.postDataJSON();
    if (u.pathname === "/auth/v1/token")
      return route.fulfill({
        json: {
          access_token: "acesso-ficticio-QA",
          refresh_token: "refresh-ficticio-QA",
          user: { id: banco.usuario, email: "qa@example.invalid" },
        },
      });
    if (u.pathname === "/auth/v1/logout") return route.fulfill({ status: 204 });
    if (!u.pathname.startsWith("/rest/v1/rpc/")) return route.abort();
    try {
      const r = await banco.api.rpc(u.pathname.split("/").at(-1), body);
      return route.fulfill({ json: r });
    } catch (e) {
      return route.fulfill({
        status: 400,
        json: { code: e.code || "400", message: e.message },
      });
    }
  });
}
async function abrir(page, ambiente) {
  await page.goto(ambiente);
  await fecharSobre(page);
  await abrirNuvemLegadaSimulada(page);
}
async function login(page) {
  await page
    .locator("#nuvemConfiguracaoConexao")
    .evaluate((e) => (e.open = true));
  await page.locator("#nuvemChave").fill(chave);
  await page
    .locator("#nuvemURL")
    .fill("https://abcdefghijklmnopqrst.supabase.co");
  await page.locator("#nuvemEmail").fill("qa@example.invalid");
  await page.locator("#nuvemSenha").fill("SENHA-FICTICIA-QA");
  await page.locator("#nuvemEntrar").click();
  await expect(page.locator("#nuvemAviso")).toContainText(
    /Login feito|acesso à empresa foi confirmado/,
  );
}
async function ativar(page) {
  await page.locator("#nuvemAtivar").click();
  // Confirmar grava o cache e recarrega a página: espera o load do novo documento.
  await Promise.all([
    page.waitForEvent("load"),
    page.locator('#dialogoBotoes button[value="ok"]').click(),
  ]);
  await fecharSobre(page);
  await page.waitForFunction(
    () =>
      document
        .getElementById("nuvemContexto")
        ?.textContent.includes("Cache isolado") === true,
  );
  await abrirNuvemLegadaSimulada(page);
  await login(page);
}
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Nuvem legada simulada (fora do escopo local): login não envia local; dois dispositivos sincronizam e portal responde sem pagamento em ${ambiente}`, async ({
    browser,
  }) => {
    test.setTimeout(180000);
    const banco = await criarBancoNuvem(),
      a = await browser.newContext(),
      b = await browser.newContext();
    try {
      await rede(a, banco);
      await rede(b, banco);
      const p = await a.newPage(),
        q = await b.newPage();
      await abrir(p, ambiente);
      const original = fixture("Em Diagnóstico");
      original.numero = "2026-8901";
      await p.evaluate((os) => setHistorico([os]), original);
      const chaveOriginal = await p.evaluate(() => CFG.storageKey);
      await login(p);
      expect(
        (await banco.api.rpc("f5_ler_ordens", { p_empresa: banco.empresa }))
          .length,
      ).toBe(0);
      await ativar(p);
      expect(await p.evaluate(() => getHistorico().length)).toBe(0);
      expect(
        await p.evaluate(
          (key) => JSON.parse(localStorage.getItem(key))[0].numero,
          chaveOriginal,
        ),
      ).toBe("2026-8901");
      const os = fixture("Orçamento Final Enviado");
      os.numero = "2026-9901";
      const imagem =
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==";
      os.fotos.checkout = [imagem];
      os.fotos.checkin = [imagem];
      os.cliente.nome = "PESSOA-PRIVADA-QA";
      os.observacaoPDF = "INTERNO-DOCUMENTO-QA";
      await p.evaluate((os) => setHistorico([os]), os);
      await p.locator("#nuvemSincronizar").click();
      await expect(p.locator("#nuvemAviso")).toContainText("1 OS conferidas");
      await abrir(q, ambiente);
      await login(q);
      await ativar(q);
      await q.locator("#nuvemSincronizar").click();
      await expect(q.locator("#nuvemAviso")).toContainText("1 OS conferidas");
      expect(await q.evaluate(() => getHistorico()[0].numero)).toBe(
        "2026-9901",
      );
      await p.evaluate(() => {
        localStorage.setItem(
          CFG.storageKey + "_catalogo_v1",
          JSON.stringify({
            formato: 1,
            itens: [
              {
                id: "p1",
                descricao: "Serviço sincronizado QA",
                categoria: "Serviço",
                precoCentavos: 10000,
                foto: "",
                ativo: true,
              },
            ],
          }),
        );
        localStorage.setItem(
          CFG.storageKey + "_clientes_v1",
          JSON.stringify({
            formato: 1,
            itens: [
              {
                id: "c1",
                nome: "Cadastro da agenda QA",
                cpf: "0",
                telefone: "",
                telefoneAdicional: "",
                endereco: "",
              },
            ],
          }),
        );
        localStorage.setItem(
          CFG.storageKey + "_financeiro_v1",
          JSON.stringify({
            formato: 1,
            itens: [
              {
                id: "d1",
                tipo: "despesa",
                centavos: 1000,
                forma: "PIX",
                categoria: "QA",
                observacao: "MANUAL-PRIVADO-QA",
                vinculo: "",
                data: "2026-12-03",
              },
            ],
          }),
        );
      });
      await p.locator("#nuvemSincronizarBases").click();
      await expect(p.locator("#nuvemAviso")).toContainText(
        "clientes: 1 itens conferidos",
      );
      await q.locator("#nuvemSincronizarBases").click();
      await expect(q.locator("#nuvemAviso")).toContainText(
        "clientes: 1 itens conferidos",
      );
      expect(
        await q.evaluate(
          () =>
            JSON.parse(localStorage.getItem(CFG.storageKey + "_clientes_v1"))
              .itens[0].nome,
        ),
      ).toBe("Cadastro da agenda QA");
      expect(
        await q.evaluate(
          () =>
            JSON.parse(localStorage.getItem(CFG.storageKey + "_financeiro_v1"))
              .itens,
        ),
      ).toHaveLength(1);
      expect(await q.evaluate(() => getHistorico()[0].fotos.checkout)).toEqual([
        imagem,
      ]);
      expect(await q.evaluate(() => getHistorico()[0].fotos.checkin)).toEqual([
        imagem,
      ]);
      const salvo = (
        await banco.api.rpc("f5_ler_ordens", { p_empresa: banco.empresa })
      )[0];
      await p
        .locator("#nuvemLocal summary")
        .filter({
          hasText: "Conversa e link de acompanhamento da OS sincronizada",
        })
        .click();
      await p.locator("#nuvemOS").fill("2026-9901");
      await p.locator("#nuvemComentario").fill("INTERNO-EQUIPE-QA");
      await p.locator("#nuvemComentar").click();
      await expect(p.locator("#nuvemAtividade")).toContainText(
        "INTERNO-EQUIPE-QA",
      );
      await p.locator("#nuvemValores").check();
      await p.locator("#nuvemCriarLink").click();
      await expect(p.locator("#nuvemAviso")).toContainText(
        "Link privado gerado",
      );
      const link = await p.locator("#nuvemLink").inputValue();
      expect(new URL(link).pathname).toBe("/f5tec-pages/portal.html");
      const portal = await a.newPage();
      await portal.goto(link);
      await expect(portal.locator("#portalDados")).toBeVisible();
      await expect(portal.locator("#portalNumero")).toContainText("2026-9901");
      expect(await portal.locator("body").innerText()).not.toContain(
        "INTERNO-EQUIPE-QA",
      );
      expect(await portal.locator("body").innerText()).not.toContain(
        "PESSOA-PRIVADA-QA",
      );
      expect(await portal.locator("body").innerText()).not.toContain(
        "INTERNO-DOCUMENTO-QA",
      );
      await portal.locator("#portalNome").fill("Pessoa fictícia QA");
      await portal.locator("#portalDecisao").selectOption("aprovado");
      await portal.locator("#portalConcordo").check();
      await portal.locator("#portalOrcamento button").click();
      await expect(portal.locator("#portalResposta")).toContainText("aprovado");
      const depois = (
        await banco.api.rpc("f5_ler_ordens", { p_empresa: banco.empresa })
      )[0];
      expect(depois.revisao).toBe(salvo.revisao);
      expect(depois.dados.financeiro).toEqual(salvo.dados.financeiro);
      expect(depois.dados.status).toBe("Orçamento Final Enviado");
      await portal
        .locator("#portalTexto")
        .fill("<img src=x onerror=alert(1)> mensagem literal");
      await portal.locator("#portalComentar button").click();
      await expect(portal.locator("#portalComentarios")).toContainText(
        "<img src=x",
      );
      expect(await portal.locator("#portalComentarios img").count()).toBe(0);
      await p.locator("#nuvemLerAtividade").click();
      await expect(p.locator("#nuvemAtividade")).toContainText("aprovado");
      expect(
        await p.evaluate(() => {
          const semSessao = Object.fromEntries(
            Object.entries({ ...localStorage, ...sessionStorage }).filter(
              ([k]) => !k.endsWith(":nuvem-sessao"),
            ),
          );
          return JSON.stringify(semSessao);
        }),
      ).not.toContain("acesso-ficticio-QA");
      // Sessão persistente: os tokens ficam somente na chave dedicada.
      expect(
        await p.evaluate(() =>
          JSON.stringify({ ...localStorage, ...sessionStorage }),
        ),
      ).toContain("acesso-ficticio-QA");
      expect(
        await p.evaluate(() =>
          JSON.stringify({ ...localStorage, ...sessionStorage }),
        ),
      ).not.toContain("SENHA-FICTICIA-QA");
      await p.locator("#nuvemRevogarLinks").click();
      await p.locator('#dialogoBotoes button[value="ok"]').click();
      await expect(p.locator("#nuvemAviso")).toContainText("revogados");
      await portal.locator("#portalAtualizar").click();
      await expect(portal.locator("#portalAviso")).toContainText(
        "Acesso negado",
      );
      await expect(portal.locator("#portalDados")).toBeHidden();
      const copiaAntesArquivar = p.waitForEvent("download");
      await p.locator("#nuvemArquivar").click();
      await p.locator('#dialogoBotoes button[value="ok"]').click();
      expect((await copiaAntesArquivar).suggestedFilename()).toBe(
        "f5tec_antes_arquivar_os_nuvem.json",
      );
      await expect(p.locator("#nuvemAviso")).toContainText(
        "OS arquivada no backend",
      );
      expect(await p.evaluate(() => getHistorico().length)).toBe(0);
      await q.locator("#nuvemSincronizar").click();
      await expect(q.locator("#nuvemAviso")).toContainText(
        "arquivado na nuvem",
      );
      expect(await q.evaluate(() => getHistorico().length)).toBe(1);
    } finally {
      await a.close();
      await b.close();
      await banco.db.close();
    }
  });
}
