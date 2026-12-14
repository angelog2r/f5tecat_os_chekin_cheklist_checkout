const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const { fixture } = require("./helpers/qaqc-fixture.cjs");

function abrir(t, laboratorio = false) {
  const a = app({
    url: laboratorio
      ? "https://app.example/dark-tech/"
      : "https://app.example/",
  });
  t.after(() => a.dom.window.close());
  a.tipo = (tipo) => {
    a.doc.getElementById("tipo").value = tipo;
    a.doc
      .getElementById("tipo")
      .dispatchEvent(new a.w.Event("change", { bubbles: true }));
  };
  return a;
}
for (const laboratorio of [false, true]) {
  test(`termos de PC excluem somente cláusula de comodato; retorno ao celular é reversível (lab=${laboratorio})`, (t) => {
    const { w, doc, tipo } = abrir(t, laboratorio);
    const clausula = doc.querySelector('[data-termos-perfil="movel"]');
    const original = w.obterTermosCompletos();
    assert.match(original, /1\.9 Aparelho Reserva \(Comodato\)/);
    tipo("PC / Notebook");
    assert.equal(clausula.hidden, true);
    const pc = w.obterTermosCompletos();
    assert.doesNotMatch(pc, /comodato|aparelho reserva/i);
    assert.match(pc, /1\.8 Logística/);
    assert.match(pc, /2 TERMO DE GARANTIA/);
    assert.match(pc, /4 DECLARAÇÃO DE ACEITE LEGAL/);
    const copia = doc.querySelector(".terms-box").cloneNode(true);
    copia.querySelector('[data-termos-perfil="movel"]').remove();
    assert.equal(
      pc.replace(/\s+/g, " "),
      copia.textContent.replace(/\s+/g, " ").trim(),
    );
    w.alternarModo("tecnico", true);
    assert.equal(
      w.obterTermosCompletos(),
      pc,
      "ocultar a caixa inteira não remove os termos",
    );
    const mensagem = w.gerarMensagemTermosCompletos({ numero: "2026-0001" });
    assert.ok(mensagem.endsWith(pc));
    tipo("Smartphone");
    assert.equal(clausula.hidden, false);
    assert.equal(w.obterTermosCompletos(), original);
    tipo("Tablet");
    assert.equal(w.obterTermosCompletos(), original);
  });

  test(`snapshot legado de termos não é filtrado nem reescrito ao salvar PC ou preparar reenvio (lab=${laboratorio})`, async (t) => {
    const { w, tipo } = abrir(t, laboratorio);
    const os = fixture("Em Diagnóstico");
    os.aparelho.tipo = "PC / Notebook";
    os.checklist = { perfil: "pc", hw: {}, out: {} };
    os.termosSnapshot = {
      versao: "termos-local-1.23.0",
      capturadoEm: "2026-11-01T10:00:00Z",
      texto:
        "TERMO LEGADO: Aparelho Reserva (Comodato). Conteúdo registrado, não reescrever.",
    };
    w.setHistorico([os]);
    w.carregarOSNoFormulario(os.numero);
    assert.equal(w.ehPCAtual(), true);
    assert.doesNotMatch(w.obterTermosCompletos(), /comodato/i);
    const antes = JSON.stringify(w.getHistorico());
    assert.ok(
      w.gerarMensagemTermosCompletos(os).endsWith(os.termosSnapshot.texto),
    );
    assert.equal(JSON.stringify(w.getHistorico()), antes);
    await w.salvarOS("Em Diagnóstico");
    const salva = w.getHistorico()[0];
    assert.equal(
      JSON.stringify(salva.termosSnapshot),
      JSON.stringify(os.termosSnapshot),
    );
    tipo("Smartphone");
    assert.ok(
      w.gerarMensagemTermosCompletos(salva).endsWith(os.termosSnapshot.texto),
    );
  });
}
