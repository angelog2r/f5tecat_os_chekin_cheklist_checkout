const test = require("node:test");
const assert = require("node:assert/strict");
const {
  congelarEvidenciasOS,
  validarTermosSnapshot,
} = require("../modules/evidencias-os.mjs");
const { itensHardwareDaOS } = require("../modules/atendimento-dados.mjs");
const { validarHistorico } = require("../utils.mjs");
const { app } = require("./helpers/app.cjs");
const { fixture } = require("./helpers/qaqc-fixture.cjs");
const data = "2026-12-03T12:00:00Z";
function ordem() {
  const os = fixture("Em Diagnóstico");
  os.aparelho.senha = "NUNCA";
  os.aparelho.padrao = "NUNCA";
  os.aparelho.estadoEntrada = "Risco QA";
  os.triagem = { caiu: "Sim", molhou: "Não" };
  os.checklist.hw = Object.fromEntries(
    itensHardwareDaOS(os).map((_, i) => [`hw_${i}`, "OK"]),
  );
  os.fotos.checkin = [...os.fotos.checkout];
  return os;
}
test("congela entrada e saída na confirmação local com fotos; alteração posterior não reescreve o registro", () => {
  const os = ordem();
  congelarEvidenciasOS(os, undefined, data);
  assert.equal(os.evidencias.entrada.capturadoEm, data);
  assert.equal(os.evidencias.saida.capturadoEm, data);
  assert.equal(JSON.stringify(os.evidencias).includes("NUNCA"), false);
  const antes = JSON.stringify(os.evidencias);
  os.aparelho.modelo = "Outro";
  os.triagem.caiu = "Não";
  os.fotos.checkin[0] = "mudou";
  os.checklist.hw.hw_0 = "Defeito";
  const nova = { ...os };
  congelarEvidenciasOS(nova, os, "2026-12-04T12:00:00Z");
  assert.equal(JSON.stringify(nova.evidencias), antes);
  assert.equal(nova.evidencias.entrada.dados.checklist.hw.hw_0, "OK");
});
test("pré-check-in não fabrica confirmação física e checklist incompleto não é congelado", () => {
  const remoto = ordem();
  remoto.workflow.aparelhoRecebido = false;
  congelarEvidenciasOS(remoto, undefined, data);
  assert.equal(remoto.evidencias, undefined);
  const incompleto = ordem();
  incompleto.checklist.hw = {};
  incompleto.checklist.out = {};
  congelarEvidenciasOS(incompleto, undefined, data);
  assert.equal(incompleto.evidencias, undefined);
});
test("backup valida/restaura snapshots e rejeita estrutura recursiva, termos inválidos e fotos por link", () => {
  const os = ordem();
  congelarEvidenciasOS(os, undefined, data);
  const normalizada = validarHistorico([os])[0];
  assert.deepEqual(
    validarHistorico(JSON.parse(JSON.stringify([normalizada])))[0].evidencias,
    normalizada.evidencias,
  );
  const invalida = structuredClone(normalizada);
  invalida.evidencias.entrada.dados.evidencias = {};
  assert.throws(() => validarHistorico([invalida]), /Snapshot/);
  const link = structuredClone(normalizada);
  link.evidencias.entrada.dados.fotos.checkin = [
    "https://example.invalid/foto.jpg",
  ];
  assert.throws(() => validarHistorico([link]), /fotos/);
  assert.throws(
    () =>
      validarTermosSnapshot({ versao: "1", capturadoEm: data, texto: "QA" }),
    /termos/,
  );
});
test("salvarOS preserva termos e evidências nas próximas gravações sem fabricar datas antigas", async (t) => {
  const a = app();
  t.after(() => a.dom.window.close());
  const w = a.w;
  w.setHistorico([ordem()]);
  w.carregarOSNoFormulario("2026-0001");
  await w.salvarOS("Em Diagnóstico");
  const original = w.getHistorico()[0];
  assert.ok(original.evidencias.entrada);
  assert.ok(original.evidencias.saida);
  assert.match(original.termosSnapshot.texto, /TERMOS DE SERVIÇO/);
  const evidencia = JSON.stringify(original.evidencias),
    termos = JSON.stringify(original.termosSnapshot);
  w.document.querySelector(".terms-box").textContent =
    "Termos alterados futuramente";
  w.document.getElementById("modelo").value = "Modelo posterior";
  await w.salvarOS("Em Diagnóstico");
  const salva = w.getHistorico()[0];
  assert.equal(salva.aparelho.modelo, "Modelo posterior");
  assert.equal(JSON.stringify(salva.evidencias), evidencia);
  assert.equal(JSON.stringify(salva.termosSnapshot), termos);
});
for (const formato of ["A4", 58])
  test(`PDF ${formato} usa checklist/fotos congelados e texto de termos preservado (mock)`, async (t) => {
    const a = app();
    t.after(() => a.dom.window.close());
    const w = a.w,
      textos = [];
    w.gerarQRCodeDataURL = async () => null;
    w.jspdf = {
      jsPDF: function () {
        return {
          internal: {
            pageSize: { getWidth: () => (formato === "A4" ? 210 : 58) },
          },
          setFontSize() {},
          setFont() {},
          setDrawColor() {},
          setFillColor() {},
          setTextColor() {},
          line() {},
          rect() {},
          addImage() {},
          addPage() {},
          save() {},
          text: (s) => textos.push(String(s)),
          splitTextToSize: (s) => [String(s)],
        };
      },
    };
    const os = ordem();
    congelarEvidenciasOS(os, undefined, data);
    os.termosSnapshot = {
      versao: "termos-local-1.23.0",
      capturadoEm: data,
      texto: "Termo congelado QA",
    };
    os.checklist.hw = {};
    os.checklist.out = {};
    os.fotos = {};
    const conteudo = {
      pdfIncluirCheckin: true,
      pdfIncluirCheckout: true,
      pdfIncluirFotosCheckin: true,
    };
    if (formato === "A4")
      await w.gerarPDFA4(os.numero, os, {
        baixar: false,
        somenteSnapshot: true,
        conteudo,
      });
    else
      await w.gerarPDFTermico(os.numero, formato, os, {
        baixar: false,
        somenteSnapshot: true,
        conteudo,
      });
    assert.match(textos.join(" "), /Termo congelado QA/);
    assert.match(textos.join(" "), /EVIDÊNCIA CONGELADA/);
    assert.match(textos.join(" "), /Aro/);
    assert.equal(w.obterFotosBase64(os, { conteudo }).checkin.length, 1);
  });

