const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const {
  criarClienteNuvem,
  validarConfiguracaoNuvem,
} = require("../modules/nuvem-api.mjs");
const url = "https://abcdefghijklmnopqrst.supabase.co",
  chave = "sb_publishable_chave_ficticia_para_testes";
const login = (
  id = randomUUID(),
  acesso = "acesso-ficticio",
  refresh = "refresh-ficticio",
) => ({
  user: { id, email: "qa@example.invalid" },
  access_token: acesso,
  refresh_token: refresh,
});
const resposta = (dados, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => structuredClone(dados),
});
const cliente = (fetch, extra = {}) =>
  criarClienteNuvem({ url, chave, fetch, ...extra });
test("configuração recusa HTTP, hosts parecidos, credenciais/portas e qualquer chave secreta/JWT", () => {
  assert.equal(validarConfiguracaoNuvem(url, chave).url, url);
  for (const u of [
    url.replace("https:", "http:"),
    url + ".evil.invalid",
    url + "/api",
    url + "?x=1",
    url.replace("https://", "https://user:pass@"),
    url + ":444",
  ])
    assert.throws(() => validarConfiguracaoNuvem(u, chave));
  for (const k of [
    "sb_secret_NUNCA",
    "eyJhbGciOiJIUzI1NiJ9.service_role",
    "",
    null,
  ])
    assert.throws(() => validarConfiguracaoNuvem(url, k), /publicável/);
});
test("senha vai apenas no corpo HTTPS, RPC autenticada usa JWT em memória e portal nunca envia JWT da equipe", async () => {
  const chamadas = [],
    sessao = login();
  const api = cliente(async (u, op) => {
    chamadas.push({ u, op });
    return resposta(u.includes("/token?") ? sessao : []);
  });
  await assert.rejects(api.rpc("f5_ler_ordens"), /Entre/);
  await api.entrar(" qa@example.invalid ", "SENHA-FICTICIA");
  await api.rpc("f5_ler_ordens", { p_empresa: randomUUID() });
  await api.rpc("f5_portal", { p_token: "a".repeat(64) });
  assert.equal(chamadas[0].u.includes("SENHA-FICTICIA"), false);
  assert.equal(JSON.parse(chamadas[0].op.body).password, "SENHA-FICTICIA");
  assert.equal(
    chamadas[1].op.headers.Authorization,
    "Bearer " + sessao.access_token,
  );
  assert.equal(chamadas[2].op.headers.Authorization, undefined);
  assert.equal(
    chamadas.every(
      (c) => c.op.credentials === "omit" && c.op.redirect === "error",
    ),
    true,
  );
  assert.deepEqual(api.usuario(), sessao.user);
  assert.equal(JSON.stringify(api).includes(sessao.access_token), false);
  await assert.rejects(api.rpc("f5_gravar_os_interno"), /não permitida/);
});
test("401 renova token uma vez e repete a mesma operação sem duplicar pedido de aplicação", async () => {
  let renovacoes = 0,
    rpcs = 0;
  const usuario = randomUUID();
  const requests = [];
  const api = cliente(async (u, op) => {
    requests.push({ u, op });
    if (u.includes("grant_type=password"))
      return resposta(login(usuario, "antigo"));
    if (u.includes("refresh_token")) {
      renovacoes++;
      return resposta(login(usuario, "novo"));
    }
    rpcs++;
    return rpcs === 1 ? resposta({}, 401) : resposta({ ok: true });
  });
  await api.entrar("qa@example.invalid", "fictícia");
  const args = { p_mutacao: randomUUID() };
  assert.deepEqual(await api.rpc("f5_salvar_os", args), { ok: true });
  assert.equal(renovacoes, 1);
  assert.equal(rpcs, 2);
  assert.equal(requests.at(-1).op.body, requests[1].op.body);
  assert.equal(requests.at(-1).op.headers.Authorization, "Bearer novo");
});
test("falha de rede não é repetida automaticamente e erros não ecoam corpo com dados secretos", async () => {
  let n = 0;
  const api = cliente(async (u) => {
    if (u.includes("/token?")) return resposta(login());
    n++;
    throw new Error("TOKEN-NAO-EXIBIR");
  });
  await api.entrar("qa@example.invalid", "fictícia");
  await assert.rejects(
    api.rpc("f5_salvar_os"),
    (e) =>
      /resultado.*desconhecido/.test(e.message) &&
      !e.message.includes("TOKEN-NAO-EXIBIR"),
  );
  assert.equal(n, 1);
  const negado = cliente(async () =>
    resposta({ code: "42501", message: "TOKEN-NAO-EXIBIR" }, 403),
  );
  await assert.rejects(
    negado.rpc("f5_portal"),
    (e) => e.codigo === "42501" && !e.message.includes("TOKEN-NAO-EXIBIR"),
  );
});
test("logout limpa memória mesmo sem rede e login atrasado não ressuscita conta anterior", async () => {
  let liberar;
  const pendente = new Promise((r) => {
    liberar = r;
  });
  const primeira = login(),
    segunda = login();
  const api = cliente(async (u, op) => {
    if (u.endsWith("logout")) throw new Error("offline");
    if (JSON.parse(op.body).email === "primeira@example.invalid")
      return pendente;
    return resposta(segunda);
  });
  const antiga = api.entrar("primeira@example.invalid", "QA");
  await api.entrar("segunda@example.invalid", "QA");
  liberar(resposta(primeira));
  await assert.rejects(antiga, /conta mudou/);
  assert.equal(api.usuario().id, segunda.user.id);
  await assert.rejects(api.sair(), /rede/);
  assert.equal(api.usuario(), null);
});
test("resposta 401 de conta anterior não renova nem usa a conta nova para repetir a operação", async () => {
  let liberar;
  const pendente = new Promise((r) => {
    liberar = r;
  });
  let renovou = false;
  const api = cliente(async (u) => {
    if (u.includes("grant_type=password")) return resposta(login());
    if (u.includes("refresh_token")) {
      renovou = true;
      return resposta(login());
    }
    return pendente;
  });
  await api.entrar("primeira@example.invalid", "QA");
  const operacao = api.rpc("f5_ler_ordens");
  await api.entrar("segunda@example.invalid", "QA");
  const nova = api.usuario();
  liberar(resposta({}, 401));
  await assert.rejects(operacao, /conta mudou/);
  assert.equal(renovou, false);
  assert.deepEqual(api.usuario(), nova);
});
test("cadastro com confirmação de email não finge login e timeout aborta também leitura do corpo", async () => {
  const api = cliente(async () => resposta({ user: { id: randomUUID() } }));
  assert.deepEqual(await api.cadastrar("qa@example.invalid", "FICTICIA"), {
    autenticado: false,
    confirmarEmail: true,
  });
  const lenta = cliente(
    async (_u, op) => ({
      ok: true,
      status: 200,
      json: () =>
        new Promise((_resolve, reject) => {
          op.signal.addEventListener("abort", () =>
            reject(new Error("abortado")),
          );
        }),
    }),
    { timeout: 10 },
  );
  await assert.rejects(lenta.rpc("f5_portal"), /tempo esgotado/);
});

