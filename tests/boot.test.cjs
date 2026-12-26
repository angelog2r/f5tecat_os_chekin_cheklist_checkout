const test = require("node:test");
const assert = require("node:assert/strict");
const axe = require("axe-core");
const { app } = require("./helpers/app.cjs");

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// Fecha a apresentação Sobre como o usuário faz (Esc / evento cancel).
function fecharSobre(doc) {
  doc
    .getElementById("bootScreen")
    .dispatchEvent(new doc.defaultView.Event("cancel", { cancelable: true }));
}

function boot(t, options = {}) {
  const result = app({ boot: true, ...options });
  t.after(() => result.dom.window.close());
  return result;
}

test("primeira abertura sem dados locais inicia completa sem pedir recarga", async (t) => {
  const { doc, errors } = boot(t, { storage: {} });
  assert.equal(doc.getElementById("bootScreen").open, true);
  assert.equal(doc.getElementById("bootProgress").value, 0);
  const deadline = Date.now() + 20000;
  while (
    doc.getElementById("presentationPanel").hidden &&
    doc.getElementById("bootScreen").open &&
    Date.now() < deadline
  )
    await pause(50);
  fecharSobre(doc);
  assert.equal(doc.getElementById("bootProgress").value, 4);
  assert.equal(doc.getElementById("bootScreen").open, false);
  assert.equal(doc.body.classList.contains("boot-active"), false);
  assert.equal(doc.getElementById("bootError").hidden, true);
  assert.equal(doc.querySelector(".app-startup-error"), null);
  assert.deepEqual(errors, []);
});

test("sem confirmação de conclusão o boot não inventa progresso", async (t) => {
  const { w, doc, advance } = timedBoot(t, { reducedMotion: true });
  w.F5TECBoot.checkpoint(1);
  advance(1125);
  w.F5TECBoot.checkpoint(0);
  w.F5TECBoot.checkpoint(99);
  w.F5TECBoot.checkpoint(1.5);
  assert.equal(doc.getElementById("bootProgress").value, 1);
  assert.equal(doc.getElementById("bootScreen").open, true);
  assert.match(doc.getElementById("bootStatus").textContent, /Interface/);
});

test("abertura inicia com loading; apresentação fecha pelo tempo e Voltar só existe reaberta", (t) => {
  const { doc } = boot(t);
  assert.equal(doc.getElementById("bootTitle").textContent, "Bem-vindo");
  assert.ok(doc.querySelector('.boot-spinner[aria-hidden="true"]'));
  assert.equal(doc.getElementById("presentationPanel").hidden, true);
  // Único botão da apresentação: oculto na primeira abertura (fecha pelo
  // tempo); aparece só no Sobre reaberto, para voltar de onde estava.
  assert.equal(doc.querySelectorAll("#presentationPanel button").length, 1);
  assert.equal(doc.getElementById("presentationVoltar").hidden, true);
});

test("boot mantém rolagem bloqueada e logo fica reservado à apresentação", (t) => {
  const { w, doc } = boot(t, { initialize: false });
  assert.equal(
    w.getComputedStyle(doc.getElementById("bootScreen")).overflowY,
    "hidden",
  );
  assert.equal(
    doc.querySelector("#bootLoadingPanel img, #bootLoadingPanel .boot-brand"),
    null,
  );
  assert.ok(doc.querySelector("#presentationPanel .presentation-logo"));
});

test("Escape fecha boot e não cancela a inicialização da aplicação", (t) => {
  const { w, doc } = boot(t);
  doc
    .getElementById("bootScreen")
    .dispatchEvent(new w.Event("cancel", { cancelable: true }));
  assert.equal(doc.getElementById("bootScreen").open, false);
  assert.equal(doc.body.classList.contains("boot-active"), false);
  assert.ok(doc.querySelector("#perguntasTriagem input"));
});

