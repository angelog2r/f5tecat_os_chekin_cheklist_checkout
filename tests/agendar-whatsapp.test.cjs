const test = require("node:test");
const assert = require("node:assert/strict");
const { executar } = require("../scripts/agendar-whatsapp.cjs");
const url =
  "https://abcdefghijklmnopqrst.supabase.co/functions/v1/whatsapp-worker";
const segredo = "segredo-ficticio-".repeat(3);

test("agendador valida destino e autenticação antes de acessar a rede", async () => {
  let chamadas = 0;
  const rede = async (destino, opcoes) => {
    chamadas++;
    assert.equal(destino, url);
    assert.equal(opcoes.method, "POST");
    assert.equal(opcoes.redirect, "error");
    assert.equal(opcoes.headers.Authorization, `Bearer ${segredo}`);
    return { ok: true, status: 200 };
  };
  await assert.rejects(
    executar({ url: "https://example.com/", segredo, rede }),
    /Endereço/,
  );
  await assert.rejects(executar({ url, segredo: "curto", rede }), /Segredo/);
  assert.equal(chamadas, 0);
  assert.equal(await executar({ url, segredo, rede }), 200);
  assert.equal(chamadas, 1);
});

test("agendador não repete automaticamente erro e não expõe resposta ou segredo", async () => {
  let chamadas = 0;
  await assert.rejects(
    executar({
      url,
      segredo,
      rede: async () => {
        chamadas++;
        throw new Error(segredo);
      },
    }),
    (e) => !e.message.includes(segredo) && /indisponível/.test(e.message),
  );
  assert.equal(chamadas, 1);
  await assert.rejects(
    executar({ url, segredo, rede: async () => ({ ok: false, status: 503 }) }),
    /HTTP 503/,
  );
});

test("workflow exige ativação explícita e mantém segredos fora do comando", () => {
  const fs = require("node:fs");
  const workflow = fs.readFileSync(
    ".github/workflows/whatsapp-agendador.yml",
    "utf8",
  );
  assert.match(workflow, /vars\.F5_WHATSAPP_AGENDADOR == 'CONFIRMADO'/);
  assert.match(workflow, /cron: "\*\/15 \* \* \* \*"/);
  assert.match(
    workflow,
    /F5_WHATSAPP_WORKER_SECRET: \$\{\{ secrets\.F5_WHATSAPP_WORKER_SECRET \}\}/,
  );
  assert.match(workflow, /run: node scripts\/agendar-whatsapp\.cjs/);
  assert.doesNotMatch(workflow, /run:.*\$\{\{/);
  assert.match(workflow, /cancel-in-progress: false/);
});
