const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("./helpers/public.cjs");
const axe = require("axe-core");
const { app } = require("./helpers/app.cjs");

test("inicializa sem erros, IDs duplicados, referências ARIA quebradas ou eventos inline", (t) => {
  const { dom, doc, errors } = app();
  t.after(() => dom.window.close());
  assert.deepEqual(errors, []);
  const ids = [...doc.querySelectorAll("[id]")].map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const el of doc.querySelectorAll("*")) {
    for (const attr of el.attributes)
      assert.ok(!/^on[a-z]+$/i.test(attr.name), `${el.id}: ${attr.name}`);
    for (const name of [
      "aria-controls",
      "aria-labelledby",
      "aria-describedby",
      "for",
    ]) {
      for (const id of (el.getAttribute(name) || "")
        .split(/\s+/)
        .filter(Boolean))
        assert.ok(doc.getElementById(id), `${name}=${id}`);
    }
  }
  assert.equal(doc.querySelectorAll('[role=tab][tabindex="0"]').length, 1);
});

test("abas no mesmo nível mantêm proteção, seleção e foco ao cancelar acesso", (t) => {
  const { dom, w, doc } = app();
  t.after(() => dom.window.close());
  const botao = doc.getElementById("btnModoFinanceiro");
  doc.getElementById("acessoTecnico").open = true;
  const entrar = doc.getElementById("entrarAssistencia");
  entrar.focus();
  entrar.click();
  assert.equal(doc.getElementById("dialogAcessoProtegido").open, true);
  assert.equal(
    doc.getElementById("btnModoCliente").getAttribute("aria-selected"),
    "true",
  );
  doc.getElementById("senhaAbas").value = "teste";
  doc.getElementById("cancelarSenha").click();
  assert.equal(doc.getElementById("senhaAbas").value, "");
  assert.equal(doc.activeElement, entrar);
  w.alternarModo("financeiro", true);
  assert.equal(
    doc.getElementById("abaFinanceiro").classList.contains("hidden"),
    false,
  );
  assert.equal(doc.getElementById("formOS").hidden, true);
  assert.equal(botao.getAttribute("aria-selected"), "true");
  assert.equal(doc.getElementById("menuEtapas").hidden, true);
  w.alternarModo("cliente");
  assert.equal(doc.getElementById("formOS").hidden, false);
  assert.equal(
    doc.getElementById("abaFinanceiro").classList.contains("hidden"),
    true,
  );
});

test("adicionar item executa uma única vez por clique", (t) => {
  const { dom, w, doc } = app();
  t.after(() => dom.window.close());
  w.alternarModo("os", true);
  doc.getElementById("descricaoRegistro").value = "Serviço de teste";
  doc.getElementById("valorRegistro").value = "100";
  doc.getElementById("btnAdicionarRegistro").click();
  assert.equal(doc.querySelectorAll(".registro-item").length, 1);
});

test("link não contém senha, usa fragmento e não desbloqueia acesso", async (t) => {
  const { dom, w, doc } = app();
  t.after(() => dom.window.close());
  doc.getElementById("cliente").value = "Cliente Teste";
  doc.getElementById("senha").value = "segredo";
  const link = w.gerarLinkCheckin("tecnico");
  assert.ok(link.includes("#d="));
  const { dom: recebido, w: wr, doc: dr } = app({ url: link });
  t.after(() => recebido.window.close());
  await new Promise((resolve) => setTimeout(resolve, 120));
  assert.equal(dr.getElementById("cliente").value, "Cliente Teste");
  assert.equal(dr.getElementById("senha").value, "");
  assert.equal(dr.getElementById("dialogAcessoProtegido").open, true);
  assert.equal(
    dr.getElementById("blocoTecnico").classList.contains("hidden"),
    true,
  );
  assert.equal(wr.location.hash, "");
});

test("rascunho não guarda senha nem padrão e restauração não libera abas", (t) => {
  const { dom, w, doc } = app();
  t.after(() => dom.window.close());
  doc.getElementById("senha").value = "segredo";
  w.addPonto(1, doc.querySelector(".dot-btn"));
  w.alternarModo("historico", true);
  assert.equal(w.salvarRascunho(), true);
  const raw = w.localStorage.getItem(w.CFG.rascunhoKey);
  assert.ok(!raw.includes("segredo"));
  assert.ok(!raw.includes("sequenciaPadrao"));
  assert.ok(!Object.hasOwn(JSON.parse(raw).fields, "senha"));
  const nova = app({ storage: { [w.CFG.rascunhoKey]: raw } });
  t.after(() => nova.dom.window.close());
  assert.equal(
    nova.doc.querySelector("[aria-selected=true]").id,
    "btnModoCliente",
  );
});