for (const reducedMotion of [false, true])
  test(`boot 5s e apresentação 10s (movimento reduzido: ${reducedMotion})`, (t) => {
    const { w, doc, advance } = timedBoot(t, { reducedMotion });
    w.F5TECBoot.ready();
    for (let i = 1; i <= 4; i++) {
      advance(1125);
      assert.equal(doc.getElementById("bootProgress").value, i);
    }
    advance(499);
    assert.equal(doc.getElementById("presentationPanel").hidden, true);
    advance(1);
    assert.equal(
      doc.getElementById("bootScreen").dataset.phase,
      "presentation",
    );
    assert.equal(doc.getElementById("bootLoadingPanel").hidden, true);
    assert.equal(doc.getElementById("presentationPanel").hidden, false);
    // Ao fim dos 10s da página Sobre, ela avança sozinha para o
    // atendimento: sem clique, sem Esc.
    advance(9999);
    assert.equal(doc.getElementById("bootScreen").open, true);
    advance(1);
    assert.equal(doc.getElementById("bootScreen").open, false);
    assert.equal(doc.body.classList.contains("boot-active"), false);
  });

test("Sobre reaberto pelo botão não avança sozinho e continua fechável", (t) => {
  const { w, doc, advance } = timedBoot(t, { reducedMotion: true });
  w.F5TECBoot.ready();
  for (let i = 1; i <= 4; i++) advance(1125);
  advance(500);
  assert.equal(doc.getElementById("presentationPanel").hidden, false);
  fecharSobre(doc);
  assert.equal(doc.getElementById("bootScreen").open, false);
  // Reabrir pelo acesso permanente: nenhum timer de avanço é armado.
  w.F5TECBoot.reapresentar();
  advance(60000);
  assert.equal(doc.getElementById("bootScreen").open, true);
  assert.equal(doc.getElementById("presentationPanel").hidden, false);
  fecharSobre(doc);
  assert.equal(doc.getElementById("bootScreen").open, false);
  assert.equal(doc.body.classList.contains("boot-active"), false);
});

test("falha mostra recuperação, não marca pronto e permite sair", (t) => {
  const { w, doc, advance } = timedBoot(t, { reducedMotion: true });
  w.F5TECBoot.checkpoint(1);
  advance(1125);
  w.F5TECBoot.fail("Falha de teste");
  w.F5TECBoot.ready();
  assert.equal(doc.getElementById("bootProgress").value, 1);
  assert.equal(doc.getElementById("bootError").hidden, false);
  assert.equal(doc.getElementById("bootError").textContent, "Falha de teste");
  assert.equal(doc.getElementById("bootRetry").hidden, false);
  doc
    .getElementById("bootScreen")
    .dispatchEvent(new w.Event("cancel", { cancelable: true }));
  assert.equal(doc.getElementById("bootScreen").open, false);
});

test("watchdog interrompe espera sem fim quando script não sinaliza conclusão", async (t) => {
  const { doc } = boot(t, {
    initialize: false,
    configure(w) {
      const timeout = w.setTimeout.bind(w);
      w.setTimeout = (fn, ms) => timeout(fn, ms === 12000 ? 0 : ms);
    },
  });
  await pause(10);
  assert.equal(doc.getElementById("bootScreen").dataset.state, "error");
  assert.equal(doc.getElementById("bootProgress").value, 0);
  assert.equal(doc.getElementById("bootRetry").hidden, false);
});

test("outro diálogo tem prioridade sobre o boot sem roubo de foco", async (t) => {
  const { doc } = boot(t);
  const access = doc.getElementById("dialogAcessoProtegido");
  access.showModal();
  doc.getElementById("senhaAbas").focus();
  await pause(0);
  assert.equal(doc.getElementById("bootScreen").open, false);
  assert.equal(access.open, true);
  assert.equal(doc.activeElement.id, "senhaAbas");
});

test("sem bootstrap JS o diálogo não oculta o sistema", (t) => {
  const { dom, doc } = app({ initialize: false });
  t.after(() => dom.window.close());
  assert.equal(doc.getElementById("bootScreen").open, false);
  assert.equal(doc.body.classList.contains("boot-active"), false);
});

