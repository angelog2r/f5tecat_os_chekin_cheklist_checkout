const test = require("node:test");
const assert = require("node:assert/strict");
const { criarSessao } = require("../modules/sessao.mjs");
const { iniciarFluxoGuiado } = require("../modules/fluxo-guiado.mjs");
const { app } = require("./helpers/app.cjs");

test("sessão ES é efêmera, isolada por instância e fornece snapshots imutáveis", () => {
  const a = criarSessao(),
    b = criarSessao(),
    inicial = a.obterEstado();
  assert.deepEqual(inicial, {
    modoAtual: "cliente",
    abasProtegidasDesbloqueadas: false,
    modoProtegidoPendente: null,
    enviando: false,
  });
  assert.ok(Object.isFrozen(a));
  assert.ok(Object.isFrozen(inicial));
  assert.equal(a.definirModo("checkout"), true);
  assert.equal(a.obterEstado().modoAtual, "checkout");
  assert.equal(inicial.modoAtual, "cliente");
  assert.deepEqual(b.obterEstado(), inicial);
  assert.equal(
    a.obterEstado().abasProtegidasDesbloqueadas,
    false,
    "modo não concede permissão",
  );
  assert.equal(a.definirModo("inexistente"), false);
  assert.equal(a.obterEstado().modoAtual, "checkout");
});

test("ações de acesso e destino pendente não são persistência nem autenticação", () => {
  const s = criarSessao();
  s.solicitarModoProtegido("historico");
  assert.equal(s.obterEstado().modoAtual, "cliente");
  assert.equal(s.obterEstado().abasProtegidasDesbloqueadas, false);
  assert.equal(s.consumirModoProtegido(), "historico");
  assert.equal(s.consumirModoProtegido(), null);
  s.solicitarModoProtegido("tecnico");
  s.cancelarModoProtegido();
  assert.equal(s.obterEstado().modoProtegidoPendente, null);
  s.definirAcessoDesbloqueado(true);
  assert.equal(s.obterEstado().abasProtegidasDesbloqueadas, true);
  s.definirAcessoDesbloqueado(false);
  assert.equal(s.obterEstado().abasProtegidasDesbloqueadas, false);
  assert.equal(criarSessao().obterEstado().abasProtegidasDesbloqueadas, false);
});

test("trava síncrona de envio não admite uma segunda ação antes da liberação", () => {
  const s = criarSessao();
  assert.equal(s.iniciarEnvio(), true);
  assert.equal(s.iniciarEnvio(), false);
  assert.equal(s.obterEstado().enviando, true);
  s.finalizarEnvio();
  assert.equal(s.obterEstado().enviando, false);
  assert.equal(s.iniciarEnvio(), true);
});

test("guia ES recebe só leitura do estado e adaptadores, sem bindings lexicais do núcleo", (t) => {
  const a = app();
  t.after(() => a.dom.window.close());
  const s = criarSessao();
  const guia = iniciarFluxoGuiado({
    root: a.w,
    obterEstado: s.obterEstado,
    obterFotoSalva: () => null,
    validarCPF: () => true,
  });
  assert.equal(
    a.w.__f5guia,
    undefined,
    "apresentação retorna API sem instalar globais",
  );
  assert.equal(typeof guia.atualizar, "function");
  assert.equal(a.w.eval("typeof modoAtual"), "undefined");
  assert.equal(a.w.eval("typeof enviando"), "undefined");
  assert.ok(a.doc.getElementById("flowHeader"));
  s.definirModo("os");
  guia.atualizar();
  assert.equal(a.doc.getElementById("flowHeader").hidden, true);
  s.definirModo("cliente");
  guia.atualizar();
  assert.equal(a.doc.getElementById("flowHeader").hidden, false);
  s.iniciarEnvio();
  guia.atualizar();
  assert.equal(a.doc.getElementById("flowNext").disabled, true);
  s.finalizarEnvio();
  guia.atualizar();
  assert.equal(a.doc.getElementById("flowNext").disabled, false);
  assert.equal(
    a.w.sessao.obterEstado().modoAtual,
    "cliente",
    "guia não altera sessão do núcleo",
  );
});

test("composição cria sessão nova por janela e rascunho não inclui permissões, pendência ou trava", (t) => {
  const a = app(),
    b = app();
  t.after(() => {
    a.dom.window.close();
    b.dom.window.close();
  });
  const s = a.w.sessao;
  s.definirAcessoDesbloqueado(true);
  s.solicitarModoProtegido("historico");
  s.iniciarEnvio();
  assert.equal(b.w.sessao.obterEstado().enviando, false);
  assert.equal(b.w.sessao.obterEstado().abasProtegidasDesbloqueadas, false);
  a.w.salvarRascunho();
  const raw = a.w.localStorage.getItem(a.w.CFG.rascunhoKey);
  assert.equal(JSON.parse(raw).modoAtual, "cliente");
  assert.doesNotMatch(
    raw,
    /abasProtegidasDesbloqueadas|modoProtegidoPendente|enviando|obterEstado/,
  );
  const c = app({ storage: { [a.w.CFG.rascunhoKey]: raw } });
  t.after(() => c.dom.window.close());
  assert.equal(c.w.sessao.obterEstado().abasProtegidasDesbloqueadas, false);
  assert.equal(c.w.sessao.obterEstado().enviando, false);
});