test("laudo salvo localmente congela saída sem simular envio e não é reescrito depois", () => {
  const os = ordem();
  os.checkout.laudoSaidaEnviado = false;
  os.checkout.laudoSaidaSalvoLocal = true;
  congelarEvidenciasOS(os, undefined, data);
  const saida = structuredClone(os.evidencias.saida);
  assert.equal(saida.capturadoEm, data);
  assert.deepEqual(saida.dados.checklist.out, os.checklist.out);
  assert.equal(os.checkout.laudoSaidaEnviado, false);
  assert.equal(os.checkout.laudoSaidaSalvoLocal, true);
  assert.equal(JSON.stringify(os.evidencias).includes("NUNCA"), false);
  const posterior = structuredClone(os);
  posterior.aparelho.modelo = "Modelo corrigido depois";
  posterior.checklist.out.out_0 = "OK";
  posterior.checkout.laudoSaidaEnviado = true;
  congelarEvidenciasOS(posterior, os, "2026-12-04T12:00:00Z");
  assert.deepEqual(posterior.evidencias.saida, saida);
  const restaurada = validarHistorico(
    JSON.parse(JSON.stringify([validarHistorico([os])[0]])),
  )[0];
  assert.deepEqual(restaurada.evidencias.saida, saida);
  assert.equal(restaurada.checkout.laudoSaidaEnviado, false);
});

test("gatilho local exige confirmação booleana e preserva recebimento e checklist como pré-condições", () => {
  for (const flag of [undefined, false, "true", 1]) {
    const os = ordem();
    os.checkout.laudoSaidaEnviado = false;
    os.checkout.laudoSaidaSalvoLocal = flag;
    congelarEvidenciasOS(os, undefined, data);
    assert.equal(os.evidencias.saida, undefined);
  }
  const naoRecebida = ordem();
  naoRecebida.workflow.aparelhoRecebido = false;
  naoRecebida.checkout.laudoSaidaEnviado = false;
  naoRecebida.checkout.laudoSaidaSalvoLocal = true;
  congelarEvidenciasOS(naoRecebida, undefined, data);
  assert.equal(naoRecebida.evidencias, undefined);
  const incompleta = ordem();
  incompleta.checkout.laudoSaidaEnviado = false;
  incompleta.checkout.laudoSaidaSalvoLocal = true;
  delete incompleta.checklist.out.out_0;
  congelarEvidenciasOS(incompleta, undefined, data);
  assert.equal(incompleta.evidencias.saida, undefined);
});

test("legado sem snapshot ganha saída local com data da confirmação atual, sem retroagir", () => {
  const os = ordem();
  os.checkout.laudoSaidaEnviado = false;
  os.checkout.laudoSaidaSalvoLocal = true;
  const anterior = structuredClone(os);
  congelarEvidenciasOS(os, anterior, data);
  assert.equal(anterior.evidencias, undefined);
  assert.equal(os.evidencias.saida.capturadoEm, data);
  assert.notEqual(os.evidencias.saida.capturadoEm, os.criadoEm);
  assert.throws(() => congelarEvidenciasOS(os, anterior, "inválida"), /Data/);
});