test("axe-core: abertura e falha do boot (sem layout/contraste no jsdom)", async (t) => {
  const { w, doc } = boot(t, { initialize: false });
  w.eval(axe.source);
  for (const state of ["loading", "error"]) {
    if (state === "error") w.F5TECBoot.fail();
    const results = await w.axe.run(doc.getElementById("bootScreen"), {
      rules: { "color-contrast": { enabled: false } },
    });
    assert.equal(
      results.violations.length,
      0,
      JSON.stringify(
        results.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => n.target),
        })),
      ),
    );
  }
});

function timedBoot(t, { reducedMotion = false } = {}) {
  let now = 0,
    nextId = 0;
  const tasks = new Map();
  const result = boot(t, {
    initialize: false,
    reducedMotion,
    configure(w) {
      Object.defineProperty(w.performance, "now", { value: () => now });
      w.setTimeout = (fn, delay) => {
        const id = ++nextId;
        tasks.set(id, { fn, at: now + delay });
        return id;
      };
      w.clearTimeout = (id) => tasks.delete(id);
    },
  });
  return {
    ...result,
    advance(ms) {
      const target = now + ms;
      for (;;) {
        const next = [...tasks.entries()]
          .filter(([, task]) => task.at <= target)
          .sort((a, b) => a[1].at - b[1].at)[0];
        if (!next) break;
        const [id, task] = next;
        tasks.delete(id);
        now = task.at;
        task.fn();
      }
      now = target;
    },
  };
}

test("Esc encerra a apresentação e a abertura repete após recarga", (t) => {
  const { w, doc, advance } = timedBoot(t);
  w.F5TECBoot.ready();
  advance(5000);
  assert.equal(doc.getElementById("presentationPanel").hidden, false);
  fecharSobre(doc);
  assert.equal(doc.getElementById("bootScreen").open, false);
  assert.equal(w.localStorage.getItem("f5tec:abertura-assistida"), "1");
  // Visita anterior não pula o fluxo: boas-vindas → Sobre em toda carga.
  const recarga = boot(t, {
    initialize: false,
    configure(w) {
      w.localStorage.setItem("f5tec:abertura-assistida", "1");
    },
  });
  assert.equal(recarga.doc.getElementById("bootScreen").open, true);
  assert.equal(
    recarga.doc.getElementById("bootTitle").textContent,
    "Bem-vindo",
  );
});

test("atendimento já salvo não pula a abertura automática", (t) => {
  const { doc } = boot(t, {
    initialize: false,
    configure(w) {
      w.localStorage.setItem(
        "f5tec_os_history_v1",
        JSON.stringify([{ numero: "2026-0001" }]),
      );
    },
  });
  assert.equal(doc.getElementById("bootScreen").open, true);
  assert.equal(doc.body.classList.contains("boot-active"), true);
  assert.equal(
    doc.getElementById("presentationPanel").hidden,
    true,
    "boas-vindas primeiro; Sobre só depois",
  );
});

test("Sobre reabre várias vezes na mesma carga pelo F5TECBoot", (t) => {
  const { w, doc, advance } = timedBoot(t);
  w.F5TECBoot.ready();
  advance(5000);
  assert.equal(doc.getElementById("presentationPanel").hidden, false);
  fecharSobre(doc);
  assert.equal(doc.getElementById("bootScreen").open, false);
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    w.F5TECBoot.reapresentar();
    assert.equal(
      doc.getElementById("bootScreen").open,
      true,
      `reabertura ${tentativa}`,
    );
    assert.equal(doc.getElementById("presentationPanel").hidden, false);
    fecharSobre(doc);
    assert.equal(doc.getElementById("bootScreen").open, false);
  }
});

