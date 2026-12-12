const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash, webcrypto } = require("node:crypto");
const {
  contextoDocumentoOS,
  criarAssinaturaOS,
  validarAssinaturaOS,
} = require("../modules/assinatura-os.mjs");
const { validarHistorico } = require("../utils.mjs");
const { app } = require("./helpers/app.cjs");
const imagem =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==";
const ordem = () => ({
  numero: "2026-9901",
  status: "Concluído",
  cliente: { nome: "QA fictício" },
  aparelho: { modelo: "QA" },
  pagamento: { total: 100 },
  registros: [],
});
const assinar = (os) =>
  criarAssinaturaOS(os, {
    nome: "QA signatário",
    data: "2026-12-03T12:00:00Z",
    imagem,
    contextoSHA256: createHash("sha256")
      .update(contextoDocumentoOS(os))
      .digest("hex"),
  });

test("contexto é determinístico e não inclui senha, assinatura, metadados ou lançamentos financeiros", () => {
  const os = ordem();
  assert.equal(
    contextoDocumentoOS(os),
    contextoDocumentoOS({
      ...os,
      assinatura: {},
      atualizadoEm: "outra",
      financeiro: {},
    }),
  );
  assert.equal(
    contextoDocumentoOS({
      ...os,
      aparelho: { modelo: "QA", senha: "NUNCA", padrao: "NUNCA" },
    }).includes("NUNCA"),
    false,
  );
  assert.equal(
    contextoDocumentoOS(os),
    contextoDocumentoOS(Object.fromEntries(Object.entries(os).reverse())),
  );
  assert.notEqual(
    contextoDocumentoOS(os),
    contextoDocumentoOS({ ...os, pagamento: { total: 99 } }),
  );
});
test("assinatura é opcional, só captura documento final e não substitui evidência anterior", () => {
  const os = ordem();
  const assinatura = assinar(os);
  assert.equal(validarAssinaturaOS(undefined), undefined);
  assert.equal(assinatura.nome, "QA signatário");
  assert.equal(os.assinatura, undefined);
  assert.throws(() => assinar({ ...os, status: "Em Manutenção" }), /Conclua/);
  assert.throws(() => assinar({ ...os, assinatura }), /sobrescrito/);
  for (const extra of [
    { nome: "" },
    { data: "inválida" },
    { imagem: "javascript:alert(1)" },
    { imagem: imagem + "<svg>" },
    { contextoSHA256: "0" },
  ])
    assert.throws(() => validarAssinaturaOS({ ...assinatura, ...extra }));
});
test("backup restaura imagem/hash sem reescrever a evidência nem aceitar imagem forjada", () => {
  const os = validarHistorico([ordem()])[0];
  os.assinatura = assinar(os);
  const antes = JSON.stringify(os.assinatura);
  const restaurada = validarHistorico(JSON.parse(JSON.stringify([os])))[0];
  assert.equal(JSON.stringify(restaurada.assinatura), antes);
  assert.throws(() =>
    validarHistorico([
      {
        ...os,
        assinatura: { ...os.assinatura, imagem: "data:image/svg+xml,<svg/>" },
      },
    ]),
  );
});
for (const formato of ["A4", 58])
  test(`PDF ${formato} só usa a imagem no conteúdo assinado (mock, não impressão)`, async (t) => {
    const a = app({
      configure(w) {
        Object.defineProperty(w.crypto, "subtle", { value: webcrypto.subtle });
      },
    });
    t.after(() => a.dom.window.close());
    const w = a.w;
    const os = validarHistorico([ordem()])[0];
    os.assinatura = assinar(os);
    const imagens = [],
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
          line() {},
          rect() {},
          text(s) {
            textos.push(String(s));
          },
          splitTextToSize: (s) => [String(s)],
          addPage() {},
          addImage(s) {
            imagens.push(s);
          },
          save() {},
        };
      },
    };
    const gerar = (dados) =>
      formato === "A4"
        ? w.gerarPDFA4(dados.numero, dados, { somenteSnapshot: true })
        : w.gerarPDFTermico(dados.numero, formato, dados, {
            somenteSnapshot: true,
          });
    await gerar(os);
    assert.ok(imagens.includes(imagem));
    assert.match(textos.join(" "), /Não é assinatura digital autenticada/);
    imagens.length = 0;
    textos.length = 0;
    await gerar({ ...os, pagamento: { total: 101 } });
    assert.equal(imagens.includes(imagem), false);
    assert.match(textos.join(" "), /conteúdo alterado/);
  });
