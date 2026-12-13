const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { calcularAlertasOS } = require("../modules/alertas-os.mjs");
const {
  itensTriagem,
  camposEntradaAparelho,
  itensHardware,
  itensHardwarePC,
} = require("../modules/atendimento-dados.mjs");
const { app } = require("./helpers/app.cjs");
test("avisos internos derivam atraso/parada de OS abertas, sem pagamento/mudança de etapa", () => {
  const ordens = [
      {
        numero: "2026-0001",
        status: "Em Diagnóstico",
        operacao: {
          prazo: "2026-12-01",
          paradas: [
            { inicio: "2026-12-02T12:00:00Z", motivo: "Aguardando peça" },
          ],
        },
      },
      {
        numero: "2026-0002",
        status: "Entregue",
        operacao: { prazo: "2026-12-01" },
      },
      {
        numero: "2026-0003",
        status: "Em Diagnóstico",
        operacao: { prazo: "2026-12-04" },
      },
    ],
    antes = JSON.stringify(ordens);
  const a = calcularAlertasOS(ordens, new Date("2026-12-03T15:00:00Z"));
  assert.equal(a.atrasadas, 1);
  assert.equal(a.paradas, 1);
  assert.equal(a.itens[0].atrasoDias, 2);
  assert.equal(a.itens[0].diasParada, 1);
  assert.equal(a.itens[0].motivo, "Aguardando peça");
  assert.equal(JSON.stringify(ordens), antes);
});
test("13 perguntas mapeadas não viram 13 testes de bancada nem digitador de IMEI", (t) => {
  const a = app();
  t.after(() => a.dom.window.close());
  const seis = [
    "tipo",
    "marca",
    "modelo",
    "cor",
    "estadoEntrada",
    "acessoriosEntrada",
  ];
  assert.equal(seis.length + itensTriagem.length, 13);
  for (const id of seis) assert.ok(a.doc.getElementById(id));
  for (const pergunta of itensTriagem)
    assert.ok(a.doc.querySelector(`[name="${pergunta.id}"]`));
  assert.equal(a.doc.getElementById("identificacaoAparelho").type, "hidden");
  assert.equal(
    camposEntradaAparelho.filter((c) => c.chave === "identificacao").length,
    1,
  );
  assert.equal(itensHardware.length, 25);
  assert.equal(itensHardwarePC.length, 19);
  assert.match(
    fs.readFileSync("docs/MAPEAMENTO-TRIAGEM.md", "utf8"),
    /6 informações do aparelho \+ 7 respostas/,
  );
});
