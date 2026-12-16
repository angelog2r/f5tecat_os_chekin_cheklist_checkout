const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const {
  mascararHorario,
  normalizarHorario,
} = require("../modules/aplicacao/calendario.mjs");
const { paginarSetoresA4 } = require("../modules/paginacao-a4.mjs");

test("2: máscara e normalização HH:MM completam sozinhas e nunca guardam hora inválida", () => {
  for (const [entrada, esperado] of [
    ["9", "09:00"],
    ["7", "07:00"],
    ["930", "09:30"],
    ["0930", "09:30"],
    ["17", "17:00"],
    ["13", "13:00"],
    ["12", "12:00"],
    ["073", "07:30"],
    ["25", "23:00"],
  ])
    assert.equal(normalizarHorario(entrada), esperado);
  for (const [entrada, esperado] of [
    ["9", "09"],
    ["730", "07:30"],
    ["0930", "09:30"],
    ["13", "13"],
    ["25", "23"],
    ["9000000000", "09:00"],
    ["ab09c30xyz", "09:30"],
    ["2460", "23:59"],
    ["0785", "07:59"],
    ["075", "07:5"],
  ])
    assert.equal(mascararHorario(entrada), esperado);
  // Nunca pode restar um horário fora de 00:00–23:59 no campo.
  for (const entrada of ["90:00", "9000", "2460", "0785", "9999", "3", "2530"])
    assert.match(
      mascararHorario(entrada),
      /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$|^[0-2][0-9]$/,
      `mascarar(${entrada})`,
    );
});
test("1/3/4/5/6/7/8: estrutura preserva IDs e ordem aprovada, sem botão de salvar", (t) => {
  const { doc, w } = app();
  t.after(() => w.close());
  const antes = (a, b) =>
    assert.ok(
      doc.getElementById(a).compareDocumentPosition(doc.getElementById(b)) & 4,
      `${a} antes de ${b}`,
    );
  antes("cor", "defeito");
  antes("defeito", "senha");
  antes("comodatoMarca", "comodatoModelo");
  antes("comodatoModelo", "comodatoCor");
  antes("comodatoCor", "comodatoFotoFrente");
  antes("areaComodato", "confirmacaoAgendamentoField");
  antes("areaBotaoPropostaAgendamento", "aparelhoRecebido");
  antes("aparelhoRecebido", "fotosEntrada");
  antes("confirmacaoComodatoRecolhido", "grupoEstadoComodatoDevolucao");
  antes("grupoEstadoComodatoDevolucao", "comodatoDevFrente");
  antes("comodatoDevIMEI", "comodatoObsDevolucao");
  antes("comodatoObsDevolucao", "resolucaoAvaria");
  assert.equal(doc.getElementById("formaPagamento").value, "PIX");
  assert.equal(doc.getElementById("salvarOSLocal"), null);
  assert.equal(doc.querySelectorAll("#comodatoMarca").length, 1);
  assert.equal(doc.getElementById("comodatoObservacao").required, false);
  assert.equal(doc.getElementById("senha").type, "password");
  assert.equal(doc.getElementById("acessoTecnico").open, false);
});
test("2: todos os dias podem ser agendados, relógio e faixa comercial continuam válidos", (t) => {
  const { w } = app();
  t.after(() => w.close());
  for (const dia of ["2027-12-25", "2027-12-26", "2027-03-26"])
    assert.equal(w.avisoDiaComercial(dia), "");
  for (const h of [
    "00:00",
    "08:59",
    "17:01",
    "23:00",
    "24:00",
    "09:60",
    "9000000000",
  ])
    assert.equal(w.horarioComercial(h), false, h);
  for (const h of ["09:00", "09:30", "17:00"])
    assert.equal(w.horarioComercial(h), true);
});
test("9: setores curtos cabem juntos; setor sem espaço muda inteiro e longo repete título sem dividir blocos", () => {
  let pagina = 1;
  const textos = [],
    blocos = [];
  const doc = {
    setFillColor() {},
    rect() {},
    setFontSize() {},
    setFont() {},
    text(t) {
      textos.push([pagina, t]);
    },
    addPage() {
      pagina++;
    },
  };
  const setor = (titulo, alturas) => ({
    titulo,
    blocos: alturas.map((altura) => ({
      altura,
      desenhar(y) {
        blocos.push({ pagina, titulo, y, altura });
      },
    })),
  });
  paginarSetoresA4(
    doc,
    [setor("A", [20]), setor("B", [25]), setor("C", [60, 60, 60, 60, 60])],
    200,
  );
  assert.equal(blocos[0].pagina, 1);
  assert.equal(blocos[1].pagina, 1);
  assert.ok(textos.some(([, t]) => t === "C (continuação)"));
  for (const b of blocos) assert.ok(b.y + b.altura <= 270);
  const pequenos = [];
  paginarSetoresA4(
    doc,
    [
      {
        titulo: "INTEIRO",
        blocos: [
          {
            altura: 50,
            desenhar(y) {
              pequenos.push(y);
            },
          },
        ],
      },
    ],
    230,
  );
  assert.deepEqual(pequenos, [23]);
});
test("5: falha real de gravação é visível sem abrir rede ou WhatsApp", async (t) => {
  const { doc, w } = app();
  t.after(() => w.close());
  w.open = () => {
    throw Error("não compartilhar");
  };
  const original = w.Storage.prototype.setItem;
  w.Storage.prototype.setItem = () => {
    throw Error("QuotaExceededError");
  };
  t.after(() => {
    w.Storage.prototype.setItem = original;
  });
  doc.getElementById("cliente").value = "Fictício";
  doc
    .getElementById("cliente")
    .dispatchEvent(new w.Event("input", { bubbles: true }));
  await new Promise((resolve) => setTimeout(resolve, 700));
  assert.equal(
    doc.getElementById("salvarOSLocalAviso").classList.contains("hidden"),
    false,
  );
  assert.match(doc.getElementById("salvarOSLocalAviso").textContent, /falhou/);
});
test("7: Pix inicial é sugestão; dinheiro/cartão recalculam e restauração não troca forma escolhida", (t) => {
  const { doc, w } = app();
  t.after(() => w.close());
  assert.equal(doc.getElementById("formaPagamento").value, "PIX");
  w.alternarModo("os", true);
  w.eval(
    'registrosOS = [{id:"p",categoria:"Serviço",descricao:"Serviço fictício",quantidade:1,valor:100}]',
  );
  doc.getElementById("formaPagamento").value = "Dinheiro";
  doc.getElementById("precisaTroco").value = "Sim";
  doc.getElementById("valorTroco").value = "150";
  w.atualizarCamposPagamento();
  assert.equal(w.obterDadosPagamento().totalFinal, 100);
  assert.equal(w.obterDadosPagamento().precisaTroco, true);
  doc.getElementById("formaPagamento").value = "Cartão de Crédito";
  w.popularParcelas();
  doc.getElementById("parcelasCartao").value = "18";
  doc.getElementById("taxaCartao").value = "10";
  w.atualizarCamposPagamento();
  assert.equal(w.obterDadosPagamento().parcelas, 18);
  assert.ok(w.obterDadosPagamento().totalFinal > 100);
  const os = require("./helpers/qaqc-fixture.cjs").fixture("Em Manutenção");
  os.pagamento = { forma: "Dinheiro", total: 50 };
  w.setHistorico([os]);
  w.carregarOSNoFormulario(os.numero);
  assert.equal(doc.getElementById("formaPagamento").value, "Dinheiro");
});
