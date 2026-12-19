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

test("Teczinho acompanha nome, modelo, defeito, senha e entrega com dicas curtas", (t) => {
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
    ["senha", null],
    [
      "servicoEntrega",
      "Como prefere receber o aparelho? Escolhe a opção mais prática pra ti.",
    ],
  ];

  for (const [id, fala] of falas) {
    assert.equal(guia.revelar(doc.getElementById(id)), true, id);
    const esperada =
      id === "senha"
        ? doc.getElementById("ajudaSenhaDispositivo").textContent
        : fala;
    assert.equal(doc.getElementById("teczinhoFala").textContent, esperada, id);
  }
});

test("Teczinho explica de forma curta por que informar o CPF ajuda a validar a garantia", (t) => {
  const { doc, guia } = abrir(t);
  assert.equal(guia.revelar(doc.getElementById("cpf")), true);
  assert.equal(
    doc.getElementById("teczinhoFala").textContent,
    "Preencher o CPF é importante para validar a garantia.",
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

test("ajuda técnica abre e fecha a explicação associada à pergunta sem mascote", (t) => {
  const { doc, w, estado } = abrir(t);
  const mascote = doc.getElementById("teczinho");
  estado.modoAtual = "tecnico";
  doc.dispatchEvent(new w.Event("darktech:modo"));
  const botao = doc.getElementById("flowTechHelpButton");
  assert.equal(botao.hidden, false);
  assert.equal(mascote.classList.contains("teczinho-inativo"), true);
  botao.click();
  assert.equal(botao.getAttribute("aria-expanded"), "true");
  assert.equal(doc.getElementById("flowHelp").hidden, false);
  botao.click();
  assert.equal(botao.getAttribute("aria-expanded"), "false");
  assert.equal(doc.getElementById("flowHelp").hidden, true);
});

test("explicações longas ficam sob Ajuda, mas seguem no DOM para acesso sob demanda", (t) => {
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
