const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const { fixture } = require("./helpers/qaqc-fixture.cjs");
const cfg = require("../config.mjs").default;
const { camposEntradaAparelho } = require("../modules/atendimento-dados.mjs");
const {
  coletarCamposRascunho,
  validarConteudoRascunho,
} = require("../modules/rascunho-formulario.mjs");
const dados = {
  identificacao: "QA-SERIAL-012345",
  estadoEntrada: "Tela com risco informado pelo cliente",
  acessoriosEntrada: "Fonte e cabo QA",
};
function abrir(t, options) {
  const a = app(options);
  t.after(() => a.dom.window.close());
  return a;
}
function preencher(doc) {
  for (const { id, chave } of camposEntradaAparelho)
    doc.getElementById(id).value = dados[chave];
}
for (const tipo of [
  "Smartphone",
  "PC / Notebook",
  "Tablet",
  "Outro Eletrônico",
])
  test(`Entrada ${tipo}: coleta, salva, restaura e mantém snapshot de outra OS`, async (t) => {
    const { w, doc } = abrir(t);
    const os = fixture("Em Diagnóstico");
    os.aparelho.tipo = tipo;
    const outra = fixture("Concluído");
    outra.numero = "2026-0002";
    w.setHistorico([os, outra]);
    w.carregarOSNoFormulario(os.numero);
    const outraAntes = JSON.stringify(w.getHistorico()[1]);
    preencher(doc);
    doc.getElementById("senha").value = "SEGREDO-NAO-PERSISTIR";
    await w.salvarOS("Em Diagnóstico");
    const persistido = w.getHistorico()[0];
    for (const [chave, valor] of Object.entries(dados))
      assert.equal(persistido.aparelho[chave], valor);
    assert.equal(JSON.stringify(w.getHistorico()[1]), outraAntes);
    assert.equal(
      w.localStorage.getItem(cfg.storageKey).includes("SEGREDO-NAO-PERSISTIR"),
      false,
    );
    doc.getElementById("estadoEntrada").value = "Alteração ainda não salva";
    assert.equal(
      w.getHistorico()[0].aparelho.estadoEntrada,
      dados.estadoEntrada,
    );
    const b = abrir(t, {
      storage: { [cfg.storageKey]: w.localStorage.getItem(cfg.storageKey) },
    });
    b.w.carregarOSNoFormulario(os.numero);
    for (const { id, chave } of camposEntradaAparelho)
      assert.equal(b.doc.getElementById(id).value, dados[chave]);
    assert.equal(b.doc.getElementById("senha").value, "");
    assert.deepEqual(
      JSON.parse(
        JSON.stringify(
          b.w.validarHistorico(
            JSON.parse(w.localStorage.getItem(cfg.storageKey)),
          ),
        ),
      ),
      JSON.parse(JSON.stringify(w.getHistorico())),
    );
  });

test("Entrada: troca de perfil mantém identificação legada oculta e 19 testes PC sem apagar identificação ou liberar comodato", (t) => {
  const { w, doc } = abrir(t);
  preencher(doc);
  for (const tipo of [
    "PC / Notebook",
    "Smartphone",
    "Tablet",
    "Outro Eletrônico",
  ]) {
    doc.getElementById("tipo").value = tipo;
    w.atualizarPerfilAtendimento();
    for (const { id, chave } of camposEntradaAparelho)
      assert.equal(doc.getElementById(id).value, dados[chave]);
    assert.equal(doc.getElementById("identificacaoAparelho").type, "hidden");
    assert.equal(doc.querySelector('label[for="identificacaoAparelho"]'), null);
    assert.equal(doc.getElementById("fotoEntrada6").type, "file");
    if (tipo === "PC / Notebook") {
      assert.equal(
        doc.querySelectorAll('#listaHardware input[value="OK"]').length,
        19,
      );
      assert.equal(
        doc
          .getElementById("grp_comodato")
          .closest("fieldset")
          .classList.contains("hidden"),
        true,
      );
    }
  }
});

test("Entrada: link preferido carrega os três campos sem senha, aceite autenticado ou permissão", async (t) => {
  const { w, doc } = abrir(t);
  preencher(doc);
  doc.getElementById("senha").value = "SEGREDO-DO-CHECKIN";
  const link = w.gerarLinkCheckin("tecnico");
  const raw = w.descomprimirPayload(new URL(link).hash.slice(3));
  assert.equal(raw.startsWith("C2"), true);
  assert.equal(raw.includes("SEGREDO-DO-CHECKIN"), false);
  const b = abrir(t, { url: link });
  for (const { id, chave } of camposEntradaAparelho)
    assert.equal(b.doc.getElementById(id).value, dados[chave]);
  assert.equal(b.doc.getElementById("senha").value, "");
  assert.equal(b.w.sessao.obterEstado().abasProtegidasDesbloqueadas, false);
  assert.equal(b.doc.getElementById("aparelhoRecebido").checked, false);
  assert.equal(b.doc.getElementById("aceiteTermos").checked, false);
});

test("Entrada: C1 e C2 antigos continuam legíveis, sem deslocar referência ou triagem", (t) => {
  const { w, doc } = abrir(t);
  doc.getElementById("cliente").value = "Cliente de link legado";
  const c1 = w.parsearPayload(w.gerarPayloadCompacto("tecnico"));
  assert.equal(c1.dados.cliente, "Cliente de link legado");
  preencher(doc);
  const antigo = w
    .gerarPayloadCompactoV2("tecnico")
    .split(w.SEP_CAMPO)
    .slice(0, -3)
    .join(w.SEP_CAMPO);
  const c2 = w.parsearPayload(antigo);
  assert.equal(c2.dados.cliente, "Cliente de link legado");
  assert.equal(c2.dados.identificacaoAparelho, undefined);
});

