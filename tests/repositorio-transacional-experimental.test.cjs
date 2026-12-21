const test = require("node:test");
const assert = require("node:assert/strict");
const { IDBFactory } = require("fake-indexeddb");
const {
  abrirRepositorioTransacionalExperimental,
} = require("../modules/repositorio-transacional-experimental.mjs");

function validar(valor) {
  if (!Array.isArray(valor) || valor.some((v) => typeof v !== "string"))
    throw new Error("Lista inválida.");
  return [...valor];
}
const abrir = (indexedDB) =>
  abrirRepositorioTransacionalExperimental({
    indexedDB,
    nome: "ensaio-sintetico",
    validar,
  });

test("compare-and-swap rejeita revisão antiga sem apagar dados confirmados", async (t) => {
  const indexedDB = new IDBFactory();
  const a = await abrir(indexedDB),
    b = await abrir(indexedDB);
  t.after(() => {
    a.fechar();
    b.fechar();
  });
  assert.deepEqual(await a.ler("catalogo"), { revisao: 0, valor: null });
  const resultados = await Promise.allSettled([
    a.compararEGravar("catalogo", 0, ["primeiro"]),
    b.compararEGravar("catalogo", 0, ["segundo"]),
  ]);
  assert.equal(resultados.filter((r) => r.status === "fulfilled").length, 1);
  const erro = resultados.find((r) => r.status === "rejected");
  assert.match(erro.reason.message, /Conflito/);
  const salvo = await b.ler("catalogo");
  assert.equal(salvo.revisao, 1);
  assert.equal(salvo.valor.length, 1);
  const outro = salvo.valor[0] === "primeiro" ? "segundo" : "primeiro";
  await b.compararEGravar("catalogo", salvo.revisao, [...salvo.valor, outro]);
  assert.deepEqual((await a.ler("catalogo")).valor.sort(), [
    "primeiro",
    "segundo",
  ]);
});

test("validacao e falhas de configuração não criam fallback nem sobrescrevem", async (t) => {
  const indexedDB = new IDBFactory();
  const repo = await abrir(indexedDB);
  t.after(() => repo.fechar());
  const valor = ["inicial"];
  const pendente = repo.compararEGravar("fila", 0, valor);
  valor.push("mudança posterior");
  await pendente;
  assert.deepEqual((await repo.ler("fila")).valor, ["inicial"]);
  await assert.rejects(
    repo.compararEGravar("fila", 1, [null]),
    /Lista inválida/,
  );
  await assert.rejects(
    repo.compararEGravar("fila", -1, []),
    /Revisão inválida/,
  );
  assert.deepEqual(await repo.ler("fila"), { revisao: 1, valor: ["inicial"] });
  await assert.rejects(
    abrirRepositorioTransacionalExperimental({
      indexedDB: null,
      nome: "nao-abre",
      validar,
    }),
    /IndexedDB/,
  );
  repo.fechar();
  await assert.rejects(repo.ler("fila"));
});

