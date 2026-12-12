const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { criarBancoNuvem } = require("./helpers/nuvem-banco.cjs");
const { validarHistorico } = require("../utils.mjs");
const {
  registrarQuitacaoOS,
  corrigirQuitacaoOS,
} = require("../modules/financeiro.mjs");
test("backend preserva pagamento omitido e só permite correção com original; retry é idempotente", async (t) => {
  const b = await criarBancoNuvem();
  t.after(() => b.db.close());
  const os = validarHistorico([
    {
      numero: "2026-9901",
      status: "Em Diagnóstico",
      cliente: { nome: "Pessoa fictícia" },
      aparelho: { modelo: "QA" },
      pagamento: { total: 100 },
      registros: [],
    },
  ])[0];
  os.financeiro = registrarQuitacaoOS(os, {
    id: "q1",
    forma: "PIX",
    parcelas: 1,
    data: "2026-12-03",
    taxaOperadoraCentavos: 0,
  });
  let atual = await b.api.rpc("f5_salvar_os", {
    p_empresa: b.empresa,
    p_os: null,
    p_revisao: 0,
    p_dados: os,
    p_mutacao: randomUUID(),
  });
  const salvar = (dados, operacao = randomUUID()) =>
    b.api.rpc("f5_salvar_os", {
      p_empresa: b.empresa,
      p_os: atual.id,
      p_revisao: atual.revisao,
      p_dados: dados,
      p_mutacao: operacao,
    });
  const sem = structuredClone(os);
  delete sem.financeiro;
  atual = await salvar(sem);
  assert.equal(
    (await b.api.rpc("f5_ler_ordens", { p_empresa: b.empresa }))[0].dados
      .financeiro.quitacao.centavos,
    10000,
  );
  const trocada = structuredClone(os);
  trocada.financeiro.quitacao.centavos = 1;
  await assert.rejects(salvar(trocada), /sem correção/);
  const corrigida = structuredClone(os);
  corrigida.financeiro = corrigirQuitacaoOS(os, {
    id: "c1",
    motivo: "Valor digitado incorretamente",
    registradoEm: "2026-12-03T15:00:00Z",
  });
  const operacao = randomUUID(),
    pedido = {
      p_empresa: b.empresa,
      p_os: atual.id,
      p_revisao: atual.revisao,
      p_dados: corrigida,
      p_mutacao: operacao,
    };
  atual = await b.api.rpc("f5_salvar_os", pedido);
  assert.deepEqual(await b.api.rpc("f5_salvar_os", pedido), atual);
  await assert.rejects(
    b.api.rpc("f5_salvar_os", {
      ...pedido,
      p_dados: { ...corrigida, status: "Em Orçamento" },
    }),
    /reutilizado/,
  );
  const apagada = structuredClone(corrigida);
  apagada.financeiro = { versao: 1 };
  await assert.rejects(salvar(apagada), /Correções.*imutáveis/);
  const remoto = (
    await b.api.rpc("f5_ler_ordens", { p_empresa: b.empresa })
  )[0];
  assert.equal(
    remoto.dados.financeiro.correcoes[0].anterior.quitacao.centavos,
    10000,
  );
  assert.equal(remoto.dados.financeiro.quitacao, undefined);
});
test("backend recusa desconto/quantidade inválidos sem gravar OS parcial e protege manuais anteriores", async (t) => {
  const b = await criarBancoNuvem();
  t.after(() => b.db.close());
  const os = {
    numero: "2026-9901",
    cliente: { nome: "QA" },
    aparelho: { modelo: "QA" },
    registros: [
      {
        categoria: "Serviço",
        descricao: "QA",
        quantidade: 1,
        valor: 100,
        desconto: 101,
      },
    ],
  };
  for (const item of [
    os.registros[0],
    { ...os.registros[0], desconto: -1 },
    { ...os.registros[0], desconto: 0, quantidade: 1.5 },
    { ...os.registros[0], desconto: 0.001 },
  ])
    await assert.rejects(
      b.api.rpc("f5_salvar_os", {
        p_empresa: b.empresa,
        p_os: null,
        p_revisao: 0,
        p_dados: { ...os, registros: [item] },
        p_mutacao: randomUUID(),
      }),
      /inválid/,
    );
  assert.deepEqual(
    await b.api.rpc("f5_ler_ordens", { p_empresa: b.empresa }),
    [],
  );
  const manual = {
    id: "d1",
    tipo: "despesa",
    centavos: 100,
    forma: "PIX",
    categoria: "QA",
    observacao: "",
    vinculo: "",
    data: "2026-12-03",
  };
  const args = {
    p_empresa: b.empresa,
    p_tipo: "manuais",
    p_revisao: 0,
    p_dados: [manual],
    p_mutacao: randomUUID(),
  };
  await b.api.rpc("f5_salvar_base", args);
  await assert.rejects(
    b.api.rpc("f5_salvar_base", {
      ...args,
      p_revisao: 1,
      p_dados: [],
      p_mutacao: randomUUID(),
    }),
    /manual anterior/,
  );
  const nova = {
    ...manual,
    correcao: {
      id: "c1",
      motivo: "Correção do lançamento errado",
      registradoEm: "2026-12-03T15:00:00Z",
    },
  };
  assert.equal(
    await b.api.rpc("f5_salvar_base", {
      ...args,
      p_revisao: 1,
      p_dados: [nova],
      p_mutacao: randomUUID(),
    }),
    2,
  );
});
