const test = require("node:test");
const assert = require("node:assert/strict");
const { criarCoordenadorRascunho } = require("../modules/rascunho-posse.mjs");
function preparar(obterLocks = () => undefined) {
  let geradas = 0;
  const coordenador = criarCoordenadorRascunho({
    prefixo: "rascunho:aba:",
    novaChave: () => `nova-${++geradas}`,
    obterLocks,
  });
  return { coordenador, geradas: () => geradas };
}
function repositorio(raw = '{"posseRascunho":true}') {
  return {
    lerIdentidade: () => "herdada",
    lerGeracao: () => "geracao-1",
    lerRaw: (chave) => {
      assert.equal(chave, "rascunho:aba:herdada");
      return raw;
    },
  };
}
const tick = () => new Promise((resolve) => setImmediate(resolve));

test("estado é por documento, snapshots são imutáveis e construção não consulta Locks/storage", () => {
  const a = preparar(() => {
      throw Error("não consultar ao construir");
    }),
    b = preparar();
  const inicial = a.coordenador.obterEstado();
  assert.equal(a.geradas(), 1);
  assert.ok(Object.isFrozen(a.coordenador));
  assert.ok(Object.isFrozen(inicial));
  a.coordenador.definirGeracao("nova");
  assert.equal(inicial.geracaoRascunho, null);
  assert.equal(b.coordenador.obterEstado().geracaoRascunho, null);
});

test("sem Web Locks retorna sincronamente e não alega posse exclusiva", () => {
  const { coordenador } = preparar();
  assert.equal(coordenador.adquirir("candidata"), undefined);
  assert.equal(coordenador.obterEstado().abaRascunho, "candidata");
  assert.equal(coordenador.obterEstado().posseRascunho, false);
});

test("lock usa prefixo legado/ifAvailable e mantém callback pendente após adquirir", async () => {
  let retencao;
  const { coordenador } = preparar(() => ({
    request(chave, opcoes, cb) {
      assert.equal(chave, "rascunho:aba:posse:herdada");
      assert.deepEqual(opcoes, { ifAvailable: true });
      retencao = cb({ name: chave });
      return retencao;
    },
  }));
  await coordenador.adquirir("herdada");
  assert.equal(coordenador.obterEstado().posseRascunho, true);
  let liberada = false;
  retencao.then(() => {
    liberada = true;
  });
  await tick();
  assert.equal(liberada, false);
});

test("identidade ocupada tenta novas chaves no máximo três vezes antes de cópia independente", async () => {
  const tentativas = [];
  const { coordenador, geradas } = preparar(() => ({
    request(chave, opcoes, cb) {
      tentativas.push(chave);
      return Promise.resolve(cb(null));
    },
  }));
  await coordenador.adquirir("ocupada");
  assert.deepEqual(tentativas, [
    "rascunho:aba:posse:ocupada",
    "rascunho:aba:posse:nova-2",
    "rascunho:aba:posse:nova-3",
  ]);
  assert.equal(geradas(), 4);
  assert.equal(coordenador.obterEstado().abaRascunho, "nova-4");
  assert.equal(coordenador.obterEstado().posseRascunho, false);
});

test("falha síncrona ou rejeição do executor cria identidade independente sem alegar posse", async () => {
  for (const request of [
    () => {
      throw Error("negado");
    },
    () => Promise.reject(Error("negado")),
  ]) {
    const { coordenador } = preparar(() => ({ request }));
    await coordenador.adquirir("antiga");
    assert.equal(coordenador.obterEstado().abaRascunho, "nova-2");
    assert.equal(coordenador.obterEstado().posseRascunho, false);
  }
});

test("preparação retoma apenas identidade com marca legada; link novo não reutiliza identidade", async () => {
  for (const novoLink of [false, true]) {
    const pedidos = [];
    const { coordenador } = preparar(() => ({
      request(chave, op, cb) {
        pedidos.push(chave);
        return cb({});
      },
    }));
    await coordenador.preparar({
      repositorio: repositorio(),
      parse: JSON.parse,
      temNovoLink: () => novoLink,
    });
    assert.deepEqual(pedidos, [
      `rascunho:aba:posse:${novoLink ? "nova-1" : "herdada"}`,
    ]);
    assert.equal(
      coordenador.obterEstado().origemRascunho,
      "rascunho:aba:herdada",
    );
    assert.equal(coordenador.obterEstado().geracaoRascunho, "geracao-1");
  }
});

test("cópia inválida, identidade malformada e storage negado não reutilizam identidade", () => {
  for (const repo of [
    repositorio("{inválido"),
    repositorio('{"posseRascunho":false}'),
    { ...repositorio(), lerIdentidade: () => "../invalida" },
    {
      lerIdentidade() {
        throw Error("negado");
      },
    },
  ]) {
    const { coordenador } = preparar();
    coordenador.preparar({
      repositorio: repo,
      parse: JSON.parse,
      temNovoLink: () => false,
    });
    assert.equal(coordenador.obterEstado().abaRascunho, "nova-1");
    assert.equal(coordenador.obterEstado().posseRascunho, false);
  }
});

test("restauração de posse após recuperação inválida conserva origem/geração atuais", async () => {
  const { coordenador } = preparar(() => ({
    request: (chave, op, cb) => cb({}),
  }));
  await coordenador.adquirir("primeira");
  const anterior = coordenador.obterEstado();
  await coordenador.adquirir("segunda");
  coordenador.definirGeracao("nova-geracao");
  coordenador.restaurarPosse(anterior);
  assert.equal(coordenador.obterEstado().abaRascunho, "primeira");
  assert.equal(coordenador.obterEstado().posseRascunho, true);
  assert.equal(coordenador.obterEstado().geracaoRascunho, "nova-geracao");
});
