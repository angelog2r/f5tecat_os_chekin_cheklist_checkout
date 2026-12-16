const test = require("node:test");
const assert = require("node:assert/strict");
const cfg = require("../config.mjs").default;
const { app } = require("./helpers/app.cjs");
const b64 = (n) =>
  `data:image/jpeg;base64,${Buffer.from(`foto-${n}`).toString("base64")}`;
function abrir(t, options) {
  const a = app(options);
  t.after(() => a.dom.window.close());
  a.w.reservarJanelaWhatsApp = () => ({
    closed: false,
    location: {},
    close() {
      this.closed = true;
    },
  });
  a.w.mostrarOpcoesDialogo = async () => "ok";
  a.w.getHistorico = a.w.eval("getHistorico");
  return a;
}
function prepararOrcamento(t) {
  const a = abrir(t),
    { w, doc } = a;
  w.eval(
    'registrosOS = [{id: 1, categoria: "Serviço", descricao: "Limpeza", quantidade: 1, valor: 100}]',
  );
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("formaPagamento").value = "PIX";
  doc.getElementById("aparelhoRecebido").checked = true;
  doc.getElementById("statusReparo").value = "Pendente";
  w.eval("preOrcamentoEnviado=true");
  w.alternarModo("os", true);
  return a;
}

test("um botão contextual envia orçamento pendente sem aprovar ou liberar checkout", async (t) => {
  const { w, doc } = prepararOrcamento(t);
  const abertos = [];
  w.abrirWhatsApp = (url) => {
    abertos.push(decodeURIComponent(url));
    return true;
  };
  assert.equal(w.atualizarEstadoEnvio(), true);
  assert.match(
    doc.getElementById("textoBotaoEnvio").textContent,
    /Confirmar escolhas e enviar orçamento final/,
  );
  await w.enviarWhatsApp();
  assert.equal(abertos.length, 1);
  assert.match(abertos[0], /ORÇAMENTO FINAL/);
  assert.equal(w.eval("financeiroAprovado"), false);
  assert.equal(doc.getElementById("btnModoCheckout").disabled, false);
  assert.equal(w.getHistorico()[0].status, "Orçamento Final Enviado");
});

test("aprovação abre apenas o WhatsApp, sem popup ou aba em branco, e libera checkout", async (t) => {
  const { w, doc } = prepararOrcamento(t);
  let mensagem,
    prompts = 0,
    abasEmBranco = 0;
  doc.getElementById("statusReparo").value = "Aprovado";
  w.abrirWhatsApp = (url, janela, navegarNaJanelaAtual) => {
    assert.equal(janela, undefined);
    assert.equal(navegarNaJanelaAtual, undefined);
    mensagem = new URL(url).searchParams.get("text");
    return true;
  };
  w.reservarJanelaWhatsApp = () => {
    abasEmBranco++;
    return null;
  };
  w.mostrarOpcoesDialogo = async () => {
    prompts++;
    return "cancel";
  };
  w.atualizarEstadoEnvio();
  assert.match(
    doc.getElementById("textoBotaoEnvio").textContent,
    /Confirmar aprovação/,
  );
  await w.enviarWhatsApp();
  assert.equal(prompts, 0);
  assert.equal(abasEmBranco, 0);
  assert.match(mensagem, /APROVAÇÃO CONFIRMADA/);
  assert.match(mensagem, /STATUS DO ATENDIMENTO: Em Manutenção/);
  assert.match(mensagem, /iniciar a manutenção do aparelho na bancada/);
  assert.doesNotMatch(mensagem, /ORÇAMENTO FINAL/);
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "checkout");
  assert.equal(w.getHistorico()[0].status, "Em Manutenção");
  assert.equal(w.getHistorico()[0].checkout.financeiroAprovado, true);
  assert.equal(doc.getElementById("btnModoCheckout").disabled, false);
  // A flag é restaurada pelo histórico, inclusive após alterações/cancelamento.
  w.carregarOSNoFormulario(w.getHistorico()[0].numero);
  assert.equal(w.eval("financeiroAprovado"), true);
});

