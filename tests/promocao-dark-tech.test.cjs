const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const cfg = require('../config.js');
const copy = require('../dark-tech/config.js');

test('promoção mantém namespaces, banco e destino dos links reais na principal', () => {
  assert.equal(cfg.storageKey, 'f5tec_os_history_v1');
  assert.equal(cfg.rascunhoKey, 'f5tec_os_rascunho_v1');
  assert.notEqual(cfg.storageKey, copy.storageKey);
  assert.notEqual(cfg.rascunhoKey, copy.rascunhoKey);
  assert.equal(cfg.urlBaseOficial, 'https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/');
  assert.match(fs.readFileSync('rascunho-fotos.js','utf8'), /open\("f5tec_fotos_rascunho_v1", 1\)/);
  const html=fs.readFileSync('index.html','utf8');
  assert.match(html,/src="\.\/fluxo-guiado.js\?v=/);
  assert.match(html,/href="\.\/dark-tech.css\?v=/);
  assert.doesNotMatch(html,/class="experiment-bar"|class="tech-isolation"|AMBIENTE EXPERIMENTAL|noindex/);
});

test('tema e guia homologados são os mesmos na principal e no laboratório', () => {
  for (const file of ['fluxo-guiado.js','dark-tech.css']) assert.ok(fs.readFileSync(file).equals(fs.readFileSync('dark-tech/'+file)),file);
  const files=require('../scripts/public-files.cjs');
  assert.equal(new Set(files).size,files.length);
  for(const file of files)assert.ok(fs.existsSync(file),file);
});
