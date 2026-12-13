const test = require("node:test");
const assert = require("node:assert/strict");
const { fixture } = require("./helpers/qaqc-fixture.cjs");
const api = () => import("../modules/unificacao-local.mjs");
function storage() {
  const m = new Map();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}
function os(numero) {
  const o = fixture("Concluído");
  o.numero = numero;
  o.fotos = {};
  return o;
}
test("união preserva OS distintas, bases anteriores, contadores e deduplica idênticas", async () => {
  const {
    BASE_PRINCIPAL: a,
    BASE_ANTERIOR: b,
    planejarUnificacao,
    aplicarUnificacao,
  } = await api();
  const s = storage(),
    igual = os("2026-0001");
  s.setItem(a, JSON.stringify([igual]));
  s.setItem(b, JSON.stringify([igual, os("2026-0002")]));
  s.setItem(b + ":sequencias", '{"2026":90}');
  const antes = s.getItem(b),
    plano = await planejarUnificacao(s);
  assert.equal(plano.combinado.payload.ordens.length, 2);
  assert.equal(s.getItem(a), JSON.stringify([igual]));
  await aplicarUnificacao(s, plano);
  assert.equal(JSON.parse(s.getItem(a)).length, 2);
  assert.equal(s.getItem(b), antes);
  assert.equal(JSON.parse(s.getItem(a + ":sequencias"))[2026], 90);
  const repetida = await planejarUnificacao(s);
  assert.equal(repetida.combinado.payload.ordens.length, 2);
});
test("conflitos de número, catálogo, agenda e financeiro não são sobrescritos", async () => {
  const {
    BASE_PRINCIPAL: a,
    BASE_ANTERIOR: b,
    planejarUnificacao,
    aplicarUnificacao,
  } = await api();
  const s = storage(),
    primeira = os("2026-0001"),
    segunda = os("2026-0001");
  segunda.cliente.nome = "Outro cliente sintético";
  s.setItem(a, JSON.stringify([primeira]));
  s.setItem(b, JSON.stringify([segunda]));
  for (const [sufixo, x, y] of [
    [
      "_catalogo_v1",
      {
        id: "p1",
        categoria: "Serviço",
        descricao: "A",
        precoCentavos: 100,
        foto: "",
        ativo: true,
      },
      {
        id: "p1",
        categoria: "Serviço",
        descricao: "B",
        precoCentavos: 100,
        foto: "",
        ativo: true,
      },
    ],
    [
      "_financeiro_v1",
      {
        id: "m1",
        tipo: "despesa",
        centavos: 100,
        forma: "Dinheiro",
        data: "2026-12-03",
        categoria: "A",
        vinculo: "",
        observacao: "",
      },
      {
        id: "m1",
        tipo: "despesa",
        centavos: 200,
        forma: "Dinheiro",
        data: "2026-12-03",
        categoria: "A",
        vinculo: "",
        observacao: "",
      },
    ],
    [
      "_clientes_v1",
      {
        id: "c1",
        nome: "A",
        cpf: "0",
        telefone: "",
        telefoneAdicional: "",
        endereco: "",
      },
      {
        id: "c1",
        nome: "B",
        cpf: "0",
        telefone: "",
        telefoneAdicional: "",
        endereco: "",
      },
    ],
  ]) {
    s.setItem(a + sufixo, JSON.stringify({ formato: 1, itens: [x] }));
    s.setItem(b + sufixo, JSON.stringify({ formato: 1, itens: [y] }));
  }
  const plano = await planejarUnificacao(s),
    antes = s.getItem(a);
  assert.equal(plano.conflitos.length, 4);
  assert.equal(plano.combinado, null);
  await assert.rejects(() => aplicarUnificacao(s, plano), /identificadores/);
  assert.equal(s.getItem(a), antes);
});
test("alteração concorrente em qualquer base recusa plano antigo; journal não é ignorado", async () => {
  const {
    BASE_PRINCIPAL: a,
    BASE_ANTERIOR: b,
    planejarUnificacao,
    aplicarUnificacao,
  } = await api();
  for (const chave of [a, b]) {
    const s = storage(),
      plano = await planejarUnificacao(s);
    s.setItem(chave, JSON.stringify([os("2026-0003")]));
    await assert.rejects(() => aplicarUnificacao(s, plano), /base mudou/);
  }
  const s = storage();
  s.setItem(b + ":restauracao-completa", "interrompida");
  await assert.rejects(() => planejarUnificacao(s), /recuperação interrompida/);
});
test("rascunhos, credenciais transitórias e outras bases não são transferidos nem apagados", async () => {
  const {
    BASE_PRINCIPAL: a,
    BASE_ANTERIOR: b,
    planejarUnificacao,
    aplicarUnificacao,
  } = await api();
  const s = storage();
  const legada = os("2026-0007");
  legada.aparelho.senha = "CREDENCIAL-LEGADA-NAO-COPIAR";
  s.setItem(b, JSON.stringify([legada]));
  s.setItem("f5tec_darktech_os_rascunho_v1", "RASCUNHO-PRESERVADO");
  s.setItem("f5tec_homologacao_history", "OUTRA-BASE");
  const plano = await planejarUnificacao(s);
  await aplicarUnificacao(s, plano);
  assert.equal(
    s.getItem("f5tec_darktech_os_rascunho_v1"),
    "RASCUNHO-PRESERVADO",
  );
  assert.equal(s.getItem("f5tec_homologacao_history"), "OUTRA-BASE");
  assert.equal(JSON.parse(s.getItem(a)).length, 1);
  assert.equal(s.getItem(a).includes("CREDENCIAL-LEGADA-NAO-COPIAR"), false);
  assert.equal(
    JSON.stringify(plano.anterior).includes("CREDENCIAL-LEGADA-NAO-COPIAR"),
    false,
  );
  assert.equal(s.getItem(b).includes("CREDENCIAL-LEGADA-NAO-COPIAR"), true);
});

test("limite combinado bloqueia integração sem impedir backups individuais válidos", async () => {
  const {
    BASE_PRINCIPAL: a,
    BASE_ANTERIOR: b,
    planejarUnificacao,
  } = await api();
  const s = storage();
  for (const [base, prefixo] of [
    [a, "a"],
    [b, "b"],
  ])
    s.setItem(
      base + "_clientes_v1",
      JSON.stringify({
        formato: 1,
        itens: Array.from({ length: 3000 }, (_, i) => ({
          id: prefixo + i,
          nome: "Pessoa sintética",
          cpf: "0",
          telefone: "",
          telefoneAdicional: "",
          endereco: "",
        })),
      }),
    );
  const p = await planejarUnificacao(s);
  assert.equal(p.combinado, null);
  assert.match(p.conflitos[0], /Limite\/validação/);
  assert.equal(p.principal.payload.clientes.length, 3000);
  assert.equal(p.anterior.payload.clientes.length, 3000);
});
