const test = require("node:test");
const assert = require("node:assert/strict");
const { gestaoVazia } = require("../modules/gestao-local.mjs");
const {
  criarBackupCompleto,
  restaurarBaseCompleta,
  lerBaseCompleta,
} = require("../modules/backup-completo.mjs");
const {
  planejarUnificacao,
  aplicarUnificacao,
  BASE_PRINCIPAL,
  BASE_ANTERIOR,
} = require("../modules/unificacao-local.mjs");
function storage() {
  const m = new Map();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}
const comentario = (id, texto) => ({
  id,
  numero: "2026-0001",
  texto,
  em: "2026-12-03T12:00:00Z",
});

test("fase 2: unificação conserva comentários de ambas as bases sem sobrepor conflito", async () => {
  const s = storage();
  s.setItem(
    BASE_PRINCIPAL + "_gestao_local_v1",
    JSON.stringify({
      ...gestaoVazia(),
      comentarios: [comentario("co1", "Principal")],
    }),
  );
  s.setItem(
    BASE_ANTERIOR + "_gestao_local_v1",
    JSON.stringify({
      ...gestaoVazia(),
      comentarios: [comentario("co2", "Legado")],
    }),
  );
  const antes = s.getItem(BASE_ANTERIOR + "_gestao_local_v1");
  const plano = await planejarUnificacao(s);
  assert.equal(plano.conflitos.length, 0);
  assert.equal(plano.combinado.payload.gestaoLocal.comentarios.length, 2);
  await aplicarUnificacao(s, plano);
  assert.equal(s.getItem(BASE_ANTERIOR + "_gestao_local_v1"), antes);
  s.setItem(
    BASE_ANTERIOR + "_gestao_local_v1",
    JSON.stringify({
      ...gestaoVazia(),
      comentarios: [comentario("co1", "Conflito não deve sobrepor")],
    }),
  );
  const conflito = await planejarUnificacao(s);
  assert.match(conflito.conflitos.join(" "), /Gestão local\/comentarios/);
  await assert.rejects(aplicarUnificacao(s, conflito), /identificadores/);
});
test("fase 2: falha na sexta chave reverte histórico, clientes e gestão como conjunto", async () => {
  const s = storage(),
    base = "sintetico";
  s.setItem(base, "[]");
  s.setItem(
    base + "_gestao_local_v1",
    JSON.stringify({
      ...gestaoVazia(),
      comentarios: [comentario("co1", "Anterior")],
    }),
  );
  const antes = lerBaseCompleta(s, base);
  const backup = await criarBackupCompleto(
    ["[]", null, null, null, null, JSON.stringify(gestaoVazia())],
    "qa",
  );
  const set = s.setItem;
  let falhou = false;
  s.setItem = (k, v) => {
    if (k === base + "_gestao_local_v1" && !falhou) {
      falhou = true;
      throw new Error("quota");
    }
    set(k, v);
  };
  assert.throws(
    () => restaurarBaseCompleta(s, base, backup.payload, antes),
    /conjunto anterior recuperado/,
  );
  assert.deepEqual(lerBaseCompleta(s, base), antes);
  assert.equal(s.getItem(base + ":restauracao-completa"), null);
});
test("fase 2: backup não aceita aparelho sem cliente na agenda nem troca de estado concorrente", async () => {
  const g = {
    ...gestaoVazia(),
    aparelhos: [
      {
        id: "a1",
        clienteId: "ausente",
        tipo: "Smartphone",
        marca: "QA",
        modelo: "QA",
        cor: "",
        estadoEntrada: "",
      },
    ],
  };
  await assert.rejects(
    criarBackupCompleto(
      ["[]", null, null, null, null, JSON.stringify(g)],
      "qa",
    ),
    /cliente ausente/,
  );
  const s = storage(),
    antes = lerBaseCompleta(s, "qa");
  const backup = await criarBackupCompleto(antes, "qa");
  s.setItem(
    "qa_gestao_local_v1",
    JSON.stringify({
      ...gestaoVazia(),
      comentarios: [comentario("co1", "Salvo em outra aba")],
    }),
  );
  assert.throws(
    () => restaurarBaseCompleta(s, "qa", backup.payload, antes),
    /base mudou/,
  );
  assert.equal(s.getItem("qa:restauracao-completa"), null);
});
