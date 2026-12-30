const test = require("node:test");
const assert = require("node:assert/strict");
const {
  gestaoVazia,
  validarGestaoLocal,
  lerGestaoLocal,
  gravarGestaoLocal,
  vincularOS,
  adicionarComentario,
  registrarAvaliacao,
  resumoClienteLocal,
  projetarKanban,
  calendarioMensal,
  mensagemManualLocal,
} = require("../modules/gestao-local.mjs");
const {
  criarBackupCompleto,
  validarBackupCompleto,
  lerBaseCompleta,
  restaurarBaseCompleta,
  recuperarRestauracaoCompleta,
} = require("../modules/backup-completo.mjs");
const { validarClientes } = require("../modules/clientes-importacao.mjs");
const { fixture } = require("./helpers/qaqc-fixture.cjs");
const { sha256 } = require("../utils.mjs");
const em = "2026-12-03T12:00:00.000Z";
function storage() {
  const m = new Map();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}
function dados() {
  return {
    ...gestaoVazia(),
    aparelhos: [
      {
        id: "a1",
        clienteId: "c1",
        tipo: "PC / Notebook",
        marca: "Sintética",
        modelo: "QA",
        cor: "Preto",
        estadoEntrada: "Risco na tampa",
      },
    ],
    vinculos: [{ numero: "2026-0001", clienteId: "c1", aparelhoId: "a1" }],
    comentarios: [
      {
        id: "co1",
        numero: "2026-0001",
        texto: "SOMENTE-INTERNO-NAO-ENVIAR",
        em,
      },
    ],
    agenda: [
      {
        id: "ag1",
        numero: "2026-0001",
        tipo: "Visita",
        inicio: "2026-12-10T14:30",
        observacao: "Conferir local",
      },
    ],
    avaliacoes: [
      { numero: "2026-0001", nota: 4, comentario: "Bom atendimento", em },
    ],
  };
}
function ordem(status = "Concluído") {
  const os = fixture(status);
  os.fotos = { checkin: [], checkout: [] };
  return os;
}

