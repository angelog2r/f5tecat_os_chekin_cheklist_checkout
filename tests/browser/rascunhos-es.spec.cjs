const { test, expect } = require('@playwright/test');

for (const laboratorio of [false, true]) test(`Rascunho ES mantém cópia durável e não substitui original inválido ${laboratorio ? 'no laboratório' : 'na produção'}`, async ({ page }) => {
  await page.route('https://**/*', r => r.abort());
  await page.goto(laboratorio ? './dark-tech/' : './');
  await page.waitForFunction(() => typeof salvarRascunho === 'function' && document.getElementById('parcelasCartao').options.length === 18);
  const resultado = await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    document.getElementById('cliente').value = 'Cópia sintética';
    document.getElementById('senha').value = 'segredo-nunca-persistido';
    Storage.prototype.setItem = function (key, value) {
      if (key === CFG.rascunhoKey || key === CHAVE_SESSAO_RASCUNHO) throw new DOMException('falha auxiliar sintética', 'QuotaExceededError');
      return original.call(this, key, value);
    };
    let salvo;
    try { salvo = salvarRascunho(); } finally { Storage.prototype.setItem = original; }
    const chave = chaveRascunhoDaAba(), raw = localStorage.getItem(chave);
    Storage.prototype.setItem = function (key, value) {
      if (key === chave) throw new DOMException('quota da cópia sintética', 'QuotaExceededError');
      return original.call(this, key, value);
    };
    document.getElementById('cliente').value = 'Não gravado';
    let falhou;
    try { falhou = salvarRascunho(); } finally { Storage.prototype.setItem = original; }
    const preservado = localStorage.getItem(chave) === raw;
    localStorage.setItem(chave, '{inválido');
    localStorage.setItem(CFG.rascunhoKey, raw);
    const restaurou = carregarRascunho();
    const regravou = salvarRascunho();
    return {salvo, falhou, preservado, raw, restaurou, regravou, original: localStorage.getItem(chave)};
  });
  expect(resultado.salvo).toBe(true);
  expect(resultado.falhou).toBe(false); expect(resultado.preservado).toBe(true);
  expect(resultado.raw).not.toContain('segredo-nunca-persistido');
  expect(JSON.parse(resultado.raw).fields.cliente).toBe('Cópia sintética');
  expect(resultado.restaurou).toBe(false); expect(resultado.regravou).toBe(false);
  expect(resultado.original).toBe('{inválido');
  await expect(page.locator('#avisoRascunho')).toContainText('original foi preservado');
});