test("aprovação com erro de armazenamento não libera checkout nem inventa sucesso", async (t) => {
  const { w, doc } = prepararOrcamento(t);
  doc.getElementById("statusReparo").value = "Aprovado";
  w.Storage.prototype.setItem = () => {
    throw Error("Sem espaço");
  };
  await w.enviarWhatsApp();
  assert.equal(w.eval("financeiroAprovado"), false);
  assert.equal(doc.getElementById("btnModoCheckout").disabled, false);
  assert.equal(w.eval("sessao.obterEstado().enviando"), false);
});

test("mesmo botão unifica cancelamento, comprovante e liberação para devolução", async (t) => {
  const { w, doc } = prepararOrcamento(t);
  let mensagem;
  doc.getElementById("statusReparo").value = "Cancelamento";
  doc
    .getElementById("statusReparo")
    .dispatchEvent(new w.Event("change", { bubbles: true }));
  w.abrirWhatsApp = (url) => {
    mensagem = decodeURIComponent(url);
    return true;
  };
  await w.enviarWhatsApp();
  assert.match(mensagem, /COMPROVANTE DE CANCELAMENTO/);
  assert.equal(w.getHistorico()[0].status, "Reprovado");
  assert.equal(w.getHistorico()[0].checkout.financeiroAprovado, true);
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "checkout");
  w.carregarOSNoFormulario(w.getHistorico()[0].numero);
  assert.equal(w.eval("financeiroAprovado"), true);
});

test("alteração de valores invalida aprovação também no histórico e após reabertura", async (t) => {
  const { w, doc } = prepararOrcamento(t);
  doc.getElementById("statusReparo").value = "Aprovado";
  await w.enviarWhatsApp();
  w.alternarModo("os", true);
  doc.getElementById("formaPagamento").value = "Dinheiro";
  doc
    .getElementById("formaPagamento")
    .dispatchEvent(new w.Event("change", { bubbles: true }));
  assert.equal(w.eval("financeiroAprovado"), false);
  assert.equal(w.getHistorico()[0].checkout.financeiroAprovado, false);
  w.carregarOSNoFormulario(w.getHistorico()[0].numero);
  assert.equal(w.eval("financeiroAprovado"), false);
  assert.equal(doc.getElementById("btnModoCheckout").disabled, false);
});

test("financeiro sem valor/forma ou taxa válida não permite aprovação", (t) => {
  const { w, doc } = prepararOrcamento(t);
  doc.getElementById("statusReparo").value = "Aprovado";
  doc.getElementById("formaPagamento").value = "";
  assert.equal(w.atualizarEstadoEnvio(), false);
  doc.getElementById("formaPagamento").value = "Cartão de Crédito";
  doc.getElementById("taxaCartao").value = "inválido";
  assert.equal(w.atualizarEstadoEnvio(), false);
});

test("rascunho antigo em radios migra a resposta para o seletor sem perder o valor", (t) => {
  const dados = {
    fields: {},
    radios: { statusReparo: "Reprovado" },
    registrosOS: [],
    checks: {},
    salvoEm: "2026-12-03T12:00:00Z",
  };
  const { doc } = abrir(t, {
    storage: { [cfg.rascunhoKey]: JSON.stringify(dados) },
  });
  assert.equal(doc.getElementById("statusReparo").value, "Reprovado");
});

test("rascunhos novos guardam a resposta no seletor e podem ser restaurados", (t) => {
  const { w, doc } = prepararOrcamento(t);
  doc.getElementById("statusReparo").value = "Cancelamento";
  w.salvarRascunho();
  const raw = w.localStorage.getItem(cfg.rascunhoKey);
  const restaurado = abrir(t, { storage: { [cfg.rascunhoKey]: raw } });
  assert.equal(
    restaurado.doc.getElementById("statusReparo").value,
    "Cancelamento",
  );
});

