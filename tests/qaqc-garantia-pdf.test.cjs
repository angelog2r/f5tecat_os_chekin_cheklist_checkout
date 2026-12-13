const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const { fixture } = require("./helpers/qaqc-fixture.cjs");
const cfg = require("../config.mjs").default;
function abrir(t, status = "Concluído") {
  const a = app();
  t.after(() => a.dom.window.close());
  a.w.setHistorico([fixture(status)]);
  return a;
}
for (const status of ["Concluído", "Cancelado", "Entregue", "Sem Reparo"])
  for (const formato of ["a4", "58mm"])
    test(`QA F01: PDF ${formato} sem edição em ${status} não altera um byte do histórico`, async (t) => {
      const { w, doc } = abrir(t, status);
      const antes = w.localStorage.getItem(cfg.storageKey);
      const garantia = w
        .calcularDataGarantia(w.getHistorico()[0])
        .toISOString();
      let gerados = 0;
      w.gerarPDFA4 = async () => gerados++;
      w.gerarPDFTermico = async () => gerados++;
      w.abrirMenuPDF("2026-0001");
      doc.querySelector(
        `input[name="formatoPDF"][value="${formato}"]`,
      ).checked = true;
      await w.aplicarEdicaoPDF();
      assert.equal(gerados, 1);
      assert.equal(w.localStorage.getItem(cfg.storageKey), antes);
      assert.equal(
        w.calcularDataGarantia(w.getHistorico()[0]).toISOString(),
        garantia,
      );
    });
for (const [campo, valor] of [
  ["editCliente", ""],
  ["editCpf", "11111111111"],
  ["editTelefone", "123"],
])
  test(`QA F02: PDF rejeita ${campo} inválido sem gravar ou gerar`, async (t) => {
    const { w, doc } = abrir(t);
    const antes = w.localStorage.getItem(cfg.storageKey);
    let gerados = 0;
    w.gerarPDFA4 = async () => gerados++;
    w.abrirMenuPDF("2026-0001");
    doc.getElementById(campo).value = valor;
    await assert.rejects(w.aplicarEdicaoPDF(), /Confira nome, CPF e telefones/);
    assert.equal(gerados, 0);
    assert.equal(w.localStorage.getItem(cfg.storageKey), antes);
    assert.equal(doc.getElementById("dialogoEditarPDF").open, true);
    assert.equal(doc.getElementById("btnSalvarPDF").disabled, false);
  });

test("QA F01/F04: edição válida fixa referência legada antes de atualizar; Entregue não reinicia prazo", async (t) => {
  const { w, doc } = abrir(t);
  const antes = w.getHistorico()[0];
  const garantia = w.calcularDataGarantia(antes).toISOString();
  w.gerarPDFA4 = async () => {};
  w.abrirMenuPDF(antes.numero);
  doc.getElementById("editTelefone").value = "(51) 98888-0000";
  await w.aplicarEdicaoPDF();
  const editado = w.getHistorico()[0];
  assert.equal(editado.encerradoEm, antes.atualizadoEm);
  assert.equal(editado.cliente.cpf, "0");
  assert.notEqual(editado.atualizadoEm, antes.atualizadoEm);
  w.alterarStatusOS(antes.numero, "Entregue");
  const entregue = w.getHistorico()[0];
  assert.equal(entregue.status, "Entregue");
  assert.equal(entregue.encerradoEm, antes.atualizadoEm);
  assert.equal(w.calcularDataGarantia(entregue).toISOString(), garantia);
  assert.deepEqual(entregue.pagamento, antes.pagamento);
  assert.deepEqual(entregue.diagnostico, antes.diagnostico);
  assert.deepEqual(entregue.checklist, antes.checklist);
});

test("QA F04: entrega direta de encerrada legada preserva referência e sobrevive ao backup/reload", (t) => {
  const { w } = abrir(t);
  const anterior = w.getHistorico()[0];
  w.alterarStatusOS(anterior.numero, "Entregue");
  const persistido = w.localStorage.getItem(cfg.storageKey);
  const b = app({ storage: { [cfg.storageKey]: persistido } });
  t.after(() => b.dom.window.close());
  const importado = b.w.validarHistorico(JSON.parse(persistido))[0];
  assert.equal(importado.encerradoEm, anterior.atualizadoEm);
  assert.equal(
    b.w.calcularDataGarantia(importado).toISOString(),
    w.calcularDataGarantia(anterior).toISOString(),
  );
});

test("QA: formulário registra primeiro fechamento e preserva a data ao salvar novamente", async (t) => {
  const { w } = abrir(t, "Check-out Concluído");
  w.carregarOSNoFormulario("2026-0001");
  await w.salvarOS("Concluído");
  const encerrada = w.getHistorico()[0];
  assert.equal(encerrada.encerradoEm, encerrada.atualizadoEm);
  assert.notEqual(encerrada.encerradoEm, "2026-11-03T10:00:00Z");
  await w.salvarOS("Concluído");
  assert.equal(w.getHistorico()[0].encerradoEm, encerrada.encerradoEm);
});

