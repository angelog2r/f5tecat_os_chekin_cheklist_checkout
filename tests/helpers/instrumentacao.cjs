// Instrumentação de teste somente: getters e substituição de dependências.
// Nunca incluída na allowlist/build de produção. O browser usa ES nativo;
// jsdom recebe um bundle em memória do MESMO grafo (sem implementação paralela).
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "../..");
const dominio = fs
  .readdirSync(path.join(root, "modules/aplicacao"))
  .filter((f) => f.endsWith(".mjs"));
const arquivos = [
  "modules/ambiente.mjs",
  ...dominio.map((f) => "modules/aplicacao/" + f),
];
function mutaveis(source) {
  const ast = require("acorn").parse(source, {
    ecmaVersion: "latest",
    sourceType: "module",
  });
  return ast.body
    .filter((n) => n.type === "ExportNamedDeclaration")
    .flatMap((n) => {
      const d = n.declaration;
      if (d?.type === "FunctionDeclaration") return [d.id.name];
      if (d?.type === "VariableDeclaration")
        return d.declarations.map((v) => v.id.name);
      return [];
    });
}
function instrumentar(source) {
  source = source.replace(/^export const /gm, "export let ");
  const nomes = mutaveis(source);
  return (
    source +
    `\nexport function __substituirTeste(nome, valor) { switch(nome) {\n${nomes.map((n) => `case '${n}': ${n} = valor; return;`).join("\n")}\ndefault: throw new Error('Binding de teste desconhecido: '+nome); } }\n`
  );
}
function entrada({ navegador = false } = {}) {
  let source = `import { iniciarAplicacao } from './modules/aplicacao.mjs?v=27';\n`;
  source += `import { renderizarTermosCanonicos } from './modules/termos-canonicos.mjs?v=2';\n`;
  // Espelha o grafo real da entrada da página (app-entry também importa o mascote).
  source += `import { iniciarTeczinho } from './modules/teczinho.mjs?v=26';\n`;
  arquivos.forEach((f, i) => {
    const versão = [
      "modules/aplicacao/acesso-navegacao.mjs",
      "modules/aplicacao/eventos-formulario.mjs",
      "modules/aplicacao/atendimento.mjs",
      "modules/aplicacao/praticos-interface.mjs",
    ].includes(f)
      ? 27
      : 26;
    source += `import * as modulo${i} from './${f}?v=${versão}';\n`;
  });
  source += `import * as dados from './modules/atendimento-dados.mjs?v=26';\nimport * as utils from './utils.mjs?v=26';\n`;
  source += `const modulos = [${arquivos.map((_, i) => "modulo" + i).join(",")}];
for (const modulo of modulos) for (const nome of Object.keys(modulo)) {
  if (['__substituirTeste','estado'].includes(nome)) continue;
  Object.defineProperty(window, nome, { configurable: true, get: () => modulo[nome], set: valor => modulo.__substituirTeste(nome, valor) });
}
for (const nome of Object.keys(modulos.find(m => m.estado).estado)) {
  const estado = modulos.find(m => m.estado).estado;
  Object.defineProperty(window, nome, { configurable: true, get: () => estado[nome], set: valor => { estado[nome] = valor; } });
}
Object.defineProperty(window, '__f5guia', { configurable: true, get: () => modulo0.guiaAtual() });
window.__f5dados = dados; window.__f5utils = utils;
${navegador ? "await modulos.find(m => m.recuperarBackupNoInicio).recuperarBackupNoInicio(window);" : ""}
renderizarTermosCanonicos(window.document);
const app = iniciarAplicacao(window);
`;
  if (navegador)
    source += `await app.pronto;\ndocument.body.dataset.aplicacaoPronta = '1';\ndocument.body.classList.add('f5tec-pronto');\ndocument.getElementById('btnSobreF5Tec')?.addEventListener('click', () => window.F5TECBoot?.reapresentar());\nconst __dialogoTermos = document.getElementById('dialogoTermos');\ndocument.getElementById('btnLerTermosDialogo')?.addEventListener('click', () => { if (__dialogoTermos && !__dialogoTermos.open) { renderizarTermosCanonicos(document); __dialogoTermos.showModal(); __dialogoTermos.scrollTop = 0; const __caixaTermos = __dialogoTermos.querySelector('.terms-box'); if (__caixaTermos) { __caixaTermos.scrollTop = 0; __caixaTermos.focus({ preventScroll: true }); } } });\ndocument.getElementById('fecharDialogoTermos')?.addEventListener('click', () => __dialogoTermos?.close());\ndocument.getElementById('buildSistema')?.append(document.createTextNode(' · build local'));\nif (window.document.getElementById('formOS')) iniciarTeczinho(window.document, { momento: 'chegada' });\ntry { const { iniciarFluxoGuiado } = await import('./modules/fluxo-guiado.mjs?v=32'); app.iniciarGuia(iniciarFluxoGuiado); } catch { console.warn('Guia indisponível; formulário completo mantido.'); }\n`;
  return navegador ? marcarImports(source) : source;
}
function marcarImports(source) {
  return source.replace(
    /(\.mjs\?v=\d+(?:\.\d+)?)(['"])/g,
    "$1&instrumentado=1$2",
  );
}
let cache;
function bundle() {
  if (cache) return cache;
  const esbuild = require("esbuild");
  // buildSync não aceita plugins: fontes instrumentadas são preparadas em
  // diretório temporário fora do repo e removidas após gerar o bundle em memória.
  const os = require("node:os");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "f5tec-test-"));
  try {
    const publicos = require("../../scripts/public-files.cjs").filter((f) =>
      f.endsWith(".mjs"),
    );
    for (const file of publicos) {
      const dest = path.join(tmp, file);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      let s = fs.readFileSync(path.join(root, file), "utf8");
      if (arquivos.includes(file)) s = instrumentar(s);
      // import.meta.url é indisponível em IIFE; o browser nativo cobre URL real.
      s = s.replaceAll(
        "import.meta.url",
        `new URL('./${file}', new URL(document.documentElement.dataset.ambiente === 'laboratorio' ? '../' : './', document.baseURI)).href`,
      );
      fs.writeFileSync(dest, s);
    }
    fs.writeFileSync(path.join(tmp, "test-entry.mjs"), entrada());
    cache = esbuild.buildSync({
      entryPoints: [path.join(tmp, "test-entry.mjs")],
      bundle: true,
      write: false,
      format: "iife",
      platform: "browser",
      target: "es2022",
    }).outputFiles[0].text;
    return cache;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
module.exports = { arquivos, instrumentar, marcarImports, entrada, bundle };
