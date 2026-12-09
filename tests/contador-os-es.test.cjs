const test = require("node:test");
const assert = require("node:assert/strict");
const { criarContadorOS } = require("../modules/contador-os.mjs");
const { proximoNumeroOS } = require("../utils.mjs");

function preparar({
  chave = "historico:sequencias",
  store = new Map(),
  ano = 2026,
} = {}) {
  const chamadas = [];
  const deps = {
    chave,
    armazenamento: {
      getItem: (key) => {
        chamadas.push(["ler", key]);
        return store.get(key) ?? null;
      },
      setItem: (key, raw) => {
        chamadas.push(["gravar", key]);
        store.set(key, raw);
      },
    },
    parse: JSON.parse,
    stringify: JSON.stringify,
    obterAno: () => ano,
    proximoNumeroOS,
  };
  return { contador: criarContadorOS(deps), deps, chamadas, store };
}
const historico = (...numeros) => numeros.map((numero) => ({ numero }));

test("factory não acessa dependências; leitura/projeção não reservam número nem criam chave", () => {
  const { contador, chamadas, store } = preparar();
  assert.deepEqual(chamadas, []);
  assert.ok(Object.isFrozen(contador));
  assert.equal(contador.proximo([]), "2026-0001");
  assert.equal(contador.proximo([]), "2026-0001");
  assert.equal(store.size, 0);
  assert.ok(chamadas.every((c) => c[0] === "ler"));
});

test("preserva máximos de múltiplos históricos/anos sem reduzir após exclusão/importação menor", () => {
  const { contador, store } = preparar();
  contador.preservar(
    historico("2026-0042", "2025-0010"),
    historico("2026-0011", "2025-0099"),
  );
  assert.deepEqual(JSON.parse(store.get("historico:sequencias")), {
    2025: 99,
    2026: 42,
  });
  contador.preservar([], historico("2026-0001"));
  assert.equal(contador.proximo([]), "2026-0043");
  assert.equal(contador.proximo(historico("2026-0100")), "2026-0101");
  assert.equal(
    JSON.parse(store.get("historico:sequencias"))[2026],
    42,
    "projeção não reserva",
  );
});

test("ano é obtido em cada chamada e sequências de ambientes são independentes", () => {
  const store = new Map(),
    a = preparar({ chave: "principal:sequencias", store }),
    b = preparar({ chave: "lab:sequencias", store });
  a.contador.preservar(historico("2026-0042"));
  b.contador.preservar(historico("2026-0007"));
  assert.equal(a.contador.proximo([]), "2026-0043");
  assert.equal(b.contador.proximo([]), "2026-0008");
  let ano = 2026;
  const dinamico = criarContadorOS({ ...a.deps, obterAno: () => ano });
  assert.equal(dinamico.proximo([]), "2026-0043");
  ano = 2027;
  assert.equal(dinamico.proximo([]), "2027-0001");
});

test("cada leitura reflete armazenamento externo e devolve objeto independente", () => {
  const { contador, store } = preparar();
  store.set("historico:sequencias", '{"2026":85}');
  const leitura = contador.ler();
  leitura[2026] = 0;
  assert.equal(contador.proximo([]), "2026-0086");
  store.set("historico:sequencias", '{"2026":99}');
  assert.equal(contador.proximo([]), "2026-0100");
});

test("contador corrompido é preservado e bloqueia operações, sem zerar silenciosamente", () => {
  for (const raw of [
    "{inválido",
    "null",
    "[]",
    "42",
    '{"abc":1}',
    '{"2026":-1}',
    '{"2026":1.5}',
    '{"2026":"42"}',
    '{"2026":10000000000}',
  ]) {
    const { contador, store } = preparar();
    store.set("historico:sequencias", raw);
    for (const operacao of [
      () => contador.ler(),
      () => contador.proximo([]),
      () => contador.preservar([]),
    ]) {
      assert.throws(operacao, (erro) => erro.codigo === "CONTADOR_OS_INVALIDO");
      assert.equal(store.get("historico:sequencias"), raw);
    }
  }
});

test("negação de acesso e falha de escrita propagam erro sem gravar novos máximos", () => {
  for (const name of ["SecurityError", "NotAllowedError"]) {
    const { contador, deps } = preparar();
    const erro = Object.assign(Error("negado"), { name });
    deps.armazenamento.getItem = () => {
      throw erro;
    };
    assert.throws(
      () => contador.ler(),
      (e) => e === erro,
    );
  }
  const { contador, deps, store } = preparar();
  store.set("historico:sequencias", '{"2026":42}');
  const quota = Object.assign(Error("quota"), { name: "QuotaExceededError" });
  deps.armazenamento.setItem = () => {
    throw quota;
  };
  assert.throws(
    () => contador.preservar(historico("2026-0099")),
    (e) => e === quota,
  );
  assert.equal(store.get("historico:sequencias"), '{"2026":42}');
});

test("limite de sequência e numeração acima de quatro dígitos mantêm utilitário legado", () => {
  const { contador, store } = preparar();
  store.set("historico:sequencias", '{"2026":9999}');
  assert.equal(contador.proximo([]), "2026-10000");
  store.set("historico:sequencias", '{"2026":9999999999}');
  assert.throws(() => contador.proximo([]), /inválida ou esgotada/);
  assert.equal(store.get("historico:sequencias"), '{"2026":9999999999}');
});
