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
