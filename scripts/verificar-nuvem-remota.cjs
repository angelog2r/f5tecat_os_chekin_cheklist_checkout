"use strict";
// Smoke somente leitura do gateway real. Sem login, dados reais ou chave secreta.
// Executado pelo CI da homologação; não confundir com aceite de login por email.
const assert = require("node:assert/strict");
const projeto = "https://ddkyxrzepniotaqhnqra.supabase.co";
const chave = "sb_publishable_Qx0BAEPd1ukcw6RmpNVsYA_caWhx9Rk";
async function consultar(caminho, options = {}) {
  const r = await fetch(projeto + caminho, {
    ...options,
    headers: { apikey: chave, "Content-Type": "application/json" },
    signal: AbortSignal.timeout(20000),
    redirect: "error",
  });
  return { status: r.status, dados: await r.json() };
}
async function verificar() {
  assert.ok(
    process.argv.includes("--confirmar-homologacao"),
    "Confirmação explícita exigida.",
  );
  const auth = await consultar("/auth/v1/settings");
  assert.equal(auth.status, 200, "Configuração pública do Auth indisponível.");
  assert.equal(auth.dados.external.email, true, "Auth por email desabilitado.");
  assert.equal(
    auth.dados.mailer_autoconfirm,
    false,
    "Confirmação de email deve permanecer ativa.",
  );
  const tabela = await consultar("/rest/v1/f5_ordens?select=id&limit=0");
  assert.ok(
    [401, 403].includes(tabela.status),
    "Tabela acessível sem autenticação.",
  );
  assert.equal(
    tabela.dados.code,
    "42501",
    "Recusa deve ser de privilégio, não tabela ausente.",
  );
  const portal = await consultar("/rest/v1/rpc/f5_portal", {
    method: "POST",
    body: JSON.stringify({ p_token: "0".repeat(64) }),
  });
  assert.ok(
    [401, 403].includes(portal.status),
    "Token inexistente não foi recusado.",
  );
  assert.equal(
    portal.dados.code,
    "42501",
    "Portal deve existir e recusar token inválido.",
  );
  const equipe = await consultar("/rest/v1/rpc/f5_minhas_empresas", {
    method: "POST",
    body: "{}",
  });
  assert.ok(
    [401, 403].includes(equipe.status),
    "RPC autenticada exposta anonimamente.",
  );
  assert.equal(
    equipe.dados.code,
    "42501",
    "RPC deve existir com autorização efetiva.",
  );
  console.log(
    "Gateway remoto aprovado: Auth/email configurado, tabela e RPC autenticada negadas ao anônimo, portal existente recusa token inválido. NÃO comprova login/envio de email.",
  );
}
verificar().catch((erro) => {
  console.error("Smoke remoto falhou:", erro.message);
  process.exitCode = 1;
});
