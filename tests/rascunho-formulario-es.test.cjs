const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const {
  coletarCamposRascunho,
  validarConteudoRascunho,
  restaurarCamposRascunho,
} = require("../modules/rascunho-formulario.mjs");
const utils = require("../utils.mjs");
const { app } = require("./helpers/app.cjs");
const deps = {
  validarHistorico: utils.validarHistorico,
  validarRecebimentos: utils.validarRecebimentos,
  parse: JSON.parse,
};
const escapeCSS = (texto) =>
  String(texto).replace(/[^a-zA-Z0-9_-]/g, (c) => `\\${c}`);
function documento(t) {
  const dom =
    new JSDOM(`<input id="fora" value="externo"><input type="checkbox" id="checkFora">
    <form id="formOS"><input id="cliente" value="João sintético"><input id="senha" value="segredo">
    <input id="fotoEntrada1" type="file"><input name="semId" value="não coletar">
    <textarea id="observacao">Texto\ncom quebra</textarea>
    <select id="statusReparo"><option>Pendente</option><option>Reprovado</option><option>Aprovado</option></select>
    <input type="radio" id="radioSim" name="resposta" value="Sim" checked>
    <input type="radio" id="radioNao" name="resposta" value="Não">
    <input type="checkbox" id="check" checked><input type="checkbox" id="desmarcado"></form>`);
  t.after(() => dom.window.close());
  return dom.window.document;
}

test("coleta só campos do formulário e mantém senha/arquivo fora do rascunho textual", (t) => {
  const doc = documento(t),
    antes = doc.documentElement.outerHTML,
    d = coletarCamposRascunho(doc);
  assert.deepEqual(d.fields, {
    cliente: "João sintético",
    observacao: "Texto\ncom quebra",
    statusReparo: "Pendente",
  });
  assert.deepEqual(d.radios, { resposta: "Sim" });
  assert.deepEqual(d.checks, { check: true, desmarcado: false });
  assert.doesNotMatch(JSON.stringify(d), /segredo|fotoEntrada1|semId|externo/);
  assert.equal(doc.documentElement.outerHTML, antes);
});

test("round-trip restaura textos, selects, radios e checks sem atingir senha, arquivo ou controles externos", (t) => {
  const doc = documento(t),
    d = coletarCamposRascunho(doc);
  doc.getElementById("cliente").value = "Editado";
  doc.getElementById("check").checked = false;
  doc.getElementById("radioNao").checked = true;
  d.fields.senha = "nunca-restaurar";
  d.fields.fotoEntrada1 = "inválido";
  d.fields.fora = "fora alterado";
  d.checks.checkFora = true;
  validarConteudoRascunho(d, deps);
  restaurarCamposRascunho(doc, d, escapeCSS);
  assert.equal(doc.getElementById("cliente").value, "João sintético");
  assert.equal(doc.getElementById("check").checked, true);
  assert.equal(doc.getElementById("radioSim").checked, true);
  assert.equal(doc.getElementById("senha").value, "segredo");
  assert.equal(doc.getElementById("fotoEntrada1").files.length, 0);
  assert.equal(doc.getElementById("fora").value, "externo");
  assert.equal(doc.getElementById("checkFora").checked, false);
});

test("radio com nome/valor que exigem escape usa adaptador explícito sem seletores injetados", (t) => {
  const doc = documento(t),
    input = doc.createElement("input");
  input.type = "radio";
  input.name = 'opção["especial"]';
  input.value = 'Sim "com aspas"';
  doc.getElementById("formOS").appendChild(input);
  let escapes = 0;
  restaurarCamposRascunho(
    doc,
    { radios: { [input.name]: input.value } },
    (value) => {
      escapes++;
      return escapeCSS(value);
    },
  );
  assert.equal(input.checked, true);
  assert.equal(escapes, 2);
});

test("compatibilidade de status Negada e ausência de grupos conserva rascunhos antigos", (t) => {
  const doc = documento(t);
  assert.deepEqual(validarConteudoRascunho({}, deps), {
    registrosValidados: [],
    canceladosValidados: [],
  });
  restaurarCamposRascunho(
    doc,
    { radios: { statusReparo: "Negada" } },
    escapeCSS,
  );
  assert.equal(doc.getElementById("statusReparo").value, "Reprovado");
  restaurarCamposRascunho(
    doc,
    {
      fields: { statusReparo: "Aprovado" },
      radios: { statusReparo: "Negada" },
    },
    escapeCSS,
  );
  assert.equal(doc.getElementById("statusReparo").value, "Aprovado");
});

test("validação rejeita raiz/grupos/tipos e textos excessivos antes de tocar DOM", () => {
  for (const d of [
    null,
    [],
    42,
    "texto",
    { fields: [] },
    { fields: { cliente: 1 } },
    { radios: { resposta: true } },
    { checks: { check: "true" } },
    { fields: { cliente: "a".repeat(20001) } },
  ]) {
    assert.throws(
      () => validarConteudoRascunho(d, deps),
      /Rascunho inválido|Campos do rascunho inválidos/,
    );
  }
  assert.doesNotThrow(() =>
    validarConteudoRascunho({ fields: { cliente: "a".repeat(20000) } }, deps),
  );
});

test("registros atuais/cancelados e recebimentos usam validadores injetados sem mutar entrada", () => {
  const chamadas = [],
    dados = {
      registrosOS: [{ id: 1 }],
      registrosCancelados: [{ id: 2 }],
      fields: { recebimentosJSON: "[]" },
    };
  const antes = JSON.stringify(dados);
  const resultado = validarConteudoRascunho(dados, {
    validarHistorico: (lista) => {
      chamadas.push(lista);
      return [
        {
          registros: lista[0].registros.map((r) => ({ ...r, validado: true })),
        },
      ];
    },
    parse: (raw) => {
      assert.equal(raw, "[]");
      return [];
    },
    validarRecebimentos: (lista) => {
      assert.deepEqual(lista, []);
    },
  });
  assert.equal(chamadas.length, 2);
  assert.equal(chamadas[0][0].numero, "2000-0001");
  assert.equal(resultado.registrosValidados[0].validado, true);
  assert.equal(resultado.canceladosValidados[0].id, 2);
  assert.equal(JSON.stringify(dados), antes);
  assert.throws(
    () =>
      validarConteudoRascunho(
        { fields: { recebimentosJSON: "{inválido" } },
        deps,
      ),
    /recebimentos inválido/,
  );
  assert.throws(
    () =>
      validarConteudoRascunho(
        { fields: { recebimentosJSON: "[]" } },
        {
          ...deps,
          validarRecebimentos: () => {
            throw Error("inválido");
          },
        },
      ),
    /recebimentos inválido/,
  );
});

test("núcleo rejeita rascunho inválido antes de resetar formulário ou apagar previews", (t) => {
  const a = app();
  t.after(() => a.dom.window.close());
  a.doc.getElementById("cliente").value = "Preservar atual";
  const img = a.doc.createElement("img");
  img.className = "foto-preview";
  a.doc.getElementById("formOS").appendChild(img);
  const raw = JSON.stringify({
    fields: { cliente: "Substituir" },
    checks: { aceiteTermos: "inválido" },
  });
  assert.equal(a.w.carregarRascunho(raw, true), false);
  assert.equal(a.doc.getElementById("cliente").value, "Preservar atual");
  assert.ok(img.isConnected);
  assert.equal(a.w.salvarRascunho(), false);
});