test("Auth distingue login, confirmação, cadastro, SMTP e limites sem ecoar dados do servidor", async () => {
  for (const [code, status, esperado] of [
    ["invalid_credentials", 400, /Email ou senha inválidos/],
    ["email_not_confirmed", 400, /email ainda não foi confirmado/],
    ["signup_disabled", 422, /cadastro público está desabilitado/],
    ["email_provider_disabled", 422, /login por email está desabilitado/],
    ["email_address_not_authorized", 403, /SMTP próprio/],
    ["email_address_invalid", 422, /formato do email/],
    ["weak_password", 422, /senha mais forte/],
    ["over_email_send_rate_limit", 429, /limite de envio/],
    ["over_request_rate_limit", 429, /limite de tentativas/],
    ["unexpected_failure", 500, /não confirma a criação/],
  ]) {
    for (const campo of ["code", "error_code", "error"]) {
      const api = cliente(async () =>
        resposta(
          {
            [campo]: code,
            message: "SEGREDO-NAO-ECOAR",
            error_description: "TOKEN-NAO-ECOAR",
          },
          status,
        ),
      );
      await assert.rejects(
        api.cadastrar("qa@example.invalid", "FICTICIA"),
        (e) =>
          esperado.test(e.message) &&
          e.codigo === code &&
          e.status === status &&
          e.message.includes(`Auth HTTP ${status}; ${code}`) &&
          !e.message.includes("NAO-ECOAR"),
      );
      assert.equal(api.usuario(), null);
    }
  }
});
test("Auth sem código reconhecido informa status sem imprimir código/texto arbitrário; RPC mantém contrato", async () => {
  for (const status of [400, 401, 403, 422, 429, 500]) {
    const api = cliente(async () =>
      resposta(
        {
          code: "SEGREDO_CODE",
          message: "SEGREDO_CORPO",
          error_description: "SEGREDO_TOKEN",
        },
        status,
      ),
    );
    await assert.rejects(
      api.entrar("qa@example.invalid", "FICTICIA"),
      (e) =>
        e.message.includes(`Auth HTTP ${status}`) &&
        !e.message.includes("SEGREDO") &&
        e.codigo === String(status),
    );
  }
  const api = cliente(async () =>
    resposta({ code: "email_address_not_authorized", message: "SEGREDO" }, 400),
  );
  await assert.rejects(
    api.rpc("f5_portal"),
    (e) => !e.message.includes("SMTP") && !e.message.includes("SEGREDO"),
  );
});

test("credenciais vazias/ausentes e cadastro curto não geram HTTP; senha válida mantém espaços e caracteres exatos", async () => {
  let chamadas = 0;
  const api = cliente(async (_u, op) => {
    chamadas++;
    assert.equal(JSON.parse(op.body).password, "  QA ç🔒  ");
    return resposta({ user: { id: randomUUID() } });
  });
  for (const senha of ["", undefined, null, 123])
    await assert.rejects(
      api.entrar("qa@example.invalid", senha),
      /Nada foi enviado/,
    );
  for (const senha of ["", undefined, null, 123, "12345", "🔒🔒🔒"])
    await assert.rejects(
      api.cadastrar("qa@example.invalid", senha),
      /pelo menos 6/,
    );
  assert.equal(chamadas, 0);
  assert.deepEqual(await api.cadastrar("qa@example.invalid", "  QA ç🔒  "), {
    autenticado: false,
    confirmarEmail: true,
  });
  assert.equal(chamadas, 1);
});
