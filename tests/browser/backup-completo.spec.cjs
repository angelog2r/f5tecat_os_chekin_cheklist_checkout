const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
} = require("../helpers/acesso-sintetico.cjs");
const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
const { createHash } = require("node:crypto");
const imagem =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==";
async function abrir(page, ambiente) {
  await page.route("https://**/*", (r) => r.abort());
  await configurarAcessoSintetico(page);
  await page.goto(ambiente + "?sem-instrumentacao=1");
  await page.waitForFunction(
    () => window.F5TECBoot && !document.getElementById("bootScreen").open,
  );
  await entrarAssistenciaSintetica(page);
  await irParaAba(page, "historico");
}
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Backup completo: download e restauração isolada de fotos/assinatura/caixa/catálogo em ${ambiente}`, async ({
    page,
    browser,
  }) => {
    test.setTimeout(120000);
    await abrir(page, ambiente);
    await page.evaluate(async (foto) => {
      const storage =
        document.documentElement.dataset.ambiente === "laboratorio"
          ? "f5tec_darktech_os_history_v1"
          : "f5tec_os_history_v1";
      function ambienteBase() {
        return document.documentElement.dataset.ambiente === "laboratorio"
          ? "../"
          : "./";
      }
      const { setHistorico } = await import(
        new URL(
          "modules/aplicacao/historico-repositorio.mjs?v=26",
          new URL(ambienteBase(), location.href),
        ).href
      );
      setHistorico([
        {
          numero: "2026-9901",
          status: "Concluído",
          cliente: { nome: "Pessoa fictícia" },
          aparelho: { modelo: "QA", senha: "NAO-EXPORTAR" },
          pagamento: { total: 100 },
          fotos: { checkin: [foto], checkout: [foto] },
          financeiro: {
            versao: 1,
            quitacao: {
              id: "q1",
              forma: "PIX",
              centavos: 10000,
              data: "2026-12-03",
              parcelas: 1,
              taxaOperadoraCentavos: 0,
            },
          },
        },
      ]);
      const os = JSON.parse(localStorage.getItem(storage) || "[]")[0];
      const { contextoDocumentoOS } = await import(
        new URL(
          "modules/assinatura-os.mjs?v=26",
          new URL(ambienteBase(), location.href),
        ).href
      );
      async function hashSHA256(texto) {
        const bytes = new TextEncoder().encode(texto);
        const digest = await crypto.subtle.digest("SHA-256", bytes);
        return [...new Uint8Array(digest)]
          .map((byte) => byte.toString(16).padStart(2, "0"))
          .join("");
      }
      os.assinatura = {
        versao: 1,
        nome: "Signatário fictício",
        data: "2026-12-03T12:00:00Z",
        imagem: foto,
        contextoSHA256: await hashSHA256(contextoDocumentoOS(os)),
      };
      setHistorico([os]);
      localStorage.setItem(
        (document.documentElement.dataset.ambiente === "laboratorio"
          ? "f5tec_darktech_os_history_v1"
          : "f5tec_os_history_v1") + "_catalogo_v1",
        JSON.stringify({
          formato: 1,
          itens: [
            {
              id: "p1",
              categoria: "Serviço",
              descricao: "QA",
              precoCentavos: 1000,
              foto: "",
              ativo: true,
            },
          ],
        }),
      );
      localStorage.setItem(
        (document.documentElement.dataset.ambiente === "laboratorio"
          ? "f5tec_darktech_os_history_v1"
          : "f5tec_os_history_v1") + "_financeiro_v1",
        JSON.stringify({
          formato: 1,
          itens: [
            {
              id: "m1",
              tipo: "despesa",
              centavos: 2000,
              forma: "Dinheiro",
              data: "2026-12-03",
              categoria: "QA",
              vinculo: os.numero,
              observacao: "QA fictício",
            },
          ],
        }),
      );
    }, imagem);
    const origem = await page.evaluate(() => ({
      ordens: JSON.parse(
        localStorage.getItem(
          document.documentElement.dataset.ambiente === "laboratorio"
            ? "f5tec_darktech_os_history_v1"
            : "f5tec_os_history_v1",
        ) || "[]",
      ),
      catalogo: JSON.parse(
        localStorage.getItem(
          (document.documentElement.dataset.ambiente === "laboratorio"
            ? "f5tec_darktech_os_history_v1"
            : "f5tec_os_history_v1") + "_catalogo_v1",
        ),
      ),
      manuais: JSON.parse(
        localStorage.getItem(
          (document.documentElement.dataset.ambiente === "laboratorio"
            ? "f5tec_darktech_os_history_v1"
            : "f5tec_os_history_v1") + "_financeiro_v1",
        ),
      ),
    }));
    await irParaAba(page, "backup");
    const download = page.waitForEvent("download");
    await page.locator("#backupCompletoExportar").click();
    const arquivo = await download,
      buffer = await fs.readFile(await arquivo.path());
    expect(buffer.toString()).not.toContain("NAO-EXPORTAR");
    const copia = JSON.parse(buffer.toString());
    expect(copia.fotos).toBe(2);
    const contexto = await browser.newContext({
      baseURL: "http://127.0.0.1:5174/f5tec-pages/",
      reducedMotion: "reduce",
    });
    try {
      const destino = await contexto.newPage();
      await abrir(destino, ambiente);
      expect(
        await destino.evaluate(() =>
          JSON.parse(
            localStorage.getItem(
              document.documentElement.dataset.ambiente === "laboratorio"
                ? "f5tec_darktech_os_history_v1"
                : "f5tec_os_history_v1",
            ) || "[]",
          ),
        ),
      ).toEqual([]);
      await irParaAba(destino, "backup");
      await destino.locator("#backupCompletoArquivo").setInputFiles({
        name: "completo.json",
        mimeType: "application/json",
        buffer,
      });
      await destino
        .locator("#dialogoBotoes")
        .getByRole("button", { name: "Restaurar conjunto", exact: true })
        .click();
      await expect(destino.locator("#backupCompletoAviso")).toContainText(
        "Conjunto restaurado",
      );
      await expect(destino.locator("#backupCompletoExportar")).toBeDisabled();
      await destino.locator("#backupCompletoRecarregar").click();
      await destino.waitForFunction(
        () => window.F5TECBoot && !document.getElementById("bootScreen").open,
      );
      const restaurado = await destino.evaluate(() => ({
        ordens: JSON.parse(
          localStorage.getItem(
            document.documentElement.dataset.ambiente === "laboratorio"
              ? "f5tec_darktech_os_history_v1"
              : "f5tec_os_history_v1",
          ) || "[]",
        ),
        catalogo: JSON.parse(
          localStorage.getItem(
            (document.documentElement.dataset.ambiente === "laboratorio"
              ? "f5tec_darktech_os_history_v1"
              : "f5tec_os_history_v1") + "_catalogo_v1",
          ),
        ),
        manuais: JSON.parse(
          localStorage.getItem(
            (document.documentElement.dataset.ambiente === "laboratorio"
              ? "f5tec_darktech_os_history_v1"
              : "f5tec_os_history_v1") + "_financeiro_v1",
          ),
        ),
      }));
      expect(restaurado).toEqual(origem);
      await entrarAssistenciaSintetica(destino);
      await irParaAba(destino, "historico");
      await irParaAba(destino, "financeiro");
      await destino.locator("#finUnidade").selectOption("mes");
      await destino.locator("#finAncoraBR").fill("01/12/2026");
      await destino.locator("#finAncoraBR").dispatchEvent("change");
      await expect(destino.locator("#finResumo")).toContainText(
        "Saldo do período: R$ 80,00",
      );
      await irParaAba(destino, "backup");
      const alterado = structuredClone(copia);
      alterado.payload.ordens[0].pagamento.total = 1;
      await destino.locator("#backupCompletoArquivo").setInputFiles({
        name: "adulterado.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(alterado)),
      });
      await expect(destino.locator("#backupCompletoAviso")).toContainText(
        "Integridade do backup inválida",
      );
      expect(
        await destino.evaluate(() =>
          JSON.parse(
            localStorage.getItem(
              document.documentElement.dataset.ambiente === "laboratorio"
                ? "f5tec_darktech_os_history_v1"
                : "f5tec_os_history_v1",
            ) || "[]",
          ),
        ),
      ).toEqual(origem.ordens);
      await destino.evaluate(require("axe-core").source);
      expect(
        await destino.evaluate(async () =>
          (
            await window.axe.run(document.getElementById("backupCompletoLocal"))
          ).violations.map((v) => v.id),
        ),
      ).toEqual([]);
      const truncado = structuredClone(copia);
      truncado.payload.ordens[0].fotos.checkin[0] =
        "data:image/png;base64," +
        Buffer.from(imagem.split(",")[1], "base64")
          .subarray(0, 33)
          .toString("base64");
      truncado.sha256 = createHash("sha256")
        .update(JSON.stringify(truncado.payload))
        .digest("hex");
      await destino.locator("#backupCompletoArquivo").setInputFiles({
        name: "foto-incompleta.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(truncado)),
      });
      await expect(destino.locator("#backupCompletoAviso")).toContainText(
        "não pôde ser decodificada",
      );
      expect(
        await destino.evaluate(() =>
          JSON.parse(
            localStorage.getItem(
              document.documentElement.dataset.ambiente === "laboratorio"
                ? "f5tec_darktech_os_history_v1"
                : "f5tec_os_history_v1",
            ) || "[]",
          ),
        ),
      ).toEqual(origem.ordens);
      // Simula queda entre escritas e testa o boot REAL, sem instrumentação.
      const recuperacao = await destino.evaluate(() => {
        const base =
          document.documentElement.dataset.ambiente === "laboratorio"
            ? "f5tec_darktech_os_history_v1"
            : "f5tec_os_history_v1";
        const chaves = [
          base,
          base + "_catalogo_v1",
          base + "_financeiro_v1",
          base + ":sequencias",
        ];
        const antes = chaves.map((k) => localStorage.getItem(k));
        localStorage.setItem(
          base + ":restauracao-completa",
          JSON.stringify({ versao: 1, antes }),
        );
        localStorage.setItem(base, "[]");
        return { base, chaves, antes };
      });
      await destino.goto(ambiente + "?sem-instrumentacao=1");
      await destino.waitForFunction(
        () => window.F5TECBoot && !document.getElementById("bootScreen").open,
      );
      expect(
        await destino.evaluate(
          ({ chaves }) => chaves.map((k) => localStorage.getItem(k)),
          recuperacao,
        ),
      ).toEqual(recuperacao.antes);
      expect(
        await destino.evaluate(
          ({ base }) => localStorage.getItem(base + ":restauracao-completa"),
          recuperacao,
        ),
      ).toBeNull();
    } finally {
      await contexto.close();
    }
  });
}