test("QA: status automático fixa encerramento legado antes de reabrir/atualizar", (t) => {
  const { w } = abrir(t);
  w.carregarOSNoFormulario("2026-0001");
  w.atualizarStatusOS("Em Diagnóstico");
  assert.equal(w.getHistorico()[0].encerradoEm, "2026-11-03T10:00:00Z");
  assert.equal(
    w.calcularDataGarantia(w.getHistorico()[0]).toISOString(),
    "2027-02-01T10:00:00.000Z",
  );
});

test("QA F03: status recusado restaura seletor antes do alerta e não muda persistência", async (t) => {
  const { w, doc } = abrir(t, "Em Diagnóstico");
  const h = w.getHistorico();
  h[0].checkout = {};
  w.setHistorico(h);
  const antes = w.localStorage.getItem(cfg.storageKey);
  w.renderizarHistorico();
  const sel = doc.querySelector(".status-select");
  sel.value = "Concluído";
  let alertas = 0;
  w.mostrarAlerta = async () => {
    alertas++;
    assert.equal(sel.value, "Em Diagnóstico");
  };
  await sel.onchange();
  assert.equal(alertas, 1);
  assert.equal(sel.value, "Em Diagnóstico");
  assert.equal(w.localStorage.getItem(cfg.storageKey), antes);
});

test("QA: falha PDF mantém editor e revisão; retry não regrava e bloqueia geração dupla", async (t) => {
  const { w, doc } = abrir(t);
  w.abrirMenuPDF("2026-0001");
  doc.getElementById("editTelefone").value = "(51) 98888-0000";
  w.gerarPDFA4 = async () => {
    throw new Error("Falha da biblioteca");
  };
  await assert.rejects(
    w.aplicarEdicaoPDF(),
    /Dados preservados.*Tente novamente/,
  );
  assert.equal(doc.getElementById("dialogoEditarPDF").open, true);
  assert.equal(w.getHistorico()[0].cliente.telefone, "(51) 98888-0000");
  const salvo = w.localStorage.getItem(cfg.storageKey);
  let liberar;
  let gerados = 0;
  w.gerarPDFA4 = () => {
    gerados++;
    return new Promise((resolve) => {
      liberar = resolve;
    });
  };
  const pendente = w.aplicarEdicaoPDF();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(await w.aplicarEdicaoPDF(), false);
  liberar();
  await pendente;
  assert.equal(gerados, 1);
  assert.equal(w.localStorage.getItem(cfg.storageKey), salvo);
  assert.equal(doc.getElementById("dialogoEditarPDF").open, false);
});

test("QA: encerradoEm inválido no backup é rejeitado, campo ausente legado continua válido", (t) => {
  const { w } = abrir(t);
  const os = fixture("Concluído");
  assert.doesNotThrow(() => w.validarHistorico([os]));
  os.encerradoEm = "data inválida";
  assert.throws(() => w.validarHistorico([os]), /encerradoEm/);
});

test("QA F04: encerrada legada sem atualizadoEm conserva fallback de criadoEm", (t) => {
  const { w } = abrir(t);
  const h = w.getHistorico();
  delete h[0].atualizadoEm;
  w.setHistorico(h);
  const garantia = w.calcularDataGarantia(w.getHistorico()[0]).toISOString();
  w.alterarStatusOS("2026-0001", "Entregue");
  assert.equal(w.getHistorico()[0].encerradoEm, h[0].criadoEm);
  assert.equal(
    w.calcularDataGarantia(w.getHistorico()[0]).toISOString(),
    garantia,
  );
});

test("QA F01: reimpressão não normaliza silenciosamente espaços de dados legados", async (t) => {
  const { w } = abrir(t);
  const h = w.getHistorico();
  h[0].cliente.nome = " Cliente sintético ";
  h[0].diagnostico.solucaoCustom = " Sem reparo ";
  h[0].observacaoPDF = " Observação legada ";
  w.setHistorico(h);
  const antes = w.localStorage.getItem(cfg.storageKey);
  w.gerarPDFA4 = async () => {};
  w.abrirMenuPDF("2026-0001");
  await w.aplicarEdicaoPDF();
  assert.equal(w.localStorage.getItem(cfg.storageKey), antes);
});

for (const [status, habilitado, rotulo] of [
  ["Em Diagnóstico", false, "📄 PDF"],
  ["Em Orçamento", true, "📄 PDF do orçamento"],
  ["Orçamento Final Enviado", true, "📄 PDF do orçamento"],
  ["Em Manutenção", false, "📄 PDF"],
  ["Concluído", true, "📄 PDF"],
  ["Entregue", true, "📄 PDF"],
])
  test(`Acesso PDF por estado: ${status}`, (t) => {
    const { w, doc } = abrir(t, status);
    w.alternarModo("historico", true);
    const btn = doc.querySelector(".btn-os-pdf");
    assert.equal(btn.disabled, !habilitado);
    assert.equal(btn.textContent, rotulo);
  });
