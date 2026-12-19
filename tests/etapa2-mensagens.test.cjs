const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { app } = require("./helpers/app.cjs");
const { fixture } = require("./helpers/qaqc-fixture.cjs");
const { itensHardwareDaOS } = require("../modules/atendimento-dados.mjs");
const {
  mensagemManualLocal,
  gestaoVazia,
} = require("../modules/gestao-local.mjs");
const amostras = [];
const instante = "2026-12-03T12:00:00Z";
const segredo = "SENHA-TRANSITORIA-SINTETICA-ETAPA2";
function abrir(t, tipo, cancelada = false) {
  const a = app();
  t.after(() => a.dom.window.close());
  const os = fixture(cancelada ? "Reprovado" : "Em Manutenção");
  os.cliente.nome = "Cliente fictício de revisão";
  os.aparelho = {
    tipo,
    marca: "Marca fictícia",
    modelo: tipo === "Smartphone" ? "Telefone QA" : "Notebook QA",
    cor: "Preto",
    defeito: "Falha na carcaça relatada pelo cliente",
  };
  os.diagnostico.statusReparo = cancelada ? "Cancelamento" : "Aprovado";
  os.checklist = {
    perfil: tipo === "Smartphone" ? "movel" : "pc",
    hw: {},
    out: {},
  };
  itensHardwareDaOS(os).forEach((_, i) => {
    os.checklist.hw[`hw_${i}`] = i === 0 ? "Defeito" : "OK";
    os.checklist.out[`out_${i}`] = cancelada
      ? i === 0
        ? "Defeito"
        : "Não Testado"
      : "OK";
  });
  const reparo = [
    {
      id: "carcaca",
      categoria: "Peça",
      descricao: "Carcaça",
      quantidade: 1,
      valor: 100,
    },
    {
      id: "revisao",
      categoria: "Serviço",
      descricao: "Revisão de bancada",
      quantidade: 1,
      valor: 50,
    },
  ];
  os.registros = cancelada
    ? [
        {
          id: "taxa_diagnostico",
          categoria: "Serviço",
          descricao: "Taxa de Diagnóstico",
          quantidade: 1,
          valor: 50,
        },
      ]
    : reparo;
  os.pagamento = { forma: "PIX", total: cancelada ? 50 : 150 };
  os.preOrcamento = {
    enviado: false,
    registrosOriginais: reparo,
    registrosCancelados: cancelada ? reparo : [],
  };
  os.checkout.servicosRealizados = cancelada
    ? "Devolução sem reparo após diagnóstico"
    : "Troca de carcaça e revisão de bancada";
  os.checkout.laudoSaidaEnviado = false;
  os.checkout.laudoSaidaSalvoLocal = true;
  os.fotos = {
    checkin: [],
    checkout: [],
    indices: { checkin: {}, checkout: {} },
  };
  a.w.setHistorico([os]);
  a.w.carregarOSNoFormulario(os.numero);
  a.w.alternarModo("checkout", true);
  a.doc.getElementById("senha").value = segredo;
  const gestao = gestaoVazia();
  gestao.comentarios = [
    {
      id: "c1",
      numero: os.numero,
      texto: "COMENTARIO-INTERNO-ETAPA2",
      em: instante,
    },
  ];
  a.w.localStorage.setItem(
    "f5tec_os_history_v1_gestao_local_v1",
    JSON.stringify(gestao),
  );
  return { ...a, os };
}
function guardar(w, titulo, texto) {
  let seguro = texto.replaceAll(segredo, "[senha sintética omitida]");
  for (const k of [
    "pix",
    "telefoneContato",
    "cnpj",
    "enderecoEmpresa",
    "linkAvaliacaoGoogle",
  ]) {
    const v = w.CFG[k];
    if (typeof v === "string" && v)
      seguro = seguro.replaceAll(v, "[configuração da assistência omitida]");
  }
  for (const v of [
    w.CFG.numeroWhatsapp,
    ...Object.values(w.CFG.redesSociais),
  ]) {
    if (typeof v === "string" && v)
      seguro = seguro.replaceAll(v, "[contato da assistência omitido]");
  }
  assert.ok(!seguro.includes(segredo));
  assert.ok(!seguro.includes(w.CFG.numeroWhatsapp));
  amostras.push({ titulo, texto: seguro });
}
function conferir(texto, tecnico = false) {
  assert.equal(typeof texto, "string");
  assert.ok(texto.trim().length > 20);
  assert.doesNotMatch(
    texto,
    /\uFFFD|\bNaN\b|\bundefined\b|\bInfinity\b|1969|1970|F5\s*Tech\b|COMENTARIO-INTERNO-ETAPA2/i,
  );
  if (!tecnico) assert.ok(!texto.includes(segredo));
}
for (const tipo of ["Smartphone", "PC / Notebook"]) {
  test(`modelos de cadastro, diagnóstico, orçamento, aprovação, saída, histórico e termos: ${tipo}`, (t) => {
    const { w, os } = abrir(t, tipo);
    const antes = JSON.stringify(w.getHistorico());
    const modelos = [
      ["Pré-check-in técnico", w.gerarMensagemCheckin(""), true],
      ["Diagnóstico e pré-orçamento", w.gerarMensagemTecnico(os.numero)],
      ["Orçamento para aprovação", w.gerarMensagemOrcamento(os.numero)],
      ["Aprovação registrada", w.gerarMensagemAprovacao(os.numero)],
      [
        "Laudo de saída e combinação de entrega",
        w.gerarMensagemLaudoSaida(os.numero),
      ],
      [
        "Histórico final aprovado",
        w.gerarMensagemCheckout(os.numero, instante),
      ],
      ["Termos separados", w.gerarMensagemTermosCompletos(os)],
      ["Resumo de coleta pendente", w.resumoAgendamentoColeta()],
      ["Resposta ao agendamento de entrega", w.resumoRespostaEntrega()],
    ];
    for (const [nome, texto, tecnico] of modelos) {
      conferir(texto, tecnico);
      if (tipo !== "Smartphone" && nome !== "Termos separados")
        assert.doesNotMatch(texto, /comodato|aparelho reserva/i);
      guardar(w, `${tipo} — ${nome}`, texto);
    }
    assert.match(modelos[2][1], /responda.*POSITIVAMENTE/);
    assert.doesNotMatch(
      modelos[3][1],
      /pagamento recebido|quitado|recebemos seu pagamento/i,
    );
    assert.match(modelos[4][1], /COMO DESEJA RECEBER/);
    assert.match(
      modelos[5][1],
      /HISTÓRICO DE ATENDIMENTO|HIST.RICO DE ATENDIMENTO/,
    );
    assert.equal(
      JSON.stringify(w.getHistorico()),
      antes,
      "gerar prévias não pode gravar nem compartilhar",
    );
  });
  test(`recusa e devolução não afirmam reparo, aprovação integral ou garantia: ${tipo}`, (t) => {
    const { w, os } = abrir(t, tipo, true);
    for (const [nome, texto] of [
      ["Cancelamento sem reparo", w.gerarMensagemCancelamento(os.numero)],
      ["Saída sem reparo", w.gerarMensagemLaudoSaida(os.numero)],
      [
        "Histórico final cancelado",
        w.gerarMensagemCheckout(os.numero, instante),
      ],
    ]) {
      conferir(texto);
      assert.doesNotMatch(
        texto,
        /Todos os itens listados foram incluídos|\*GARANTIA\*/,
      );
      assert.match(texto, /sem reparo|nenhum reparo|cancelado/i);
      if (tipo !== "Smartphone")
        assert.doesNotMatch(texto, /comodato|aparelho reserva/i);
      guardar(w, `${tipo} — ${nome}`, texto);
    }
  });
  test(`desistência anterior ao recebimento não fabrica posse, reparo ou comodato PC: ${tipo}`, (t) => {
    const { w, doc } = abrir(t, tipo, true);
    doc.getElementById("aparelhoRecebido").value = "Não";
    const texto = w.mensagemDesistencia("2026-0001");
    conferir(texto);
    assert.match(texto, /Não recebemos o aparelho/);
    assert.match(texto, /Não há aparelho a devolver/);
    if (tipo !== "Smartphone") assert.doesNotMatch(texto, /comodato/i);
    guardar(w, `${tipo} — Desistência antes do recebimento`, texto);
  });
}
test("pronto/pagamento: guardas de situação, dados mínimos e nenhuma quitação implícita", () => {
  const os = fixture("Check-out Concluído");
  os.pagamento.total = 150;
  os.cliente.nome = "Cliente fictício";
  for (const tipo of ["Pronto", "Pagamento"]) {
    const antes = JSON.stringify(os),
      texto = mensagemManualLocal(os, tipo);
    conferir(texto);
    assert.equal(JSON.stringify(os), antes);
    amostras.push({ titulo: `Aviso manual — ${tipo}`, texto });
  }
  assert.throws(
    () => mensagemManualLocal({ ...os, status: "Em Manutenção" }, "Pronto"),
    /etapa Pronto/,
  );
  assert.throws(
    () => mensagemManualLocal({ ...os, pagamento: { total: 0 } }, "Pagamento"),
    /saldo/,
  );
});
test("mensagem de pré-orçamento não transforma preço A definir em total parcial", (t) => {
  const { w } = abrir(t, "PC / Notebook");
  const texto = w.secaoPreOrcamento([
    {
      id: "x",
      categoria: "Peça",
      descricao: "Carcaça",
      quantidade: 1,
      valor: 0,
    },
    {
      id: "y",
      categoria: "Serviço",
      descricao: "Revisão",
      quantidade: 1,
      valor: 50,
    },
  ]);
  assert.match(texto, /TOTAL ESTIMADO: A definir/);
  conferir(texto);
  guardar(w, "Pré-orçamento — preço ainda indefinido", texto);
});
test.after(() => {
  const pastaAmostras = require("node:os").tmpdir() + "/f5tec-evidencias";
  fs.mkdirSync(pastaAmostras, { recursive: true });
  fs.writeFileSync(
    pastaAmostras + "/ETAPA-2-AMOSTRAS-MENSAGENS.md",
    [
      "# F5 Tec — amostras sintéticas dos modelos de mensagens",
      "Geradas pelos módulos reais em fixture instrumentada de teste. Não são mensagens enviadas nem prova de aceite, pagamento ou atendimento real. Dados fictícios; senha transitória e configuração da assistência omitidas. As amostras de agendamento representam os estados indicados, não promessas de confirmação automática. Fotos/links/anexos não integram esta revisão.",
      ...amostras.map((a) => `## ${a.titulo}\n\n~~~text\n${a.texto}\n~~~`),
    ].join("\n\n") + "\n",
  );
});
