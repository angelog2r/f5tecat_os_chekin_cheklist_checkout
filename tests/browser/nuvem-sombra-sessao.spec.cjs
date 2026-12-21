const { abrirNuvemLegadaSimulada } = require("../helpers/area-tecnica.cjs");
const { test, expect } = require("@playwright/test");
// Somente credencial sintética; a rede é totalmente simulada e nada chega ao
// Auth real. Sessão persistente no aparelho + cópia em segundo plano que volta
// sozinha após recarregar e após novo login da mesma conta.
const senhaFicticia = "sombra-QA-2026";
const USUARIO = {
  id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  email: "qa@example.invalid",
};
const EMPRESA_A = {
  id: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
  nome: "F5 Tec QA",
  papel: "administrador",
};
const EMPRESA_B = {
  id: "cccccccc-cccc-cccc-cccc-cccccccccccc",
  nome: "Outra Empresa QA",
  papel: "administrador",
};
function simularNuvem(page, empresas) {
  const contadores = { senhas: 0 };
  return page
    .route("https://**/*", async (route) => {
      const req = route.request(),
        u = new URL(req.url());
      if (u.origin !== "https://abcdefghijklmnopqrst.supabase.co")
        return route.abort();
      const body = req.postDataJSON();
      if (u.pathname === "/auth/v1/token" && u.search.includes("password")) {
        contadores.senhas++;
        if (body?.password !== senhaFicticia || body?.email !== USUARIO.email)
          return route.fulfill({
            status: 400,
            json: {
              code: "invalid_credentials",
              message: "Invalid login credentials",
            },
          });
        return route.fulfill({
          json: {
            access_token: "acesso-ficticio-qa-1",
            refresh_token: "refresh-ficticio-qa-1",
            token_type: "bearer",
            user: USUARIO,
          },
        });
      }
      if (u.pathname === "/auth/v1/user")
        return route.fulfill({ json: USUARIO });
      if (u.pathname === "/auth/v1/logout")
        return route.fulfill({ status: 204 });
      if (u.pathname === "/rest/v1/rpc/f5_minhas_empresas")
        return route.fulfill({ json: empresas });
      return route.abort();
    })
    .then(() => contadores);
}
async function abrirAreaDaEquipe(page) {
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await abrirNuvemLegadaSimulada(page);
}
async function entrar(page) {
  await page.locator("#nuvemEmail").fill(USUARIO.email);
  await page.locator("#nuvemSenha").fill(senhaFicticia);
  await page.locator("#nuvemEntrar").click();
  await expect(page.locator("#nuvemIdentidade")).toContainText(
    "Conectado como",
  );
}
test("sessão e cópia em segundo plano continuam ativas após recarregar, sem novo clique", async ({
  page,
}) => {
  const contadores = await simularNuvem(page, [EMPRESA_A]);
  await abrirAreaDaEquipe(page);
  await page
    .locator("#nuvemConfiguracaoConexao")
    .evaluate((e) => (e.open = true));
  await page
    .locator("#nuvemURL")
    .fill("https://abcdefghijklmnopqrst.supabase.co");
  await page
    .locator("#nuvemChave")
    .fill("sb_publishable_chave_ficticia_para_testes");
  await entrar(page);
  await page.locator("#nuvemSombraAtivar").click();
  await expect(page.locator("#nuvemSombraEstado")).toContainText(
    "Cópia em segundo plano ativa",
  );
  await expect(page.locator("#nuvemSombraAtivar")).toHaveAttribute(
    "hidden",
    "",
  );
  await expect(page.locator("#nuvemSombraParar")).not.toHaveAttribute(
    "hidden",
    "",
  );
  // Recarregar: a conta continua autenticada e a cópia continua ativa SEM
  // nenhum clique (retomada silenciosa) e sem digitar a senha de novo.
  await page.reload();
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await abrirNuvemLegadaSimulada(page);
  await expect(page.locator("#nuvemIdentidade")).toContainText(
    "Conectado como",
  );
  await expect(page.locator("#nuvemSombraEstado")).toContainText(
    "Cópia em segundo plano ativa",
  );
  await expect(page.locator("#nuvemSombraAtivar")).toHaveAttribute(
    "hidden",
    "",
  );
  expect(contadores.senhas).toBe(1);
  // A sessão continua guardada neste aparelho (não "só na memória").
  expect(
    await page.evaluate(() =>
      Object.keys({ ...localStorage }).some((k) => k.endsWith(":nuvem-sessao")),
    ),
  ).toBe(true);
});
test("sair limpa a sessão neste aparelho e encerra a cópia; novo login da mesma conta reativa sem clique", async ({
  page,
}) => {
  const contadores = await simularNuvem(page, [EMPRESA_A]);
  await abrirAreaDaEquipe(page);
  await page
    .locator("#nuvemConfiguracaoConexao")
    .evaluate((e) => (e.open = true));
  await page
    .locator("#nuvemURL")
    .fill("https://abcdefghijklmnopqrst.supabase.co");
  await page
    .locator("#nuvemChave")
    .fill("sb_publishable_chave_ficticia_para_testes");
  await entrar(page);
  await page.locator("#nuvemSombraAtivar").click();
  await expect(page.locator("#nuvemSombraEstado")).toContainText(
    "Cópia em segundo plano ativa",
  );
  // Sair: limpa a sessão deste aparelho e encerra a cópia aqui.
  await page.locator("#nuvemSair").click();
  await expect(page.locator("#nuvemIdentidade")).toContainText(
    "Você ainda não entrou",
  );
  await expect(page.locator("#nuvemSombraEstado")).toHaveAttribute(
    "hidden",
    "",
  );
  await expect(page.locator("#nuvemSombraAtivar")).not.toHaveAttribute(
    "hidden",
    "",
  );
  expect(
    await page.evaluate(() =>
      Object.keys({ ...localStorage }).some((k) => k.endsWith(":nuvem-sessao")),
    ),
  ).toBe(false);
  // A configuração da cópia fica guardada para o novo login da mesma conta.
  expect(
    await page.evaluate(() =>
      Object.keys({ ...localStorage }).some((k) =>
        k.endsWith(":nuvem-sombra-cfg"),
      ),
    ),
  ).toBe(true);
  // Novo login da mesma conta: a cópia volta ativa sem clicar em ativar.
  await entrar(page);
  await expect(page.locator("#nuvemSombraEstado")).toContainText(
    "Cópia em segundo plano ativa",
  );
  await expect(page.locator("#nuvemSombraAtivar")).toHaveAttribute(
    "hidden",
    "",
  );
  expect(contadores.senhas).toBe(2);
});
test("trocar para outra empresa não reativa a cópia da empresa anterior", async ({
  page,
}) => {
  await simularNuvem(page, [EMPRESA_A, EMPRESA_B]);
  await abrirAreaDaEquipe(page);
  await page
    .locator("#nuvemConfiguracaoConexao")
    .evaluate((e) => (e.open = true));
  await page
    .locator("#nuvemURL")
    .fill("https://abcdefghijklmnopqrst.supabase.co");
  await page
    .locator("#nuvemChave")
    .fill("sb_publishable_chave_ficticia_para_testes");
  await entrar(page);
  await page.locator("#nuvemEmpresa").selectOption(EMPRESA_A.id);
  await page.locator("#nuvemSombraAtivar").click();
  await expect(page.locator("#nuvemSombraEstado")).toContainText(
    "Cópia em segundo plano ativa",
  );
  // Trocar para a empresa B e abrir o cache isolado dela (recarrega a página).
  await page.locator("#nuvemEmpresa").selectOption(EMPRESA_B.id);
  await page.locator("#nuvemAtivar").click();
  await page
    .locator("#dialogoBotoes button", { hasText: "Abrir cache" })
    .click();
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await abrirNuvemLegadaSimulada(page);
  await expect(page.locator("#nuvemIdentidade")).toContainText(
    "Conectado como",
  );
  await expect(page.locator("#nuvemContexto")).toContainText("Cache isolado");
  // A cópia da empresa A NÃO reativa neste contexto da empresa B.
  await expect(page.locator("#nuvemSombraEstado")).toHaveAttribute(
    "hidden",
    "",
  );
  await expect(page.locator("#nuvemSombraAtivar")).not.toHaveAttribute(
    "hidden",
    "",
  );
});

