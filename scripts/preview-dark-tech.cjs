"use strict";
// Prévia abre a cópia; /index.html continua permitindo comparar a versão principal.
const http = require("node:http");
const app = require("./serve.cjs");
http
  .createServer((req, res) => {
    const url = new URL(req.url, "http://preview.invalid");
    if (url.pathname === "/") {
      res.writeHead(302, { Location: "/index.html" + url.search });
      return res.end();
    }
    app.emit("request", req, res);
  })
  .listen(Number(process.env.PORT || 5181), "0.0.0.0", () =>
    console.log("Sistema único disponível no endereço principal"),
  );