test("falha ao persistir OS não atribui número nem anuncia sucesso", async (t) => {
  const { dom, w } = app();
  t.after(() => dom.window.close());
  w.Storage.prototype.setItem = () => {
    throw new Error("quota");
  };
  await assert.rejects(w.salvarOS("Em Diagnóstico"), /Não foi possível salvar/);
  assert.equal(w.eval("osSessaoNumero"), null);
  assert.equal(w.salvarRascunho(), false);
});

for (const page of ["index.html", "politica-privacidade.html"]) {
  test(`axe-core: ${page} (sem layout/contraste no jsdom)`, async (t) => {
    const { dom, w } = app({ page });
    t.after(() => dom.window.close());
    w.eval(axe.source);
    const result = await w.axe.run(w.document, {
      runOnly: {
        type: "tag",
        values: [
          "wcag2a",
          "wcag2aa",
          "wcag21a",
          "wcag21aa",
          "wcag22aa",
          "best-practice",
        ],
      },
      rules: { "color-contrast": { enabled: false } },
    });
    assert.equal(
      result.violations.length,
      0,
      JSON.stringify(
        result.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
      ),
    );
  });
}

test("backup inválido ou grande é rejeitado antes de substituir dados", async (t) => {
  const { dom, w } = app();
  t.after(() => dom.window.close());
  const key = w.CFG.storageKey,
    original = '[{"numero":"2026-0001"}]';
  w.localStorage.setItem(key, original);
  const avisos = [];
  w.mostrarOpcoesDialogo = async (texto) => {
    avisos.push(texto);
    return "ok";
  };
  w.confirmarAcao = async () => {
    throw new Error("Não deveria confirmar");
  };
  await w.importarBackup({
    size: 50 * 1024 * 1024 + 1,
    text() {
      throw new Error("Não deveria ler");
    },
  });
  await w.importarBackup({
    size: 40,
    text: async () => '[{"numero":"2026-0002"},null]',
  });
  assert.match(avisos[0], /50 MiB/);
  assert.match(avisos[1], /inválido/);
  assert.equal(w.localStorage.getItem(key), original);
});

test("importação válida permite recuperar histórico corrompido preservando original", async (t) => {
  const { dom, w } = app();
  t.after(() => dom.window.close());
  const key = w.CFG.storageKey;
  w.localStorage.setItem(key, "{corrompido");
  w.mostrarOpcoesDialogo = async () => "ok";
  w.confirmarAcao = async () => true;
  w.eval("getHistorico()");
  let original;
  w.baixarTextoJSON = (texto) => {
    original = texto;
  };
  await w.importarBackup({
    size: 30,
    text: async () => '[{"numero":"2026-0002"}]',
  });
  assert.equal(original, "{corrompido");
  assert.equal(JSON.parse(w.localStorage.getItem(key))[0].numero, "2026-0002");
});

test("limpeza remove histórico, rascunho, formulário e salvamento pendente", async (t) => {
  const { dom, w, doc } = app();
  t.after(() => dom.window.close());
  const cfg = w.CFG;
  w.localStorage.setItem(cfg.storageKey, '[{"numero":"2026-0001"}]');
  doc.getElementById("cliente").value = "Dado pessoal";
  w.salvarRascunho();
  w.agendarSalvamentoRascunho();
  w.confirmarAcao = async () => true;
  w.mostrarOpcoesDialogo = async () => "ok";
  await w.limparHistorico();
  assert.equal(w.localStorage.getItem(cfg.storageKey), null);
  assert.equal(w.localStorage.getItem(cfg.rascunhoKey), null);
  assert.equal(doc.getElementById("cliente").value, "");
  await new Promise((resolve) => setTimeout(resolve, 1600));
  assert.equal(w.localStorage.getItem(cfg.rascunhoKey), null);
});

for (const modo of ["tecnico", "os", "checkout", "historico"]) {
  test(`axe-core: painel ${modo} sem layout/contraste`, async (t) => {
    const { dom, w } = app();
    t.after(() => dom.window.close());
    w.alternarModo(modo, true);
    w.eval(axe.source);
    const result = await w.axe.run(w.document, {
      rules: { "color-contrast": { enabled: false } },
    });
    assert.equal(
      result.violations.length,
      0,
      JSON.stringify(
        result.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
      ),
    );
  });
}

