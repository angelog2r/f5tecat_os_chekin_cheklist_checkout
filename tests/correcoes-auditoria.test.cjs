const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const cfg = require("../config.mjs").default;
function abrir(t, options) {
  const a = app(options);
  t.after(() => a.dom.window.close());
  a.w.getHistorico = a.w.eval("getHistorico");
  a.w.setHistorico = a.w.eval("setHistorico");
  return a;
}
function os(numero = "2026-0001") {
  return {
    numero,
    status: "Concluído",
    cliente: { nome: "Original", telefone: "(51) 99999-0000" },
    registros: [
      {
        id: 1,
        categoria: "Serviço",
        descricao: "Reparo",
        valor: 100,
        quantidade: 1,
      },
    ],
    pagamento: {
      forma: "Cartão de Crédito",
      total: 110,
      taxa: 10,
      acrescimo: 10,
      parcelas: 2,
    },
    checkout: { financeiroAprovado: true },
  };
}
test("R01: editor de PDF não permite mudar pagamento nem manter PIX com acréscimo de cartão", async (t) => {
  const { w, doc } = abrir(t);
  w.setHistorico([os()]);
  const antes = JSON.stringify(w.getHistorico());
  w.abrirMenuPDF("2026-0001");
  assert.equal(doc.getElementById("editFormaPagamento").disabled, true);
  doc.getElementById("editFormaPagamento").value = "PIX";
  await assert.rejects(w.aplicarEdicaoPDF(), /aba 3/);
  assert.equal(JSON.stringify(w.getHistorico()), antes);
  assert.equal(doc.getElementById("dialogoEditarPDF").open, true);
});
test("R01: edição cadastral preserva pagamento e aprovação e sincroniza formulário da mesma OS", async (t) => {
  const { w, doc } = abrir(t);
  w.setHistorico([os()]);
  w.carregarOSNoFormulario("2026-0001");
  w.abrirMenuPDF("2026-0001");
  const antes = w.getHistorico()[0];
  doc.getElementById("editCliente").value = "Nome corrigido";
  w.gerarPDFA4 = async () => {};
  await w.aplicarEdicaoPDF();
  const depois = w.getHistorico()[0];
  assert.deepEqual(depois.pagamento, antes.pagamento);
  assert.equal(
    depois.checkout.financeiroAprovado,
    antes.checkout.financeiroAprovado,
  );
  assert.equal(depois.cliente.nome, "Nome corrigido");
  assert.equal(doc.getElementById("cliente").value, "Nome corrigido");
});
for (const excluir of [false, true])
  test(`R02: editor sem sessão não sobrescreve OS ${excluir ? "excluída" : "atualizada"} em outra aba`, async (t) => {
    const { w, doc } = abrir(t);
    w.setHistorico([os()]);
    w.abrirMenuPDF("2026-0001");
    const h = w.getHistorico();
    h[0].cliente.nome = "Atualizado em outra aba";
    w.localStorage.setItem(cfg.storageKey, JSON.stringify(excluir ? [] : h));
    let gerados = 0;
    w.gerarPDFA4 = async () => gerados++;
    await assert.rejects(w.aplicarEdicaoPDF(), /alterada ou excluída/);
    assert.equal(gerados, 0);
    assert.equal(doc.getElementById("dialogoEditarPDF").open, true);
    if (!excluir)
      assert.equal(w.getHistorico()[0].cliente.nome, "Atualizado em outra aba");
    else assert.equal(w.getHistorico().length, 0);
  });
test("R02: revisão é conferida dentro da trava, inclusive para alvo diferente da sessão", async (t) => {
  const { w } = abrir(t);
  w.setHistorico([os(), os("2026-0002")]);
  w.carregarOSNoFormulario("2026-0001");
  w.abrirMenuPDF("2026-0002");
  let liberar;
  w.comTravaHistorico = (acao) =>
    new Promise((resolve, reject) => {
      liberar = () => {
        try {
          resolve(acao());
        } catch (e) {
          reject(e);
        }
      };
    });
  const pendente = w.aplicarEdicaoPDF();
  const h = w.getHistorico();
  h[1].cliente.nome = "Novo";
  w.localStorage.setItem(cfg.storageKey, JSON.stringify(h));
  liberar();
  await assert.rejects(pendente, /alterada ou excluída/);
});

