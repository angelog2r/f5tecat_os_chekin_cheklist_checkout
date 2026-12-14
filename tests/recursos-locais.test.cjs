const test = require("node:test");
const assert = require("node:assert/strict");
const {
  gestaoVazia,
  validarGestaoLocal,
} = require("../modules/gestao-local.mjs");
const {
  periodosPendentes,
  gerarRecorrencias,
  sincronizarConsumos,
  adicionarMovimentoManual,
  devolverConsumo,
  saldoProduto,
  resumoProduto,
  custosOS,
} = require("../modules/recursos-locais.mjs");
const {
  executarTransacaoLocal,
  recuperarTransacaoLocal,
} = require("../modules/transacao-local.mjs");
const {
  criarBackupCompleto,
  validarBackupCompleto,
  lerBaseCompleta,
  restaurarBaseCompleta,
} = require("../modules/backup-completo.mjs");
const { fixture } = require("./helpers/qaqc-fixture.cjs");
const em = "2026-12-03T12:00:00.000Z";
let seq = 0;
const novoId = () => "id_" + ++seq;
function gbase() {
  return {
    ...gestaoVazia(),
    aparelhos: [
      {
        id: "a1",
        clienteId: "c1",
        tipo: "PC / Notebook",
        marca: "QA",
        modelo: "Sintético",
        cor: "Preto",
        estadoEntrada: "Descrição sintética",
      },
    ],
    contratos: [
      {
        id: "ct1",
        clienteId: "c1",
        aparelhoId: "a1",
        titulo: "Manutenção mensal",
        inicio: "2026-10-31",
        periodicidadeMeses: 1,
        ativo: true,
        itens: [
          {
            id: "it1",
            categoria: "Serviço",
            descricao: "Revisão",
            quantidade: 1,
            valorCentavos: 15000,
          },
        ],
      },
    ],
  };
}
const clientes = [
  {
    id: "c1",
    nome: "Cliente sintético",
    cpf: "0",
    telefone: "51999990000",
    telefoneAdicional: "",
    endereco: "Fictício",
  },
];
function gestoque() {
  return {
    ...gestaoVazia(),
    produtos: [
      {
        id: "p1",
        descricao: "Peça sintética",
        custoCentavos: 2000,
        precoCentavos: 5000,
        minimo: 2,
        ativo: true,
      },
    ],
    pecasEstoque: [
      {
        id: "v1",
        numero: "2026-0001",
        itemId: "1",
        produtoId: "p1",
        suspenso: false,
      },
    ],
    movimentosEstoque: [
      {
        id: "e1",
        produtoId: "p1",
        numero: "",
        itemId: "",
        tipo: "Entrada",
        delta: 10,
        custoCentavos: 2000,
        em,
        motivo: "Saldo inicial",
        estornoDe: "",
      },
    ],
  };
}
function os(status = "Em Manutenção") {
  const o = fixture(status);
  o.registros = [
    {
      id: 1,
      categoria: "Peça",
      descricao: "Peça sintética",
      quantidade: 2,
      valor: 50,
      selecionado: true,
    },
  ];
  o.checkout.financeiroAprovado = true;
  o.fotos = { checkin: [], checkout: [] };
  return o;
}
function storage() {
  const m = new Map();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}
function gerar(g, h = [], hoje = "2026-12-03") {
  return gerarRecorrencias(g, h, clientes, {
    hoje,
    em,
    novoId,
    proximoNumero: (lista) =>
      "2026-" + String(lista.length + 1).padStart(4, "0"),
  });
}

