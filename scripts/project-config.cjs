'use strict';
const path = require('node:path');
function readLabConfig(root = path.resolve(__dirname, '..')) {
  return require(path.join(root, 'config.mjs')).criarConfiguracao(true);
}
module.exports = { readLabConfig };
