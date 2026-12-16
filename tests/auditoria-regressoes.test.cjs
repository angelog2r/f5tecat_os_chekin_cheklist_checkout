const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { app } = require("./helpers/app.cjs");
const cfg = require("../config.mjs").default;
function abrir(t, options) {
  const a = app(options);
  t.after(() => a.w.close());
  a.w.getHistorico = a.w.eval("getHistorico");
  a.w.setHistorico = a.w.eval("setHistorico");
  return a;
}
function aprovada(w) {
  w.setHistorico([
    {
      numero: "2026-0001",
      status: "Em Manutenção",
      cliente: { nome: "Original", telefone: "(51) 99999-0000" },
      diagnostico: { statusReparo: "Aprovado" },
      checkout: { financeiroAprovado: true },
      checklist: { hw: { hw_3: "Defeito" } },
      registros: [
        {
          id: "checklist_hw_3",
          origem: "checklist",
          chave: "hw_3",
          categoria: "Peça",
          descricao: "Tela",
          quantidade: 1,
          valor: 100,
        },
      ],
    },
  ]);
  w.carregarOSNoFormulario("2026-0001");
}
test("QC-01: retirar defeito no checklist revoga aprovação e laudo, sem apagar diagnóstico original salvo", (t) => {
  const { w, doc } = abrir(t);
  aprovada(w);
  w.eval("laudoSaidaEnviado=true");
  const campo = doc.querySelector("input[name=hw_3][value=OK]");
  campo.checked = true;
  campo.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.equal(w.eval("financeiroAprovado"), false);
  assert.equal(w.eval("laudoSaidaEnviado"), false);
  assert.equal(doc.getElementById("btnModoCheckout").disabled, false);
  assert.equal(w.getHistorico()[0].checkout.financeiroAprovado, false);
});
test("QC-01: sincronização idempotente não revoga aprovação", (t) => {
  const { w } = abrir(t);
  aprovada(w);
  w.eval("moDispensada=true");
  w.sincronizarPecasChecklist();
  assert.equal(w.eval("financeiroAprovado"), true);
});
test("QC-02: gravação preserva OS inserida por outra aba durante a captura", async (t) => {
  const { w } = abrir(t);
  aprovada(w);
  let liberar;
  w.capturarFotosOS = () =>
    new Promise((r) => {
      liberar = r;
    });
  const salvo = w.salvarOS("Em Manutenção");
  w.setHistorico([
    ...w.getHistorico(),
    { numero: "2026-0002", cliente: { nome: "Outra aba" } },
  ]);
  liberar({});
  await salvo;
  assert.equal(w.getHistorico().length, 2);
  assert.equal(w.getHistorico()[1].cliente.nome, "Outra aba");
});
test("QC-02: alteração concorrente na mesma OS é rejeitada sem sobrescrever", async (t) => {
  const { w } = abrir(t);
  aprovada(w);
  let liberar;
  w.capturarFotosOS = () =>
    new Promise((r) => {
      liberar = r;
    });
  const salvo = w.salvarOS("Em Manutenção");
  const h = w.getHistorico();
  h[0].cliente.nome = "Atualizado em outra aba";
  w.setHistorico(h);
  liberar({});
  await assert.rejects(salvo, /mudou durante/);
  assert.equal(w.getHistorico()[0].cliente.nome, "Atualizado em outra aba");
});
test("QC-02: mudança de atendimento durante captura não salva anexos na OS errada", async (t) => {
  const { w } = abrir(t);
  aprovada(w);
  let liberar;
  w.capturarFotosOS = () =>
    new Promise((r) => {
      liberar = r;
    });
  const salvo = w.salvarOS("Em Manutenção");
  w.reiniciarFormulario();
  liberar({});
  await assert.rejects(salvo, /atendimento aberto mudou/);
  assert.equal(w.getHistorico().length, 1);
});
test("QC-02: evento storage bloqueia escrita obsoleta e reabrir permite continuar", async (t) => {
  const { w } = abrir(t);
  aprovada(w);
  const oldValue = w.localStorage.getItem(cfg.storageKey);
  const h = w.getHistorico();
  h[0].cliente.nome = "Outra aba";
  const newValue = JSON.stringify(h);
  w.localStorage.setItem(cfg.storageKey, newValue);
  w.dispatchEvent(
    new w.StorageEvent("storage", { key: cfg.storageKey, oldValue, newValue }),
  );
  await assert.rejects(w.salvarOS("Em Manutenção"), /outra aba/);
  assert.equal(w.getHistorico()[0].cliente.nome, "Outra aba");
  w.carregarOSNoFormulario("2026-0001");
  await w.salvarOS("Em Manutenção");
  assert.equal(w.getHistorico()[0].cliente.nome, "Outra aba");
});
test("QC-03: importação limpa sessão, rascunho e formulário antigos e mantém backup importado", async (t) => {
  const { w, doc } = abrir(t);
  aprovada(w);
  w.salvarRascunho();
  w.mostrarOpcoesDialogo = async () => "ok";
  w.baixarJSON = () => {};
  await w.importarBackup({
    size: 200,
    text: async () =>
      JSON.stringify([{ numero: "2026-0001", cliente: { nome: "Importado" } }]),
  });
  assert.equal(w.getHistorico()[0].cliente.nome, "Importado");
  assert.equal(w.eval("osSessaoNumero"), null);
  assert.equal(w.eval("financeiroAprovado"), false);
  assert.equal(doc.getElementById("cliente").value, "");
  assert.equal(w.localStorage.getItem(cfg.rascunhoKey), null);
  w.carregarOSNoFormulario("2026-0001");
  await w.salvarOS("Em Diagnóstico");
  assert.equal(w.getHistorico()[0].cliente.nome, "Importado");
});
test("QC-04/QC-07: reenvio usa revisão atual e mantém primeira versão imutável", async (t) => {
  const { w, doc } = abrir(t);
  doc.getElementById("telefone").value = "(51) 99999-0000";
  w.alternarModo("tecnico", true);
  const msgs = [];
  w.obterPendenciasDiagnostico = () => [];
  w.reservarJanelaWhatsApp = () => null;
  w.enviarMensagemComFotos = async (n, msg) => {
    msgs.push(msg);
    return true;
  };
  w.eval(
    "registrosOS=[{id:1,categoria:'Peça',descricao:'Tela',quantidade:1,valor:100}]",
  );
  await w.reenviarPreOrcamento();
  w.eval("registrosOS[0].valor=200");
  doc.querySelector("input[name=hw_3][value=Defeito]").checked = true;
  w.atualizarPrioridadesChecklist();
  doc.getElementById("prioridade_hw_3").checked = true;
  doc.getElementById("preOrcamentoObs").value = "Revisão atual";
  await w.reenviarPreOrcamento();
  assert.match(msgs[1], /200,00/);
  assert.doesNotMatch(msgs[1], /100,00/);
  const os = w.getHistorico()[0];
  assert.equal(os.preOrcamento.registrosOriginais[0].valor, 100);
  assert.equal(os.preOrcamento.observacao, "Revisão atual");
  assert.deepEqual(Array.from(os.preOrcamento.prioridades), ["hw_3"]);
  w.carregarOSNoFormulario(os.numero);
  assert.equal(doc.getElementById("preOrcamentoObs").value, "Revisão atual");
  assert.equal(doc.getElementById("prioridade_hw_3").checked, true);
});
test("QC-06: ação em lote revoga laudo apenas se resultado mudou e agenda rascunho", (t) => {
  const { w, doc } = abrir(t);
  aprovada(w);
  w.alternarModo("checkout", true);
  w.marcarTodosOK("out");
  w.eval("laudoSaidaEnviado=true");
  w.marcarTodosOK("out");
  assert.equal(w.eval("laudoSaidaEnviado"), true);
  doc.querySelector("input[name=out_3][value=Defeito]").checked = true;
  w.marcarTodosOK("out");
  assert.equal(w.eval("laudoSaidaEnviado"), false);
  assert.equal(doc.getElementById("btnEnviarLaudoSaida").disabled, false);
  assert.ok(w.eval("salvandoRascunhoId"));
});
test("QC-08: carregar OS ou reiniciar limpa erro de CPF e telefone anterior", (t) => {
  const { w, doc } = abrir(t);
  for (const id of ["cpf", "telefone", "telefoneAdicional"]) {
    const campo = doc.getElementById(id);
    campo.value = "111";
    campo.dispatchEvent(new w.Event("input", { bubbles: true }));
    assert.equal(campo.validity.customError, true);
  }
  w.setHistorico([
    {
      numero: "2026-0001",
      cliente: { cpf: "529.982.247-25", telefone: "(51) 99999-0000" },
    },
  ]);
  w.carregarOSNoFormulario("2026-0001");
  for (const id of ["cpf", "telefone", "telefoneAdicional"])
    assert.equal(doc.getElementById(id).validity.customError, false);
  w.reiniciarFormulario();
  for (const id of ["cpf", "telefone", "telefoneAdicional"])
    assert.equal(doc.getElementById(id).validity.customError, false);
});
test("QC-09: troco rejeita texto, negativos, infinito e valor abaixo do total", (t) => {
  const { w, doc } = abrir(t);
  doc.getElementById("formaPagamento").value = "Dinheiro";
  doc.getElementById("precisaTroco").value = "Sim";
  for (const valor of ["banana", "-10", "Infinity", "99,99", ""]) {
    doc.getElementById("valorTroco").value = valor;
    assert.equal(w.validarTroco(100), false, valor);
    assert.equal(doc.getElementById("valorTroco").validity.customError, true);
  }
  for (const valor of ["100,00", "150.50"]) {
    doc.getElementById("valorTroco").value = valor;
    assert.equal(w.validarTroco(100), true);
  }
  doc.getElementById("formaPagamento").value = "PIX";
  assert.equal(w.validarTroco(100), true);
  assert.equal(doc.getElementById("valorTroco").validity.customError, false);
});
test("QA-04/QC-10: resíduos removidos, identificação neutra e legado preservado", (t) => {
  const { doc } = abrir(t);
  assert.doesNotMatch(
    doc.querySelector(".site-footer-contato").textContent,
    /CPF\/CNPJ|023\.349\.620-31/,
  );
  assert.ok(doc.getElementById("acessorios").disabled);
  assert.doesNotMatch(
    fs.readFileSync("style.css", "utf8"),
    /\.pre-linha input/,
  );
  assert.doesNotMatch(
    require("./helpers/fontes-aplicacao.cjs")(),
    /function (comodatoTecnicoCompleto|diagnosticoProntoParaEnvio|secaoServicosRealizados)\(/,
  );
});

test("QC-02: refresh não permite que rascunho antigo restaure aprovação contra uma OS atualizada", async (t) => {
  const { w } = abrir(t);
  aprovada(w);
  w.salvarRascunho();
  const rascunho = w.localStorage.getItem(cfg.rascunhoKey);
  const h = w.getHistorico();
  h[0].cliente.nome = "Revisão nova";
  h[0].checkout.financeiroAprovado = false;
  const outro = abrir(t, {
    storage: {
      [cfg.storageKey]: JSON.stringify(h),
      [cfg.rascunhoKey]: rascunho,
    },
  });
  assert.equal(outro.w.eval("conflitoHistorico"), true);
  assert.equal(outro.w.eval("financeiroAprovado"), false);
  assert.equal(outro.doc.getElementById("btnModoCheckout").disabled, false);
  assert.equal(
    outro.doc
      .getElementById("avisoConflitoHistorico")
      .classList.contains("hidden"),
    false,
  );
  await assert.rejects(outro.w.salvarOS("Em Manutenção"), /outra aba/);
  assert.equal(outro.w.getHistorico()[0].cliente.nome, "Revisão nova");
});
test("QC-05: restauração atrasada não mistura fotos depois de reiniciar atendimento", async (t) => {
  const { w, doc } = abrir(t);
  let liberar;
  w.fotosRascunho = {
    ler: () =>
      new Promise((r) => {
        liberar = r;
      }),
    excluir: async () => {},
  };
  const restaurando = w.restaurarFotosRascunho();
  w.reiniciarFormulario();
  liberar([{ id: "fotoEntrada1", arquivo: {} }]);
  await restaurando;
  assert.equal(doc.getElementById("fotoEntrada1").files.length, 0);
  assert.equal(
    doc.getElementById("avisoFotosRascunho").classList.contains("hidden"),
    true,
  );
});

test("CPF zero passa na validação HTML/customizada, persiste e restaura sem erro", async (t) => {
  const { w, doc } = abrir(t);
  const campo = doc.getElementById("cpf");
  for (const entrada of ["0", "00000000000", "000.000.000-00"]) {
    campo.value = "11111111111";
    campo.dispatchEvent(new w.Event("input", { bubbles: true }));
    assert.equal(campo.validity.customError, true);
    campo.value = entrada;
    campo.dispatchEvent(new w.Event("input", { bubbles: true }));
    assert.equal(campo.checkValidity(), true, entrada);
    const cpf = campo.value;
    const numero = await w.salvarOS("Em Diagnóstico");
    assert.equal(
      w.getHistorico().find((os) => os.numero === numero).cliente.cpf,
      cpf,
    );
    w.carregarOSNoFormulario(numero);
    assert.equal(campo.value, cpf);
    assert.equal(campo.checkValidity(), true);
  }
  for (const valor of ["", "00", "11111111111", "12345678900"]) {
    campo.value = valor;
    campo.dispatchEvent(new w.Event("input", { bubbles: true }));
    assert.equal(campo.checkValidity(), false, valor);
  }
});
