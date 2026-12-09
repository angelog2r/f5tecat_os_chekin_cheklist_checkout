const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const cfg = require("../config.mjs").default;
const foto = (n) =>
  `data:image/jpeg;base64,${Buffer.from("foto-" + n).toString("base64")}`;
function abrir(t) {
  const a = app();
  t.after(() => a.dom.window.close());
  a.w.setHistorico = a.w.eval("setHistorico");
  a.w.getHistorico = a.w.eval("getHistorico");
  return a;
}
function radio(a, nome, valor) {
  a.doc.querySelector(`input[name="${nome}"][value="${valor}"]`).checked = true;
  a.w.atualizarConfirmacaoCliente();
}

test("recebimento fica depois da agenda e antes da bancada; somente agenda não libera comandos", async (t) => {
  const a = abrir(t),
    { w, doc } = a;
  assert.ok(
    doc
      .getElementById("areaAgendamentoColeta")
      .compareDocumentPosition(
        doc.getElementById("confirmacaoRecebimentoBancada"),
      ) & w.Node.DOCUMENT_POSITION_FOLLOWING,
  );
  assert.ok(
    doc
      .getElementById("confirmacaoRecebimentoBancada")
      .compareDocumentPosition(doc.getElementById("blocoBancada")) &
      w.Node.DOCUMENT_POSITION_FOLLOWING,
  );
  doc.getElementById("servicoEntrega").value = "Sim";
  w.atualizarCamposEntrega();
  w.alternarModo("tecnico", true);
  assert.equal(doc.getElementById("aparelhoRecebido").disabled, true);
  radio(a, "confirmacaoAgendamento", "Sim");
  assert.equal(w.statusAtualDaColeta(), "Agendamento");
  assert.equal(w.isBancadaLiberada(), false);
  assert.equal(doc.getElementById("blocoBancada").inert, true);
  await w.enviarWhatsApp();
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "tecnico");
  doc.getElementById("aparelhoRecebido").click();
  assert.equal(w.isBancadaLiberada(), true);
  assert.equal(doc.getElementById("blocoBancada").inert, false);
  assert.equal(w.eval("statusOSAtual"), "Recebido na Bancada");
  doc.getElementById("aparelhoRecebido").click();
  assert.equal(w.isBancadaLiberada(), false);
  assert.equal(doc.getElementById("blocoBancada").inert, true);
});

test("atendimento no balcão também exige marcar recebimento físico", (t) => {
  const { w, doc } = abrir(t);
  doc.getElementById("servicoEntrega").value = "Não";
  w.atualizarCamposEntrega();
  assert.equal(w.isAgendamentoColetaConfirmado(), true);
  assert.equal(w.isBancadaLiberada(), false);
  assert.equal(doc.getElementById("aparelhoRecebido").disabled, false);
  doc.getElementById("aparelhoRecebido").click();
  assert.equal(w.isBancadaLiberada(), true);
});

test("recebimento explícito desmarcado continua desmarcado ao reabrir, mesmo com fotos", async (t) => {
  const { w, doc } = abrir(t);
  w.setHistorico([
    {
      numero: "2026-0001",
      status: "Em Diagnóstico",
      workflow: {
        confirmacaoRecebimentoExplicita: true,
        aparelhoRecebido: false,
      },
      fotos: { checkin: [foto(1)], indices: { checkin: { fotoEntrada1: 0 } } },
    },
  ]);
  w.carregarOSNoFormulario("2026-0001");
  assert.equal(doc.getElementById("aparelhoRecebido").checked, false);
  assert.equal(w.isBancadaLiberada(), false);
  await w.salvarOS("Em Diagnóstico");
  assert.equal(
    w.getHistorico()[0].workflow.confirmacaoRecebimentoExplicita,
    true,
  );
  assert.equal(w.getHistorico()[0].workflow.aparelhoRecebido, false);
});

