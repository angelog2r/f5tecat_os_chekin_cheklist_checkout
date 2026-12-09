const { test, expect } = require("@playwright/test");

for (const laboratorio of [false, true])
  test(`Rascunho ES mantém cópia durável e não substitui original inválido ${laboratorio ? "no laboratório" : "na produção"}`, async ({
    page,
  }) => {
    await page.route("https://**/*", (r) => r.abort());
    await page.goto(laboratorio ? "./dark-tech/" : "./");
    await page.waitForFunction(
      () =>
        typeof salvarRascunho === "function" &&
        document.getElementById("parcelasCartao").options.length === 18,
    );
    const resultado = await page.evaluate(() => {
      const original = Storage.prototype.setItem;
      document.getElementById("cliente").value = "Cópia sintética";
      document.getElementById("senha").value = "segredo-nunca-persistido";
      Storage.prototype.setItem = function (key, value) {
        if (key === CFG.rascunhoKey || key === CHAVE_SESSAO_RASCUNHO)
          throw new DOMException(
            "falha auxiliar sintética",
            "QuotaExceededError",
          );
        return original.call(this, key, value);
      };
      let salvo;
      try {
        salvo = salvarRascunho();
      } finally {
        Storage.prototype.setItem = original;
      }
      const chave = chaveRascunhoDaAba(),
        raw = localStorage.getItem(chave);
      Storage.prototype.setItem = function (key, value) {
        if (key === chave)
          throw new DOMException(
            "quota da cópia sintética",
            "QuotaExceededError",
          );
        return original.call(this, key, value);
      };
      document.getElementById("cliente").value = "Não gravado";
      let falhou;
      try {
        falhou = salvarRascunho();
      } finally {
        Storage.prototype.setItem = original;
      }
      const preservado = localStorage.getItem(chave) === raw;
      localStorage.setItem(chave, "{inválido");
      localStorage.setItem(CFG.rascunhoKey, raw);
      const restaurou = carregarRascunho();
      const regravou = salvarRascunho();
      return {
        salvo,
        falhou,
        preservado,
        raw,
        restaurou,
        regravou,
        original: localStorage.getItem(chave),
      };
    });
    expect(resultado.salvo).toBe(true);
    expect(resultado.falhou).toBe(false);
    expect(resultado.preservado).toBe(true);
    expect(resultado.raw).not.toContain("segredo-nunca-persistido");
    expect(JSON.parse(resultado.raw).fields.cliente).toBe("Cópia sintética");
    expect(resultado.restaurou).toBe(false);
    expect(resultado.regravou).toBe(false);
    expect(resultado.original).toBe("{inválido");
    await expect(page.locator("#avisoRascunho")).toContainText(
      "original foi preservado",
    );
  });

for (const laboratorio of [false, true])
  test(`Campos ES validam antes do reset e não restauram senha nem acesso técnico ${laboratorio ? "no laboratório" : "na produção"}`, async ({
    page,
  }) => {
    await page.route("https://**/*", (r) => r.abort());
    await page.goto(laboratorio ? "./dark-tech/" : "./");
    await page.waitForFunction(
      () =>
        typeof carregarRascunho === "function" &&
        document.getElementById("parcelasCartao").options.length === 18,
    );
    const resultado = await page.evaluate(() => {
      const valido = carregarRascunho(
        JSON.stringify({
          fields: {
            cliente: "Restaurado sintético",
            senha: "não-restaurar",
            fotoEntrada1: "não-atribuir",
          },
          radios: { caiu: "Sim" },
          checks: { aceiteTermos: true },
          modoAtual: "historico",
          abasProtegidasDesbloqueadas: true,
          enviando: true,
        }),
        true,
      );
      const antes = {
        cliente: document.getElementById("cliente").value,
        senha: document.getElementById("senha").value,
        fotos: document.getElementById("fotoEntrada1").files.length,
        caiu: document.querySelector('input[name="caiu"]:checked')?.value,
        termos: document.getElementById("aceiteTermos").checked,
        sessao: sessao.obterEstado(),
      };
      const preview = document.createElement("img");
      preview.className = "foto-preview";
      document.getElementById("formOS").appendChild(preview);
      const raw = JSON.stringify({
        fields: { cliente: "Não aplicar", recebimentosJSON: "{inválido" },
      });
      localStorage.setItem(chaveRascunhoDaAba(), raw);
      const invalido = carregarRascunho(raw, true);
      return {
        valido,
        antes,
        invalido,
        cliente: document.getElementById("cliente").value,
        preview: preview.isConnected,
        rawPreservado: localStorage.getItem(chaveRascunhoDaAba()) === raw,
        bloqueado: salvarRascunho() === false,
      };
    });
    expect(resultado.valido).toBe(true);
    expect(resultado.antes.cliente).toBe("Restaurado sintético");
    expect(resultado.antes.senha).toBe("");
    expect(resultado.antes.fotos).toBe(0);
    expect(resultado.antes.caiu).toBe("Sim");
    expect(resultado.antes.termos).toBe(true);
    expect(resultado.antes.sessao.modoAtual).toBe("cliente");
    expect(resultado.antes.sessao.abasProtegidasDesbloqueadas).toBe(false);
    expect(resultado.antes.sessao.enviando).toBe(false);
    expect(resultado.invalido).toBe(false);
    expect(resultado.cliente).toBe("Restaurado sintético");
    expect(resultado.preview).toBe(true);
    expect(resultado.rawPreservado).toBe(true);
    expect(resultado.bloqueado).toBe(true);
  });
