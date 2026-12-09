const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
function abrir(t) {
  const a = app();
  t.after(() => a.dom.window.close());
  return a;
}

test("OnlyFiles é o provedor principal e solicita retenção sem expiração", async (t) => {
  const { w } = abrir(t);
  const chamadas = [];
  w.fetch = async (url, options) => {
    chamadas.push({ url, options });
    return {
      ok: true,
      url,
      json: async () => ({
        status: true,
        data: {
          file: {
            url: { full: "https://onlyfiles.com/wswdwDwVA4DT/foto.jpg" },
          },
        },
      }),
    };
  };
  assert.equal(
    await w.uploadFotoPublica(new w.File(["foto"], "nome-original.jpg")),
    "https://onlyfiles.com/wswdwDwVA4DT/foto.jpg",
  );
  assert.equal(chamadas.length, 1);
  assert.equal(chamadas[0].url, "https://api.onlyfiles.com/v1/upload");
  assert.equal(chamadas[0].options.body.get("file").name, "foto.jpg");
  assert.equal(chamadas[0].options.body.get("expire"), "0");
  assert.equal(chamadas[0].options.credentials, "omit");
  assert.equal(chamadas[0].options.headers, undefined);
});

test("links OnlyFiles aceitam URL curta ou completa e rejeitam outros destinos", (t) => {
  const { w } = abrir(t);
  assert.equal(
    w.validarLinkFotoPublica("https://onlyfiles.com/wswdwDwVA4DT", "onlyfiles"),
    "https://onlyfiles.com/wswdwDwVA4DT",
  );
  assert.equal(
    w.validarLinkFotoPublica(
      "https://onlyfiles.com/wswdwDwVA4DT/foto.jpg",
      "onlyfiles",
    ),
    "https://onlyfiles.com/wswdwDwVA4DT/foto.jpg",
  );
  for (const url of [
    "http://onlyfiles.com/wswdwDwVA4DT/foto.jpg",
    "https://www.onlyfiles.com/wswdwDwVA4DT/foto.jpg",
    "https://evil.test/wswdwDwVA4DT/foto.jpg",
    "https://onlyfiles.com/wswdwDwVA4DT/foto.jpg?x=1",
    "https://onlyfiles.com/wswdwDwVA4DT/foto%2Foutro.jpg",
    "https://onlyfiles.com/v1/upload",
  ]) {
    assert.equal(w.validarLinkFotoPublica(url, "onlyfiles"), null, url);
  }
});

test("Litterbox recebe POST multipart simples sem credenciais, com prazo 72h e nome genérico", async (t) => {
  const { w } = abrir(t);
  let chamadas = 0;
  w.fetch = async (url, options) => {
    if (url.includes("onlyfiles")) return { ok: false, status: 403 };
    if (url.includes("tmpfiles")) return { ok: false, status: 403 };
    chamadas++;
    assert.equal(
      url,
      "https://litterbox.catbox.moe/resources/internals/api.php",
    );
    assert.equal(options.method, "POST");
    assert.equal(options.mode, "cors");
    assert.equal(options.credentials, "omit");
    assert.equal(options.headers, undefined);
    assert.equal(options.body.get("reqtype"), "fileupload");
    assert.equal(options.body.get("time"), "72h");
    assert.equal(options.body.get("fileToUpload").name, "foto.jpg");
    return {
      ok: true,
      url,
      text: async () => "https://litter.catbox.moe/Ab123z.jpg\n",
    };
  };
  assert.equal(
    await w.uploadFotoPublica(new w.File(["foto"], "nome-do-cliente.jpg")),
    "https://litter.catbox.moe/Ab123z.jpg",
  );
  assert.equal(chamadas, 1);
});

test("Litterbox valida domínio de arquivos distinto do domínio da API, sem aceitar URLs arbitrárias", (t) => {
  const { w } = abrir(t);
  assert.equal(
    w.validarLinkFotoPublica(
      "https://litter.catbox.moe/Ab123.jpg",
      "litterbox",
    ),
    "https://litter.catbox.moe/Ab123.jpg",
  );
  for (const url of [
    "http://litter.catbox.moe/a.jpg",
    "https://litter.catbox.moe.evil.test/a.jpg",
    "https://evil.test/a.jpg",
    "https://litter.catbox.moe/a.php",
    "https://litter.catbox.moe/a.jpg?x=1",
    "https://u:p@litter.catbox.moe/a.jpg",
  ]) {
    assert.equal(w.validarLinkFotoPublica(url, "litterbox"), null, url);
  }
});

test("resposta inválida ou redirecionamento não autorizado do Litterbox tenta Catbox em vez de perder a foto", async (t) => {
  const { w } = abrir(t);
  for (const resposta of [
    { ok: true, text: async () => "<html>Erro</html>" },
    { ok: false, status: 429 },
    {
      ok: true,
      url: "https://evil.test/",
      text: async () => "https://litter.catbox.moe/foto.jpg",
    },
  ]) {
    const chamadas = [];
    w.fetch = async (url) => {
      chamadas.push(url);
      if (url.includes("onlyfiles") || url.includes("tmpfiles"))
        throw Error("Indisponível");
      return url.includes("litterbox")
        ? resposta
        : { ok: true, text: async () => "https://files.catbox.moe/foto.jpg" };
    };
    assert.equal(
      await w.uploadFotoPublica(new w.File(["f"], "f.jpg")),
      "https://files.catbox.moe/foto.jpg",
    );
    assert.equal(chamadas.length, 4);
  }
});

