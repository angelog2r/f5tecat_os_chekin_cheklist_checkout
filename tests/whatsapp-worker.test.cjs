const test = require("node:test"),
  assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const {
  criarWorkerWhatsApp,
} = require("../supabase/functions/whatsapp-worker/worker.mjs");
const segredo = "segredo-ficticio-qa-".repeat(3);
const config = {
  F5_WHATSAPP_WORKER_SECRET: segredo,
  F5_WHATSAPP_ENABLED: "CONFIRMADO",
  SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co",
  SUPABASE_SERVICE_ROLE_KEY: "CHAVE-SERVIDOR-FICTICIA",
  META_WHATSAPP_TOKEN: "TOKEN-META-FICTICIO",
  META_WHATSAPP_PHONE_NUMBER_ID: "1234567890",
  META_GRAPH_VERSION: "v23.0",
};
const req = () =>
  new Request("https://example.invalid/worker", {
    method: "POST",
    headers: { Authorization: "Bearer " + segredo },
  });
const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s });
const item = () => ({
  id: randomUUID(),
  lease: randomUUID(),
  telefone: "+5551999990000",
  modelo: "os_pronta_qa",
  idioma: "pt_BR",
  numero: "2026-9901",
});
test("worker exige segredo e ativação explícita antes de rede; não aceita GET", async () => {
  let chamadas = 0;
  const criar = (extra = {}) =>
    criarWorkerWhatsApp({
      env: (k) => ({ ...config, ...extra })[k],
      fetch: async () => {
        chamadas++;
        throw new Error("Sem rede");
      },
    });
  assert.equal(
    (await criar()(new Request("https://example.invalid"))).status,
    405,
  );
  assert.equal(
    (await criar()(new Request("https://example.invalid", { method: "POST" })))
      .status,
    401,
  );
  assert.equal(
    (await criar({ F5_WHATSAPP_ENABLED: undefined })(req())).status,
    503,
  );
  assert.equal(
    (await criar({ META_GRAPH_VERSION: undefined })(req())).status,
    503,
  );
  assert.equal(chamadas, 0);
});
for (const [modo, esperado] of [
  ["ok", "aceito"],
  ["timeout", "incerto"],
  ["500", "incerto"],
  ["429", "retentar"],
  ["400", "falhou"],
  ["sem-id", "incerto"],
])
  test(`worker Meta ${modo}: estado ${esperado}, sem segredo no corpo nem resposta ao chamador`, async () => {
    const fila = item(),
      chamadas = [];
    const worker = criarWorkerWhatsApp({
      env: (k) => config[k],
      fetch: async (url, op) => {
        chamadas.push({ url, op });
        if (url.endsWith("f5_whatsapp_reservar")) return json([fila]);
        if (url.endsWith("f5_whatsapp_finalizar"))
          return new Response(null, { status: 204 });
        assert.equal(new URL(url).hostname, "graph.facebook.com");
        assert.equal(
          op.headers.Authorization,
          "Bearer " + config.META_WHATSAPP_TOKEN,
        );
        const corpo = JSON.parse(op.body);
        assert.equal(corpo.type, "template");
        assert.equal(corpo.to, "5551999990000");
        assert.equal(
          corpo.template.components[0].parameters[0].text,
          "2026-9901",
        );
        assert.ok(!op.body.includes("TOKEN") && !op.body.includes("CHAVE"));
        if (modo === "timeout") throw new Error("Resultado incerto");
        if (modo === "ok")
          return json({ messages: [{ id: "wamid.QA_123==" }] });
        if (modo === "sem-id") return json({});
        return json({ error: { message: "PRIVADO" } }, Number(modo));
      },
    });
    const resposta = await worker(req());
    assert.equal(resposta.status, 200);
    const fim = JSON.parse(chamadas.at(-1).op.body);
    assert.equal(fim.p_estado, esperado);
    assert.equal(fim.p_lease, fila.lease);
    assert.equal(
      fim.p_mensagem,
      esperado === "aceito" ? "wamid.QA_123==" : null,
    );
    const texto = await resposta.text();
    assert.ok(
      !texto.includes(fila.telefone) &&
        !texto.includes("PRIVADO") &&
        !texto.includes("TOKEN"),
    );
  });
test("banco falhou após envio: não repete Meta e não simula sucesso", async () => {
  let envios = 0;
  const worker = criarWorkerWhatsApp({
    env: (k) => config[k],
    fetch: async (url) => {
      if (url.endsWith("f5_whatsapp_reservar")) return json([item(), item()]);
      if (url.endsWith("f5_whatsapp_finalizar"))
        throw new Error("Banco indisponível");
      envios++;
      return json({ messages: [{ id: "wamid.QA" }] });
    },
  });
  assert.equal((await worker(req())).status, 503);
  assert.equal(envios, 1);
});