test("25: períodos por aniversário mensal preservam dia 31, fevereiro e fuso civil", () => {
  const g = gbase();
  assert.deepEqual(
    periodosPendentes(g, "2026-12-03").map((x) => x.periodo),
    ["2026-10-31", "2026-11-30"],
  );
  g.contratos[0].inicio = "2028-01-31";
  assert.deepEqual(
    periodosPendentes(g, "2028-03-31").map((x) => x.periodo),
    ["2028-01-31", "2028-02-29", "2028-03-31"],
  );
  for (const meses of [3, 6, 12]) {
    g.contratos[0].periodicidadeMeses = meses;
    assert.equal(periodosPendentes(g, "2028-02-29").length, 1);
  }
});
test("25: geração não duplica período, nem após apagar OS, e pausa não gera", () => {
  const p = gerar(gbase());
  assert.equal(p.criadas.length, 2);
  assert.equal(gerar(p.dados, p.historico).criadas.length, 0);
  assert.equal(gerar(p.dados, []).criadas.length, 0);
  p.dados.contratos[0].ativo = false;
  assert.equal(gerar(p.dados, [], "2027-01-31").criadas.length, 0);
  assert.doesNotThrow(() => validarGestaoLocal(p.dados));
});
test("25: contrato cria apenas pendência, snapshots próprios e sem aceite ou pagamento fictício", () => {
  const g = gbase(),
    antes = JSON.stringify(g),
    p = gerar(g);
  const o = p.historico[0];
  assert.equal(o.status, "Agendamento Pendente");
  assert.equal(o.workflow.aparelhoRecebido, false);
  assert.equal(o.checkout.financeiroAprovado, false);
  assert.equal(o.termosAceitos, undefined);
  assert.equal(o.financeiro, undefined);
  assert.equal(o.encerradoEm, undefined);
  assert.equal(o.fotos, undefined);
  assert.equal(o.aparelho.senha, undefined);
  assert.equal(p.dados.vinculos[0].aparelhoId, "a1");
  g.contratos[0].itens[0].descricao = "Editado posteriormente";
  clientes[0].nome = "Nome novo";
  assert.equal(o.registros[0].descricao, "Revisão");
  assert.equal(o.cliente.nome, "Cliente sintético");
  clientes[0].nome = "Cliente sintético";
  assert.notEqual(JSON.stringify(g), antes);
});
test("25: dados inválidos, ausência de cliente/aparelho e excesso de períodos falham antes de gravar", () => {
  const g = gbase();
  assert.throws(
    () =>
      gerarRecorrencias(g, [], [], {
        hoje: "2026-12-03",
        em,
        novoId,
        proximoNumero: () => "2026-0001",
      }),
    /cliente\/aparelho/,
  );
  g.contratos[0].periodicidadeMeses = 0;
  assert.throws(() => validarGestaoLocal(g), /contratos/);
  g.contratos[0].periodicidadeMeses = 1;
  g.contratos[0].inicio = "2000-01-01";
  assert.throws(() => periodosPendentes(g, "2026-12-03"), /24 períodos/);
});
test("26: execução aprovada baixa uma vez e orçamento/serviço não dependem de estoque", () => {
  const g = gestoque(),
    o = os(),
    antes = JSON.stringify(o);
  const n = validarGestaoLocal(sincronizarConsumos(g, [o], em, novoId));
  assert.equal(saldoProduto(n, "p1"), 8);
  assert.equal(custosOS(n, o.numero), 4000);
  assert.deepEqual(sincronizarConsumos(n, [o], em, novoId), n);
  assert.equal(JSON.stringify(o), antes);
  assert.equal(
    saldoProduto(
      sincronizarConsumos(g, [os("Em Orçamento")], em, novoId),
      "p1",
    ),
    10,
  );
  const servico = os();
  servico.numero = "2026-0002";
  servico.registros = [
    {
      id: 1,
      categoria: "Serviço",
      quantidade: 1,
      valor: 50,
      descricao: "Sem peça",
    },
  ];
  assert.equal(
    saldoProduto(sincronizarConsumos(g, [servico], em, novoId), "p1"),
    10,
  );
  const semAprovacao = os();
  semAprovacao.checkout.financeiroAprovado = false;
  assert.equal(
    saldoProduto(sincronizarConsumos(g, [semAprovacao], em, novoId), "p1"),
    10,
  );
});
test("26: aumento baixa só diferença; saldo insuficiente e redução não fingem sucesso", () => {
  const g = sincronizarConsumos(gestoque(), [os()], em, novoId),
    o = os();
  o.registros[0].quantidade = 4;
  const n = sincronizarConsumos(g, [o], em, novoId);
  assert.equal(saldoProduto(n, "p1"), 6);
  assert.equal(n.movimentosEstoque.length, 3);
  o.registros[0].quantidade = 20;
  assert.throws(
    () => sincronizarConsumos(n, [o], em, novoId),
    /Estoque insuficiente/,
  );
  o.registros[0].quantidade = 1;
  assert.throws(
    () => sincronizarConsumos(n, [o], em, novoId),
    /devolva o consumo/,
  );
  assert.equal(saldoProduto(n, "p1"), 6);
});
test("26: cancelar/excluir não repõe fisicamente; devolução motivada suspende e reativação é explícita", () => {
  const g = sincronizarConsumos(gestoque(), [os()], em, novoId);
  assert.equal(
    saldoProduto(sincronizarConsumos(g, [os("Cancelado")], em, novoId), "p1"),
    8,
  );
  assert.equal(saldoProduto(sincronizarConsumos(g, [], em, novoId), "p1"), 8);
  const n = validarGestaoLocal(
    devolverConsumo(g, "v1", "Peça fisicamente devolvida", em, novoId),
  );
  assert.equal(saldoProduto(n, "p1"), 10);
  assert.equal(custosOS(n, "2026-0001"), 0);
  assert.equal(
    sincronizarConsumos(n, [os()], em, novoId).movimentosEstoque.length,
    n.movimentosEstoque.length,
  );
  assert.throws(
    () => devolverConsumo(n, "v1", "Repetido", em, novoId),
    /Não há consumo/,
  );
  n.pecasEstoque[0].suspenso = false;
  assert.equal(
    saldoProduto(sincronizarConsumos(n, [os()], em, novoId), "p1"),
    8,
  );
});
test("26: custo histórico é congelado, margem/mínimo usam produto atual e estorno conserva custo original", () => {
  const n = sincronizarConsumos(gestoque(), [os()], em, novoId);
  n.produtos[0].custoCentavos = 3000;
  n.produtos[0].minimo = 8;
  assert.equal(custosOS(n, "2026-0001"), 4000);
  assert.deepEqual(resumoProduto(n, n.produtos[0]), {
    saldo: 8,
    minimo: 8,
    baixo: true,
    margemCentavos: 2000,
    margemPercentual: 40,
  });
  const devolvido = validarGestaoLocal(
    devolverConsumo(n, "v1", "Conferido", em, novoId),
  );
  assert.equal(devolvido.movimentosEstoque.at(-1).custoCentavos, 2000);
});
test("26: saldo negativo, estorno forjado, associação repetida e credenciais são rejeitados", () => {
  const corrompido = gestoque();
  corrompido.movimentosEstoque = null;
  assert.throws(() => validarGestaoLocal(corrompido), /Lista local inválida/);
  delete corrompido.movimentosEstoque;
  assert.throws(() => validarGestaoLocal(corrompido), /Lista local inválida/);
  const g = gestoque();
  g.movimentosEstoque[0].delta = -1;
  assert.throws(() => validarGestaoLocal(g), /Sinal/);
  const n = gestoque();
  n.pecasEstoque.push({ ...n.pecasEstoque[0], id: "outro" });
  assert.throws(() => validarGestaoLocal(n), /duplicado/);
  const c = gbase();
  c.contratos[0].senha = "nunca";
  assert.throws(() => validarGestaoLocal(c), /contratos/);
  const m = adicionarMovimentoManual(gestoque(), {
    id: "aj",
    produtoId: "p1",
    delta: -11,
    custoCentavos: 2000,
    tipo: "Ajuste",
    em,
    motivo: "Conferência",
  });
  assert.throws(() => validarGestaoLocal(m), /insuficiente/);
});
test("25/26: falha na segunda escrita reverte OS e gestão; falha no journal nem inicia", () => {
  const s = storage(),
    base = "qa";
  s.setItem(base, "[]");
  s.setItem(base + "_gestao_local_v1", JSON.stringify(gbase()));
  const h = s.getItem(base),
    g = s.getItem(base + "_gestao_local_v1"),
    set = s.setItem;
  let falhou = false;
  s.setItem = (k, v) => {
    if (k.endsWith("_gestao_local_v1") && !falhou) {
      falhou = true;
      throw new Error("quota");
    }
    set(k, v);
  };
  assert.throws(
    () =>
      executarTransacaoLocal(
        s,
        base,
        {
          historicoEsperado: h,
          gestaoEsperada: g,
          gestaoNova: JSON.stringify(gestaoVazia()),
        },
        () => s.setItem(base, '[{"numero":"2026-0001"}]'),
      ),
    /anteriores recuperados/,
  );
  assert.equal(s.getItem(base), h);
  assert.equal(s.getItem(base + "_gestao_local_v1"), g);
  s.setItem = () => {
    throw new Error("sem espaço");
  };
  let chamado = false;
  assert.throws(
    () =>
      executarTransacaoLocal(
        s,
        base,
        { historicoEsperado: h, gestaoEsperada: g, gestaoNova: "{}" },
        () => {
          chamado = true;
        },
      ),
    /sem espaço/,
  );
  assert.equal(chamado, false);
});
test("25/26: interrupção conserva journal e recovery restaura bytes anteriores antes de exportar", () => {
  const s = storage(),
    base = "qa";
  s.setItem(base, "[]");
  s.setItem(
    base + ":transacao-gestao",
    JSON.stringify({ formato: 1, antes: ["[]", null] }),
  );
  assert.throws(() => lerBaseCompleta(s, base), /transação local interrompida/);
  const set = s.setItem;
  s.setItem = () => {
    throw new Error("negado");
  };
  assert.throws(() => recuperarTransacaoLocal(s, base), /negado/);
  assert.ok(s.getItem(base + ":transacao-gestao"));
  s.setItem = set;
  assert.equal(recuperarTransacaoLocal(s, base), true);
  assert.equal(s.getItem(base + "_gestao_local_v1"), null);
  assert.equal(lerBaseCompleta(s, base).length, 6);
});
test("25/26: backup v4 e restauração preservam contratos, períodos, custo e movimentos; versão 3 continua legível", async () => {
  const p = gerar(gbase());
  let g = validarGestaoLocal({
    ...p.dados,
    produtos: gestoque().produtos,
    pecasEstoque: gestoque().pecasEstoque,
    movimentosEstoque: gestoque().movimentosEstoque,
  });
  g = validarGestaoLocal(sincronizarConsumos(g, [os()], em, novoId));
  const b = await criarBackupCompleto(
    [
      JSON.stringify([os()]),
      null,
      null,
      null,
      JSON.stringify({ formato: 1, itens: clientes }),
      JSON.stringify(g),
    ],
    "homologacao",
  );
  assert.equal(b.versao, 4);
  const payload = await validarBackupCompleto(b),
    s = storage();
  restaurarBaseCompleta(s, "qa", payload, lerBaseCompleta(s, "qa"));
  const r = await criarBackupCompleto(lerBaseCompleta(s, "qa"), "qa");
  assert.deepEqual(r.payload.gestaoLocal, g);
  assert.equal(gerar(r.payload.gestaoLocal, []).criadas.length, 0);
  const antigo = await criarBackupCompleto(
    ["[]", null, null, null, null],
    "qa",
  );
  antigo.versao = 3;
  for (const k of [
    "contratos",
    "geracoes",
    "produtos",
    "pecasEstoque",
    "movimentosEstoque",
  ])
    delete antigo.payload.gestaoLocal[k];
  antigo.sha256 = await require("../utils.mjs").sha256(
    JSON.stringify(antigo.payload),
  );
  assert.deepEqual(
    (await validarBackupCompleto(antigo)).gestaoLocal,
    gestaoVazia(),
  );
});
