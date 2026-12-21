const { test, expect } = require("@playwright/test");

// Protótipo isolado: não acessa nem migra o catálogo da aplicação. O dado de
// teste e o controle de revisão vivem na mesma transação IndexedDB.
test("protótipo transacional recusa edição obsoleta e preserva as duas alterações", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  const outra = await context.newPage();
  const nome = `ensaio-cas-${Date.now()}-${Math.random()}`;
  for (const aba of [page, outra]) {
    await aba.addInitScript(() =>
      Object.defineProperty(navigator, "locks", {
        value: undefined,
        configurable: true,
      }),
    );
    await aba.goto("./politica-privacidade.html");
    await aba.evaluate(async (nome) => {
      const { abrirRepositorioTransacionalExperimental } =
        await import("./test-repositorio-transacional.mjs");
      const validar = (lista) => {
        if (
          !Array.isArray(lista) ||
          lista.some((item) => typeof item !== "string")
        )
          throw new Error("Lista inválida");
        return [...lista];
      };
      window.casRepo = await abrirRepositorioTransacionalExperimental({
        indexedDB,
        nome,
        validar,
      });
      window.casLer = async () => {
        const registro = await window.casRepo.ler("catalogo");
        return { revisao: registro.revisao, itens: registro.valor || [] };
      };
      window.casGravar = async (revisao, itens) => {
        try {
          await window.casRepo.compararEGravar("catalogo", revisao, itens);
          return { ok: true };
        } catch (erro) {
          if (/Conflito/.test(erro.message))
            return { ok: false, conflito: true };
          throw erro;
        }
      };
      const pedido = indexedDB.open(nome, 1);
      window.casBanco = await new Promise((resolve, reject) => {
        pedido.onsuccess = () => resolve(pedido.result);
        pedido.onerror = () => reject(pedido.error);
      });
    }, nome);
  }
  const ler = (aba) => aba.evaluate(() => window.casLer());
  const gravar = (aba, revisao, itens) =>
    aba.evaluate(({ revisao, itens }) => window.casGravar(revisao, itens), {
      revisao,
      itens,
    });
  let esperado = [];
  for (let i = 0; i < 20; i++) {
    const [a, b] = await Promise.all([ler(page), ler(outra)]);
    expect(a).toEqual(b);
    const valores = [`primeiro-${i}`, `segundo-${i}`];
    const resultados = await Promise.all([
      gravar(page, a.revisao, [...a.itens, valores[0]]),
      gravar(outra, b.revisao, [...b.itens, valores[1]]),
    ]);
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    expect(resultados.filter((r) => r.conflito)).toHaveLength(1);
    const indicePerdedor = resultados.findIndex((r) => r.conflito);
    const abaPerdedora = [page, outra][indicePerdedor];
    const atual = await ler(abaPerdedora);
    expect(
      await gravar(abaPerdedora, atual.revisao, [
        ...atual.itens,
        valores[indicePerdedor],
      ]),
    ).toEqual({ ok: true });
    esperado = [...esperado, ...valores].sort();
    expect((await ler(page)).itens.sort()).toEqual(esperado);
    expect((await ler(outra)).itens.sort()).toEqual(esperado);
  }
  const anterior = await ler(outra);
  await page.evaluate((anterior) => {
    window.transacaoAtiva = false;
    const tx = window.casBanco.transaction("registros", "readwrite");
    const loja = tx.objectStore("registros");
    loja.put(
      {
        revisao: anterior.revisao + 1,
        valor: [...anterior.itens, "incompleto"],
      },
      "catalogo",
    );
    const manter = () => {
      const req = loja.get("catalogo");
      req.onsuccess = () => {
        window.transacaoAtiva = true;
        manter();
      };
    };
    manter();
  }, anterior);
  await page.waitForFunction(() => window.transacaoAtiva);
  await outra.evaluate((anterior) => {
    window.resultadoAposFechar = "aguardando";
    window.gravacaoAposFechar = window
      .casGravar(anterior.revisao, [...anterior.itens, "confirmado"])
      .then((r) => {
        window.resultadoAposFechar = r;
        return r;
      });
  }, anterior);
  await outra.waitForTimeout(500);
  expect(await outra.evaluate(() => window.resultadoAposFechar)).toBe(
    "aguardando",
  );
  await page.close();
  expect(await outra.evaluate(() => window.gravacaoAposFechar)).toEqual({
    ok: true,
  });
  expect((await ler(outra)).itens.sort()).toEqual(
    [...esperado, "confirmado"].sort(),
  );
  await outra.evaluate((nome) => {
    window.casBanco.close();
    window.casRepo.fechar();
    indexedDB.deleteDatabase(nome);
  }, nome);
  await outra.close();
});

