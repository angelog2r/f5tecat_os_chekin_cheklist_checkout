const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const foto = (i) =>
  "data:image/jpeg;base64," + Buffer.from("foto-" + i).toString("base64");
function abrir(t) {
  const a = app();
  t.after(() => a.dom.window.close());
  a.w.getHistorico = a.w.eval("getHistorico");
  a.w.setHistorico = a.w.eval("setHistorico");
  return a;
}
function mockPDF(w, largura) {
  const imagens = [];
  let pagina = 1;
  w.gerarQRCodeDataURL = async () => null;
  w.jspdf = {
    jsPDF: function () {
      return {
        internal: { pageSize: { getWidth: () => largura } },
        setFontSize() {},
        setFont() {},
        setDrawColor() {},
        setFillColor() {},
        line() {},
        rect() {},
        text() {},
        splitTextToSize: (t) => [String(t)],
        addPage() {
          pagina++;
        },
        addImage(data, tipo, x, y, width, height) {
          imagens.push({ data, x, y, width, height, pagina });
        },
        save() {},
      };
    },
  };
  return imagens;
}
for (const formato of ["A4", 58, 80])
  test(`PDF ${formato} inclui as 19 fotos de entrada, saída, comodato e devolução quando as duas opções estão marcadas`, async (t) => {
    const { w, doc } = abrir(t);
    const os = {
      numero: "2026-0001",
      fotos: {
        checkin: Array.from({ length: 9 }, (_, i) => foto(i)),
        checkout: Array.from({ length: 10 }, (_, i) => foto(i + 9)),
      },
    };
    for (const id of ["pdfIncluirFotosCheckin", "pdfIncluirFotosCheckout"]) {
      assert.equal(doc.getElementById(id).disabled, false);
      assert.equal(doc.getElementById(id).checked, true);
    }
    const imagens = mockPDF(w, formato === "A4" ? 210 : formato);
    if (formato === "A4") await w.gerarPDFA4(os.numero, os);
    else await w.gerarPDFTermico(os.numero, formato, os);
    assert.deepEqual(
      imagens.map((i) => i.data),
      [...os.fotos.checkin, ...os.fotos.checkout],
    );
    for (const i of imagens) {
      assert.ok(i.y + i.height <= (formato === "A4" ? 270 : 385));
      assert.ok(i.x + i.width <= (formato === "A4" ? 210 : formato));
    }
    assert.ok(imagens.at(-1).pagina > 1);
  });

test("PDF incorpora anexos novos ainda não salvos nos campos opcionais e comodato, sem mudar status ou outras fotos", async (t) => {
  const { w, doc } = abrir(t);
  const os = {
    numero: "2026-0001",
    status: "Concluído",
    fotos: {
      checkin: [foto(1)],
      checkout: [foto(2)],
      indices: { checkin: { fotoEntrada1: 0 }, checkout: { fotoSaida1: 0 } },
    },
  };
  w.setHistorico([os]);
  w.eval("osSessaoNumero='2026-0001'");
  const novos = {
    fotoEntrada6: foto(6),
    comodatoFotoIMEI: foto("comodato-imei"),
    fotoSaida6: foto(16),
    comodatoDevIMEI: foto("devolucao-imei"),
  };
  for (const id of Object.keys(novos))
    Object.defineProperty(doc.getElementById(id), "files", {
      configurable: true,
      value: [new w.File(["foto"], id + ".jpg")],
    });
  w.converterFotoBase64 = async (id) => novos[id] || null;
  const pronto = await w.prepararFotosAtendimentoPDF(os);
  assert.deepEqual(Array.from(pronto.fotos.checkin), [
    foto(1),
    foto(6),
    foto("comodato-imei"),
  ]);
  assert.deepEqual(Array.from(pronto.fotos.checkout), [
    foto(2),
    foto(16),
    foto("devolucao-imei"),
  ]);
  assert.equal(pronto.status, "Concluído");
  assert.equal(w.getHistorico()[0].status, "Concluído");
  assert.equal(w.getHistorico()[0].fotos.indices.checkout.comodatoDevIMEI, 2);
});

test("PDF de outra OS não captura arquivos do atendimento aberto nem contamina o histórico", async (t) => {
  const { w, doc } = abrir(t);
  w.eval("osSessaoNumero='2026-0002'");
  Object.defineProperty(doc.getElementById("fotoEntrada1"), "files", {
    value: [new w.File(["f"], "foto-outra.jpg")],
  });
  w.converterFotoBase64 = () => {
    throw Error("não deve capturar outra OS");
  };
  const os = { numero: "2026-0001", fotos: { checkin: [foto(1)] } };
  assert.equal(await w.prepararFotosAtendimentoPDF(os), os);
});