test("fase 2: contratos estritos excluem senha, padrão e IMEI de aparelhos e backup", () => {
  for (const chave of ["senha", "padrao", "imei", "serial"]) {
    const g = dados();
    g.aparelhos[0][chave] = "NUNCA";
    assert.throws(() => validarGestaoLocal(g), /Registro local inválido/);
  }
  for (const transformar of [
    (g) => {
      g.comentarios[0].em = "errado";
    },
    (g) => {
      g.agenda[0].inicio = "2026-02-30T12:30";
    },
    (g) => {
      g.agenda[0].inicio = "2026-12-10T25:00";
    },
    (g) => {
      g.avaliacoes[0].nota = 6;
    },
    (g) => {
      g.vinculos[0].clienteId = "outro";
    },
    (g) => {
      g.comentarios.push({ ...g.comentarios[0] });
    },
  ]) {
    const g = dados();
    transformar(g);
    assert.throws(() => validarGestaoLocal(g));
  }
  assert.deepEqual(validarGestaoLocal(dados()), dados());
});
test("fase 2: gravação detecta outra aba e falha de quota preserva base original", () => {
  const s = storage();
  const l = lerGestaoLocal(s, "qa");
  gravarGestaoLocal(s, "qa", dados(), l.raw);
  assert.throws(
    () => gravarGestaoLocal(s, "qa", gestaoVazia(), null),
    /outra aba/,
  );
  const antes = lerGestaoLocal(s, "qa");
  s.setItem = () => {
    throw new Error("QuotaExceededError");
  };
  assert.throws(
    () => gravarGestaoLocal(s, "qa", gestaoVazia(), antes.raw),
    /Quota/,
  );
  assert.deepEqual(lerGestaoLocal(s, "qa").dados, dados());
});
test("fase 2: vínculo não reescreve snapshots e aparelho guarda histórico estável", () => {
  const os = ordem();
  const antes = JSON.stringify(os);
  const g = vincularOS({ ...dados(), vinculos: [] }, os, "c1", "a1");
  assert.throws(() => vincularOS(g, os, "c2"), /já possui vínculo/);
  g.aparelhos[0].modelo = "Editado posteriormente";
  assert.equal(JSON.stringify(os), antes);
  assert.equal(
    resumoClienteLocal(g, "c1", [os]).historico[0].aparelho.modelo,
    "Modelo",
  );
});
test("fase 2: comentários e avaliação são internos, sem acrescentar dados à OS", () => {
  const os = ordem();
  const antes = JSON.stringify(os);
  let g = adicionarComentario(gestaoVazia(), os, {
    id: "co1",
    texto: "INTERNO",
    em,
  });
  g = registrarAvaliacao(g, os, { nota: 5, comentario: "Ótimo", em });
  assert.equal(g.avaliacoes[0].nota, 5);
  assert.throws(
    () =>
      registrarAvaliacao(g, ordem("Em Manutenção"), {
        nota: 5,
        comentario: "",
        em,
      }),
    /após encerrar/,
  );
  assert.equal(JSON.stringify(os), antes);
  assert.ok(!mensagemManualLocal(os, "Pronto").includes("INTERNO"));
});
test("fase 2: quadro com todas as etapas do fluxo + legado, filtros e parada paralela", () => {
  const a = ordem("Em Diagnóstico"),
    b = { ...ordem("Status antigo"), numero: "2026-0002" };
  a.operacao = {
    prazo: "2026-12-01",
    paradas: [{ inicio: em, motivo: "Aguardando informação" }],
  };
  const antes = JSON.stringify([a, b]);
  const quadro = projetarKanban([a, b], {
    agora: new Date("2026-12-05T12:00:00Z"),
  });
  assert.equal(quadro.length, 15);
  const emAnalise = quadro.find((c) => c.etapa === "Em análise");
  assert.equal(emAnalise.ordens.length, 1);
  assert.equal(emAnalise.centavos, 5000);
  assert.equal(quadro.at(-1).ordens.length, 1);
  assert.equal(
    emAnalise.ordens[0].resumo.parada.motivo,
    "Aguardando informação",
  );
  assert.equal(
    projetarKanban([a, b], { apenas: "Paradas" }).flatMap((c) => c.ordens)
      .length,
    1,
  );
  assert.equal(
    projetarKanban([a, b], { busca: "inexistente" }).flatMap((c) => c.ordens)
      .length,
    0,
  );
  assert.equal(JSON.stringify([a, b]), antes);
});
test("item 4: pré-check-in e recebido nas colunas certas; desconhecido só em Outros", () => {
  const pre = ordem("Pré-Check-in Recebido");
  pre.numero = "2026-1001";
  const rec = ordem("Recebido na Bancada");
  rec.numero = "2026-1002";
  const desc = ordem("Status antigo");
  desc.numero = "2026-1003";
  const q = projetarKanban([pre, rec, desc], {
    agora: new Date("2026-12-05T12:00:00Z"),
  });
  const porEtapa = Object.fromEntries(
    q.map((c) => [c.etapa, c.ordens.map((o) => o.os.numero)]),
  );
  assert.deepEqual(porEtapa["Pré-check-in"], ["2026-1001"]);
  assert.deepEqual(porEtapa["Recebido"], ["2026-1002"]);
  assert.deepEqual(porEtapa["Outros estados / legados"], ["2026-1003"]);
  for (const c of q.slice(0, -1))
    assert.ok(!c.ordens.some((o) => o.os.numero === "2026-1003"));
});

