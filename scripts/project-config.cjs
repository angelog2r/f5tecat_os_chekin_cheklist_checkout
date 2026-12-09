'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
// Mesmo contrato do script de configuração no navegador; usado só em build/testes.
function readLabConfig(root = path.resolve(__dirname, '..')) {
  const context = { URL, document: { currentScript: {
    src: 'https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/config.js',
    dataset: { ambiente: 'laboratorio' }
  } } };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'config.js'), 'utf8'), context, { filename: 'config.js' });
  return context.F5TEC_CONFIG;
}
module.exports = { readLabConfig };
