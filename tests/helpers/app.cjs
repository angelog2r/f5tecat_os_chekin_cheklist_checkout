const fs = require("node:fs");
const path = require("node:path");
const { JSDOM, VirtualConsole } = require("jsdom");
const root = path.join(__dirname, "../..");
function app({
  page = "index.html",
  url = "https://app.example/",
  storage = {},
  boot = false,
  initialize = true,
  reducedMotion = false,
  configure,
} = {}) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(e.message));
  vc.on("error", (...args) => errors.push(args.map(String).join(" ")));
  const dom = new JSDOM(fs.readFileSync(path.join(root, page), "utf8"), {
    url,
    runScripts: "outside-only",
    pretendToBeVisual: true,
    virtualConsole: vc,
  });
  const w = dom.window;
  w.TextEncoder = TextEncoder;
  w.TextDecoder = TextDecoder;
  w.CSS.escape ||= (text) =>
    String(text).replace(/[^a-zA-Z0-9_-]/g, (c) => `\\${c}`);
  w.scrollTo = () => {};
  w.HTMLElement.prototype.scrollIntoView = () => {};
  // jsdom não implementa o ciclo nativo de diálogos nem layout.
  w.HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  w.HTMLDialogElement.prototype.close = function (value = "") {
    this.returnValue = value;
    this.open = false;
    this.dispatchEvent(new w.Event("close"));
  };
  const css = w.document.createElement("style");
  css.textContent = fs.readFileSync(path.join(root, "style.css"), "utf8");
  w.document.head.appendChild(css);
  const componentesCSS = w.document.createElement("style");
  componentesCSS.textContent = fs.readFileSync(
    path.join(root, "componentes.css"),
    "utf8",
  );
  w.document.head.appendChild(componentesCSS);
  if (boot) {
    w.matchMedia = () => ({
      matches: reducedMotion,
      addEventListener() {},
      removeEventListener() {},
    });
    const bootCSS = w.document.createElement("style");
    bootCSS.textContent = fs.readFileSync(path.join(root, "boot.css"), "utf8");
    w.document.head.appendChild(bootCSS);
  }
  if (configure) configure(w);
  const run = (file) =>
    require("node:vm").runInContext(
      fs.readFileSync(path.join(root, file), "utf8"),
      dom.getInternalVMContext(),
      { filename: file },
    );
  if (boot && page === "index.html") run("boot.js");
  for (const [key, value] of Object.entries(storage))
    w.localStorage.setItem(key, value);
  if (initialize && page === "index.html") {
    run("vendor/lz-string.min.js");
    if (url.includes("/dark-tech/"))
      w.document.documentElement.dataset.ambiente = "laboratorio";
    require("node:vm").runInContext(
      require("./instrumentacao.cjs").bundle(),
      dom.getInternalVMContext(),
      { filename: "aplicacao-testes.js" },
    );
    // A aplicação iniciada libera o conteúdo (CSS crítica esconderia o corpo
    // até esta classe), igual ao app-entry.mjs na execução real.
    w.document.body.classList.add("f5tec-pronto");
  }
  return { dom, w, doc: w.document, errors };
}
module.exports = { app };
