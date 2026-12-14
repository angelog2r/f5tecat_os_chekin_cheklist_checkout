const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { JSDOM } = require("jsdom");
const fs = require("node:fs");
const { criarClienteNuvem } = require("../modules/nuvem-api.mjs");
const {
  lerRetornoRecuperacao,
  iniciarConta,
} = require("../modules/conta-interface.mjs");
const url = "https://ddkyxrzepniotaqhnqra.supabase.co",
  chave = "sb_publishable_chave_ficticia_para_testes";
const resposta = (dados, status = 200) => ({
  ok: status < 300,
  status,
  json: async () => dados,
});
test("recuperação: email genérico, GET de validação, PUT da senha exata e sessão somente em memória", async () => {
  const chamadas = [],
    id = randomUUID();
  const api = criarClienteNuvem({
    url,
    chave,
    fetch: async (u, op) => {
      chamadas.push({ u, op });
      return resposta(
        op.method === "GET" ? { id, email: "qa@example.invalid" } : {},
      );
    },
  });
  await assert.rejects(api.atualizarSenha("senha-ficticia"), /link/);
  await api.solicitarRecuperacao(
    " qa@example.invalid ",
    "https://example.invalid/f5/conta.html",
  );
  assert.equal(chamadas[0].op.headers.Authorization, undefined);
  assert.deepEqual(JSON.parse(chamadas[0].op.body), {
    email: "qa@example.invalid",
  });
  assert.equal(
    new URL(chamadas[0].u).searchParams.get("redirect_to"),
    "https://example.invalid/f5/conta.html",
  );
  await api.usarRecuperacao("token-qa", "refresh-qa");
  assert.equal(chamadas[1].op.method, "GET");
  assert.equal(chamadas[1].op.body, undefined);
  assert.equal(api.usuario().id, id);
  await assert.rejects(api.atualizarSenha("curta"), /8 caracteres/);
  await api.atualizarSenha("  Senha 🔒 QA  ");
  assert.equal(chamadas[2].op.method, "PUT");
  assert.equal(JSON.parse(chamadas[2].op.body).password, "  Senha 🔒 QA  ");
  assert.equal(api.usuario(), null);
  assert.ok(
    chamadas.every(
      (c) =>
        !c.u.includes("token-qa") &&
        !c.u.includes("Senha") &&
        c.op.redirect === "error" &&
        c.op.credentials === "omit",
    ),
  );
});
test("recuperação recusa email, retornos inseguros e tokens malformados sem acessar rede", async () => {
  const api = criarClienteNuvem({
    url,
    chave,
    fetch: () => {
      throw new Error("NÃO DEVERIA ACESSAR REDE");
    },
  });
  for (const retorno of [
    "http://example.invalid/conta.html",
    "https://u:p@example.invalid/conta.html",
    "https://example.invalid:444/conta.html",
    "https://example.invalid/conta.html#token",
    "https://example.invalid/conta.html?q=1",
    "https://example.invalid/portal.html",
  ])
    await assert.rejects(
      api.solicitarRecuperacao("qa@example.invalid", retorno),
      /Retorno/,
    );
  await assert.rejects(
    api.solicitarRecuperacao("inválido", "https://example.invalid/conta.html"),
    /email/,
  );
  for (const token of ["", null, "a b", "<script>", "x".repeat(8193)])
    await assert.rejects(api.usarRecuperacao(token, "refresh-qa"), /Link/);
  for (const hash of [
    "#access_token=a&refresh_token=b",
    "#type=signup&access_token=a&refresh_token=b",
    "#type=recovery&access_token=a&access_token=c&refresh_token=b",
    "#type=recovery&access_token=%3Cscript%3E&refresh_token=b",
  ])
    assert.equal(lerRetornoRecuperacao(hash), null);
});
test("página retira fragmento, não usa armazenamento e exige clique antes de validar link", async (t) => {
  const dom = new JSDOM(fs.readFileSync("conta.html", "utf8"), {
    url: "https://example.invalid/f5/conta.html#type=recovery&access_token=acesso-qa&refresh_token=refresh-qa",
  });
  t.after(() => dom.window.close());
  let chamadas = 0;
  dom.window.fetch = async () => {
    chamadas++;
    return resposta({ id: randomUUID(), email: "qa@example.invalid" });
  };
  iniciarConta(dom.window);
  assert.equal(dom.window.location.hash, "");
  assert.equal(chamadas, 0);
  assert.equal(dom.window.localStorage.length, 0);
  assert.equal(dom.window.sessionStorage.length, 0);
  dom.window.document.getElementById("contaChave").value = chave;
  dom.window.document.getElementById("contaConfirmarLink").click();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(chamadas, 1);
  assert.equal(
    dom.window.document.getElementById("contaAlterar").hidden,
    false,
  );
  assert.ok(!dom.window.document.body.textContent.includes("acesso-qa"));
  assert.equal(dom.window.localStorage.length, 0);
  assert.equal(dom.window.sessionStorage.length, 0);
});
test("erro remoto não injeta mensagem arbitrária na recuperação", async () => {
  const api = criarClienteNuvem({
    url,
    chave,
    fetch: async () => resposta({ message: "CONTEUDO-REMOTO-PRIVADO" }, 500),
  });
  await assert.rejects(
    api.solicitarRecuperacao(
      "qa@example.invalid",
      "https://example.invalid/conta.html",
    ),
    (e) =>
      !e.message.includes("CONTEUDO-REMOTO") &&
      e.message.includes("indisponível"),
  );
});
