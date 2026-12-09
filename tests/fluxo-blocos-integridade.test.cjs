const test = require("node:test");
const assert = require("node:assert/strict");
const cfg = require("../config.mjs").default;
const { app } = require("./helpers/app.cjs");
function abrir(t, opts) {
  const a = app(opts);
  t.after(() => a.dom.window.close());
  a.w.getHistorico = a.w.eval("getHistorico");
  a.w.setHistorico = a.w.eval("setHistorico");
  return a;
}
function mudar(a, id, valor) {
  const el = a.doc.getElementById(id);
  el.value = valor;
  el.dispatchEvent(new a.w.Event("change", { bubbles: true }));
}

test("Smartphone é padrão, orçamento inicia pendente e não autoriza manutenção", (t) => {
  const a = abrir(t);
  assert.equal(a.doc.getElementById("tipo").value, "Smartphone");
  a.w.alternarModo("os", true);
  assert.equal(a.doc.getElementById("statusReparo").value, "Pendente");
  assert.equal(a.w.eval("financeiroAprovado"), false);
  assert.match(a.w.rotuloAcaoOrcamento(), /pré-orçamento/);
  a.w.eval("preOrcamentoEnviado=true");
  assert.match(a.w.rotuloAcaoOrcamento(), /Confirmar escolhas/);
  assert.match(
    a.w.gerarMensagemOrcamento("2026-0001"),
    /CONFIRMAÇÃO DAS ESCOLHAS/,
  );
  a.w.reiniciarFormulario();
  assert.equal(a.doc.getElementById("tipo").value, "Smartphone");
});

test("confirmações Sim/Não preservam os campos legados e Não nunca confirma", async (t) => {
  const a = abrir(t);
  for (const [id, legado] of [
    ["confirmacaoComodatoRecolhido", "chkComodatoRecolhido"],
    ["confirmacaoAparelhoTestado", "chkAparelhoTestado"],
  ]) {
    mudar(a, id, "Sim");
    assert.equal(a.doc.getElementById(legado).checked, true);
    mudar(a, id, "Não");
    assert.equal(a.doc.getElementById(legado).checked, false);
  }
  const n = await a.w.salvarOS("Em Diagnóstico");
  a.w.reiniciarFormulario();
  a.w.carregarOSNoFormulario(n);
  assert.equal(a.doc.getElementById("confirmacaoAparelhoTestado").value, "Não");
  assert.equal(
    a.doc.getElementById("confirmacaoComodatoRecolhido").value,
    "Não",
  );
});

test("resumo já preparado fica bloqueado ao reabrir, restaurar e tentar novo envio", async (t) => {
  const a = abrir(t);
  a.w.setHistorico([
    {
      numero: "2026-0001",
      status: "Concluído",
      checkout: {
        resumoFinalEnviado: true,
        laudoSaidaEnviado: true,
        financeiroAprovado: true,
      },
    },
  ]);
  a.w.carregarOSNoFormulario("2026-0001");
  a.w.alternarModo("checkout", true);
  let chamadas = 0;
  a.w.enviarMensagemComFotos = async () => {
    chamadas++;
    return true;
  };
  assert.equal(a.w.atualizarEstadoEnvio(), false);
  assert.equal(a.doc.querySelector(".btn-submit").disabled, true);
  await a.w.enviarWhatsApp();
  assert.equal(chamadas, 0);
  a.w.salvarRascunho();
  const b = abrir(t, {
    storage: {
      [cfg.storageKey]: a.w.localStorage.getItem(cfg.storageKey),
      [cfg.rascunhoKey]: a.w.localStorage.getItem(cfg.rascunhoKey),
    },
  });
  b.w.alternarModo("checkout", true);
  assert.equal(b.w.resumoFinalJaEnviado(), true);
  assert.equal(b.doc.querySelector(".btn-submit").disabled, true);
  b.w.reiniciarFormulario();
  assert.equal(b.w.resumoFinalJaEnviado(), false);
});

