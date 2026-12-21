// Servidor exclusivo dos testes. ?sem-instrumentacao=1 exercita HTML/grafo de
// produção intactos; o restante instala acesso controlado aos bindings do teste.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const app = require("../../scripts/serve.cjs");
const { readPublicFile } = require("../../scripts/public-content.cjs");
const {
  arquivos,
  instrumentar,
  marcarImports,
  entrada,
} = require("../helpers/instrumentacao.cjs");
http
  .createServer((req, res) => {
    const prefixo = "/f5tec-pages/";
    if (!req.url.startsWith(prefixo)) {
      res.writeHead(404);
      res.end();
      return;
    }
    req.url = "/" + req.url.slice(prefixo.length);
    const url = new URL(req.url, "http://teste.invalid");
    let file = url.pathname.slice(1);
    if (!file || file.endsWith("/")) file += "index.html";
    // Folha exclusiva do harness: mesma origem, compatível com a CSP real.
    if (file === "test-teczinho.css") {
      res.writeHead(200, { "content-type": "text/css; charset=utf-8" });
      res.end(
        fs.readFileSync(
          path.join(__dirname, "fixtures/teczinho-sem-ponteiro.css"),
        ),
      );
      return;
    }
    // Módulo experimental disponível somente no servidor de testes, nunca no build.
    if (file === "test-repositorio-transacional.mjs") {
      res.writeHead(200, { "content-type": "text/javascript; charset=utf-8" });
      res.end(
        fs.readFileSync(
          path.join(
            __dirname,
            "../../modules/repositorio-transacional-experimental.mjs",
          ),
        ),
      );
      return;
    }
    if (
      file === "test-repositorio-revisao.mjs" ||
      file === "repositorio-transacional-experimental.mjs"
    ) {
      const origem =
        file === "test-repositorio-revisao.mjs"
          ? "repositorio-revisao-experimental.mjs"
          : "repositorio-transacional-experimental.mjs";
      res.writeHead(200, { "content-type": "text/javascript; charset=utf-8" });
      res.end(fs.readFileSync(path.join(__dirname, "../../modules", origem)));
      return;
    }
    if (file === "test-entry.mjs") {
      res.writeHead(200, { "content-type": "text/javascript" });
      res.end(entrada({ navegador: true }));
      return;
    }
    if (
      url.searchParams.has("instrumentado") &&
      file.endsWith(".mjs") &&
      require("../../scripts/public-files.cjs").includes(file)
    ) {
      res.writeHead(200, { "content-type": "text/javascript" });
      let source = fs.readFileSync(path.join(__dirname, "../..", file), "utf8");
      if (arquivos.includes(file)) source = instrumentar(source);
      res.end(marcarImports(source));
      return;
    }
    if (
      ["index.html", "dark-tech/index.html"].includes(file) &&
      !url.searchParams.has("sem-instrumentacao")
    ) {
      const html = readPublicFile(file, { compatibilidade: true })
        .toString()
        .replace(/app-entry\.mjs\?v=\d+(?:\.\d+)?/, "test-entry.mjs");
      res.writeHead(200, { "content-type": "text/html" });
      res.end(html);
      return;
    }
    // Regressões legadas mantêm o namespace antigo em fixture explícita.
    // O servidor público/build usam somente o redirecionamento ao principal.
    if (
      ["dark-tech/index.html", "dark-tech/politica-privacidade.html"].includes(
        file,
      )
    ) {
      res.writeHead(200, { "content-type": "text/html" });
      res.end(readPublicFile(file, { compatibilidade: true }));
      return;
    }
    app.emit("request", req, res);
  })
  .listen(5174, "0.0.0.0");
