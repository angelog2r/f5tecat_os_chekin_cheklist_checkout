const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const cfg = require("../config.mjs").default;
const utils = require("../utils.mjs");
const pausa = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function abrir(t) {
  const a = app();
  t.after(() => a.dom.window.close());
  a.w.getHistorico = a.w.eval("getHistorico");
  a.w.setHistorico = a.w.eval("setHistorico");
  return a;
}
function dados(n = 65) {
  return Array.from({ length: n }, (_, i) => ({
    numero: `2026-${String(i + 1).padStart(4, "0")}`,
    status: i % 2 ? "Em Diagnóstico" : "Agendamento",
    criadoEm: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
    cliente: { nome: `João Cliente ${i}`, telefone: "(51) 99999-0000" },
    aparelho: { marca: "Samsung", modelo: "Galaxy", defeito: "Não liga" },
    registros: [
      {
        id: 1,
        categoria: "Serviço",
        descricao: "Teste",
        quantidade: 1,
        valor: 100,
      },
    ],
  }));
}

test("cache compara raw e não repete parse; cada leitura é uma cópia profunda mutável", (t) => {
  const { w } = abrir(t);
  const raw = JSON.stringify(dados(2));
  w.localStorage.setItem(cfg.storageKey, raw);
  const parse = w.JSON.parse;
  let parses = 0;
  w.JSON.parse = function (texto, ...args) {
    if (texto === raw) parses++;
    return parse.call(this, texto, ...args);
  };
  const a = w.getHistorico(),
    b = w.getHistorico();
  a[0].cliente.nome = "Alterado";
  a[0].registros[0].valor = 9;
  a.push({});
  assert.equal(parses, 1);
  assert.equal(b.length, 2);
  assert.equal(b[0].cliente.nome, "João Cliente 0");
  assert.equal(w.getHistorico()[0].registros[0].valor, 100);
  const privado = w.eval("lerCacheHistorico().parsed");
  assert.equal(Object.isFrozen(privado), true);
  assert.equal(Object.isFrozen(privado[0].cliente), true);
  assert.equal(Object.isFrozen(privado[0].registros[0]), true);
  assert.equal(Object.isFrozen(a), false);
  assert.equal(Object.isFrozen(a[0].cliente), false);
});

test("set atualiza snapshot independente do argumento; escrita externa e removeItem invalidam por raw", (t) => {
  const { w } = abrir(t),
    h = dados(2);
  w.setHistorico(h);
  h[0].cliente.nome = "Sem persistir";
  assert.equal(w.getHistorico()[0].cliente.nome, "João Cliente 0");
  const alterados = w.getHistorico();
  alterados[0].cliente.nome = "Outra aba";
  w.localStorage.setItem(cfg.storageKey, JSON.stringify(alterados));
  assert.equal(w.getHistorico()[0].cliente.nome, "Outra aba");
  w.localStorage.removeItem(cfg.storageKey);
  assert.equal(w.getHistorico().length, 0);
  w.setHistorico(dados(1));
  assert.equal(w.getHistorico().length, 1);
});

test("falha de gravação não troca cache; falha de leitura não expõe snapshot antigo e mantém alerta único adiado", async (t) => {
  const { w } = abrir(t);
  w.setHistorico(dados(1));
  const cache = w.eval("lerCacheHistorico()");
  const original = w.Storage.prototype.setItem;
  w.Storage.prototype.setItem = function (chave, valor) {
    if (chave === cfg.storageKey) throw Error("quota");
    return original.call(this, chave, valor);
  };
  assert.throws(
    () => w.setHistorico(dados(2)),
    /Não foi possível salvar o histórico/,
  );
  assert.equal(w.eval("lerCacheHistorico()"), cache);
  assert.equal(w.getHistorico().length, 1);
  w.Storage.prototype.setItem = original;
  let avisos = 0;
  w.mostrarOpcoesDialogo = async (texto) => {
    avisos++;
    assert.equal(
      texto,
      "O histórico está indisponível ou inválido. Os dados originais não foram alterados. Recupere um backup antes de continuar.",
    );
  };
  w.localStorage.setItem(cfg.storageKey, "{inválido");
  assert.equal(w.getHistorico().length, 0);
  assert.equal(w.getHistorico().length, 0);
  assert.equal(avisos, 0);
  await pausa(20);
  assert.equal(avisos, 1);
  assert.throws(() => w.setHistorico([]), /Histórico indisponível/);
  w.setHistorico(dados(1), true);
  assert.equal(w.eval("erroHistoricoAvisado"), false);
});