test("passar de cinco segundos não dispensa a confirmação real do sistema", (t) => {
  const { w, doc, advance } = timedBoot(t);
  advance(5100);
  assert.equal(doc.getElementById("bootScreen").open, true);
  assert.equal(doc.getElementById("bootProgress").value, 0);
  w.F5TECBoot.ready();
  advance(13874);
  // Apresentação dentro do seu tempo: continua aberta sem clique.
  assert.equal(doc.getElementById("bootScreen").open, true);
  advance(1);
  // Fim dos 10s do Sobre: avança sozinho para o atendimento.
  assert.equal(doc.getElementById("bootScreen").open, false);
});

test("logo identifica apresentação, cliente e navegação técnica", (t) => {
  const { doc } = boot(t, { initialize: false });
  // A marca também identifica a navegação da assistência.
  assert.equal(
    doc.querySelectorAll('img[src="./logo-f5tec-transparente.png?v=31.0"]')
      .length,
    3,
  );
  assert.ok(
    doc.querySelector("#retornoMenuAssistencia img.technical-header-logo"),
  );
  assert.ok(
    doc.querySelector(
      '#presentationPanel img[alt="F5 Tec — Atualização Tecnológica"]',
    ),
  );
  assert.ok(doc.querySelector(".tech-hero img.abertura-neon-logo"));
  assert.match(
    doc.getElementById("presentationTitle").textContent,
    /Sobre a F5 Tec/,
  );
  assert.equal(doc.querySelector(".tech-header .header-logo"), null);
  assert.equal(doc.getElementById("bootProgress").max, 4);
  const fs = require("./helpers/public.cjs");
  for (const path of [
    "politica-privacidade.html",
    "dark-tech/politica-privacidade.html",
  ])
    assert.doesNotMatch(fs.readFileSync(path, "utf8"), /<img[^>]+logo-f5tec/);
});

test("diálogo de acesso também tem prioridade durante a apresentação", async (t) => {
  const { w, doc, advance } = timedBoot(t);
  w.F5TECBoot.ready();
  advance(5000);
  assert.equal(doc.getElementById("bootScreen").dataset.phase, "presentation");
  doc.getElementById("dialogAcessoProtegido").showModal();
  doc.getElementById("senhaAbas").focus();
  await Promise.resolve();
  fecharSobre(doc);
  assert.equal(doc.getElementById("bootScreen").open, false);
  assert.equal(doc.activeElement.id, "senhaAbas");
});

test("Sobre preserva o texto completo solicitado na produção e no laboratório", () => {
  const fs = require("./helpers/public.cjs");
  const { JSDOM } = require("jsdom");
  const expected =
    "Somos a F5 Tec, assistência técnica e atualização tecnológica focada em oferecer soluções rápidas e práticas. Cuidamos de todo o processo - buscamos, consertamos e entregamos seu dispositivo. E, se precisar, emprestamos um celular enquanto o seu está em manutenção. F5 Tec: conforto, agilidade e tecnologia ao seu alcance!";
  for (const path of ["index.html", "dark-tech/index.html"]) {
    const dom = new JSDOM(fs.readFileSync(path, "utf8"));
    assert.equal(
      dom.window.document
        .getElementById("presentationDescription")
        .textContent.replace(/\s+/g, " ")
        .trim(),
      expected,
    );
    assert.equal(
      dom.window.document.querySelector(
        "#presentationDescription .presentation-tagline strong",
      ).textContent,
      "F5 Tec: conforto, agilidade e tecnologia ao seu alcance!",
    );
    dom.window.close();
  }
});

test("falha de recurso ES durante a abertura mostra erro sem inventar conclusão", (t) => {
  const { w, doc } = boot(t, { initialize: false });
  const module = doc.createElement("script");
  module.type = "module";
  module.src = "./app-entry.mjs?v=31.0";
  doc.head.appendChild(module);
  module.dispatchEvent(new w.Event("error"));
  assert.equal(doc.getElementById("bootScreen").dataset.state, "error");
  assert.equal(doc.getElementById("bootProgress").value, 0);
  assert.equal(doc.getElementById("bootRetry").hidden, false);
});