test("fase 2: calendário mensal combina agenda e OS sem alterar nenhuma origem", () => {
  const g = dados(),
    os = ordem();
  os.checkout.dataHoraAgendamento = "2026-12-11T10:00";
  const antes = JSON.stringify([g, os]);
  const dias = calendarioMensal(g, [os], "2026-12");
  assert.equal(dias.length, 31);
  assert.equal(dias[9].eventos[0].tipo, "Visita");
  assert.equal(dias[10].eventos[0].origem, "Agendamento salvo na OS");
  assert.equal(calendarioMensal(gestaoVazia(), [], "2028-02").length, 29);
  assert.equal(JSON.stringify([g, os]), antes);
  assert.throws(() => calendarioMensal(g, [], "2026-13"), /mês válido/);
});
test("fase 2: mensagens são manuais, sem dados internos e não inventam quitação", () => {
  const os = ordem();
  const antes = JSON.stringify(os);
  assert.match(mensagemManualLocal(os, "Pronto"), /não confirma pagamento/);
  assert.match(mensagemManualLocal(os, "Pagamento"), /50,00/);
  assert.throws(
    () => mensagemManualLocal(ordem("Recebido na Bancada"), "Pronto"),
    /etapa Pronto/,
  );
  os.financeiro = {
    quitacao: {
      id: "q1",
      data: "2026-12-03",
      forma: "PIX",
      parcelas: 1,
      centavos: 5000,
    },
  };
  assert.throws(() => mensagemManualLocal(os, "Pagamento"), /saldo|financeir/i);
  delete os.financeiro;
  assert.equal(JSON.stringify(os), antes);
});
test("fase 2: e-mail opcional preserva importação antiga e rejeita endereço inválido", () => {
  const c = {
    id: "c1",
    nome: "Cliente fictício",
    cpf: "0",
    telefone: "51999990000",
    telefoneAdicional: "",
    endereco: "",
  };
  assert.deepEqual(validarClientes([c]), [c]);
  assert.equal(
    validarClientes([{ ...c, email: "qa@example.invalid" }])[0].email,
    "qa@example.invalid",
  );
  assert.throws(() => validarClientes([{ ...c, email: "inválido" }]), /E-mail/);
});
test("fase 2: backup v4 restaura conjunto completo, incluindo todos os novos dados", async () => {
  const os = ordem(),
    c = {
      id: "c1",
      nome: "Fictício",
      cpf: "0",
      telefone: "",
      telefoneAdicional: "",
      endereco: "",
      email: "qa@example.invalid",
    };
  const b = await criarBackupCompleto(
    [
      JSON.stringify([os]),
      null,
      null,
      null,
      JSON.stringify({ formato: 1, itens: [c] }),
      JSON.stringify(dados()),
    ],
    "homologacao",
  );
  assert.equal(b.versao, 4);
  const p = await validarBackupCompleto(b),
    s = storage();
  restaurarBaseCompleta(s, "qa", p, lerBaseCompleta(s, "qa"));
  const restaurado = await criarBackupCompleto(
    lerBaseCompleta(s, "qa"),
    "homologacao",
  );
  assert.deepEqual(restaurado.payload, {
    ...b.payload,
    sequencias: { 2026: 1 },
  });
  assert.deepEqual(restaurado.payload.ordens[0].fotos, os.fotos);
  assert.equal(s.getItem("qa:restauracao-completa"), null);
});
test("fase 2: backup v2 continua legível e journal v3 desfaz seis chaves", async () => {
  const b = await criarBackupCompleto(["[]", null, null, null, null], "antigo");
  b.versao = 2;
  delete b.payload.gestaoLocal;
  b.sha256 = await sha256(JSON.stringify(b.payload));
  assert.deepEqual((await validarBackupCompleto(b)).gestaoLocal, gestaoVazia());
  const s = storage(),
    antes = ["[]", null, null, "{}", null, JSON.stringify(dados()), null];
  s.setItem("qa:restauracao-completa", JSON.stringify({ versao: 3, antes }));
  assert.equal(recuperarRestauracaoCompleta(s, "qa"), true);
  assert.deepEqual(lerBaseCompleta(s, "qa"), antes);
});
