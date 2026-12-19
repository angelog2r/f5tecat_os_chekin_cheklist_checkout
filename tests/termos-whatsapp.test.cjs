const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
function abrir(t) {
  const a = app();
  t.after(() => a.dom.window.close());
  a.w.getHistorico = a.w.eval("getHistorico");
  a.w.setHistorico = a.w.eval("setHistorico");
  return a;
}
function preparar(t) {
  const a = abrir(t),
    { w, doc } = a;
  w.setHistorico([
    {
      numero: "2026-0001",
      status: "Concluído",
      cliente: { nome: "Cliente Termos", telefone: "(51) 99999-0000" },
      termosAceitos: true,
      workflow: {
        referenciaAceite: JSON.stringify({
          id: "aceite-um",
          versao: "2026-12-03",
          data: "2026-12-03T12:00:00Z",
          origem: "cliente-neste-navegador",
        }),
      },
    },
  ]);
  w.carregarOSNoFormulario("2026-0001");
  w.alternarModo("checkout", true);
  doc.getElementById("senha").value = "NUNCA-ENVIAR";
  return a;
}

test("mensagens de diagnóstico, orçamento e histórico não contêm resumo nem termos completos", (t) => {
  const { w, doc } = preparar(t);
  doc.getElementById("aceiteTermos").checked = true;
  const mensagens = [
    w.gerarMensagemCheckin(""),
    w.gerarMensagemTecnico("2026-0001"),
    w.gerarMensagemOrcamento("2026-0001"),
    w.gerarMensagemAprovacao("2026-0001"),
    w.gerarMensagemLaudoSaida("2026-0001"),
    w.gerarMensagemCancelamento("2026-0001"),
    w.gerarMensagemCheckout("2026-0001"),
  ];
  for (const mensagem of mensagens) {
    assert.doesNotMatch(
      mensagem,
      /RESUMO DOS TERMOS|TERMOS COMPLETOS|2\.1 Pré-Orçamento e Avaliação Técnica|2\.2 Prazos, Retirada e Abandono|4 DECLARAÇÃO DE ACEITE LEGAL/,
    );
  }
  assert.equal(doc.getElementById("aceiteTermos").checked, true);
});

test("botão exclusivo está abaixo do histórico final e só aparece na aba 4", (t) => {
  const { w, doc } = abrir(t),
    area = doc.getElementById("areaEnviarTermosCompletos");
  assert.equal(doc.querySelector(".btn-submit").nextElementSibling, area);
  assert.equal(doc.getElementById("btnEnviarTermosCompletos").type, "button");
  for (const modo of ["cliente", "tecnico", "os", "historico"]) {
    w.alternarModo(modo, true);
    assert.equal(area.classList.contains("hidden"), true, modo);
  }
  w.alternarModo("checkout", true);
  assert.equal(area.classList.contains("hidden"), false);
});

test("mensagem dedicada envia exatamente a fonte canônica, mesmo com termos ocultos", async (t) => {
  const { w, doc } = preparar(t);
  const { TERMOS_CANONICOS, renderizarTermosCanonicos } =
    await import("../modules/termos-canonicos.mjs");
  renderizarTermosCanonicos(doc);
  let url;
  w.abrirWhatsApp = (destino) => {
    url = destino;
    return true;
  };
  w.enviarMensagemComFotos = () => {
    throw Error("termos não enviam fotos");
  };
  w.uploadFotoPublica = () => {
    throw Error("termos não fazem upload");
  };
  const antes = JSON.stringify(w.getHistorico());
  assert.equal(await w.enviarTermosCompletosWhatsApp(), true);
  const mensagem = new URL(url).searchParams.get("text");
  assert.ok(
    mensagem.endsWith(TERMOS_CANONICOS),
    "texto transmitido é integral e byte a byte idêntico à fonte canônica",
  );
  assert.match(
    doc.querySelector(".terms-box").textContent,
    /DECLARAÇÃO DE RECEBIMENTO E ACEITE LEGAL/,
  );
  assert.doesNotMatch(
    mensagem,
    /aceite-um|Termos: declaração|Termos: aceite|Não é assinatura autenticada/,
  );
  assert.doesNotMatch(
    mensagem,
    /NUNCA-ENVIAR|FOTOS DO ATENDIMENTO|RELATÓRIO DE REPARO|ORÇAMENTO FINAL|Avalie nosso atendimento/,
  );
  assert.equal(new URL(url).pathname, "/5551999990000");
  assert.equal(JSON.stringify(w.getHistorico()), antes);
  assert.equal(doc.getElementById("aceiteTermos").checked, true);
  assert.equal(doc.getElementById("btnEnviarTermosCompletos").disabled, false);
});

test("abrir termos avança à aba 5 e oculta o botão, bloqueando novo envio nessa aba", async (t) => {
  const { w, doc } = preparar(t);
  let abertos = 0;
  w.abrirWhatsApp = () => {
    abertos++;
    return true;
  };
  assert.equal(await w.enviarTermosCompletosWhatsApp(), true);
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "historico");
  assert.equal(
    doc
      .getElementById("areaEnviarTermosCompletos")
      .classList.contains("hidden"),
    true,
  );
  assert.equal(
    doc.getElementById("resumoEncerramentoPDF").classList.contains("hidden"),
    false,
  );
  assert.equal(await w.enviarTermosCompletosWhatsApp(), false);
  assert.equal(abertos, 1);
});

test("o envio exige OS e telefone válido, sem depender da renderização visual dos termos", async (t) => {
  const a = abrir(t);
  a.w.alternarModo("checkout", true);
  a.w.abrirWhatsApp = () => {
    throw Error("não deve abrir");
  };
  assert.equal(await a.w.enviarTermosCompletosWhatsApp(), false);
  assert.match(
    a.doc.getElementById("retornoEnvioTermos").textContent,
    /Abra a OS/,
  );
  const { w, doc } = preparar(t);
  let abertos = 0;
  w.abrirWhatsApp = () => {
    abertos++;
    return true;
  };
  doc.getElementById("telefone").value = "123";
  assert.equal(await w.enviarTermosCompletosWhatsApp(), false);
  assert.equal(abertos, 0);
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.querySelector(".terms-box").textContent = "";
  assert.equal(await w.enviarTermosCompletosWhatsApp(), true);
  assert.equal(
    abertos,
    1,
    "a fonte canônica não depende do HTML já ter renderizado",
  );
});

test("falha ao abrir termos não altera status/aceite e permite tentar novamente sem popup", async (t) => {
  const { w, doc } = preparar(t);
  const antes = JSON.stringify(w.getHistorico());
  w.abrirWhatsApp = () => false;
  assert.equal(await w.enviarTermosCompletosWhatsApp(), false);
  assert.match(
    doc.getElementById("retornoEnvioTermos").textContent,
    /Não foi possível abrir/,
  );
  assert.equal(JSON.stringify(w.getHistorico()), antes);
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "checkout");
  w.abrirWhatsApp = () => true;
  assert.equal(await w.enviarTermosCompletosWhatsApp(), true);
  assert.equal(doc.querySelectorAll("dialog[open]").length, 0);
  assert.equal(JSON.stringify(w.getHistorico()), antes);
  w.eval("sessao.iniciarEnvio()");
  assert.equal(await w.enviarTermosCompletosWhatsApp(), false);
  w.eval("sessao.finalizarEnvio()");
});
