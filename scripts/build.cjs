'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
require('./check-project.cjs').validateProject();
const dest = path.join(root, 'dist');
fs.rmSync(dest, { recursive: true, force: true });
for (const file of require('./public-files.cjs')) {
  fs.mkdirSync(path.dirname(path.join(dest, file)), { recursive: true });
  fs.copyFileSync(path.join(root, file), path.join(dest, file));
}
console.log('Publicação preparada em dist/ (sem Backup, .git ou dependências de desenvolvimento).');