test("registro corrompido é rejeitado sem substituição", async (t) => {
  const indexedDB = new IDBFactory();
  const repo = await abrir(indexedDB);
  t.after(() => repo.fechar());
  const banco = await new Promise((resolve, reject) => {
    const pedido = indexedDB.open("ensaio-sintetico", 1);
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
  t.after(() => banco.close());
  const original = { revisao: "inválida", valor: ["preservar"] };
  await new Promise((resolve, reject) => {
    const tx = banco.transaction("registros", "readwrite");
    tx.objectStore("registros").put(original, "fila");
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
  await assert.rejects(repo.ler("fila"), /Registro transacional inválido/);
  await assert.rejects(
    repo.compararEGravar("fila", 0, ["não sobrescrever"]),
    /Registro transacional inválido/,
  );
  const lido = await new Promise((resolve, reject) => {
    const tx = banco.transaction("registros", "readonly");
    const pedido = tx.objectStore("registros").get("fila");
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
  assert.deepEqual(lido, original);
});

test("protótipo não está incluído nos arquivos públicos", () => {
  const arquivos = require("../scripts/public-files.cjs");
  assert.equal(
    arquivos.includes("modules/repositorio-transacional-experimental.mjs"),
    false,
  );
});

test("conjunto de bases confirma tudo junto ou rejeita tudo em conflito", async (t) => {
  const indexedDB = new IDBFactory();
  const repo = await abrir(indexedDB),
    outra = await abrir(indexedDB);
  t.after(() => {
    repo.fechar();
    outra.fechar();
  });
  await repo.compararEGravarConjunto([
    { chave: "historico", revisao: 0, valor: ["historico inicial"] },
    { chave: "catalogo", revisao: 0, valor: ["catalogo inicial"] },
  ]);
  await outra.compararEGravar("catalogo", 1, ["catalogo atualizado"]);
  await assert.rejects(
    repo.compararEGravarConjunto([
      { chave: "historico", revisao: 1, valor: ["historico rejeitado"] },
      { chave: "catalogo", revisao: 1, valor: ["catalogo obsoleto"] },
    ]),
    /Conflito/,
  );
  assert.deepEqual(await repo.ler("historico"), {
    revisao: 1,
    valor: ["historico inicial"],
  });
  assert.deepEqual(await repo.ler("catalogo"), {
    revisao: 2,
    valor: ["catalogo atualizado"],
  });
  await assert.rejects(
    repo.compararEGravarConjunto([
      { chave: "historico", revisao: 1, valor: ["outro"] },
      { chave: "historico", revisao: 1, valor: ["duplicado"] },
    ]),
    /Chave repetida/,
  );
  await assert.rejects(
    repo.compararEGravarConjunto([
      { chave: "historico", revisao: 1, valor: ["outro"] },
      { chave: "catalogo", revisao: 2, valor: [null] },
    ]),
    /Lista inválida/,
  );
  assert.deepEqual(await repo.ler("historico"), {
    revisao: 1,
    valor: ["historico inicial"],
  });
  assert.deepEqual(await repo.ler("catalogo"), {
    revisao: 2,
    valor: ["catalogo atualizado"],
  });
  await repo.compararEGravarConjunto([
    { chave: "historico", revisao: 1, valor: ["historico final"] },
    { chave: "catalogo", revisao: 2, valor: ["catalogo final"] },
  ]);
  assert.deepEqual(await repo.ler("historico"), {
    revisao: 2,
    valor: ["historico final"],
  });
  assert.deepEqual(await repo.ler("catalogo"), {
    revisao: 3,
    valor: ["catalogo final"],
  });
});

test("validador pode usar a chave e não pode ser assíncrono", async (t) => {
  const indexedDB = new IDBFactory();
  const repo = await abrirRepositorioTransacionalExperimental({
    indexedDB,
    nome: "tipos",
    validar(valor, chave) {
      if (chave === "numeros" && typeof valor === "number") return valor;
      if (chave === "textos" && typeof valor === "string") return valor;
      throw new Error("Tipo incompatível");
    },
  });
  t.after(() => repo.fechar());
  await repo.compararEGravarConjunto([
    { chave: "numeros", revisao: 0, valor: 12 },
    { chave: "textos", revisao: 0, valor: "ok" },
  ]);
  assert.deepEqual(await repo.ler("numeros"), { revisao: 1, valor: 12 });
  assert.deepEqual(await repo.ler("textos"), { revisao: 1, valor: "ok" });
  await assert.rejects(
    repo.compararEGravar("numeros", 1, "inválido"),
    /Tipo incompatível/,
  );
  const assincrono = await abrirRepositorioTransacionalExperimental({
    indexedDB,
    nome: "async",
    validar: async (valor) => valor,
  });
  t.after(() => assincrono.fechar());
  await assert.rejects(assincrono.compararEGravar("fila", 0, []), /assíncrona/);
  assert.deepEqual(await assincrono.ler("fila"), { revisao: 0, valor: null });
  const rejeita = await abrirRepositorioTransacionalExperimental({
    indexedDB,
    nome: "async-rejeitado",
    validar: async () => {
      throw new Error("validação falhou");
    },
  });
  t.after(() => rejeita.fechar());
  await assert.rejects(rejeita.compararEGravar("fila", 0, []), /assíncrona/);
  assert.deepEqual(await rejeita.ler("fila"), { revisao: 0, valor: null });
});

test("leitura de conjunto recusa duplicatas e preserva ordem e estado", async (t) => {
  const repo = await abrir(new IDBFactory());
  t.after(() => repo.fechar());
  await repo.compararEGravarConjunto([
    { chave: "historico", revisao: 0, valor: ["OS"] },
    { chave: "catalogo", revisao: 0, valor: ["item"] },
  ]);
  assert.deepEqual(
    await repo.lerConjunto(["catalogo", "ausente", "historico"]),
    [
      { chave: "catalogo", revisao: 1, valor: ["item"] },
      { chave: "ausente", revisao: 0, valor: null },
      { chave: "historico", revisao: 1, valor: ["OS"] },
    ],
  );
  await assert.rejects(
    repo.lerConjunto(["historico", "historico"]),
    /Chave repetida/,
  );
  await assert.rejects(repo.lerConjunto([]), /Conjunto de chaves inválido/);
  assert.deepEqual(await repo.ler("historico"), { revisao: 1, valor: ["OS"] });
});

test("falha de quota na segunda gravação reverte o conjunto inteiro", async (t) => {
  const indexedDB = new IDBFactory();
  const repo = await abrir(indexedDB);
  t.after(() => repo.fechar());
  await repo.compararEGravarConjunto([
    { chave: "historico", revisao: 0, valor: ["historico inicial"] },
    { chave: "catalogo", revisao: 0, valor: ["catalogo inicial"] },
  ]);
  const { IDBObjectStore } = require("fake-indexeddb");
  const original = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (valor, chave) {
    if (chave === "catalogo")
      throw new DOMException("Quota sintética", "QuotaExceededError");
    return original.call(this, valor, chave);
  };
  try {
    await assert.rejects(
      repo.compararEGravarConjunto([
        { chave: "historico", revisao: 1, valor: ["não confirmar histórico"] },
        { chave: "catalogo", revisao: 1, valor: ["não confirmar catálogo"] },
      ]),
      { name: "QuotaExceededError" },
    );
  } finally {
    IDBObjectStore.prototype.put = original;
  }
  assert.deepEqual(await repo.lerConjunto(["historico", "catalogo"]), [
    { chave: "historico", revisao: 1, valor: ["historico inicial"] },
    { chave: "catalogo", revisao: 1, valor: ["catalogo inicial"] },
  ]);
});

test("mudança de esquema fecha conexões anteriores sem modificar dados", async (t) => {
  const indexedDB = new IDBFactory();
  const repo = await abrir(indexedDB);
  t.after(() => repo.fechar());
  await repo.compararEGravar("historico", 0, ["preservar"]);
  const novo = await new Promise((resolve, reject) => {
    const pedido = indexedDB.open("ensaio-sintetico", 2);
    pedido.onblocked = () =>
      reject(new Error("Conexão antiga bloqueou atualização"));
    pedido.onerror = () => reject(pedido.error);
    pedido.onsuccess = () => resolve(pedido.result);
  });
  t.after(() => novo.close());
  await assert.rejects(repo.compararEGravar("historico", 1, ["não gravar"]));
  const lido = await new Promise((resolve, reject) => {
    const tx = novo.transaction("registros", "readonly");
    const pedido = tx.objectStore("registros").get("historico");
    pedido.onsuccess = () => resolve(pedido.result);
    pedido.onerror = () => reject(pedido.error);
  });
  assert.deepEqual(lido, { revisao: 1, valor: ["preservar"] });
  novo.close();
  await assert.rejects(abrir(indexedDB));
});
