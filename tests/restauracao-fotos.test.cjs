const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
function abrir(t, options) {
  const a = app(options);
  t.after(() => a.dom.window.close());
  return a;
}
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

test("Novo Atendimento fica como cartão único na grade técnica", (t) => {
  const { w, doc } = abrir(t);
  const btn = doc.getElementById("btnNovoAtendimento");
  assert.equal(doc.querySelectorAll("#btnNovoAtendimento").length, 1);
  assert.equal(btn.parentElement.classList.contains("mode-switch"), true);
  assert.equal(btn.closest(".abas-principais"), null);
  assert.equal(btn.closest("#painelCliente"), null);
  assert.equal(btn.classList.contains("hidden"), false);
  assert.equal(
    doc.getElementById("voltarMenuAssistencia").textContent.trim(),
    "☰ Menu",
  );
  assert.equal(doc.querySelectorAll(".technical-menu-desc").length, 0);
  for (const modo of ["tecnico", "os", "checkout", "historico"]) {
    w.alternarModo(modo, true);
    assert.equal(btn.classList.contains("hidden"), false, modo);
    assert.equal(
      doc.getElementById("painelCliente").classList.contains("hidden"),
      true,
      modo,
    );
    assert.equal(doc.getElementById("retornoMenuAssistencia").hidden, false);
  }
  w.alternarModo("cliente", true);
  assert.equal(btn.classList.contains("hidden"), false);
});

test("Novo Atendimento preserva confirmação e inicia novo atendimento após acesso técnico", async (t) => {
  const { w, doc } = abrir(t);
  let perguntas = 0;
  w.mostrarOpcoesDialogo = async () => {
    perguntas++;
    return "ok";
  };
  doc.getElementById("cliente").value = "Atendimento em andamento";
  w.alternarModo("tecnico", true);
  doc.getElementById("btnNovoAtendimento").click();
  await tick();
  await tick();
  assert.equal(perguntas, 1);
  assert.equal(doc.getElementById("cliente").value, "");
  assert.equal(
    doc.getElementById("painelCliente").classList.contains("hidden"),
    false,
  );
});

test("Catbox permanece como alternativa; não há requisição ao 0x0.st que desativou uploads", async (t) => {
  const { w } = abrir(t);
  const chamadas = [];
  w.fetch = async (url, options) => {
    chamadas.push(url);
    assert.equal(options.credentials, "omit");
    if (url.includes("onlyfiles")) return { ok: false, status: 503 };
    if (url.includes("tmpfiles")) return { ok: false, status: 503 };
    if (url.includes("litterbox")) throw Error("CORS");
    assert.equal(url, "https://catbox.moe/user/api.php");
    return {
      ok: true,
      url,
      text: async () => "https://files.catbox.moe/Ab_12.jpg\n",
    };
  };
  assert.equal(
    await w.uploadFotoPublica(new w.File(["foto"], "nome-original.jpg")),
    "https://files.catbox.moe/Ab_12.jpg",
  );
  assert.deepEqual(chamadas, [
    "https://api.onlyfiles.com/v1/upload",
    "https://tmpfiles.org/api/v1/upload",
    "https://litterbox.catbox.moe/resources/internals/api.php",
    "https://catbox.moe/user/api.php",
  ]);
});

test("Tmpfiles normaliza http e rota de visualização para link direto HTTPS, sem liberar outros hosts", (t) => {
  const { w } = abrir(t);
  assert.equal(
    w.validarLinkFotoPublica("http://tmpfiles.org/12345/foto.jpg", "tmpfiles"),
    "https://tmpfiles.org/dl/12345/foto.jpg",
  );
  assert.equal(
    w.validarLinkFotoPublica(
      "https://tmpfiles.org/dl/12345/foto.jpg",
      "tmpfiles",
    ),
    "https://tmpfiles.org/dl/12345/foto.jpg",
  );
  assert.equal(
    w.validarLinkFotoPublica(
      "http://tmpfiles.org.evil.test/12345/foto.jpg",
      "tmpfiles",
    ),
    null,
  );
  assert.equal(
    w.validarLinkFotoPublica("http://0x0.st/teste.jpg", "0x0"),
    null,
  );
  assert.equal(
    w.validarLinkFotoPublica("https://0x0.st.evil.test/teste.jpg", "0x0"),
    null,
  );
  assert.equal(
    w.validarLinkFotoPublica("https://0x0.st/teste.jpg", "0x0"),
    "https://0x0.st/teste.jpg",
  );
});

test("retorno de redirecionamento de outro provedor é rejeitado antes de usar o link", async (t) => {
  const { w } = abrir(t);
  let n = 0;
  w.fetch = async () => {
    n++;
    if (n <= 3)
      return {
        ok: true,
        url: "https://evil.test/",
        text: async () => "https://files.catbox.moe/teste.jpg",
      };
    return {
      ok: true,
      url: "https://catbox.moe/user/api.php",
      text: async () => "https://files.catbox.moe/foto.jpg",
    };
  };
  assert.equal(
    await w.uploadFotoPublica(new w.File(["foto"], "foto.jpg")),
    "https://files.catbox.moe/foto.jpg",
  );
  assert.equal(n, 4);
});