test("paginação acrescenta 30 sem recriar cards; busca e filtro reutilizam nós inalterados e índice", (t) => {
  const { w, doc } = abrir(t);
  w.setHistorico(dados());
  w.renderizarHistorico();
  const cont = doc.getElementById("listaHistorico"),
    mais = doc.getElementById("btnCarregarMaisHistorico"),
    primeiro = cont.firstElementChild;
  assert.equal(cont.children.length, 30);
  assert.equal(
    primeiro.querySelector(".os-card-numero").textContent,
    "OS 2026-0065",
  );
  primeiro.querySelector(".btn-detalhes").click();
  const indice = w.eval("visaoHistorico.ordenados");
  mais.click();
  assert.equal(cont.children.length, 60);
  assert.equal(cont.firstElementChild, primeiro);
  mais.click();
  assert.equal(cont.children.length, 65);
  assert.equal(mais.classList.contains("hidden"), true);
  doc.getElementById("buscaHistorico").value = "joao cliente";
  w.renderizarHistorico();
  assert.equal(cont.children.length, 30);
  assert.equal(cont.firstElementChild, primeiro);
  assert.equal(
    primeiro.querySelector(".btn-detalhes").getAttribute("aria-expanded"),
    "true",
  );
  assert.equal(w.eval("visaoHistorico.ordenados"), indice);
  doc.getElementById("filtroStatus").value = "Agendamento";
  doc.getElementById("filtroStatus").dispatchEvent(new w.Event("change"));
  assert.equal(cont.children.length, 30);
  assert.equal(cont.firstElementChild, primeiro);
  doc.getElementById("buscaHistorico").value = "Galaxy Nao liga";
  w.renderizarHistorico();
  assert.equal(
    cont.children.length,
    30,
    "busca pré-normalizada inclui campos contíguos",
  );
});

test("mudança de uma OS recria só seu card; exclusão remove cache de card e mensagens vazias permanecem exatas", (t) => {
  const { w, doc } = abrir(t);
  w.setHistorico(dados(3));
  w.renderizarHistorico();
  const nos = [...doc.querySelectorAll(".os-card")];
  const h = w.getHistorico();
  h[1].cliente.nome = "Editado";
  w.setHistorico(h);
  w.renderizarHistorico();
  const novos = [...doc.querySelectorAll(".os-card")];
  assert.equal(nos[0], novos[0]);
  assert.notEqual(nos[1], novos[1]);
  assert.equal(nos[2], novos[2]);
  assert.match(novos[1].textContent, /Editado/);
  w.setHistorico([]);
  w.renderizarHistorico();
  assert.equal(w.eval("visaoHistorico.cards.size"), 0);
  assert.equal(
    doc.getElementById("listaHistorico").textContent,
    "Nenhuma OS neste filtro.",
  );
  doc.getElementById("buscaHistorico").value = "inexistente";
  w.renderizarHistorico();
  assert.equal(
    doc.getElementById("listaHistorico").textContent,
    "Nenhuma OS encontrada.",
  );
});

test("rajada storage rende uma vez; valores iguais/sem sessão não renderizam; clear atualiza lista", async (t) => {
  const { w, doc } = abrir(t);
  w.eval("sessao.definirModo('historico')");
  const render = w.renderizarHistorico;
  let renders = 0;
  w.renderizarHistorico = () => {
    renders++;
    render();
  };
  const antigo = JSON.stringify(dados(1)),
    novo = JSON.stringify(dados(2));
  w.localStorage.setItem(cfg.storageKey, novo);
  for (let i = 0; i < 5; i++)
    w.dispatchEvent(
      new w.StorageEvent("storage", {
        key: cfg.storageKey,
        oldValue: antigo,
        newValue: novo,
      }),
    );
  assert.equal(renders, 0);
  await pausa(170);
  assert.equal(renders, 1);
  assert.equal(doc.querySelectorAll(".os-card").length, 2);
  w.dispatchEvent(
    new w.StorageEvent("storage", {
      key: cfg.storageKey,
      oldValue: novo,
      newValue: novo,
    }),
  );
  await pausa(170);
  assert.equal(renders, 1);
  w.localStorage.clear();
  w.dispatchEvent(new w.StorageEvent("storage", { key: null }));
  await pausa(170);
  assert.equal(renders, 2);
  assert.equal(
    doc.getElementById("listaHistorico").textContent,
    "Nenhuma OS neste filtro.",
  );
});