test("erro na leitura de uma foto impede gerar PDF parcial e não altera as fotos salvas", async (t) => {
  const { w, doc } = abrir(t);
  const os = {
    numero: "2026-0001",
    status: "Concluído",
    fotos: { checkin: [foto(1)], checkout: [foto(2)] },
  };
  w.setHistorico([os]);
  w.eval("osSessaoNumero='2026-0001'");
  Object.defineProperty(doc.getElementById("fotoEntrada6"), "files", {
    value: [new w.File(["f"], "foto.jpg")],
  });
  w.converterFotoBase64 = async (id) => {
    if (id === "fotoEntrada6") throw Error("foto ilegível");
    return null;
  };
  const imagens = mockPDF(w, 210);
  await assert.rejects(w.gerarPDFA4(os.numero), /foto ilegível/);
  assert.equal(imagens.length, 0);
  assert.deepEqual(Array.from(w.getHistorico()[0].fotos.checkin), [foto(1)]);
});

for (const formato of ["A4", 58, 80])
  for (const [entrada, saida] of [
    [false, false],
    [true, false],
    [false, true],
  ])
    test(`PDF ${formato} respeita seleção entrada=${entrada} saída=${saida} sem apagar fotos`, async (t) => {
      const { w, doc } = abrir(t),
        os = {
          numero: "2026-0001",
          fotos: { checkin: [foto(1)], checkout: [foto(2)] },
        };
      w.setHistorico([os]);
      const antes = JSON.stringify(w.getHistorico());
      doc.getElementById("pdfIncluirFotosCheckin").checked = entrada;
      doc.getElementById("pdfIncluirFotosCheckout").checked = saida;
      const imagens = mockPDF(w, formato === "A4" ? 210 : formato);
      if (formato === "A4") await w.gerarPDFA4(os.numero);
      else await w.gerarPDFTermico(os.numero, formato);
      assert.deepEqual(
        imagens.map((i) => i.data),
        [
          ...(entrada ? os.fotos.checkin : []),
          ...(saida ? os.fotos.checkout : []),
        ],
      );
      assert.equal(JSON.stringify(w.getHistorico()), antes);
    });
test("sem fotos selecionadas não tenta ler arquivo temporário ilegível", async (t) => {
  const { w, doc } = abrir(t),
    os = { numero: "2026-0001", fotos: { checkin: [foto(1)] } };
  w.eval("osSessaoNumero='2026-0001'");
  Object.defineProperty(doc.getElementById("fotoEntrada1"), "files", {
    value: [new w.File(["f"], "foto.jpg")],
  });
  w.converterFotoBase64 = async () => {
    throw Error("não deve ler");
  };
  doc.getElementById("pdfIncluirFotosCheckin").checked = false;
  doc.getElementById("pdfIncluirFotosCheckout").checked = false;
  const imagens = mockPDF(w, 210);
  await w.gerarPDFA4(os.numero, os);
  assert.equal(imagens.length, 0);
});

test("PDF A4 posiciona valores depois dos rótulos longos e limita quebra à margem direita", async (t) => {
  const { w } = abrir(t);
  mockPDF(w, 210);
  const Construtor = w.jspdf.jsPDF;
  const textos = [];
  const quebras = [];
  w.jspdf.jsPDF = function () {
    const pdf = new Construtor();
    pdf.getTextWidth = (texto) => String(texto).length * 2;
    pdf.text = (texto, x, y) => textos.push({ texto, x, y });
    pdf.splitTextToSize = (texto, largura) => {
      quebras.push({ texto, largura });
      return [String(texto)];
    };
    return pdf;
  };
  const os = {
    numero: "2026-0001",
    diagnostico: { defeitos: ["Defeito de teste"], naoTestados: ["Sem teste"] },
    fotos: { checkin: [], checkout: [] },
  };
  await w.gerarPDFA4(os.numero, os);
  for (const label of [
    "Itens arrumados:",
    "Defeitos Identificados:",
    "Itens Não Testados:",
  ]) {
    const indice = textos.findIndex((item) => item.texto === label);
    assert.ok(indice >= 0, label);
    const rotulo = textos[indice];
    const valor = textos[indice + 1];
    assert.equal(valor.y, rotulo.y);
    assert.ok(valor.x >= rotulo.x + label.length * 2 + 3);
    const quebra = quebras.find(
      (item) => item.texto === String(valor.texto[0]),
    );
    assert.ok(quebra);
    assert.ok(valor.x + quebra.largura <= 196);
  }
});