test("R04: excluir a última OS, importar histórico menor e limpar dados não reutilizam seu número", async (t) => {
  const { w } = abrir(t);
  const ano = new Date().getFullYear();
  w.setHistorico([os(`${ano}-0001`), os(`${ano}-0002`)]);
  w.setHistorico([os(`${ano}-0001`)]);
  assert.equal(w.gerarNumeroOS(), `${ano}-0003`);
  w.setHistorico([os(`${ano}-0001`)], true);
  assert.equal(w.gerarNumeroOS(), `${ano}-0003`);
  w.mostrarOpcoesDialogo = async () => "ok";
  await w.limparHistorico();
  assert.equal(w.gerarNumeroOS(), `${ano}-0003`);
});
test("R04: migra o máximo anterior mesmo ao excluir antes da primeira gravação na versão nova", (t) => {
  const ano = new Date().getFullYear(),
    { w } = abrir(t, {
      storage: { [cfg.storageKey]: JSON.stringify([os(`${ano}-0042`)]) },
    });
  w.setHistorico([]);
  assert.equal(w.gerarNumeroOS(), `${ano}-0043`);
});
test("R04: falha no contador impede gravar histórico e contador inválido não é zerado silenciosamente", (t) => {
  const { w } = abrir(t);
  const chave = cfg.storageKey + ":sequencias";
  w.localStorage.setItem(chave, "corrompido");
  assert.throws(() => w.setHistorico([os()]), /Não foi possível salvar/);
  assert.equal(w.localStorage.getItem(cfg.storageKey), null);
  assert.equal(w.localStorage.getItem(chave), "corrompido");
});
test("R05: descompressor limitado preserva links compatíveis com acentos, Unicode e vários tamanhos", (t) => {
  const { w } = abrir(t);
  for (const texto of [
    "João 🚀 teste",
    "漢字 ação çãõ\u0000",
    ...Array.from({ length: 20 }, (_, i) =>
      ("C2\x1fT\x1f" + String.fromCharCode(i * 300 + 32)).repeat(1 + i * 13),
    ),
  ]) {
    const enc = w.comprimirPayload(texto);
    assert.equal(w.descomprimirPayload(enc), texto);
    assert.equal(w.descomprimirPayload("L" + enc.slice(1)), texto);
  }
});
test("R05: interrompe expansão antes de ultrapassar orçamento, aceita limite exato e rejeita truncados", (t) => {
  const { w } = abrir(t),
    u = w.__f5utils,
    enc = w.LZString.compressToEncodedURIComponent("A".repeat(64001));
  assert.throws(() => u.descomprimirLZLimitado(enc), /limite/);
  assert.equal(
    u.descomprimirLZLimitado(
      w.LZString.compressToEncodedURIComponent("B".repeat(64000)),
    ).length,
    64000,
  );
  assert.throws(
    () =>
      u.descomprimirLZLimitado(
        w.LZString.compressToEncodedURIComponent("C".repeat(2000)),
        20,
      ),
    /limite/,
  );
  for (const invalido of ["!", "", enc.slice(0, 4)])
    assert.throws(
      () => u.descomprimirLZLimitado(invalido),
      /inválido|incompleto/,
    );
});