for (const disponibilidade of ["Não", "Sim"]) {
  test(`comodato ${disponibilidade}: lembrete e fotos só se houve disponibilidade`, async (t) => {
    const { w, doc } = abrir(t);
    doc.querySelector('input[name="comodato"][value^="Sim"]').checked = true;
    doc.querySelector(
      `input[name="disponibilidadeComodato"][value="${disponibilidade}"]`,
    ).checked = true;
    const mensagem = w.gerarMensagemLaudoSaida("2026-0001");
    assert.equal(
      /Lembre-se de devolver/.test(mensagem),
      disponibilidade === "Sim",
    );
    assert.equal(
      w.secaoComodatoDevolucao().length > 0,
      disponibilidade === "Sim",
    );
    assert.equal(
      w.idsFotosOS("checkout").includes("comodatoDevFrente"),
      disponibilidade === "Sim",
    );
    doc.getElementById("telefone").value = "(51) 99999-0000";
    doc.getElementById("tipoEntregaFinal").value = "Retirada na loja";
    doc.getElementById("dataHoraAgendamento").value = "2026-12-05T14:30";
    let agenda;
    w.abrirWhatsApp = (url) => {
      agenda = decodeURIComponent(url);
      return true;
    };
    await w.enviarConfirmacaoAgendamento();
    assert.equal(
      /\*DEVOLUÇÃO DO COMODATO:\*/.test(agenda),
      disponibilidade === "Sim",
    );
  });
}

test("retirar disponibilidade também retira obrigatoriedade dos campos de devolução", (t) => {
  const { w, doc } = abrir(t);
  doc.querySelector('input[name="comodato"][value^="Sim"]').checked = true;
  doc.querySelector(
    'input[name="disponibilidadeComodato"][value="Sim"]',
  ).checked = true;
  doc.getElementById("chkComodatoRecolhido").checked = true;
  w.alternarModo("checkout", true);
  w.atualizarAreaComodatoDevolucao();
  assert.equal(doc.getElementById("comodatoDevFrente").required, true);
  doc.querySelector(
    'input[name="disponibilidadeComodato"][value="Não"]',
  ).checked = true;
  w.atualizarAreaComodatoDevolucao();
  assert.equal(doc.getElementById("comodatoDevFrente").required, false);
  assert.equal(doc.getElementById("chkComodatoRecolhido").required, false);
});

test("upload Catbox usa somente imagem normalizada, nome genérico e não envia credenciais", async (t) => {
  const { w } = abrir(t);
  const chamadas = [];
  w.fetch = async (url, options) => {
    if (
      url.includes("onlyfiles") ||
      url.includes("litterbox") ||
      url.includes("tmpfiles")
    )
      throw Error("Indisponível");
    chamadas.push({ url, options });
    return {
      ok: true,
      text: async () => "https://files.catbox.moe/abc123.jpg\n",
    };
  };
  assert.equal(
    await w.uploadFotoPublica(
      new w.File(["foto"], "cliente-CPF.jpg", { type: "image/jpeg" }),
    ),
    "https://files.catbox.moe/abc123.jpg",
  );
  assert.equal(chamadas.length, 1);
  const { options } = chamadas[0];
  assert.equal(options.credentials, "omit");
  assert.equal(options.referrerPolicy, "no-referrer");
  assert.equal(options.redirect, "follow");
  assert.equal(options.body.get("fileToUpload").name, "foto.jpg");
  assert.equal(options.body.get("reqtype"), "fileupload");
});

test("upload usa Tmpfiles como alternativa após falha do OnlyFiles", async (t) => {
  const { w } = abrir(t);
  const chamadas = [];
  w.fetch = async (url) => {
    chamadas.push(url);
    if (url.includes("onlyfiles")) return { ok: false, status: 503 };
    if (url.includes("catbox")) throw Error("CORS");
    return {
      ok: true,
      json: async () => ({
        data: { url: "https://tmpfiles.org/12345/foto.jpg" },
      }),
    };
  };
  assert.equal(
    await w.uploadFotoPublica(new w.File(["foto"], "foto.jpg")),
    "https://tmpfiles.org/dl/12345/foto.jpg",
  );
  assert.deepEqual(chamadas, [
    "https://api.onlyfiles.com/v1/upload",
    "https://tmpfiles.org/api/v1/upload",
  ]);
});

test("timeout aborta requisições, inclusive a alternativa, sem deixar upload solto", async (t) => {
  const { w } = abrir(t);
  let abortados = 0;
  const timeout = w.setTimeout.bind(w);
  w.setTimeout = (fn, ms) => timeout(fn, ms === 15000 || ms === 45000 ? 0 : ms);
  w.fetch = (url, { signal }) =>
    new Promise((resolve, reject) => {
      signal.addEventListener("abort", () => {
        abortados++;
        reject(Error("Abortado"));
      });
    });
  await assert.rejects(
    w.uploadFotoPublica(new w.File(["foto"], "foto.jpg")),
    /tempo limite/,
  );
  assert.equal(abortados, 4);
});

