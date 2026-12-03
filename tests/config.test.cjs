/* #region [BLOCO 01: TESTES DE CONFIGURAÇÃO] - INÍCIO */
const test = require("node:test");
const assert = require("node:assert/strict");
const cfg = require("../config.js");

test("config.js não inventa preços de peças ou serviços", () => {
  assert.equal(cfg.catalogoPecas, undefined);
  assert.equal(cfg.catalogoServicos, undefined);
});

test("config.js mantém apenas as taxas oficiais", () => {
  assert.equal(cfg.taxaDiagnostico, 50);
  assert.equal(cfg.valorKm, 1);
  assert.ok(cfg.taxasParcelamento[1] > 0);
});

test("solução padrão de manutenção está definida", () => {
  assert.match(cfg.solucaoManutencaoCompleta, /funcionamento total e pleno/);
  assert.match(cfg.solucaoManutencaoCompleta, /itens com falha ou defeito/);
});

test("config.js expõe versão e política de privacidade (LGPD)", () => {
  assert.match(cfg.versao, /^\d+\.\d+\.\d+$/);
  assert.equal(typeof cfg.politicaPrivacidade, "string");
});

test("URL do WhatsApp em redesSociais coincide com numeroWhatsapp", () => {
  assert.equal(cfg.redesSociais.whatsapp, `https://wa.me/${cfg.numeroWhatsapp}`);
});

test("statusOS inclui Agendamento e Agendamento de Entrega", () => {
  const keys = cfg.statusOS.map(s => s.key);
  assert.ok(keys.includes("Agendamento"));
  assert.ok(keys.includes("Agendamento de Entrega"));
});
/* #endregion [BLOCO 01: TESTES DE CONFIGURAÇÃO] - FIM */