test("Entrada: rascunho inclui dados novos, mas nunca senha; limites são validados antes de restaurar", (t) => {
  const { w, doc } = abrir(t);
  preencher(doc);
  doc.getElementById("senha").value = "NUNCA-NO-RASCUNHO";
  const rascunho = coletarCamposRascunho(doc);
  for (const { id, chave } of camposEntradaAparelho)
    assert.equal(rascunho.fields[id], dados[chave]);
  assert.equal(rascunho.fields.senha, undefined);
  rascunho.fields.identificacaoAparelho = "x".repeat(129);
  assert.throws(
    () =>
      validarConteudoRascunho(rascunho, {
        validarHistorico: w.validarHistorico,
      }),
    /excedem o limite/,
  );
});

for (const { chave, limite } of camposEntradaAparelho)
  test(`Entrada: backup rejeita ${chave} inválido/excessivo sem sobrescrever original`, (t) => {
    const { w } = abrir(t);
    w.setHistorico([fixture()]);
    const antes = w.localStorage.getItem(cfg.storageKey);
    for (const valor of [123, {}, "x".repeat(limite + 1)]) {
      const os = fixture();
      os.aparelho[chave] = valor;
      assert.throws(() => w.setHistorico([os]), /dados inválidos/);
      assert.equal(w.localStorage.getItem(cfg.storageKey), antes);
    }
  });

test("Entrada: link excessivo é rejeitado antes de aplicar inclusive o nome do cliente", (t) => {
  const { w, doc } = abrir(t);
  doc.getElementById("cliente").value = "Não sobrescrever";
  doc.getElementById("identificacaoAparelho").value = "x".repeat(129);
  const raw = w.gerarPayloadCompactoV2("tecnico");
  doc.getElementById("identificacaoAparelho").value = "";
  w.mostrarAlerta = async () => {};
  w.location.hash = "d=" + w.comprimirPayload(raw);
  assert.equal(w.carregarDadosDaURL(), false);
  assert.equal(doc.getElementById("identificacaoAparelho").value, "");
  assert.equal(doc.getElementById("cliente").value, "Não sobrescrever");
});

test("Entrada: busca por série e histórico exibem só texto; mensagens não vazam senha ao cliente", (t) => {
  const { w, doc } = abrir(t);
  const os = fixture();
  os.aparelho = {
    ...os.aparelho,
    ...dados,
    estadoEntrada: '<img src=x onerror="alert(1)">',
  };
  w.setHistorico([os]);
  w.carregarOSNoFormulario(os.numero);
  doc.getElementById("senha").value = "SEGREDO-DO-APARELHO";
  w.alternarModo("historico", true);
  doc.getElementById("buscaHistorico").value = dados.identificacao;
  w.renderizarHistorico();
  assert.equal(doc.querySelectorAll(".os-card").length, 1);
  assert.equal(doc.querySelector(".detalhes-os img"), null);
  assert.match(
    doc.querySelector(".detalhes-os").textContent,
    /QA-SERIAL-012345/,
  );
  assert.match(w.gerarMensagemCheckin(""), /SEGREDO-DO-APARELHO/);
  const saida = w.gerarMensagemCheckout(os.numero);
  assert.equal(saida.includes("SEGREDO-DO-APARELHO"), false);
  assert.equal(saida.includes(dados.identificacao), true);
});

for (const largura of [210, 58])
  test(`Entrada: textos longos no PDF ${largura} paginam sem transbordar`, async (t) => {
    const { w } = abrir(t);
    const os = fixture("Concluído");
    os.aparelho = {
      ...os.aparelho,
      ...dados,
      estadoEntrada: "ESTADO-LONGO-QA ".repeat(120),
      acessoriosEntrada: "ACESSORIO-LONGO-QA ".repeat(50),
    };
    let paginas = 1;
    const textos = [];
    const mock = {
      internal: { pageSize: { getWidth: () => largura } },
      setFontSize() {},
      setFont() {},
      setDrawColor() {},
      setFillColor() {},
      setTextColor() {},
      line() {},
      rect() {},
      addImage() {},
      save() {},
      splitTextToSize: (valor) => String(valor).match(/.{1,25}/g) || [""],
      addPage() {
        paginas++;
      },
      text(valor, x, y) {
        textos.push({ valor: String(valor), x, y, pagina: paginas });
      },
    };
    w.jspdf = {
      jsPDF: function () {
        return mock;
      },
    };
    w.gerarQRCodeDataURL = async () => null;
    if (largura === 210) await w.gerarPDFA4(os.numero, os);
    else await w.gerarPDFTermico(os.numero, largura, os);
    const linhas = textos.filter(({ valor }) =>
      /ESTADO-LONGO-QA|ACESSORIO-LONGO-QA/.test(valor),
    );
    assert.ok(linhas.length > 50);
    // A4 mantém 14 mm de margem inferior (283 mm), mais 5 mm da linha.
    for (const { y } of linhas) assert.ok(y <= (largura === 210 ? 278 : 385));
    assert.ok(paginas > 1);
    assert.ok(linhas.some(({ pagina }) => pagina > 1));
  });