test("retornos de upload só aceitam HTTPS de hosts e caminhos autorizados", (t) => {
  const { w } = abrir(t);
  for (const url of [
    "javascript:alert(1)",
    "http://files.catbox.moe/a.jpg",
    "https://files.catbox.moe.evil.test/a.jpg",
    "https://user:pass@files.catbox.moe/a.jpg",
    "https://files.catbox.moe/a.jpg?segredo=x",
    "https://files.catbox.moe/../api.php",
    "https://files.catbox.moe:123/a.jpg",
  ]) {
    assert.equal(w.validarLinkFotoPublica(url, "catbox"), null, url);
  }
  assert.equal(
    w.validarLinkFotoPublica("https://files.catbox.moe/abc.jpg", "catbox"),
    "https://files.catbox.moe/abc.jpg",
  );
});

test("links completos vão no texto do WhatsApp; compartilhamento nativo/manual não é usado", async (t) => {
  const { w } = abrir(t);
  let mensagem,
    uploads = 0;
  w.processarFotoArquivo = async (arquivo) => b64(arquivo.name);
  w.uploadFotoPublica = async () =>
    `https://files.catbox.moe/f${++uploads}.jpg`;
  w.navigator.share = () => {
    throw Error("Não deve compartilhar arquivos");
  };
  w.abrirWhatsApp = (url) => {
    mensagem = decodeURIComponent(url);
    return true;
  };
  assert.equal(
    await w.enviarMensagemComFotos("5551999990000", "Laudo", [
      new w.File(["1"], "1.jpg"),
      new w.File(["2"], "2.jpg"),
    ]),
    true,
  );
  assert.match(mensagem, /Foto 1:\nhttps:\/\/files.catbox.moe\/f1.jpg/);
  assert.match(mensagem, /Foto 2:\nhttps:\/\/files.catbox.moe\/f2.jpg/);
  assert.equal(uploads, 2);
});

test("nenhuma foto é omitida silenciosamente se um dos uploads falha", async (t) => {
  const { w } = abrir(t);
  let n = 0,
    abriu = false;
  const janela = {
    closed: false,
    close() {
      this.closed = true;
    },
  };
  w.obterLinkFotoPublica = async () => {
    if (++n === 2) throw Error("Falhou a segunda foto");
    return "https://files.catbox.moe/foto.jpg";
  };
  w.abrirWhatsApp = () => {
    abriu = true;
    return true;
  };
  await assert.rejects(
    w.enviarMensagemComFotos("5551999990000", "Laudo", [{}, {}], janela),
    /segunda foto/,
  );
  assert.equal(abriu, false);
  assert.equal(janela.closed, true);
});

test("mesma imagem reutiliza link por até quinze minutos e depois renova", async (t) => {
  const { w } = abrir(t);
  let agora = 1000,
    n = 0;
  w.Date.now = () => agora;
  w.processarFotoArquivo = async () => b64(1);
  w.uploadFotoPublica = async () => `https://files.catbox.moe/f${++n}.jpg`;
  const f = new w.File(["foto"], "foto.jpg");
  assert.equal(
    await w.obterLinkFotoPublica(f),
    await w.obterLinkFotoPublica(f),
  );
  assert.equal(n, 1);
  agora += 15 * 60 * 1000 + 1;
  await w.obterLinkFotoPublica(f);
  assert.equal(n, 2);
});

test("trava única impede cliques concorrentes no envio principal, reenvio e laudo", async (t) => {
  const { w } = abrir(t);
  let liberar,
    chamadas = 0;
  const primeiro = w.executarEnvioWhatsApp(() => {
    chamadas++;
    return new Promise((resolve) => {
      liberar = resolve;
    });
  }, false);
  assert.equal(
    await w.executarEnvioWhatsApp(async () => {
      chamadas++;
    }, false),
    false,
  );
  liberar(true);
  await primeiro;
  assert.equal(chamadas, 1);
  assert.equal(w.eval("sessao.obterEstado().enviando"), false);
});