test("envio de fotos não pede confirmação extra nem exibe aviso adicional na interface", async (t) => {
  const { dom, w, doc } = app();
  t.after(() => dom.window.close());
  w.mostrarOpcoesDialogo = () => {
    throw Error("Não deve abrir confirmação");
  };
  w.obterLinkFotoPublica = async () => "https://0x0.st/teste.jpg";
  let mensagem;
  w.abrirWhatsApp = (url) => {
    mensagem = decodeURIComponent(url);
    return true;
  };
  assert.equal(
    await w.enviarMensagemComFotos("5551999990000", "Laudo", [{}]),
    true,
  );
  assert.match(mensagem, /https:\/\/0x0.st\/teste.jpg/);
  assert.equal(doc.getElementById("avisoLinksFotos"), null);
  assert.equal(doc.getElementById("dialogoModal").open, false);
});

test("YouTube no rodapé segue os links sociais, com ícone local e abertura segura", () => {
  const { JSDOM } = require("jsdom");
  for (const path of ["index.html", "dark-tech/index.html"]) {
    const dom = new JSDOM(fs.readFileSync(path, "utf8"));
    const doc = dom.window.document;
    const links = doc.querySelectorAll(
      '.site-footer-links a[href="https://www.youtube.com/@F5Tecat"]',
    );
    assert.equal(links.length, 1);
    const link = links[0];
    assert.equal(link.textContent, "YouTube");
    assert.equal(link.target, "_blank");
    assert.ok(link.relList.contains("noopener"));
    assert.ok(link.relList.contains("noreferrer"));
    assert.ok(
      link.querySelector(
        'svg.footer-icon[aria-hidden="true"][focusable="false"]',
      ),
    );
    assert.equal(link.querySelector("img,script,iframe"), null);
    dom.window.close();
  }
  for (const cfg of [
    require("../config.mjs").default,
    require("../scripts/project-config.cjs").readLabConfig(),
  ])
    assert.equal(cfg.redesSociais.youtube, "https://www.youtube.com/@F5Tecat");
});

test("aba 4 mantém fotos, serviços realizados e checklist nesta ordem, na produção e no laboratório", () => {
  const { JSDOM } = require("jsdom");
  for (const path of ["index.html", "dark-tech/index.html"]) {
    const dom = new JSDOM(fs.readFileSync(path, "utf8"));
    const doc = dom.window.document;
    const fotos = doc.getElementById("fotosSaida"),
      servicos = doc.getElementById("campoServicosRealizados"),
      checklist = doc.getElementById("areaChecklistSaida");
    assert.equal(fotos.nextElementSibling, servicos);
    assert.equal(servicos.nextElementSibling, checklist);
    assert.equal(servicos.querySelector("#servicosRealizados").required, true);
    assert.equal(
      fotos.closest("#blocoCheckout"),
      checklist.closest("#blocoCheckout"),
    );
    dom.window.close();
  }
});

for (const page of ["index.html", "dark-tech/index.html"])
  test(`funções independentes fora do formulário, ocultas inicialmente: ${page}`, () => {
    const { JSDOM } = require("jsdom");
    const dom = new JSDOM(fs.readFileSync(page, "utf8"));
    try {
      const doc = dom.window.document;
      const nav = doc.querySelector(
        'footer #conteudoAssistencia [role="tablist"]',
      );
      assert.ok(nav);
      assert.equal(nav.closest("details"), doc.getElementById("acessoTecnico"));
      assert.equal(nav.closest("[role=tabpanel]"), null);
      assert.equal(doc.querySelector("main .mode-switch"), null);
      assert.equal(doc.querySelectorAll('[role="tablist"]').length, 1);
      for (const id of [
        "nuvemLocal",
        "clientesLocal",
        "financeiroLocal",
        "catalogoLocal",
        "gestaoLocal",
      ]) {
        const ferramenta = doc.getElementById(id);
        const painel = ferramenta.closest("[data-aba-funcao]");
        assert.equal(painel.parentElement.tagName, "MAIN");
        assert.ok(painel.classList.contains("hidden"));
        assert.ok(painel.hasAttribute("inert"));
        assert.equal(ferramenta.closest("form"), null);
        assert.equal(ferramenta.open, false);
        assert.ok(ferramenta.hasAttribute("data-fora-rascunho"));
        assert.equal(doc.querySelectorAll("#" + id).length, 1);
      }
      assert.equal(doc.getElementById("bootDismiss"), null);
      assert.equal(doc.getElementById("presentationSkip"), null);
      assert.equal(doc.querySelector(".homologacao-local-aviso"), null);
    } finally {
      dom.window.close();
    }
  });