test("protótipo mantém duas bases coerentes em restaurações concorrentes", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  const outra = await context.newPage();
  const nome = `ensaio-conjunto-${Date.now()}-${Math.random()}`;
  for (const aba of [page, outra]) {
    await aba.addInitScript(() =>
      Object.defineProperty(navigator, "locks", {
        value: undefined,
        configurable: true,
      }),
    );
    await aba.goto("./politica-privacidade.html");
    await aba.evaluate(async (nome) => {
      const { abrirRepositorioTransacionalExperimental } =
        await import("./test-repositorio-transacional.mjs");
      window.repoConjunto = await abrirRepositorioTransacionalExperimental({
        indexedDB,
        nome,
        validar: (valor) => {
          if (!Array.isArray(valor) || valor.some((v) => typeof v !== "string"))
            throw new Error("Valor inválido");
          return [...valor];
        },
      });
      window.gravarConjunto = async (revisao, valor) => {
        try {
          await window.repoConjunto.compararEGravarConjunto([
            { chave: "historico", revisao, valor: [valor] },
            { chave: "catalogo", revisao, valor: [valor] },
          ]);
          return { ok: true, valor };
        } catch (erro) {
          if (/Conflito/.test(erro.message))
            return { ok: false, conflito: true };
          throw erro;
        }
      };
    }, nome);
  }
  for (let i = 0; i < 20; i++) {
    const resultados = await Promise.all([
      page.evaluate((i) => window.gravarConjunto(i, `primeiro-${i}`), i),
      outra.evaluate((i) => window.gravarConjunto(i, `segundo-${i}`), i),
    ]);
    const vencedores = resultados.filter((r) => r.ok);
    expect(vencedores).toHaveLength(1);
    expect(resultados.filter((r) => r.conflito)).toHaveLength(1);
    for (const aba of [page, outra]) {
      const registros = await aba.evaluate(async () =>
        Promise.all([
          window.repoConjunto.ler("historico"),
          window.repoConjunto.ler("catalogo"),
        ]),
      );
      expect(registros).toEqual([
        { revisao: i + 1, valor: [vencedores[0].valor] },
        { revisao: i + 1, valor: [vencedores[0].valor] },
      ]);
    }
  }
  for (let i = 20; i < 40; i++) {
    const [gravacao, snapshot] = await Promise.all([
      page.evaluate((i) => window.gravarConjunto(i, `ciclo-${i}`), i),
      outra.evaluate(() =>
        window.repoConjunto.lerConjunto(["historico", "catalogo"]),
      ),
    ]);
    expect(gravacao.ok).toBe(true);
    expect(snapshot[0].revisao).toBe(snapshot[1].revisao);
    expect(snapshot[0].valor).toEqual(snapshot[1].valor);
    expect([i, i + 1]).toContain(snapshot[0].revisao);
  }
  await Promise.all(
    [page, outra].map((aba) =>
      aba.evaluate(() => window.repoConjunto.fechar()),
    ),
  );
  await page.evaluate((nome) => indexedDB.deleteDatabase(nome), nome);
  await outra.close();
});

