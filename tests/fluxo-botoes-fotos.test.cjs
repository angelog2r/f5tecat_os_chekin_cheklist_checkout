const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
function abrir(t) {
  const a = app();
  t.after(() => a.dom.window.close());
  return a;
}

test("aba 2 sempre leva à edição na aba 3, com ou sem preços e mesmo com diagnóstico completo", async (t) => {
  const { w, doc } = abrir(t);
  doc.getElementById("aparelhoRecebido").checked = true;
  w.reservarJanelaWhatsApp = () => {
    throw Error("Navegação não abre WhatsApp");
  };
  w.enviarDiagnosticoCliente = () => {
    throw Error("Navegação não envia diagnóstico");
  };
  w.uploadFotoPublica = () => {
    throw Error("Navegação não envia fotos");
  };
  for (const valor of [0, 40]) {
    w.alternarModo("tecnico", true);
    w.eval(
      `registrosOS = [{id:1,categoria:'Peça',descricao:'Aro',quantidade:1,valor:${valor}}]`,
    );
    assert.equal(w.atualizarEstadoEnvio(), true);
    assert.equal(
      doc.getElementById("textoBotaoEnvio").textContent,
      "Preencher ou revisar valores do pré-orçamento",
    );
    await w.enviarWhatsApp();
    assert.equal(w.eval("sessao.obterEstado().modoAtual"), "os");
    assert.equal(doc.activeElement.id, "blocoOS");
    assert.equal(w.eval("financeiroAprovado"), false);
    assert.equal(w.eval("preOrcamentoEnviado"), false);
    assert.equal(doc.getElementById("btnModoCheckout").disabled, false);
  }
});

test("todos os botões de envio usam a classe WhatsApp e o mesmo ícone completo de 24px", (t) => {
  const { doc } = abrir(t);
  const ids = [
    "btnEnviarConfirmacaoColeta",
    "btnReenviarPreOrcamento",
    "btnEnviarLaudoSaida",
    "btnEnviarConfirmacaoAgendamento",
    "btnEnviarTermosCompletos",
  ];
  // O botão principal do fluxo é "Revisar respostas": não é envio, então
  // não usa a classe nem o ícone do WhatsApp (o envio real fica na revisão).
  const revisar = doc.querySelector(".btn-submit");
  assert.ok(
    ["Revisar respostas", "Verificar Preenchimento"].includes(
      revisar.querySelector("#textoBotaoEnvio")?.textContent.trim(),
    ),
    "Botão principal só revisa/verifica, não envia",
  );
  assert.ok(!revisar.classList.contains("btn-whatsapp"));
  assert.equal(revisar.querySelector("svg"), null);
  const envios = ids.map((id) => doc.getElementById(id));
  for (const btn of envios) {
    assert.ok(btn.classList.contains("btn-whatsapp"));
    assert.ok(!btn.classList.contains("btn-quick"));
    const svg = btn.querySelector("svg");
    assert.equal(svg.getAttribute("width"), "24");
    assert.equal(svg.getAttribute("height"), "24");
    assert.equal(svg.innerHTML, envios[0].querySelector("svg").innerHTML);
    assert.ok(
      svg.querySelector("path").getAttribute("d").length > 1000,
      "Ícone inclui o telefone, não só o balão",
    );
  }
});

test("proposta de coleta vem antes da resposta e mantém o mesmo container", (t) => {
  const { doc } = abrir(t);
  const area = doc.getElementById("areaBotaoPropostaAgendamento");
  const confirmacao = doc.getElementById("campoConfirmacaoCliente");
  assert.equal(confirmacao.parentElement, area);
  assert.equal(
    confirmacao.previousElementSibling,
    doc.getElementById("btnEnviarConfirmacaoColeta"),
  );
});

test("diagnóstico na aba 3 permite reenvio após o primeiro envio", (t) => {
  const { w, doc } = abrir(t);
  w.alternarModo("os", true);
  assert.equal(
    doc
      .getElementById("btnReenviarPreOrcamento")
      .closest("section[role=tabpanel]").id,
    "blocoOS",
  );
  assert.equal(
    doc.getElementById("areaReenviarPreOrcamento").tagName,
    "SECTION",
  );
  assert.match(
    doc.querySelector("#btnReenviarPreOrcamento span").textContent,
    /^Enviar diagnóstico/,
  );
  w.eval("preOrcamentoEnviado = true");
  w.atualizarVisibilidadeReenvioPreOrcamento();
  assert.match(
    doc.querySelector("#btnReenviarPreOrcamento span").textContent,
    /^Reenviar diagnóstico/,
  );
  assert.equal(doc.getElementById("btnReenviarPreOrcamento").disabled, false);
});

