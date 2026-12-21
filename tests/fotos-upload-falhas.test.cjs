const test = require("node:test");
const assert = require("node:assert/strict");
const { uploadFotoPublica } = require("../modules/fotos-upload.mjs");

class FormularioFalso {
  append() {}
}

function adaptadores(fetch) {
  const temporizadores = new Map();
  let id = 0;
  return {
    fetch: (url, opcoes) => fetch(url, opcoes, temporizadores),
    FormData: FormularioFalso,
    AbortController,
    setTimeout: (acao, atraso) => {
      const chave = ++id;
      temporizadores.set(chave, { acao, atraso });
      return chave;
    },
    clearTimeout: (chave) => temporizadores.delete(chave),
    temporizadores,
  };
}

function esgotarTempo(opcoes, temporizadores) {
  return new Promise((resolve, reject) => {
    opcoes.signal.addEventListener(
      "abort",
      () => reject(new Error("abortado")),
      {
        once: true,
      },
    );
    const timeout = [...temporizadores.values()].at(-1);
    assert.ok(timeout);
    queueMicrotask(timeout.acao);
  });
}

test("tempo limite interrompe o provedor e permite alternativa sem deixar temporizador ativo", async () => {
  const chamadas = [];
  const deps = adaptadores((url, opcoes, temporizadores) => {
    chamadas.push(url);
    if (chamadas.length === 1) {
      assert.equal([...temporizadores.values()][0].atraso, 45000);
      return esgotarTempo(opcoes, temporizadores);
    }
    return Promise.resolve({
      ok: true,
      url,
      json: async () => ({
        data: { url: "https://tmpfiles.org/123/foto.jpg" },
      }),
    });
  });
  assert.equal(
    await uploadFotoPublica({}, deps),
    "https://tmpfiles.org/dl/123/foto.jpg",
  );
  assert.equal(chamadas.length, 2);
  assert.equal(deps.temporizadores.size, 0);
});

test("todos os tempos limite são reportados sem confirmar envio", async () => {
  const chamadas = [];
  const deps = adaptadores((url, opcoes, temporizadores) => {
    chamadas.push(url);
    return esgotarTempo(opcoes, temporizadores);
  });
  await assert.rejects(uploadFotoPublica({}, deps), (erro) => {
    for (const nome of ["OnlyFiles", "Tmpfiles", "Litterbox", "Catbox"])
      assert.match(erro.message, new RegExp(`${nome}: tempo limite`));
    assert.match(erro.message, /Nenhum laudo foi marcado como enviado/);
    assert.match(erro.message, /podem já ter sido hospedados/);
    return true;
  });
  assert.equal(chamadas.length, 4);
  assert.equal(deps.temporizadores.size, 0);
});