test("encerramento agrupa todas as fotos salvas pelo mapa, inclusive comodato já indisponível", async (t) => {
  const { w } = abrir(t);
  w.setHistorico([
    {
      numero: "2026-0001",
      status: "Em Diagnóstico",
      fotos: {
        checkin: [foto(1), foto(2), foto(3), foto(4)],
        checkout: [foto(5), foto(6), foto(7), foto(8)],
        indices: {
          checkin: {
            fotoEntrada1: 2,
            comodatoFotoFrente: 0,
            comodatoFotoIMEI: 3,
          },
          checkout: {
            fotoSaida1: 1,
            fotoSaida7: 3,
            comodatoDevFrente: 0,
            comodatoDevIMEI: 2,
          },
        },
      },
    },
  ]);
  w.eval("osSessaoNumero='2026-0001'");
  const grupos = w.obterFotosAtendimentoPorCategoria();
  assert.deepEqual(
    Array.from(grupos, (g) => g.arquivos.length),
    [1, 2, 2, 2, 1],
  );
  assert.match(grupos[4].titulo, /ENTRADA.*SEM IDENTIFICAÇÃO/);
  let mensagem;
  w.obterLinkFotoPublica = async (arquivo) =>
    "https://example.invalid/" + arquivo.name;
  w.abrirWhatsApp = (url) => {
    mensagem = new URL(url).searchParams.get("text");
    return true;
  };
  await w.enviarMensagemComFotos(
    "5551999990000",
    "Resumo final e avaliação Google",
    grupos.flatMap((g) => g.arquivos),
    null,
    grupos.flatMap((g) => g.arquivos.map(() => g.titulo)),
  );
  for (const grupo of grupos)
    assert.ok(mensagem.includes("*" + grupo.titulo + "*"));
  assert.equal(
    (mensagem.match(/https:\/\/example.invalid\//g) || []).length,
    8,
  );
  assert.match(
    mensagem,
    /APARELHO DO CLIENTE — ENTRADA[\s\S]*COMODATO — ENTREGA AO CLIENTE[\s\S]*APARELHO DO CLIENTE — SAÍDA[\s\S]*COMODATO — DEVOLUÇÃO À ASSISTÊNCIA/,
  );
});

test("fotos legadas sem índices e arquivo substituto não omitem fotos adicionais", (t) => {
  const { w, doc } = abrir(t);
  w.setHistorico([
    {
      numero: "2026-0001",
      fotos: {
        checkin: Array.from({ length: 8 }, (_, i) => foto(i)),
        checkout: [],
      },
    },
  ]);
  w.eval("osSessaoNumero='2026-0001'");
  const nova = new w.File(["nova"], "nova.jpg", { type: "image/jpeg" });
  Object.defineProperty(doc.getElementById("fotoEntrada1"), "files", {
    value: [nova],
  });
  const grupos = w.obterFotosAtendimentoPorCategoria();
  assert.equal(grupos[0].arquivos[0].name, "nova.jpg");
  assert.equal(
    grupos.reduce((n, g) => n + g.arquivos.length, 0),
    8,
  );
  assert.match(grupos[1].titulo, /SEM IDENTIFICAÇÃO/);
});

test("filtro de status é um select único e mantém a escolha após renderização", (t) => {
  const { w, doc } = abrir(t);
  w.setHistorico([
    { numero: "2026-0001", status: "Em Diagnóstico" },
    { numero: "2026-0002", status: "Agendamento" },
  ]);
  w.renderizarHistorico();
  const select = doc.getElementById("filtroStatus");
  assert.equal(select.tagName, "SELECT");
  assert.equal(select.options.length, cfg.statusOS.length + 1);
  select.value = "Agendamento";
  select.dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.equal(select.value, "Agendamento");
  assert.equal(doc.querySelectorAll(".os-card").length, 1);
  assert.match(doc.querySelector(".os-card").textContent, /2026-0002/);
  w.renderizarHistorico();
  assert.equal(select.value, "Agendamento");
});
