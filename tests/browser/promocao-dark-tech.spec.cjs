const { test, expect } = require("@playwright/test");

for (const lab of [false, true])
  test(`assets compartilhados preservam dados legados ${lab ? "do laboratório" : "da produção"} sem importar outro ambiente`, async ({
    page,
  }) => {
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("https://**/*", (r) => r.abort());
    // Página sem scripts: injeta o formato e os nomes antigos antes de carregar o sistema novo.
    await page.goto("./politica-privacidade.html");
    const saved = await page.evaluate(async (laboratorio) => {
      const prefix = laboratorio ? "f5tec_darktech_" : "f5tec_";
      const outro = laboratorio ? "f5tec_" : "f5tec_darktech_";
      const ano = new Date().getFullYear();
      const historico = JSON.stringify([
        {
          numero: `${ano}-0042`,
          status: "Em Diagnóstico",
          cliente: { nome: "Cliente legado sintético" },
          aparelho: { modelo: "Modelo teste" },
        },
      ]);
      const sequencia = JSON.stringify({ [ano]: 85 });
      localStorage.setItem(prefix + "os_history_v1", historico);
      localStorage.setItem(prefix + "os_history_v1:sequencias", sequencia);
      localStorage.setItem(
        prefix + "os_rascunho_v1",
        JSON.stringify({
          fields: { cliente: "Rascunho anterior sintético" },
          checks: {},
          radios: {},
          registrosOS: [],
          chaveFotosRascunho: "legado-fotos",
          salvoEm: new Date().toISOString(),
        }),
      );
      const outroHistorico = JSON.stringify([
        { numero: `${ano}-0999`, cliente: { nome: "Somente outro ambiente" } },
      ]);
      localStorage.setItem(outro + "os_history_v1", outroHistorico);
      const canvas = document.createElement("canvas");
      canvas.width = 4;
      canvas.height = 4;
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/jpeg"),
      );
      await new Promise((resolve, reject) => {
        const req = indexedDB.open(prefix + "fotos_rascunho_v1", 1);
        req.onupgradeneeded = () =>
          req.result.createObjectStore("fotos", { keyPath: ["chave", "id"] });
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("fotos", "readwrite");
          tx.objectStore("fotos").put({
            chave: "legado-fotos",
            id: "fotoEntrada1",
            arquivo: new File([blob], "sintetica.jpg", { type: "image/jpeg" }),
          });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      });
      return { ano, historico, sequencia, outroHistorico, outro };
    }, lab);
    await page.goto(lab ? "./dark-tech/" : "./");
    await page.waitForFunction(
      () =>
        window.__f5guia &&
        window.F5TECBoot &&
        !document.getElementById("bootScreen").open,
    );
    await expect(page.locator("#cliente")).toBeVisible();
    await expect(page.locator("#cliente")).toHaveValue(
      "Rascunho anterior sintético",
    );
    await expect(page.locator("#cpf")).toBeHidden();
    await expect(page.locator(".experiment-bar")).toHaveCount(lab ? 1 : 0);
    const atual = await page.evaluate(
      async (outro) => ({
        historico: localStorage.getItem(CFG.storageKey),
        sequencia: localStorage.getItem(CFG.storageKey + ":sequencias"),
        outro: localStorage.getItem(outro + "os_history_v1"),
        proximo: gerarNumeroOS(),
        fotos: (await fotosRascunho.ler(chaveFotosRascunho)).length,
        arquivo: document.getElementById("fotoEntrada1").files.length,
        link: gerarLinkCheckin("tecnico"),
      }),
      saved.outro,
    );
    expect(atual.historico).toBe(saved.historico);
    expect(atual.sequencia).toBe(saved.sequencia);
    expect(atual.outro).toBe(saved.outroHistorico);
    expect(atual.proximo).toBe(`${saved.ano}-0086`);
    expect(atual.fotos).toBe(1);
    expect(atual.arquivo).toBe(1);
    expect(new URL(atual.link).pathname).toBe(
      lab ? "/f5tec-pages/dark-tech/" : "/f5tecat_os_chekin_cheklist_checkout/",
    );
    expect(errors).toEqual([]);
  });