test("Tmpfiles aceita nomes escapados, www e download sem perder a validação de origem e caminho", (t) => {
  const { w } = abrir(t);
  assert.equal(
    w.validarLinkFotoPublica(
      "https://www.tmpfiles.org/12345/foto%20verso%20(1).jpg?download=1",
      "tmpfiles",
    ),
    "https://tmpfiles.org/dl/12345/foto%20verso%20(1).jpg",
  );
  assert.equal(
    w.validarLinkFotoPublica(
      "http://tmpfiles.org/dl/12345/c%C3%A2mera.jpg",
      "tmpfiles",
    ),
    "https://tmpfiles.org/dl/12345/c%C3%A2mera.jpg",
  );
  for (const url of [
    "https://tmpfiles.org.evil.test/123/foto.jpg",
    "https://tmpfiles.org/123/foto%2Fteste.jpg",
    "https://tmpfiles.org/api.php",
    "https://tmpfiles.org/123/a.jpg?redirect=evil",
    "https://tmpfiles.org/123/a.jpg#x",
    "https://u:p@tmpfiles.org/123/a.jpg",
  ]) {
    assert.equal(w.validarLinkFotoPublica(url, "tmpfiles"), null, url);
  }
});

test("HTTP 500 transitório do Litterbox é repetido uma vez, com novo multipart e novo controller", async (t) => {
  const { w } = abrir(t);
  const chamadas = [],
    set = w.setTimeout.bind(w);
  w.setTimeout = (fn, ms) => set(fn, ms === 600 ? 0 : ms);
  w.fetch = async (url, options) => {
    if (url.includes("onlyfiles")) return { ok: false, status: 403 };
    if (url.includes("tmpfiles")) return { ok: false, status: 403 };
    chamadas.push({ url, options });
    return chamadas.length === 1
      ? { ok: false, status: 500 }
      : { ok: true, text: async () => "https://litter.catbox.moe/foto.jpg" };
  };
  assert.equal(
    await w.uploadFotoPublica(new w.File(["f"], "foto.jpg")),
    "https://litter.catbox.moe/foto.jpg",
  );
  assert.equal(chamadas.length, 2);
  assert.equal(chamadas[0].url, chamadas[1].url);
  assert.notEqual(chamadas[0].options.body, chamadas[1].options.body);
  assert.notEqual(chamadas[0].options.signal, chamadas[1].options.signal);
});

test("HTTP 500 persistente não repete indefinidamente e permite alternativa Catbox", async (t) => {
  const { w } = abrir(t);
  const urls = [],
    set = w.setTimeout.bind(w);
  w.setTimeout = (fn, ms) => set(fn, ms === 600 ? 0 : ms);
  w.fetch = async (url) => {
    urls.push(url);
    if (url.includes("onlyfiles")) return { ok: false, status: 503 };
    if (url.includes("litterbox")) return { ok: false, status: 500 };
    if (url.includes("tmpfiles")) return { ok: false, status: 503 };
    return { ok: true, text: async () => "https://files.catbox.moe/foto.jpg" };
  };
  assert.equal(
    await w.uploadFotoPublica(new w.File(["f"], "foto.jpg")),
    "https://files.catbox.moe/foto.jpg",
  );
  assert.equal(urls.length, 5);
});

test("mensagem de recusa do Tmpfiles não é escondida como erro de formato de link", async (t) => {
  const { w } = abrir(t);
  w.fetch = async (url) =>
    url.includes("tmpfiles")
      ? {
          ok: true,
          json: async () => ({
            status: "error",
            message: "Upload temporarily unavailable",
          }),
        }
      : { ok: false, status: 403 };
  await assert.rejects(
    w.uploadFotoPublica(new w.File(["f"], "foto.jpg")),
    /Tmpfiles: Upload temporarily unavailable/,
  );
});

test("arquivos distintos são hospedados um por vez, preservando a ordem sem bloquear nova tentativa", async (t) => {
  const { w } = abrir(t);
  let ativos = 0,
    maximo = 0,
    n = 0;
  w.processarFotoArquivo = async (f) =>
    "data:image/jpeg;base64," + w.btoa(f.name);
  w.uploadFotoPublica = async () => {
    ativos++;
    maximo = Math.max(maximo, ativos);
    await new Promise((resolve) => w.setTimeout(resolve, 1));
    ativos--;
    return `https://litter.catbox.moe/foto${++n}.jpg`;
  };
  let texto;
  w.abrirWhatsApp = (url) => {
    texto = new URL(url).searchParams.get("text");
    return true;
  };
  await w.enviarMensagemComFotos("5551999990000", "Laudo", [
    new w.File(["a"], "a.jpg"),
    new w.File(["b"], "b.jpg"),
    new w.File(["c"], "c.jpg"),
  ]);
  assert.equal(maximo, 1);
  assert.equal(n, 3);
  assert.match(
    texto,
    /Foto 1:\nhttps:\/\/.*foto1.jpg\n\nFoto 2:\nhttps:\/\/.*foto2.jpg\n\nFoto 3:\nhttps:\/\/.*foto3.jpg/,
  );
});