test("protótipo desfaz as duas bases se a aba fecha durante a transação", async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  const outra = await context.newPage();
  const nome = `ensaio-interrupcao-${Date.now()}-${Math.random()}`;
  for (const aba of [page, outra]) {
    await aba.addInitScript(() =>
      Object.defineProperty(navigator, "locks", {
        value: undefined,
        configurable: true,
      }),
    );
    await aba.goto("./politica-privacidade.html");
    await aba.evaluate(async (nome) => {
      const { abrirRepositorioTransacionalExperimental } =
        await import("./test-repositorio-transacional.mjs");
      window.repoInterrupcao = await abrirRepositorioTransacionalExperimental({
        indexedDB,
        nome,
        validar(valor) {
          if (
            !Array.isArray(valor) ||
            valor.some((item) => typeof item !== "string")
          )
            throw new Error("Valor inválido");
          return [...valor];
        },
      });
      const pedido = indexedDB.open(nome, 1);
      window.bancoInterrupcao = await new Promise((resolve, reject) => {
        pedido.onsuccess = () => resolve(pedido.result);
        pedido.onerror = () => reject(pedido.error);
      });
    }, nome);
  }
  await page.evaluate(() =>
    window.repoInterrupcao.compararEGravarConjunto([
      { chave: "historico", revisao: 0, valor: ["anterior"] },
      { chave: "catalogo", revisao: 0, valor: ["anterior"] },
    ]),
  );
  await page.evaluate(() => {
    window.transacaoIncompletaAtiva = false;
    const tx = window.bancoInterrupcao.transaction("registros", "readwrite");
    const loja = tx.objectStore("registros");
    loja.put({ revisao: 2, valor: ["incompleto"] }, "historico");
    loja.put({ revisao: 2, valor: ["incompleto"] }, "catalogo");
    const manter = () => {
      const pedido = loja.get("historico");
      pedido.onsuccess = () => {
        window.transacaoIncompletaAtiva = true;
        manter();
      };
    };
    manter();
  });
  await page.waitForFunction(() => window.transacaoIncompletaAtiva);
  await outra.evaluate(() => {
    window.estadoLeituraInterrupcao = "aguardando";
    window.leituraAposInterrupcao = window.repoInterrupcao
      .lerConjunto(["historico", "catalogo"])
      .then((valor) => {
        window.estadoLeituraInterrupcao = "terminou";
        return valor;
      });
  });
  await outra.waitForTimeout(500);
  expect(await outra.evaluate(() => window.estadoLeituraInterrupcao)).toBe(
    "aguardando",
  );
  await page.close();
  const leitura = await outra.evaluate(() => window.leituraAposInterrupcao);
  expect(leitura).toEqual([
    { chave: "historico", revisao: 1, valor: ["anterior"] },
    { chave: "catalogo", revisao: 1, valor: ["anterior"] },
  ]);
  await outra.evaluate(() =>
    window.repoInterrupcao.compararEGravarConjunto([
      { chave: "historico", revisao: 1, valor: ["confirmado"] },
      { chave: "catalogo", revisao: 1, valor: ["confirmado"] },
    ]),
  );
  expect(
    await outra.evaluate(() =>
      window.repoInterrupcao.lerConjunto(["historico", "catalogo"]),
    ),
  ).toEqual([
    { chave: "historico", revisao: 2, valor: ["confirmado"] },
    { chave: "catalogo", revisao: 2, valor: ["confirmado"] },
  ]);
  await outra.evaluate((nome) => {
    window.bancoInterrupcao.close();
    window.repoInterrupcao.fechar();
    indexedDB.deleteDatabase(nome);
  }, nome);
  await outra.close();
});

test("protótipo não confirma escrita parcial após falha de quota simulada", async ({
  page,
}) => {
  await page.goto("./politica-privacidade.html");
  const resultado = await page.evaluate(async () => {
    const { abrirRepositorioTransacionalExperimental } =
      await import("./test-repositorio-transacional.mjs");
    const nome = `ensaio-quota-${Date.now()}-${Math.random()}`;
    const repo = await abrirRepositorioTransacionalExperimental({
      indexedDB,
      nome,
      validar(valor) {
        if (!Array.isArray(valor) || valor.some((v) => typeof v !== "string"))
          throw new Error("Valor inválido");
        return [...valor];
      },
    });
    await repo.compararEGravarConjunto([
      { chave: "historico", revisao: 0, valor: ["anterior"] },
      { chave: "catalogo", revisao: 0, valor: ["anterior"] },
    ]);
    const original = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (valor, chave) {
      if (chave === "catalogo")
        throw new DOMException("Quota sintética", "QuotaExceededError");
      return original.call(this, valor, chave);
    };
    let nomeErro = null;
    try {
      await repo.compararEGravarConjunto([
        { chave: "historico", revisao: 1, valor: ["não confirmar"] },
        { chave: "catalogo", revisao: 1, valor: ["não confirmar"] },
      ]);
    } catch (erro) {
      nomeErro = erro.name;
    } finally {
      IDBObjectStore.prototype.put = original;
    }
    const registros = await repo.lerConjunto(["historico", "catalogo"]);
    repo.fechar();
    indexedDB.deleteDatabase(nome);
    return { nomeErro, registros };
  });
  expect(resultado).toEqual({
    nomeErro: "QuotaExceededError",
    registros: [
      { chave: "historico", revisao: 1, valor: ["anterior"] },
      { chave: "catalogo", revisao: 1, valor: ["anterior"] },
    ],
  });
});
