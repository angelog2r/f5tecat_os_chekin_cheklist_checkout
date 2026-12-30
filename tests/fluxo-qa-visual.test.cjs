const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { app } = require("./helpers/app.cjs");
const { iniciarFluxoGuiado } = require("../modules/fluxo-guiado.mjs");
const { iniciarTeczinho } = require("../modules/teczinho.mjs");

test("fluxo cliente não duplica orientações, recolhe privacidade e usa termos canônicos", async (t) => {
  const instancia = app();
  t.after(() => instancia.dom.window.close());
  const { doc, w } = instancia;
  iniciarTeczinho(doc);
  const estado = { modoAtual: "cliente", enviando: false };
  const guia = iniciarFluxoGuiado({
    root: w,
    obterEstado: () => estado,
    obterFotoSalva: () => null,
    validarCPF: () => true,
  });

  assert.equal(doc.getElementById("flowTitle").textContent, "Nome Completo");
  assert.equal(doc.getElementById("avisoPrivacidadeCliente").hidden, false);
  assert.equal(doc.getElementById("flowHelp").hidden, true);
  assert.equal(doc.getElementById("flowTechHelpButton").hidden, true);
  assert.equal(
    doc
      .querySelector('label[for="cliente"]')
      .classList.contains("flow-redundant-label"),
    true,
  );
  assert.equal(doc.getElementById("cliente").value, "");
  assert.equal(doc.getElementById("cliente").placeholder, "Nome e sobrenome");

  assert.equal(guia.revelar(doc.getElementById("cpf")), true);
  assert.equal(doc.getElementById("avisoPrivacidadeCliente").hidden, true);
  assert.equal(doc.getElementById("flowHelp").hidden, true);
  assert.equal(
    doc.getElementById("teczinhoFala").textContent,
    "Teu CPF ajuda a validar a garantia certinho. Se preferir não informar, digita zero.",
  );

  assert.equal(guia.revelar(doc.getElementById("tipo")), true);
  assert.equal(
    doc.getElementById("teczinhoFala").textContent,
    "Qual aparelho você trouxe hoje: celular, tablet ou computador?",
  );
  assert.equal(doc.getElementById("avisoPrivacidadeCliente").hidden, true);

  assert.equal(guia.revelar(doc.getElementById("blocoTermos")), true);
  assert.equal(doc.getElementById("flowTechHelpButton").hidden, true);
  assert.equal(doc.querySelector("#blocoTermos h2"), null);
  const { TERMOS_CANONICOS, renderizarTermosCanonicos } =
    await import("../modules/termos-canonicos.mjs");
  assert.equal(renderizarTermosCanonicos(doc), true);
  assert.equal(w.obterTermosCompletos(), TERMOS_CANONICOS);
  assert.match(
    doc.querySelector(".terms-box").textContent,
    /2 CONDIÇÕES GERAIS/,
  );
  assert.equal(doc.getElementById("ajudaRecebimentoBancada"), null);
  assert.equal(doc.querySelectorAll("#btnNovoAtendimento").length, 1);
  // Fora da grade rolável: fica no fim da coluna do menu, sempre visível.
  assert.ok(doc.getElementById("btnNovoAtendimento").closest(".mode-switch"));
  assert.equal(
    doc.getElementById("btnNovoAtendimento").closest(".abas-principais"),
    null,
  );
  assert.match(
    fs.readFileSync(path.join(__dirname, "../dark-tech.css"), "utf8"),
    /\[hidden\]\s*\{\s*display:\s*none\s*!important;/,
  );
});