test("erro de upload identifica falha de cada serviço, sem alegar entrega ou esconder uploads parciais", async (t) => {
  const { w } = abrir(t);
  w.fetch = async (url) => {
    if (url.includes("onlyfiles")) return { ok: false, status: 503 };
    if (url.includes("catbox")) throw Error("Failed to fetch");
    if (url.includes("tmpfiles")) return { ok: false, status: 429 };
    return { ok: true, text: async () => "<html>Não é um link</html>" };
  };
  await assert.rejects(
    w.uploadFotoPublica(new w.File(["foto"], "foto.jpg")),
    (erro) => {
      assert.match(erro.message, /Catbox: rede\/CORS/);
      assert.match(erro.message, /OnlyFiles: HTTP 503/);
      assert.match(erro.message, /Tmpfiles: HTTP 429/);
      assert.match(erro.message, /Litterbox: rede\/CORS/);
      assert.match(
        erro.message,
        /Alguns arquivos podem já ter sido hospedados/,
      );
      return true;
    },
  );
});

test("links em paralelo preservam a ordem das fotos e limitam uploads concorrentes a três", async (t) => {
  const { w } = abrir(t);
  const liberar = [];
  let ativos = 0,
    maximo = 0,
    mensagem;
  w.obterLinkFotoPublica = (foto) =>
    new Promise((resolve) => {
      ativos++;
      maximo = Math.max(maximo, ativos);
      liberar[foto] = () => {
        ativos--;
        resolve(`https://0x0.st/foto${foto}.jpg`);
      };
    });
  w.abrirWhatsApp = (url) => {
    mensagem = decodeURIComponent(url);
    return true;
  };
  const envio = w.enviarMensagemComFotos(
    "5551999990000",
    "Laudo",
    [0, 1, 2, 3, 4],
  );
  await tick();
  assert.equal(ativos, 3);
  liberar[2]();
  await tick();
  liberar[3]();
  await tick();
  liberar[4]();
  liberar[1]();
  liberar[0]();
  assert.equal(await envio, true);
  assert.equal(maximo, 3);
  for (let i = 0; i < 5; i++)
    assert.ok(mensagem.includes(`Foto ${i + 1}:\nhttps://0x0.st/foto${i}.jpg`));
});

test("falha interrompe nova fila e aguarda uploads em andamento antes de encerrar", async (t) => {
  const { w } = abrir(t);
  let concluirSegundo, terminarPrimeiro;
  const iniciados = [];
  w.obterLinkFotoPublica = (foto) => {
    iniciados.push(foto);
    if (foto === 0)
      return new Promise((resolve, reject) => {
        terminarPrimeiro = () => reject(Error("Primeira falhou"));
      });
    if (foto === 1)
      return new Promise((resolve) => {
        concluirSegundo = () => resolve("https://0x0.st/foto1.jpg");
      });
    return new Promise((resolve) => {
      w.setTimeout(() => resolve("https://0x0.st/foto2.jpg"), 10);
    });
  };
  let terminou = false;
  const envio = w
    .enviarMensagemComFotos("5551999990000", "Laudo", [0, 1, 2, 3, 4])
    .then(
      () => {
        terminou = true;
      },
      (erro) => {
        terminou = true;
        assert.match(erro.message, /Primeira falhou/);
      },
    );
  terminarPrimeiro();
  await tick();
  assert.equal(terminou, false);
  concluirSegundo();
  await envio;
  assert.deepEqual(iniciados, [0, 1, 2]);
});

test("fotos idênticas em processamento paralelo compartilham uma única requisição de upload", async (t) => {
  const { w } = abrir(t);
  let uploads = 0,
    liberar;
  w.processarFotoArquivo = async () => "data:image/jpeg;base64,Zm90bw==";
  w.uploadFotoPublica = async () => {
    uploads++;
    await new Promise((resolve) => {
      liberar = resolve;
    });
    return "https://0x0.st/igual.jpg";
  };
  const primeiro = w.obterLinkFotoPublica({});
  const segundo = w.obterLinkFotoPublica({});
  await tick();
  assert.equal(uploads, 1);
  liberar();
  assert.equal(await primeiro, await segundo);
});

test("selecionar foto não gera upload automático: é necessário clicar em enviar", async (t) => {
  let uploads = 0;
  const { w, doc } = abrir(t, {
    configure(w) {
      w.fetch = () => {
        uploads++;
        throw Error("Não deve fazer upload aqui");
      };
      w.URL.createObjectURL = () => "blob:teste";
    },
  });
  Object.defineProperty(doc.getElementById("fotoEntrada1"), "files", {
    value: [new w.File(["foto"], "foto.jpg")],
  });
  doc
    .getElementById("fotoEntrada1")
    .dispatchEvent(new w.Event("change", { bubbles: true }));
  await tick();
  assert.equal(uploads, 0);
});
