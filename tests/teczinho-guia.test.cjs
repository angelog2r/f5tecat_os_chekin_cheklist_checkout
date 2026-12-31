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

test("Teczinho começa aberto com a frase da etapa; toque esconde e outro toque reabre", (t) => {
  const { doc } = abrir(t);
  const avatar = doc.getElementById("teczinhoAvatar");
  const mascote = doc.getElementById("teczinho");
  // Primeira etapa: balão aberto com a pergunta, sem #flowHelp visível.
  assert.equal(mascote.classList.contains("teczinho-silencioso"), false);
  assert.equal(avatar.getAttribute("aria-expanded"), "true");
  assert.match(
    doc.getElementById("teczinhoFala").textContent,
    /Qual é teu nome completo/,
  );
  assert.equal(doc.getElementById("flowHelp").hidden, true);
  const toque = () =>
    avatar.dispatchEvent(
      new doc.defaultView.MouseEvent("click", { bubbles: true, detail: 0 }),
    );
  toque();
  assert.equal(mascote.classList.contains("teczinho-silencioso"), true);
  assert.equal(avatar.getAttribute("aria-expanded"), "false");
  toque();
  assert.equal(mascote.classList.contains("teczinho-silencioso"), false);
  // Clicar no próprio balão também esconde.
  doc
    .getElementById("teczinhoFala")
    .dispatchEvent(new doc.defaultView.MouseEvent("click", { bubbles: true }));
  assert.equal(mascote.classList.contains("teczinho-silencioso"), true);
});

test("arrastar ancora o mascote no canto mais próximo, persiste na sessão e não abre ajuda", (t) => {
  const { doc, w } = abrir(t);
  let chamadasAjuda = 0;
  doc.addEventListener("teczinho:ajuda", () => chamadasAjuda++);
  const avatar = doc.getElementById("teczinhoAvatar");
  const inicio = { x: 20, y: 20 };
  const fim = { x: 90, y: 70 };
  const ponteiro = (tipo, ponto) =>
    avatar.dispatchEvent(
      new w.MouseEvent(tipo, {
        bubbles: true,
        cancelable: true,
        clientX: ponto.x,
        clientY: ponto.y,
      }),
    );
  ponteiro("pointerdown", inicio);
  ponteiro("pointermove", fim);
  ponteiro("pointerup", fim);
  assert.equal(avatar.parentElement.dataset.moved, "");
  // Solto no meio da tela simulada, o avatar termina ancorado no canto
  // mais próximo (superior esquerdo, margem de 4px).
  assert.equal(avatar.parentElement.dataset.x, "4");
  assert.equal(avatar.parentElement.dataset.y, "4");
  assert.equal(avatar.parentElement.dataset.canto, "superior-esquerda");
  assert.equal(avatar.parentElement.dataset.balao, "direita");
  assert.equal(chamadasAjuda, 0);
  assert.equal(doc.getElementById("flowHelp").hidden, true);
  assert.deepEqual(
    JSON.parse(w.sessionStorage.getItem("f5tec:teczinho:posicao:v1")),
    {
      x: 4,
      y: 4,
    },
  );
});

test("um toque longo sem movimento é classificado como gesto, não abre ajuda", async (t) => {
  const { doc } = abrir(t);
  const avatar = doc.getElementById("teczinhoAvatar");
  let chamadasAjuda = 0;
  doc.addEventListener("teczinho:ajuda", () => chamadasAjuda++);
  avatar.dispatchEvent(
    new doc.defaultView.MouseEvent("pointerdown", {
      bubbles: true,
      clientX: 10,
      clientY: 10,
    }),
  );
  await new Promise((resolve) => setTimeout(resolve, 510));
  avatar.dispatchEvent(
    new doc.defaultView.MouseEvent("pointerup", {
      bubbles: true,
      clientX: 10,
      clientY: 10,
    }),
  );
  assert.equal(chamadasAjuda, 0);
  assert.equal(doc.getElementById("flowHelp").hidden, true);
});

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
      "Deseja Tele-Busca e Entrega? Se sim, eu busco o aparelho contigo e levo de volta; se não, você retira na loja.",
    ],
  ];
  for (const [id, fala] of falas) {
    assert.equal(guia.revelar(doc.getElementById(id)), true, id);
    assert.equal(doc.getElementById("teczinhoFala").textContent, fala, id);
  }
});