test("conexão móvel tem 45 segundos na nova alternativa, e o temporizador é limpo após sucesso", async (t) => {
  const { w } = abrir(t);
  const tempos = [],
    removidos = [];
  const set = w.setTimeout.bind(w),
    clear = w.clearTimeout.bind(w);
  w.setTimeout = (fn, ms) => {
    tempos.push(ms);
    return set(fn, ms);
  };
  w.clearTimeout = (id) => {
    removidos.push(id);
    clear(id);
  };
  w.fetch = async (url) =>
    url.includes("onlyfiles")
      ? {
          ok: true,
          url,
          json: async () => ({
            status: true,
            data: {
              file: {
                url: { full: "https://onlyfiles.com/wswdwDwVA4DT/foto.jpg" },
              },
            },
          }),
        }
      : { ok: false, status: 503 };
  await w.uploadFotoPublica(new w.File(["f"], "f.jpg"));
  assert.deepEqual(tempos, [45000]);
  assert.equal(removidos.length, 1);
});

test("mensagem contém todas as fotos por link e nenhum aviso ou confirmação extra", async (t) => {
  const { w } = abrir(t);
  let texto,
    uploads = 0;
  w.processarFotoArquivo = async (f) =>
    "data:image/jpeg;base64," + w.btoa(f.name);
  w.uploadFotoPublica = async () =>
    `https://litter.catbox.moe/foto${++uploads}.jpg`;
  w.mostrarOpcoesDialogo = async () => {
    throw Error("Não deve pedir confirmação");
  };
  w.abrirWhatsApp = (url) => {
    texto = new URL(url).searchParams.get("text");
    return true;
  };
  await w.enviarMensagemComFotos("5551999990000", "Laudo", [
    new w.File(["a"], "frente.jpg"),
    new w.File(["b"], "verso.jpg"),
    new w.File(["c"], "imei.jpg"),
  ]);
  assert.equal(
    texto,
    "Laudo\n\n*FOTOS DO ATENDIMENTO*\nFoto 1:\nhttps://litter.catbox.moe/foto1.jpg\n\nFoto 2:\nhttps://litter.catbox.moe/foto2.jpg\n\nFoto 3:\nhttps://litter.catbox.moe/foto3.jpg\n",
  );
  assert.equal(uploads, 3);
});

test("falha de todos os provedores mantém tentativa posterior disponível e não abre WhatsApp incompleto", async (t) => {
  const { w } = abrir(t);
  let disponivel = false,
    aberturas = 0;
  w.processarFotoArquivo = async () => "data:image/jpeg;base64,Zm90bw==";
  w.fetch = async (url) => {
    if (!disponivel) throw Error("Rede");
    return url.includes("onlyfiles")
      ? {
          ok: true,
          url,
          json: async () => ({
            status: true,
            data: {
              file: {
                url: { full: "https://onlyfiles.com/wswdwDwVA4DT/foto.jpg" },
              },
            },
          }),
        }
      : { ok: false, status: 503 };
  };
  w.abrirWhatsApp = () => {
    aberturas++;
    return true;
  };
  const f = new w.File(["f"], "f.jpg");
  await assert.rejects(
    w.enviarMensagemComFotos("5551999990000", "Laudo", [f]),
    /Não foi possível/,
  );
  assert.equal(aberturas, 0);
  assert.equal(w.eval("linksFotosEmAndamento.size"), 0);
  disponivel = true;
  assert.equal(
    await w.enviarMensagemComFotos("5551999990000", "Laudo", [f]),
    true,
  );
  assert.equal(aberturas, 1);
});

test("links OnlyFiles de todas as categorias ficam íntegros e isolados em linhas sem formatação", async (t) => {
  const { w } = abrir(t);
  const urls = [
    "https://onlyfiles.com/wExemplo1/foto.jpg",
    "https://onlyfiles.com/wExemplo2/foto.jpg",
    "https://onlyfiles.com/wExemplo3/foto.jpg",
    "https://onlyfiles.com/wExemplo4/foto.jpg",
  ];
  let texto;
  w.obterLinkFotoPublica = async (i) => urls[i];
  w.abrirWhatsApp = (url) => {
    texto = new URL(url).searchParams.get("text");
    return true;
  };
  const categorias = [
    "APARELHO DO CLIENTE — ENTRADA",
    "COMODATO — ENTREGA AO CLIENTE",
    "APARELHO DO CLIENTE — SAÍDA",
    "COMODATO — DEVOLUÇÃO À ASSISTÊNCIA",
  ];
  assert.equal(
    await w.enviarMensagemComFotos(
      "5551999990000",
      "Histórico",
      [0, 1, 2, 3],
      null,
      categorias,
    ),
    true,
  );
  assert.deepEqual(
    texto.split("\n").filter((l) => l.startsWith("https://")),
    urls,
  );
  for (const [i, url] of urls.entries()) {
    assert.ok(texto.includes(`*${categorias[i]}*\nFoto 1:\n${url}\n`));
    assert.equal(new URL(url).protocol, "https:");
  }
});

test("links encerram relatório longo, preservando texto, categorias e URLs sem markup", async (t) => {
  const { w } = abrir(t);
  let mensagem;
  const relatorio = "Resumo do atendimento. ".repeat(800);
  const link = "https://onlyfiles.com/exemplo/foto.jpg";
  w.obterLinkFotoPublica = async () => link;
  w.abrirWhatsApp = (url) => {
    mensagem = new URL(url).searchParams.get("text");
    return true;
  };
  await w.enviarMensagemComFotos("5551999990000", relatorio, [0], null, [
    "APARELHO DO CLIENTE — ENTRADA",
  ]);
  assert.ok(mensagem.startsWith(relatorio + "\n\n*FOTOS DO ATENDIMENTO*"));
  assert.match(mensagem, /\*APARELHO DO CLIENTE — ENTRADA\*/);
  assert.equal(
    mensagem.split("\n").find((l) => l.startsWith("https://")),
    link,
  );
  assert.ok(mensagem.endsWith(link + "\n"));
});
