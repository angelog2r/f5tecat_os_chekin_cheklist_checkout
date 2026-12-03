const test = require('node:test');
const assert = require('node:assert/strict');
const server = require('../scripts/serve.cjs');

test('servidor publica só arquivos da aplicação e envia cabeçalhos de segurança', async t => {
  await new Promise(resolve => server.listen(0, '0.0.0.0', resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const caminho of ['/', '/index.html', '/boot.js', '/boot.css', '/assistant.js', '/assistant.css', '/logo-f5tec-abertura.jpg', '/politica-privacidade.html', '/vendor/jspdf.umd.min.js']) {
    const r = await fetch(base + caminho); assert.equal(r.status, 200);
    assert.equal(r.headers.get('referrer-policy'), 'no-referrer');
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    if (caminho === '/logo-f5tec-abertura.jpg') assert.equal(r.headers.get('content-type'), 'image/jpeg; charset=utf-8');
    await r.arrayBuffer();
  }
  for (const caminho of ['/.git/config', '/Backup/index.html', '/package-lock.json', '/node_modules/jsdom/package.json', '/%2e%2e%2fREADME.md']) {
    const r = await fetch(base + caminho); assert.equal(r.status, 404); await r.text();
  }
  assert.equal((await fetch(base, { method: 'POST' })).status, 405);
});