function png(largura, altura) {
  const b = new Uint8Array(24),
    v = new DataView(b.buffer);
  b.set([137, 80, 78, 71, 13, 10, 26, 10]);
  v.setUint32(8, 13);
  b.set([73, 72, 68, 82], 12);
  v.setUint32(16, largura);
  v.setUint32(20, altura);
  return b;
}
function jpeg(largura, altura) {
  return new Uint8Array([
    255,
    216,
    255,
    192,
    0,
    11,
    8,
    altura >> 8,
    altura & 255,
    largura >> 8,
    largura & 255,
    1,
    1,
    17,
    0,
  ]);
}
test("R06: valida bytes e dimensões JPEG/PNG/WebP sem criar Image ou iniciar upload", (t) => {
  const { w } = abrir(t),
    u = w.__f5utils;
  assert.throws(
    () =>
      u.validarTamanhoFoto({ size: 20 * 1024 * 1024 + 1, type: "image/jpeg" }),
    /20 MiB/,
  );
  assert.throws(
    () => u.validarTamanhoFoto({ size: 100, type: "image/svg+xml" }),
    /JPEG/,
  );
  assert.throws(
    () => u.validarTamanhoFoto({ size: 0, type: "image/jpeg" }),
    /20 MiB/,
  );
  for (const b of [png(8000, 8000), jpeg(8000, 8000)])
    assert.throws(() => u.validarCabecalhoFoto(b), /32 megapixels/);
  for (const b of [png(800, 600), jpeg(800, 600)])
    assert.equal(u.validarCabecalhoFoto(b).largura, 800);
  const webp = new Uint8Array(30);
  webp.set(Buffer.from("RIFF"), 0);
  webp.set(Buffer.from("WEBPVP8X"), 8);
  webp[24] = 255;
  webp[25] = 1;
  webp[27] = 255;
  webp[28] = 1;
  assert.equal(u.validarCabecalhoFoto(webp).largura, 512);
  webp[20] = 2;
  assert.throws(() => u.validarCabecalhoFoto(webp), /animação/);
  for (const b of [
    new Uint8Array(),
    new Uint8Array([255, 216]),
    Buffer.from("<svg/>"),
  ])
    assert.throws(() => u.validarCabecalhoFoto(b), /Cabeçalho/);
});
test("R06: foto acima do limite é recusada antes de FileReader, IndexedDB ou rede", async (t) => {
  const { w, doc } = abrir(t);
  w.FileReader = class {
    constructor() {
      throw Error("não deve ler");
    }
  };
  w.fotosRascunho = {
    salvar: async () => {
      throw Error("não deve salvar");
    },
  };
  const file = { size: 20 * 1024 * 1024 + 1, type: "image/jpeg" };
  await assert.rejects(w.processarFotoArquivo(file), /20 MiB/);
  Object.defineProperty(doc.getElementById("fotoEntrada1"), "files", {
    value: [file],
  });
  assert.equal(
    await w.mostrarPreviaFoto(doc.getElementById("fotoEntrada1")),
    false,
  );
  assert.equal(doc.querySelectorAll(".foto-preview img").length, 0);
  assert.match(doc.getElementById("avisoFotosRascunho").textContent, /20 MiB/);
});
test("R06: cabeçalho de imagem excessiva falha antes do decodificador e normalização", async (t) => {
  const { w } = abrir(t);
  w.Image = class {
    constructor() {
      throw Error("não deve decodificar");
    }
  };
  w.FileReader = class {
    readAsDataURL() {
      this.onload({
        target: {
          result:
            "data:image/png;base64," +
            Buffer.from(png(8000, 8000)).toString("base64"),
        },
      });
    }
  };
  await assert.rejects(
    w.processarFotoArquivo(
      new w.File(["sintética"], "grande.png", { type: "image/png" }),
    ),
    /32 megapixels/,
  );
});

