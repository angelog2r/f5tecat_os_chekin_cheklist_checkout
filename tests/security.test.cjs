const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const utils = require("../utils.mjs");

test("backup valida estrutura, duplicações, quantidades e números finitos", () => {
  const registro = {
    categoria: "Serviço",
    descricao: "Teste",
    quantidade: 1,
    valor: 10,
  };
  const os = {
    numero: "2026-0001",
    cliente: { nome: "Teste" },
    registros: [registro],
  };
  assert.equal(utils.validarHistorico([os])[0].cliente.nome, "Teste");
  for (const dados of [
    null,
    {},
    [null],
    [{ numero: "invalido" }],
    [os, os],
    [{ ...os, cliente: [] }],
    [{ ...os, cliente: { nome: {} } }],
    [{ ...os, registros: [null] }],
    [{ ...os, registros: [{ ...registro, quantidade: -1 }] }],
    [{ ...os, registros: [{ ...registro, valor: Infinity }] }],
    [{ ...os, fotos: { checkin: ["https://example.org/tracker.png"] } }],
  ]) {
    assert.throws(() => utils.validarHistorico(dados));
  }
});

test("backup legado migra status e descarta credenciais sem alterar original", () => {
  const entrada = [
    { numero: "2026-0001", status: "Negada", aparelho: { senha: "segredo" } },
  ];
  const saida = utils.validarHistorico(entrada);
  assert.equal(saida[0].status, "Reprovado");
  assert.equal(saida[0].aparelho.senha, undefined);
  assert.equal(entrada[0].aparelho.senha, "segredo");
});

test("sanitização rejeita poluição de protótipo, profundidade e strings excessivas", () => {
  for (const key of ["__proto__", "constructor", "prototype"])
    assert.throws(() => utils.sanitizarDados(JSON.parse(`{"${key}":{}}`)));
  let profundo = {};
  for (let i = 0; i < 22; i++) profundo = { filho: profundo };
  assert.throws(() => utils.sanitizarDados(profundo));
  assert.throws(() => utils.sanitizarDados("a".repeat(5 * 1024 * 1024 + 1)));
  assert.equal({}.poluido, undefined);
});

test("decimal rejeita sintaxes não financeiras e pagamento normaliza parcelas", () => {
  for (const valor of [
    "Infinity",
    "0x10",
    "1e3",
    "1.2.3",
    "1,2,3",
    "12abc",
    "1.23,45",
  ])
    assert.ok(Number.isNaN(utils.parseNumeroDecimal(valor)), valor);
  for (const parcelas of [0, -1, 2.5, 19, Infinity])
    assert.equal(utils.calcularPagamento({ total: 100, parcelas }).parcelas, 1);
  for (const total of [-1, Infinity, NaN])
    assert.equal(utils.calcularPagamento({ total }).totalFinal, 0);
  assert.equal(
    utils.proximoNumeroOS(
      [{ numero: "2026-9999abc" }, { numero: "2026-0002" }],
      2026,
    ),
    "2026-0003",
  );
});

test("CSP sem execução inline/CDNs e rede limitada a provedores autorizados e Supabase HTTPS", () => {
  const html = fs.readFileSync("index.html", "utf8");
  assert.match(html, /script-src 'self';/);
  const estiloCritico = html.match(/<style data-critical>([\s\S]*?)<\/style>/);
  assert.ok(estiloCritico);
  const digest = require("node:crypto")
    .createHash("sha256")
    .update(estiloCritico[1])
    .digest("base64");
  assert.ok(html.includes(`style-src 'self' 'sha256-${digest}';`));
  assert.doesNotMatch(html, /style-src[^;]*unsafe-inline/);
  assert.match(html, /name="referrer" content="no-referrer"/);
  assert.doesNotMatch(html, /<script[^>]+src="https?:/);
  const js = require("./helpers/fontes-aplicacao.cjs")();
  assert.match(
    html,
    /connect-src 'self' https:\/\/\*\.supabase\.co https:\/\/api\.onlyfiles\.com https:\/\/litterbox\.catbox\.moe https:\/\/catbox\.moe https:\/\/tmpfiles\.org;/,
  );
  assert.doesNotMatch(js, /uploadFotoTemporaria/);
  assert.match(js, /uploadFotoPublica/);
  assert.match(
    fs.readFileSync("politica-privacidade.html", "utf8"),
    /Esses links são públicos/,
  );
});