test("código não mantém rotinas redundantes de aprovação, comprovante, compressor ou download manual", () => {
  const js = require("./helpers/fontes-aplicacao.cjs")();
  for (const nome of [
    "aprovarFinanceiro",
    "enviarComprovanteReprovadoWhatsApp",
    "comprimirImagem",
    "mostrarFotosParaDownload",
  ])
    assert.doesNotMatch(js, new RegExp(`function ${nome}\\(`));
  const nomes = [
    ...js.matchAll(/^(?:export )?(?:async )?function (\w+)\(/gm),
  ].map((m) => m[1]);
  assert.equal(new Set(nomes).size, nomes.length);
});

test("remover item por botão também invalida aprovação e bloqueia checkout", async (t) => {
  const { w, doc } = prepararOrcamento(t);
  doc.getElementById("statusReparo").value = "Aprovado";
  await w.enviarWhatsApp();
  w.alternarModo("os", true);
  w.removerRegistroOS(1);
  assert.equal(w.eval("financeiroAprovado"), false);
  assert.equal(w.getHistorico()[0].checkout.financeiroAprovado, false);
  assert.equal(doc.getElementById("btnModoCheckout").disabled, false);
});

test("ação principal da aba 2 avança à aba 3; envio e reenvio do diagnóstico usam as fotos de entrada", async (t) => {
  const { w, doc } = abrir(t);
  let envios = 0;
  doc.getElementById("aparelhoRecebido").checked = true;
  doc.getElementById("telefone").value = "(51) 99999-0000";
  w.alternarModo("tecnico", true);
  doc.querySelectorAll('input[name^="hw_"][value="OK"]').forEach((el) => {
    el.checked = true;
  });
  for (const id of ["fotoEntrada1", "fotoEntrada2"])
    Object.defineProperty(doc.getElementById(id), "files", {
      configurable: true,
      value: [new w.File(["foto"], id + ".jpg")],
    });
  w.converterFotoBase64 = async (id) =>
    ["fotoEntrada1", "fotoEntrada2"].includes(id) ? b64(id) : null;
  w.enviarMensagemComFotos = async (numero, texto, arquivos) => {
    envios++;
    assert.equal(arquivos.length, 2);
    assert.match(texto, /Laudo Técnico de Diagnóstico/);
    return true;
  };
  await w.enviarWhatsApp();
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "os");
  assert.equal(envios, 0);
  await w.reenviarPreOrcamento();
  assert.equal(envios, 1);
  await w.reenviarPreOrcamento();
  assert.equal(envios, 2);
  assert.equal(w.getHistorico()[0].preOrcamento.enviado, true);
});

test("pré-orçamento recusado retorna à edição sem exigir pagamento nem enviar mensagem", async (t) => {
  const { w, doc } = prepararOrcamento(t);
  const antes = w.eval("JSON.stringify(registrosOS)");
  let envios = 0;
  w.abrirWhatsApp = () => {
    envios++;
    return true;
  };
  doc.getElementById("formaPagamento").value = "";
  doc.getElementById("statusReparo").value = "Reprovado";
  doc
    .getElementById("statusReparo")
    .dispatchEvent(new w.Event("change", { bubbles: true }));
  await Promise.resolve();
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "os");
  assert.equal(w.eval("financeiroAprovado"), false);
  assert.equal(doc.getElementById("btnModoCheckout").disabled, false);
  assert.ok(
    doc.activeElement.matches("#descricaoRegistro, .registro-valor-input"),
  );
  assert.equal(w.atualizarEstadoEnvio(), true);
  assert.match(
    doc.getElementById("textoBotaoEnvio").textContent,
    /Voltar para editar/,
  );
  await w.enviarWhatsApp();
  assert.equal(envios, 0);
  assert.equal(w.eval("JSON.stringify(registrosOS)"), antes);
  assert.equal(w.eval("sessao.obterEstado().modoAtual"), "os");
  doc.getElementById("statusReparo").value = "Pendente";
  doc.getElementById("formaPagamento").value = "PIX";
  assert.equal(w.atualizarEstadoEnvio(), true);
  await w.enviarWhatsApp();
  assert.equal(envios, 1);
  assert.equal(doc.getElementById("btnModoCheckout").disabled, false);
});
