const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const { iniciarFluxoGuiado } = require("../modules/fluxo-guiado.mjs");
const { iniciarTeczinho } = require("../modules/teczinho.mjs");

function abrir(t) {
  const instancia = app();
  t.after(() => instancia.dom.window.close());
  const { w, doc } = instancia;
  iniciarTeczinho(doc);
  const estado = { modoAtual: "cliente", enviando: false };
  const guia = iniciarFluxoGuiado({
    root: w,
    obterEstado: () => estado,
    obterFotoSalva: () => null,
    validarCPF: () => true,
  });
  return { doc, w, estado, guia };
}

test("Teczinho acompanha nome, modelo, defeito, senha e entrega com falas curtas", (t) => {
  const { doc, guia } = abrir(t);
  const falas = [
    [
      "cliente",
      "Qual é teu nome completo? Do jeitinho que tá no documento, pra garantia sair certinha.",
    ],
    [
      "modelo",
      "Qual é o modelo do teu celular? Na maioria tá escrito em letras miúdas na parte de trás, embaixo. Ou nas Configurações, em Sobre o aparelho.",
    ],
    [
      "defeito",
      "Me conta o que aconteceu com ele. Quanto mais detalhe, mais rápido eu acho o problema.",
    ],
    [
      "senha",
      "Qual é a senha que desbloqueia a tela? É só pra testar depois do conserto.",
    ],
    [
      "servicoEntrega",
      "Como prefere receber o aparelho? Escolhe a opção mais prática pra ti.",
    ],
  ];
  for (const [id, fala] of falas) {
    assert.equal(guia.revelar(doc.getElementById(id)), true, id);
    assert.equal(doc.getElementById("teczinhoFala").textContent, fala, id);
  }
});

test("nome tem apenas balão; CPF usa uma fala própria sem repetir a nota", (t) => {
  const { doc, guia } = abrir(t);
  assert.equal(doc.getElementById("flowTechHelpButton").hidden, true);
  assert.equal(doc.getElementById("flowHelp").hidden, true);
  assert.equal(guia.revelar(doc.getElementById("cpf")), true);
  assert.equal(
    doc.getElementById("teczinhoFala").textContent,
    "Pode informar teu CPF. Se preferir não passar, digita zero.",
  );
  assert.equal(
    doc.getElementById("ajudaCPF").textContent,
    "Se não quiser informar o CPF, digite 0.",
  );
});

test("Teczinho orienta com falas práticas nos termos e no checklist do cliente", (t) => {
  const { doc, guia } = abrir(t);
  const falas = [
    [
      "perguntasTriagem",
      "Responda esse checklist rapidinho para a gente fazer a entrada do aparelho (check-in).",
    ],
    [
      "blocoTermos",
      "Leia e aceite os termos tudinho e marque que concorda, para não dar confusão depois.",
    ],
  ];
  for (const [id, fala] of falas) {
    assert.equal(guia.revelar(doc.getElementById(id)), true, id);
    assert.equal(doc.getElementById("teczinhoFala").textContent, fala, id);
  }
});

test("Ajuda substitui a explicação longa por um painel contextual, sem caixa vazia ou duplicada", (t) => {
  const { doc, guia } = abrir(t);
  const botao = doc.getElementById("flowTechHelpButton");
  const mascote = doc.getElementById("teczinho");
  assert.equal(botao.hidden, true, "primeira pergunta não exibe Ajuda vazia");
  assert.equal(guia.revelar(doc.getElementById("senha")), true);
  const detalhes = doc
    .getElementById("ajudaSenhaDispositivo")
    .closest("details[data-help-details]");
  assert.ok(detalhes);
  assert.equal(botao.hidden, false);
  assert.equal(mascote.classList.contains("teczinho-inativo"), false);
  botao.click();
  assert.equal(botao.getAttribute("aria-expanded"), "true");
  assert.equal(doc.getElementById("flowHelp").hidden, false);
  assert.equal(detalhes.hidden, true);
  assert.match(
    doc.getElementById("flowHelp").textContent,
    /Uso somente no check-in/,
  );
  botao.click();
  assert.equal(botao.getAttribute("aria-expanded"), "false");
  assert.equal(doc.getElementById("flowHelp").hidden, true);
  assert.equal(detalhes.hidden, false);
});

test("explicações longas ficam sob Ajuda e continuam no DOM para acesso sob demanda", (t) => {
  const { doc, guia } = abrir(t);
  assert.equal(guia.revelar(doc.getElementById("senha")), true);
  const explicacao = doc.getElementById("ajudaSenhaDispositivo");
  const detalhes = explicacao.closest("details[data-help-details]");
  assert.ok(detalhes);
  assert.equal(detalhes.querySelector("summary").textContent, "Ajuda");
  assert.equal(detalhes.open, false);
  assert.match(
    detalhes.textContent,
    /Uso somente no check-in enviado à assistência/,
  );
});

test("Teczinho some em todas as telas da área técnica e volta ao cliente", (t) => {
  const { doc, w, estado } = abrir(t);
  const mascote = doc.getElementById("teczinho");
  estado.modoAtual = "tecnico";
  doc.dispatchEvent(new w.Event("darktech:modo"));
  assert.equal(mascote.classList.contains("teczinho-inativo"), true);
  estado.modoAtual = "cliente";
  doc.dispatchEvent(new w.Event("darktech:modo"));
  assert.equal(mascote.classList.contains("teczinho-inativo"), false);
});