test("nome tem apenas balão; CPF usa uma fala própria sem repetir a nota", (t) => {
  const { doc, guia } = abrir(t);
  const botao = doc.getElementById("flowTechHelpButton");
  assert.equal(botao.hidden, true);
  assert.equal(doc.getElementById("flowHelp").hidden, true);
  assert.equal(guia.revelar(doc.getElementById("cpf")), true);
  assert.equal(
    doc.getElementById("teczinhoFala").textContent,
    "Teu CPF ajuda a validar a garantia certinho. Se preferir não informar, digita zero.",
  );
  assert.equal(
    doc.getElementById("ajudaCPF").textContent,
    "Se não quiser informar o CPF, digite 0.",
  );
});

test("Teczinho orienta com falas práticas nos termos e no checklist do cliente", (t) => {
  const { doc, guia } = abrir(t);
  // Checklist uma pergunta por vez: a fala é a da pergunta revelada.
  const primeira = doc.querySelector("#perguntasTriagem input[type='radio']");
  assert.ok(primeira, "triagem tem perguntas");
  assert.equal(guia.revelar(primeira), true, "perguntasTriagem");
  assert.match(
    doc.getElementById("teczinhoFala").textContent,
    /Me responde rapidinho pra gente seguir\.$/,
  );
  assert.equal(guia.revelar(doc.getElementById("blocoTermos")), true);
  assert.equal(
    doc.getElementById("teczinhoFala").textContent,
    "Leia e aceite os termos tudinho e marque que concorda, para não dar confusão depois.",
  );
});

test("Ajuda substitui a explicação longa por um painel contextual, sem caixa vazia ou duplicada", (t) => {
  const { doc, guia } = abrir(t);
  const mascote = doc.getElementById("teczinho");
  const avatar = doc.getElementById("teczinhoAvatar");
  assert.equal(guia.revelar(doc.getElementById("senha")), true);
  const detalhes = doc
    .getElementById("ajudaSenhaDispositivo")
    .closest("details[data-help-details]");
  assert.ok(detalhes);
  // Ao chegar na etapa, o balão já está aberto com a frase da etapa.
  assert.equal(avatar.getAttribute("aria-expanded"), "true");
  assert.equal(doc.getElementById("flowHelp").hidden, true);
  assert.equal(detalhes.hidden, true);
  // A frase de abertura é a pergunta da etapa; a ajuda longa fica no painel.
  assert.match(
    doc.getElementById("teczinhoFala").textContent,
    /Qual é a senha que desbloqueia/,
  );
  doc.getElementById("flowTechHelpButton").click();
  assert.equal(avatar.getAttribute("aria-expanded"), "false");
  assert.equal(doc.getElementById("flowHelp").hidden, true);
  assert.equal(detalhes.hidden, false);
  assert.equal(mascote.classList.contains("teczinho-inativo"), false);
});

test("explicações longas ficam sob Ajuda e continuam no DOM para acesso sob demanda", (t) => {
  const { doc, guia } = abrir(t);
  assert.equal(guia.revelar(doc.getElementById("senha")), true);
  const explicacao = doc.getElementById("ajudaSenhaDispositivo");
  const detalhes = explicacao.closest("details[data-help-details]");
  assert.ok(detalhes);
  assert.equal(
    detalhes.querySelector("summary").textContent,
    "Ajuda: Senha de Desbloqueio",
  );
  assert.equal(detalhes.open, false);
  assert.match(
    detalhes.textContent,
    /Uso somente no check-in enviado à assistência/,
  );
});

test("Teczinho permanece disponível na área técnica e no cliente", (t) => {
  const { doc, w, estado } = abrir(t);
  const mascote = doc.getElementById("teczinho");
  estado.modoAtual = "tecnico";
  doc.dispatchEvent(new w.Event("darktech:modo"));
  assert.equal(mascote.classList.contains("teczinho-inativo"), false);
  estado.modoAtual = "cliente";
  doc.dispatchEvent(new w.Event("darktech:modo"));
  assert.equal(mascote.classList.contains("teczinho-inativo"), false);
});
