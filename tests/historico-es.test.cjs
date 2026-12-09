const test = require("node:test");
const assert = require("node:assert/strict");
const {
  criarRepositorioHistorico,
  assinaturaRevisaoOS,
} = require("../modules/historico.mjs");

function preparar(chave = "historico", store = new Map()) {
  const chamadas = [];
  const adapters = {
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
    validar: (value) => {
      if (!Array.isArray(value)) throw Error("inválido");
      return JSON.parse(JSON.stringify(value));
    },
    parse: (raw) => {
      chamadas.push(["parse"]);
      return JSON.parse(raw);
    },
    stringify: JSON.stringify,
    executarComTrava: (key, acao) => {
      chamadas.push(["lock", key]);
      return Promise.resolve().then(acao);
    },
  };
  return {
    repo: criarRepositorioHistorico(adapters),
    adapters,
    chamadas,
    store,
  };
}
const registro = () => [
  {
    numero: "2026-0042",
    cliente: { nome: "Sintético" },
    fotos: { checkin: ["data:image/jpeg;base64,sintetica"] },
  },
];

test("repositório só acessa dependências ao operar e separa cache por instância/chave", () => {
  const store = new Map(),
    a = preparar("principal", store),
    b = preparar("lab", store);
  assert.deepEqual(a.chamadas, []);
  assert.deepEqual(b.chamadas, []);
  a.repo.gravar(registro(), { antesDeGravar() {} });
  assert.equal(a.repo.ler().length, 1);
  assert.deepEqual(b.repo.ler(), []);
  assert.equal(store.has("lab"), false);
  assert.equal(store.has("principal"), true);
});

test("raw estável reutiliza parse e snapshot congelado; leituras são cópias profundas mutáveis", () => {
  const { repo, chamadas, store } = preparar();
  store.set("historico", JSON.stringify(registro()));
  const snapshot = repo.lerSnapshot(),
    leitura = repo.ler();
  assert.ok(Object.isFrozen(snapshot));
  assert.ok(Object.isFrozen(snapshot.parsed[0].cliente));
  leitura[0].cliente.nome = "Editado";
  leitura[0].fotos.checkin.push("nova");
  assert.equal(repo.ler()[0].cliente.nome, "Sintético");
  assert.equal(repo.ler()[0].fotos.checkin.length, 1);
  assert.equal(chamadas.filter((c) => c[0] === "parse").length, 1);
  assert.equal(repo.lerSnapshot(), snapshot);
  store.set("historico", "[]");
  assert.notEqual(repo.lerSnapshot(), snapshot);
  store.delete("historico");
  assert.deepEqual(repo.ler(), []);
});

test("reserva precede gravação; argumento e snapshot anterior não sofrem mutação após gravar", () => {
  const { repo, chamadas } = preparar();
  const h = registro();
  repo.gravar(h, {
    antesDeGravar(anterior, novo) {
      assert.deepEqual(anterior, []);
      assert.equal(novo[0].numero, h[0].numero);
      chamadas.push(["reserva"]);
    },
  });
  assert.ok(
    chamadas.findIndex((c) => c[0] === "reserva") <
      chamadas.findIndex((c) => c[0] === "gravar"),
  );
  h[0].cliente.nome = "Sem gravar";
  assert.equal(repo.ler()[0].cliente.nome, "Sintético");
});

test("quota, permissão e reserva inválida preservam armazenamento e identidade do cache", () => {
  for (const erro of [
    Object.assign(Error(), { name: "QuotaExceededError" }),
    Object.assign(Error(), { name: "SecurityError" }),
    Object.assign(Error(), { codigo: "CONTADOR_OS_INVALIDO" }),
  ]) {
    const { repo, adapters, store } = preparar();
    repo.gravar(registro(), { antesDeGravar() {} });
    const cache = repo.lerSnapshot(),
      raw = store.get("historico");
    adapters.armazenamento.setItem = () => {
      throw erro;
    };
    assert.throws(
      () => repo.gravar([], { antesDeGravar() {} }),
      /Não foi possível salvar o histórico/,
    );
    assert.equal(repo.lerSnapshot(), cache);
    assert.equal(store.get("historico"), raw);
  }
  const { repo, store } = preparar();
  assert.throws(
    () =>
      repo.gravar(registro(), {
        antesDeGravar() {
          throw Error("reserva falhou");
        },
      }),
    /Não foi possível salvar/,
  );
  assert.equal(store.has("historico"), false);
});

test("leitura inválida/negada lança sem retornar snapshot antigo; recuperação é explícita e não aceita entrada inválida", () => {
  const { repo, store, adapters } = preparar();
  repo.gravar(registro(), { antesDeGravar() {} });
  store.set("historico", "{inválido");
  assert.throws(() => repo.ler());
  assert.throws(
    () => repo.gravar([], { antesDeGravar() {} }),
    /Não foi possível salvar/,
  );
  assert.equal(store.get("historico"), "{inválido");
  assert.throws(
    () => repo.gravar({}, { recuperar: true, antesDeGravar() {} }),
    /dados inválidos/,
  );
  repo.gravar([], {
    recuperar: true,
    antesDeGravar(anterior) {
      assert.deepEqual(anterior, []);
    },
  });
  assert.equal(store.get("historico"), "[]");
  adapters.armazenamento.getItem = () => {
    throw Error("acesso negado");
  };
  assert.throws(() => repo.ler(), /acesso negado/);
});

test("lock recebe a chave do repositório e propaga resultado e falha da ação", async () => {
  const { repo, chamadas } = preparar("chave-legada");
  assert.equal(await repo.comTrava(() => 42), 42);
  await assert.rejects(
    repo.comTrava(() => {
      throw Error("conflito");
    }),
    /conflito/,
  );
  assert.deepEqual(chamadas, [
    ["lock", "chave-legada"],
    ["lock", "chave-legada"],
  ]);
});

test("assinatura de revisão preserva contrato legado, sem pretensão criptográfica", () => {
  const original = (os) => {
    if (!os) return null;
    const texto = JSON.stringify(os);
    let a = 2166136261,
      b = 5381;
    for (let i = 0; i < texto.length; i++) {
      const c = texto.charCodeAt(i);
      a = Math.imul(a ^ c, 16777619);
      b = Math.imul(b, 33) ^ c;
    }
    return `${texto.length}:${a >>> 0}:${b >>> 0}`;
  };
  for (const os of [
    null,
    {},
    ...registro(),
    { cliente: { nome: "João 🤖" }, numero: "2026-0042" },
  ])
    assert.equal(assinaturaRevisaoOS(os), original(os));
});
