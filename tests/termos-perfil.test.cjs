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
  test(`termos canônicos são idênticos para celular, PC e tablet (lab=${laboratorio})`, async (t) => {
    const { w, tipo } = abrir(t, laboratorio);
    const { TERMOS_CANONICOS } =
      await import("../modules/termos-canonicos.mjs");
    const original = w.obterTermosCompletos();
    assert.equal(original, TERMOS_CANONICOS);
    assert.match(original, /\*\*📝 2 CONDIÇÕES GERAIS DE SERVIÇO\*\*/);
    assert.match(original, /\*\*🛡️ 3 TERMO DE GARANTIA\*\*/);
    assert.match(
      original,
      /\*\*✅ 4 DECLARAÇÃO DE RECEBIMENTO E ACEITE LEGAL\*\*/,
    );
    assert.match(original, /\n---\n$/);
    for (const perfil of ["PC / Notebook", "Smartphone", "Tablet"]) {
      tipo(perfil);
      assert.equal(w.obterTermosCompletos(), original);
      assert.equal(
        w
          .gerarMensagemTermosCompletos({ numero: "2026-0001" })
          .endsWith(original),
        true,
      );
    }
  });

  test(`snapshot legado de termos permanece imutável ao salvar ou preparar reenvio (lab=${laboratorio})`, async (t) => {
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
