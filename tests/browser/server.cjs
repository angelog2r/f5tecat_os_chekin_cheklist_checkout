// Reproduz o subdiretório de um projeto no Pages, sem ampliar a lista pública.
const http = require('node:http');
const app = require('../../scripts/serve.cjs');
http.createServer((req, res) => {
  const prefixo = '/f5tec-pages/';
  if (!req.url.startsWith(prefixo)) { res.writeHead(404); res.end(); return; }
  req.url = '/' + req.url.slice(prefixo.length);
  app.emit('request', req, res);
}).listen(5174, '0.0.0.0');