test("R10: validação, quota e permissão têm mensagens distintas, sem dados pessoais", (t) => {
  const { w } = abrir(t);
  assert.throws(
    () => w.setHistorico([{ numero: "SEGREDO-NAO-MOSTRAR" }]),
    (e) => /dados inválidos/.test(e.message) && !e.message.includes("SEGREDO"),
  );
  for (const [nome, mensagem] of [
    ["QuotaExceededError", /espaço.*esgotado/],
    ["SecurityError", /acesso.*negado/],
  ]) {
    w.Storage.prototype.setItem = () => {
      throw new w.DOMException("SEGREDO-NAO-MOSTRAR", nome);
    };
    assert.throws(
      () => w.setHistorico([os()]),
      (e) => mensagem.test(e.message) && !e.message.includes("SEGREDO"),
    );
  }
});
test("R10: rascunho inválido é sinalizado antes de aplicar campos e não é sobrescrito por autosave", (t) => {
  const raw = JSON.stringify({
    fields: { cliente: "Campo inválido não deve ser aplicado" },
    registrosOS: [{ categoria: "inválida" }],
  });
  const { w, doc } = abrir(t, { storage: { [cfg.rascunhoKey]: raw } });
  assert.equal(doc.getElementById("cliente").value, "");
  assert.match(
    doc.getElementById("avisoRascunho").textContent,
    /inválido ou indisponível/,
  );
  assert.equal(w.salvarRascunho(), false);
  assert.equal(w.localStorage.getItem(cfg.rascunhoKey), raw);
  w.reiniciarFormulario();
  assert.equal(w.salvarRascunho(), true);
});

test("R05: compatibilidade URI com sinais de mais convertidos em espaços por links legados", (t) => {
  const { w } = abrir(t);
  const texto =
    "Acentos áéíóú e 🚀 " +
    Array.from({ length: 500 }, (_, i) =>
      String.fromCharCode(33 + ((i * 31) % 1000)),
    ).join("");
  const enc = w.LZString.compressToEncodedURIComponent(texto);
  assert.equal(
    w.__f5utils.descomprimirLZLimitado(enc.replace(/\+/g, " ")),
    texto,
  );
});
test("R04: nova OS recebe identidade interna e mantém a identidade ao editar", async (t) => {
  const { w } = abrir(t);
  const numero = await w.salvarOS("Em Diagnóstico"),
    id = w.getHistorico()[0].idInterno;
  assert.equal(typeof id, "string");
  assert.ok(id.length > 10);
  await w.salvarOS("Em Diagnóstico");
  assert.equal(w.getHistorico()[0].idInterno, id);
  assert.equal(w.getHistorico()[0].numero, numero);
});

test("R04: aprovação usa o número efetivo, mesmo se outra OS for criada durante captura", async (t) => {
  const { w, doc } = abrir(t);
  doc.getElementById("aparelhoRecebido").checked = true;
  doc.getElementById("telefone").value = "(51) 99999-0000";
  doc.getElementById("statusReparo").value = "Aprovado";
  w.alternarModo("os", true);
  const ano = new Date().getFullYear();
  w.capturarFotosOS = async () => {
    w.setHistorico([os(`${ano}-0001`)]);
    return { checkin: [], checkout: [] };
  };
  let mensagem;
  w.abrirWhatsApp = (url) => {
    mensagem = new URL(url).searchParams.get("text");
    return true;
  };
  assert.equal(await w.processarOrcamentoCliente(), true);
  assert.equal(w.eval("osSessaoNumero"), `${ano}-0002`);
  assert.ok(mensagem.includes(`${ano}-0002`));
});

test("R10: JSON inválido de link/backup não vaza trechos pessoais em logs nem mensagens", async (t) => {
  const { w } = abrir(t);
  const logs = [],
    avisos = [];
  w.console.error = (...args) => logs.push(args.join(" "));
  w.mostrarOpcoesDialogo = async (msg) => {
    avisos.push(msg);
    return "ok";
  };
  const raw = '{"senha":"SEGREDO-NAO-MOSTRAR","cliente":';
  w.history.replaceState(
    null,
    "",
    "#d=B" + Buffer.from(raw).toString("base64url"),
  );
  assert.equal(w.carregarDadosDaURL(), false);
  await w.importarBackup({ size: raw.length, text: async () => raw });
  assert.match(avisos[0], /JSON válido/);
  assert.ok(![...logs, ...avisos].join(" ").includes("SEGREDO-NAO-MOSTRAR"));
});