test("falha assíncrona ao enfileirar avisa imediatamente sem declarar cópia garantida", async ({
  page,
}) => {
  await simularNuvem(page, [EMPRESA_A]);
  await abrirAreaDaEquipe(page);
  await page
    .locator("#nuvemConfiguracaoConexao")
    .evaluate((e) => (e.open = true));
  await page
    .locator("#nuvemURL")
    .fill("https://abcdefghijklmnopqrst.supabase.co");
  await page
    .locator("#nuvemChave")
    .fill("sb_publishable_chave_ficticia_para_testes");
  await entrar(page);
  await page.evaluate(() => {
    Object.defineProperty(navigator.locks, "request", {
      configurable: true,
      value: () => Promise.reject(new Error("Falha sintética de coordenação")),
    });
  });
  await page.locator("#nuvemSombraAtivar").click();
  await page.evaluate(() => {
    document.dispatchEvent(
      new CustomEvent("f5tec:os-salva", {
        detail: {
          os: {
            numero: "2026-9901",
            status: "Em Diagnóstico",
            cliente: { nome: "Pessoa fictícia" },
            aparelho: { modelo: "QA" },
            registros: [],
            pagamento: { total: 100 },
          },
        },
      }),
    );
  });
  await expect(page.locator("#nuvemSombraEstado")).toContainText(
    "A cópia desse atendimento não está garantida",
  );
  // A falha foi sintética, mas o marcador e a retomada usam armazenamento
  // e interface reais. Ele não contém dados do atendimento nem o recupera.
  const marcadores = await page.evaluate(() =>
    Object.entries({ ...localStorage }).filter(([chave]) =>
      chave.endsWith(":nuvem-sombra-alerta-inclusao"),
    ),
  );
  expect(marcadores).toHaveLength(1);
  expect(marcadores[0][1]).toBe("pendente");
  await page.reload();
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await abrirNuvemLegadaSimulada(page);
  await expect(page.locator("#nuvemSombraEstado")).toContainText(
    "A cópia desse atendimento não está garantida",
  );
});
