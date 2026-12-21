const test = require("node:test");
const assert = require("node:assert/strict");
const {
  precoCatalogoCentavos,
  validarCatalogo,
  copiarItemCatalogo,
  criarRepositorioCatalogo,
} = require("../modules/catalogo.mjs");
const { app } = require("./helpers/app.cjs");
const cfg = require("../config.mjs").default;
const chave = cfg.storageKey + "_catalogo_v1";
const item = (extra = {}) => ({
  id: "teste-1",
  categoria: "Serviço",
  descricao: "Limpeza sintética",
  precoCentavos: 10010,
  foto: "",
  ativo: true,
  ...extra,
});
function abrir(t, storage = {}) {
  const a = app({ storage });
  t.after(() => a.dom.window.close());
  a.w.alternarModo("catalogo", true);
  return a.w || a.dom.window;
}
function preencher(w, descricao = "Limpeza sintética", preco = "100,10") {
  w.document.getElementById("catalogoDescricao").value = descricao;
  w.document.getElementById("catalogoPreco").value = preco;
}
function click(w, id) {
  w.document.getElementById(id).click();
}
function botao(w, texto) {
  return [...w.document.querySelectorAll("#catalogoLista button")].find(
    (b) => b.textContent === texto,
  );
}

test("catálogo aceita centavos exatos e zero, rejeita ambiguidades e números não finitos", () => {
  for (const [texto, valor] of [
    ["0", 0],
    ["10,01", 1001],
    ["10.1", 1010],
    ["99999999,99", 9999999999],
  ])
    assert.equal(precoCatalogoCentavos(texto), valor);
  for (const texto of [
    "",
    "1.000,00",
    "-1",
    "1e3",
    "NaN",
    "0,001",
    "100000000",
    10,
    null,
  ])
    assert.throws(() => precoCatalogoCentavos(texto));
});
test("catálogo valida IDs, limites, foto HTTPS sem credenciais e não altera a entrada", () => {
  const entrada = [item({ descricao: "  Limpeza  " })];
  assert.equal(validarCatalogo(entrada)[0].descricao, "Limpeza");
  assert.equal(entrada[0].descricao, "  Limpeza  ");
  for (const alteracao of [
    { id: "__ x" },
    { precoCentavos: 0.1 },
    { precoCentavos: -1 },
    { ativo: "sim" },
    { foto: "javascript:alert(1)" },
    { foto: "https://user:senha@example.com/foto" },
    { foto: "http://example.com/foto" },
    { descricao: "x".repeat(201) },
    { categoria: "Estoque" },
  ])
    assert.throws(() => validarCatalogo([item(alteracao)]));
  assert.throws(() => validarCatalogo([item(), item()]));
  assert.throws(() =>
    validarCatalogo(
      Array.from({ length: 501 }, (_, i) => item({ id: `i${i}` })),
    ),
  );
  assert.equal(
    validarCatalogo([item({ foto: "https://example.com/foto.jpg" })]).length,
    1,
  );
});
test("copiar item cria snapshot independente e não usa inativo", () => {
  const origem = item();
  const copia = copiarItemCatalogo(origem);
  origem.descricao = "Alterado";
  origem.precoCentavos = 0;
  assert.equal(copia.descricao, "Limpeza sintética");
  assert.equal(copia.valor, 100.1);
  assert.equal(copia.quantidade, 1);
  assert.throws(() => copiarItemCatalogo(item({ ativo: false })), /inativo/);
});
test("repositório não grava ao ler; conflito e erro de quota preservam original", () => {
  let raw = null,
    gravacoes = 0;
  const storage = {
    getItem: () => raw,
    setItem: (_, valor) => {
      raw = valor;
      gravacoes++;
    },
  };
  const repo = criarRepositorioCatalogo({ storage, chave });
  const vazio = repo.ler();
  assert.equal(gravacoes, 0);
  const primeiro = repo.salvar([item()], vazio.original);
  assert.equal(gravacoes, 1);
  assert.throws(() => repo.salvar([], null), /outra aba/);
  assert.equal(raw, primeiro.original);
  storage.setItem = () => {
    throw new Error("quota");
  };
  assert.throws(() => repo.salvar([], primeiro.original), /quota/);
  assert.equal(raw, primeiro.original);
  raw = "{corrompido";
  assert.throws(() => repo.ler());
  assert.equal(raw, "{corrompido");
});
test("interface cadastra, copia sem gravar OS, registra snapshot e inativa sem alterar item já inserido", (t) => {
  const w = abrir(t);
  const original = w.localStorage.getItem(cfg.storageKey);
  preencher(w);
  click(w, "catalogoSalvar");
  assert.equal(JSON.parse(w.localStorage.getItem(chave)).itens.length, 1);
  const aprovacao = w.financeiroAprovado;
  botao(w, "Usar no orçamento").click();
  assert.equal(w.document.getElementById("valorRegistro").value, "100,10");
  assert.equal(w.localStorage.getItem(cfg.storageKey), original);
  assert.equal(w.financeiroAprovado, aprovacao);
  click(w, "btnAdicionarRegistro");
  const inserido = w.registrosOS.find(
    (r) => r.descricao === "Limpeza sintética",
  );
  assert.equal(inserido.valor, 100.1);
  botao(w, "Editar").click();
  preencher(w, "Alteração futura", "0");
  click(w, "catalogoSalvar");
  assert.equal(inserido.descricao, "Limpeza sintética");
  assert.equal(inserido.valor, 100.1);
  botao(w, "Inativar").click();
  assert.equal(botao(w, "Usar no orçamento"), undefined);
  w.document.getElementById("catalogoSituacao").value = "inativos";
  w.document
    .getElementById("catalogoSituacao")
    .dispatchEvent(new w.Event("change"));
  assert.ok(botao(w, "Reativar"));
  assert.equal(inserido.valor, 100.1);
});
test("catálogo inválido não quebra o app nem é sobrescrito", (t) => {
  const w = abrir(t, { [chave]: "{invalido" });
  assert.equal(w.document.getElementById("catalogoSalvar").disabled, true);
  assert.match(
    w.document.getElementById("catalogoAviso").textContent,
    /Nenhum original/,
  );
  assert.equal(w.localStorage.getItem(chave), "{invalido");
});
test("busca literal evita HTML e controles não entram no rascunho", (t) => {
  const w = abrir(t);
  preencher(w, '<img src=x onerror="alert(1)">', "0");
  click(w, "catalogoSalvar");
  assert.equal(w.document.querySelectorAll("#catalogoLista img").length, 0);
  const {
    coletarCamposRascunho,
  } = require("../modules/rascunho-formulario.mjs");
  const campos = JSON.stringify(
    coletarCamposRascunho(w.document.getElementById("formOS")),
  );
  assert.equal(campos.includes("catalogo"), false);
  w.document.getElementById("catalogoBusca").value = "inexistente";
  w.document
    .getElementById("catalogoBusca")
    .dispatchEvent(new w.Event("input"));
  assert.equal(w.document.querySelectorAll("#catalogoLista li").length, 0);
});
test("edição em outra aba é recusada sem perder o formulário nem o original externo", (t) => {
  const raw = JSON.stringify({ formato: 1, itens: [item()] });
  const w = abrir(t, { [chave]: raw });
  botao(w, "Editar").click();
  preencher(w, "Edição local", "20");
  const externo = JSON.stringify({
    formato: 1,
    itens: [item({ descricao: "Outra aba" })],
  });
  w.localStorage.setItem(chave, externo);
  click(w, "catalogoSalvar");
  assert.equal(w.localStorage.getItem(chave), externo);
  assert.equal(
    w.document.getElementById("catalogoDescricao").value,
    "Edição local",
  );
  assert.match(
    w.document.getElementById("catalogoAviso").textContent,
    /outra aba/,
  );
});
