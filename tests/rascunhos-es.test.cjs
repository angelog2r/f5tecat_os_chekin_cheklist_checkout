const test = require("node:test");
const assert = require("node:assert/strict");
const { criarRepositorioRascunhos } = require("../modules/rascunhos.mjs");
function storage(map = new Map()) {
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
    key: (i) => [...map.keys()][i] ?? null,
    get length() {
      return map.size;
    },
  };
}
function preparar(chave = "rascunho", local = storage()) {
  const sessao = storage();
  const repo = criarRepositorioRascunhos({
    armazenamento: local,
    sessao,
    chave,
    parse: JSON.parse,
    stringify: JSON.stringify,
    sanitizar: (v) => JSON.parse(JSON.stringify(v)),
  });
  return { repo, local, sessao };
}
const dados = (aba) => ({
  abaRascunho: aba,
  fields: { cliente: "Sintético" },
  radios: {},
  checks: {},
});

test("factory é inerte e chaves/cópias por aba preservam isolamento e espelho legado", () => {
  const indisponivel = new Proxy(
    {},
    {
      get() {
        throw Error("não acessar ao construir");
      },
    },
  );
  assert.doesNotThrow(() =>
    criarRepositorioRascunhos({
      armazenamento: indisponivel,
      sessao: indisponivel,
      chave: "r",
    }),
  );
  const { repo, local, sessao } = preparar();
  assert.ok(Object.isFrozen(repo));
  assert.ok(Object.isFrozen(repo.chaves));
  repo.gravar(dados("A"), "A", null);
  repo.gravar(dados("B"), "B", null);
  assert.equal(JSON.parse(local.getItem("rascunho:aba:A")).abaRascunho, "A");
  assert.equal(JSON.parse(local.getItem("rascunho:aba:B")).abaRascunho, "B");
  assert.equal(JSON.parse(local.getItem("rascunho")).abaRascunho, "B");
  assert.equal(sessao.getItem("rascunho:sessao"), "B");
});

test("cópia da aba é obrigatória; falha no espelho ou sessionStorage não invalida salvamento durável", () => {
  const { repo, local, sessao } = preparar();
  const set = local.setItem;
  sessao.setItem = () => {
    throw Error("sessão negada");
  };
  local.setItem = (k, v) => {
    if (k === "rascunho") throw Error("espelho sem espaço");
    return set(k, v);
  };
  assert.doesNotThrow(() => repo.gravar(dados("A"), "A", null));
  assert.ok(local.getItem("rascunho:aba:A"));
  assert.equal(local.getItem("rascunho"), null);
  local.setItem = () => {
    throw Error("quota da cópia durável");
  };
  assert.throws(() => repo.gravar(dados("B"), "B", null), /quota/);
  assert.equal(local.getItem("rascunho:aba:B"), null);
});

test("geração alterada impede regravação tardia sem tocar cópia, sessão ou espelho", () => {
  const { repo, local, sessao } = preparar();
  local.setItem("rascunho:geracao", "nova");
  assert.throws(
    () => repo.gravar(dados("A"), "A", null),
    (e) => e.codigo === "RASCUNHO_GERACAO_ALTERADA",
  );
  assert.equal(local.length, 1);
  assert.equal(sessao.length, 0);
  assert.equal(repo.lerGeracao(), "nova");
  repo.gravar(dados("A"), "A", "nova");
  assert.ok(local.getItem("rascunho:aba:A"));
});

test("restauração prefere origem/cópia e só usa espelho quando ausente, nunca quando inválida", () => {
  const { repo, local } = preparar();
  local.setItem("rascunho", "legado");
  assert.equal(repo.lerParaRestaurar(null, "A"), "legado");
  local.setItem("rascunho:aba:A", "{inválido");
  assert.equal(repo.lerParaRestaurar(null, "A"), "{inválido");
  local.setItem("rascunho:aba:B", "outra");
  assert.equal(repo.lerParaRestaurar("rascunho:aba:B", "A"), "outra");
});

test("remover cópia preserva espelho de outra aba e espelho inválido", () => {
  for (const raw of ["{inválido", JSON.stringify(dados("B"))]) {
    const { repo, local } = preparar();
    repo.gravar(dados("A"), "A", null);
    local.setItem("rascunho", raw);
    repo.removerDaAba("A");
    assert.equal(local.getItem("rascunho:aba:A"), null);
    assert.equal(local.getItem("rascunho"), raw);
  }
  for (const raw of [
    JSON.stringify(dados("A")),
    JSON.stringify({ fields: {} }),
  ]) {
    const { repo, local } = preparar();
    local.setItem("rascunho", raw);
    repo.removerDaAba("A");
    assert.equal(local.getItem("rascunho"), null);
  }
});

test("lista só cópias do ambiente e de outras abas, mantendo originais inválidos", () => {
  const local = storage(),
    { repo } = preparar("rascunho", local),
    lab = preparar("lab", local).repo;
  repo.gravar(dados("A"), "A", null);
  repo.gravar(dados("B"), "B", null);
  lab.gravar(dados("C"), "C", null);
  local.setItem("rascunho:aba:invalido", "{inválido");
  const lista = repo.listarOutros("A", (d) => d.abaRascunho);
  assert.deepEqual(
    lista.map((v) => v.chave),
    ["rascunho:aba:B", "rascunho:aba:invalido"],
  );
  assert.match(lista[1].rotulo, /inválido/);
  assert.equal(local.getItem("rascunho:aba:invalido"), "{inválido");
});

test("negação de leitura e falha de sanitização propagam sem alegar salvamento", () => {
  const { repo, local } = preparar();
  local.getItem = () => {
    throw Error("negado");
  };
  assert.throws(() => repo.lerGeracao(), /negado/);
  assert.throws(() => repo.gravar(dados("A"), "A", null), /negado/);
  const local2 = storage(),
    r = criarRepositorioRascunhos({
      armazenamento: local2,
      sessao: storage(),
      chave: "r",
      parse: JSON.parse,
      stringify: JSON.stringify,
      sanitizar: () => {
        throw Error("inválido");
      },
    });
  assert.throws(() => r.gravar({}, "A", null), /inválido/);
  assert.equal(local2.length, 0);
});