test("link do check-in retoma a mesma OS após acesso técnico, sem duplicar nem mesclar dados", async (t) => {
  const a = abrir(t);
  a.doc.getElementById("cliente").value = "Cliente referência";
  a.doc.getElementById("aceiteTermos").checked = true;
  a.w.registrarAceiteLocal();
  const numero = await a.w.salvarOS("Pré-Check-in Recebido");
  const link = a.w.gerarLinkCheckin("tecnico");
  const b = abrir(t, {
    url: link,
    storage: { [cfg.storageKey]: a.w.localStorage.getItem(cfg.storageKey) },
  });
  assert.equal(b.w.eval("osSessaoNumero"), null); // link não concede acesso técnico
  b.w.alternarModo("tecnico", true);
  assert.equal(b.w.eval("osSessaoNumero"), numero);
  assert.equal(await b.w.salvarOS("Em Diagnóstico"), numero);
  const h = b.w.getHistorico();
  assert.equal(h.length, 1);
  assert.equal(h[0].status, "Em Diagnóstico");
  assert.equal(h[0].cliente.nome, "Cliente referência");
});

test("OS removida durante edição não vira outra OS e link sem acesso não duplica referência existente", async (t) => {
  const a = abrir(t);
  a.doc.getElementById("aceiteTermos").checked = true;
  a.w.registrarAceiteLocal();
  await a.w.salvarOS("Em Diagnóstico");
  const link = a.w.gerarLinkCheckin("tecnico");
  const b = abrir(t, {
    url: link,
    storage: { [cfg.storageKey]: a.w.localStorage.getItem(cfg.storageKey) },
  });
  await assert.rejects(b.w.salvarOS("Em Diagnóstico"), /já tem uma OS/);
  assert.equal(b.w.getHistorico().length, 1);
  a.w.eval("setHistorico([]);revisaoOSSessao=null");
  await assert.rejects(
    a.w.salvarOS("Em Diagnóstico"),
    /não está mais no histórico/,
  );
  assert.equal(a.w.getHistorico().length, 0);
});

test("fotos anteriores e finais usam um formatador; URLs ficam isoladas e sem pontuação ou negrito", (t) => {
  const { w } = abrir(t);
  const urls = [
    "https://onlyfiles.com/abc/foto.jpg",
    "https://tmpfiles.org/123/foto.jpg",
  ];
  const anterior = w.montarMensagemComLinksFotos("Laudo", urls);
  const final = w.montarMensagemComLinksFotos("Encerramento", urls, [
    "Entrada",
    "Saída",
  ]);
  for (const texto of [anterior, final])
    for (const url of urls) assert.ok(texto.split("\n").includes(url));
  assert.match(final, /\*Entrada\*/);
  assert.match(final, /\*Saída\*/);
  assert.throws(
    () => w.montarMensagemComLinksFotos("Resumo", ["javascript:alert(1)"]),
    /inválido/,
  );
});

test("referências ambíguas não escolhem uma OS arbitrariamente nem alteram registros", async (t) => {
  const a = abrir(t);
  a.doc.getElementById("aceiteTermos").checked = true;
  a.w.registrarAceiteLocal();
  await a.w.salvarOS("Em Diagnóstico");
  const h = a.w.getHistorico();
  h.push({ ...h[0], numero: "2026-0002" });
  a.w.setHistorico(h);
  const b = abrir(t, {
    url: a.w.gerarLinkCheckin("tecnico"),
    storage: { [cfg.storageKey]: a.w.localStorage.getItem(cfg.storageKey) },
  });
  b.w.mostrarOpcoesDialogo = async () => "ok";
  b.w.alternarModo("tecnico", true);
  assert.equal(b.w.eval("osSessaoNumero"), null);
  assert.equal(b.w.getHistorico().length, 2);
  await assert.rejects(b.w.salvarOS("Em Diagnóstico"), /já tem uma OS/);
});

test("referência criada em outra aba durante leitura das fotos também bloqueia nova OS", async (t) => {
  const a = abrir(t);
  a.doc.getElementById("aceiteTermos").checked = true;
  a.w.registrarAceiteLocal();
  let liberar;
  a.w.capturarFotosOS = () => new Promise((resolve) => (liberar = resolve));
  const pendente = a.w.salvarOS("Em Diagnóstico");
  const workflow = a.w.eval("coletarDadosOS().workflow");
  a.w.setHistorico([
    { numero: "2026-0001", status: "Em Diagnóstico", workflow },
  ]);
  liberar({ checkin: [], checkout: [] });
  await assert.rejects(pendente, /já tem uma OS/);
  assert.equal(a.w.getHistorico().length, 1);
});
