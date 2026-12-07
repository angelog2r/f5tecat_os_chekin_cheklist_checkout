'use strict';
// Servidor de desenvolvimento: nunca publica .git, Backup, testes ou node_modules.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const publicFiles = new Set(require('./public-files.cjs'));
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.LICENSE': 'text/plain' };
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'HEAD'].includes(req.method)) {
    res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end();
  }
  let file;
  try { file = decodeURIComponent(new URL(req.url, 'http://dev.invalid').pathname).slice(1) || 'index.html'; }
  catch { res.writeHead(400); return res.end(); }
  if (file === 'dark-tech') {
    const query = new URL(req.url, 'http://dev.invalid').search;
    res.writeHead(308, { Location: './dark-tech/' + query }); return res.end();
  }
  if (file === 'dark-tech/') file = 'dark-tech/index.html';
  if (!publicFiles.has(file)) { res.writeHead(404); return res.end('Não encontrado'); }
  try {
    const data = await fs.readFile(path.join(root, file));
    res.writeHead(200, { 'Content-Type': `${types[path.extname(file)]}; charset=utf-8` });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch { res.writeHead(500); res.end('Erro ao ler arquivo'); }
});
if (require.main === module) server.listen(Number(process.env.PORT || 5173), '0.0.0.0', () => console.log('Sistema disponível na porta ' + server.address().port));
module.exports = server;
