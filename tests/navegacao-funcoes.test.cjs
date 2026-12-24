const test = require("node:test"),
  assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const { MODOS_SISTEMA, ABAS_GESTAO } = require("../modules/sessao.mjs");
test("acesso técnico começa recolhido e o sumário alterna sem desbloquear abas", async (t) => {
  const { dom, doc } = app();
  t.after(() => dom.window.close());
  const acesso = doc.getElementById("acessoTecnico");
  assert.equal(acesso.open, false);
  assert.equal(doc.getElementById("conteudoAssistencia").hidden, true);
  doc.querySelector("#acessoTecnico > summary").click();
  await Promise.resolve();
  assert.equal(acesso.open, true);
  assert.equal(doc.getElementById("conteudoAssistencia").hidden, true);
  assert.equal(doc.body.hasAttribute("data-acesso-tecnico"), false);
  doc.querySelector("#acessoTecnico > summary").click();
  await Promise.resolve();
  assert.equal(acesso.open, false);
});

test("cada função tem aba no mesmo nível; seleção, painel e bloqueio são coerentes sem mudar os dados", async (t) => {
  const { dom, w, doc, errors } = app();
  t.after(() => dom.window.close());
  doc.getElementById("cliente").value = "Cliente fictício em edição";
  const inicial = w.localStorage.getItem("f5tec_os_history_v1");
  const botoes = [...doc.querySelectorAll('.abas-principais [role="tab"]')];
  // Ordem da grade por grupos: etapas da OS, gestão, administração.
  assert.deepEqual(
    botoes.map((b) => b.dataset.modo),
    [
      "cliente",
      "tecnico",
      "os",
      "checkout",
      "historico",
      "inicio",
      "quadro",
      "lista",
      "calendario",
      "cadastros",
      "interna",
      "lembretes",
      "contratos",
      "estoque",
      "financeiro",
      "catalogo",
      "importacao",
      "assinatura",
      "backup",
      "recuperacao",
      "equipe",
      "configuracoes",
    ],
  );
  const rotulos = [
    "Triagem",
    "Diagnóstico",
    "Orçamento",
    "Execução",
    "Histórico",
    "Início",
    "Quadro",
    "Lista",
    "Calendário",
    "Clientes",
    "OS interna",
    "Lembretes",
    "Contratos",
    "Estoque",
    "Financeiro",
    "Catálogo",
    "Importações técnicas",
    "Assinaturas",
    "Backup completo",
    "Base anterior",
    "Nuvem e equipe",
    "Configurações",
  ];
  botoes.forEach((b, i) =>
    assert.equal(
      b.querySelector(".technical-menu-label").textContent,
      rotulos[i],
    ),
  );
  assert.equal(doc.querySelectorAll('[role="tablist"]').length, 1);
  assert.equal(
    doc.querySelector('[role="tablist"]').closest('details,[role="tabpanel"]'),
    doc.getElementById("acessoTecnico"),
  );
  for (const modo of MODOS_SISTEMA.filter((m) => m !== "checkout")) {
    w.alternarModo(modo, true);
    const ativo = doc.querySelector('[role="tab"][aria-selected="true"]');
    assert.equal(ativo.dataset.modo, modo);
    assert.equal(
      doc.querySelectorAll('[role="tab"][aria-selected="true"]').length,
      1,
    );
    assert.equal(
      doc.getElementById("formOS").hidden,
      !["cliente", "tecnico", "os", "historico"].includes(modo),
    );
    if (ABAS_GESTAO[modo]) {
      assert.equal(
        doc.querySelector("#gestaoConteudo h2").textContent,
        ABAS_GESTAO[modo],
      );
      assert.equal(doc.querySelector("#gestaoConteudo nav"), null);
    }
  }
  doc.getElementById("sairAssistencia").click();
  assert.equal(
    doc.getElementById("cliente").value,
    "Cliente fictício em edição",
  );
  assert.equal(w.localStorage.getItem("f5tec_os_history_v1"), inicial);
  doc.getElementById("btnModoFinanceiro").click();
  assert.equal(doc.getElementById("dialogAcessoProtegido").open, false);
  assert.equal(doc.getElementById("conteudoAssistencia").hidden, true);
  w.alternarModo("financeiro");
  assert.equal(doc.getElementById("dialogAcessoProtegido").open, true);
  assert.equal(
    doc.querySelector('[role="tab"][aria-selected="true"]').id,
    "btnModoCliente",
  );
  assert.equal(doc.getElementById("abaFinanceiro").inert, true);
  assert.deepEqual(errors, []);
});