test("storage usa apenas parse e assinatura da OS da sessão; alteração de outra OS não cria conflito", (t) => {
  const { w } = abrir(t);
  w.setHistorico(dados(2));
  w.carregarOSNoFormulario("2026-0001");
  const antes = w.localStorage.getItem(cfg.storageKey),
    outra = w.getHistorico();
  outra[1].cliente.nome = "Outra OS";
  const depois = JSON.stringify(outra);
  w.localStorage.setItem(cfg.storageKey, depois);
  w.dispatchEvent(
    new w.StorageEvent("storage", {
      key: cfg.storageKey,
      oldValue: antes,
      newValue: depois,
    }),
  );
  assert.equal(w.eval("conflitoHistorico"), false);
  // Dado alheio malformado não passa por validarHistorico no listener: só sua OS é assinada.
  const alterada = JSON.parse(depois);
  alterada[1].status = 42;
  w.dispatchEvent(
    new w.StorageEvent("storage", {
      key: cfg.storageKey,
      oldValue: depois,
      newValue: JSON.stringify(alterada),
    }),
  );
  assert.equal(w.eval("conflitoHistorico"), false);
  alterada[0].cliente.nome = "Editado na sessão";
  const nova = JSON.stringify(alterada);
  w.localStorage.setItem(cfg.storageKey, nova);
  w.dispatchEvent(
    new w.StorageEvent("storage", {
      key: cfg.storageKey,
      oldValue: depois,
      newValue: nova,
    }),
  );
  assert.equal(w.eval("conflitoHistorico"), true);
  assert.throws(
    () => w.setHistorico(dados(2)),
    /Esta OS foi alterada em outra aba/,
  );
});

test("storage inválido e clear com sessão preservam bloqueio imediato de conflito", (t) => {
  for (const evento of [
    { key: cfg.storageKey, oldValue: "[]", newValue: "{}" },
    { key: null },
  ]) {
    const { w } = abrir(t);
    w.setHistorico(dados(1));
    w.carregarOSNoFormulario("2026-0001");
    w.dispatchEvent(new w.StorageEvent("storage", evento));
    assert.equal(w.eval("conflitoHistorico"), true);
  }
});

test("atalho de normalizarTexto é equivalente ao original em ASCII, Unicode, acentos, espaços e coerções", () => {
  const original = (texto) =>
    String(texto == null ? "" : texto)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  const casos = [
    null,
    undefined,
    0,
    false,
    "",
    "ASCII simples",
    "  Dois   espaços \t\n",
    "João ÁÇ Ê",
    "\u212b\u212a",
    "Cafe\u0301",
    "\u00a0x\u2003y\ufeff",
    "🤖 漢字",
    "a-b_c@1",
    "\0\u0001",
  ];
  for (let i = 0; i < 512; i++)
    casos.push(
      String.fromCharCode(i) + "  texto\t" + String.fromCharCode(1024 + i),
    );
  for (const valor of casos)
    assert.equal(utils.normalizarTexto(valor), original(valor));
});

test("lazy-loader compartilha promessa, usa subdiretório e permite nova tentativa após erro", async (t) => {
  const { w, doc } = abrir(t);
  const p1 = w.carregarJSPDF(),
    p2 = w.carregarJSPDF();
  assert.equal(p1, p2);
  let scripts = doc.querySelectorAll('script[src*="jspdf"]');
  assert.equal(scripts.length, 1);
  assert.equal(new URL(scripts[0].src).origin, "https://app.example");
  scripts[0].dispatchEvent(new w.Event("error"));
  assert.equal(await p1, false);
  const p3 = w.carregarJSPDF();
  assert.notEqual(p1, p3);
  scripts = doc.querySelectorAll('script[src*="jspdf"]');
  assert.equal(scripts.length, 1);
  w.jspdf = { jsPDF: function () {} };
  scripts[0].dispatchEvent(new w.Event("load"));
  assert.equal(await p3, true);
  assert.equal(await w.carregarJSPDF(), true);
  assert.equal(doc.querySelectorAll('script[src*="jspdf"]').length, 1);
});

test("falha no lazy-load mantém exatamente PDF não carregado. como fallback", async (t) => {
  const { w, doc } = abrir(t);
  let aviso;
  w.mostrarOpcoesDialogo = async (texto) => {
    aviso = texto;
  };
  const gerar = w.gerarPDFA4("2026-0001", {
    numero: "2026-0001",
    fotos: { checkin: [], checkout: [] },
  });
  await pausa(0);
  doc.querySelector('script[src*="jspdf"]').dispatchEvent(new w.Event("error"));
  await gerar;
  assert.equal(aviso, "PDF não carregado.");
});
