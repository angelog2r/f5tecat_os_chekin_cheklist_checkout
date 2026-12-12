"use strict";
// Somente desenvolvimento: dados fictícios, rede externa bloqueada, sem upload.
// Inicie npm start; BENCH_URL=http://127.0.0.1:5173 node scripts/benchmark-historico.cjs [resultado.json]
const { chromium } = require("@playwright/test");
const fs = require("node:fs");
(async () => {
  const browser = await chromium.launch(
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH
      ? {
          executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
          args: ["--no-sandbox"],
        }
      : {},
  );
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    });
    await page.route("https://**/*", (route) => route.abort());
    await page.goto(process.env.BENCH_URL || "http://127.0.0.1:5173");
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    const boot = await page.evaluate(() => ({
      jsPDFNoBoot: Boolean(window.jspdf),
      recursosPDFNoBoot: performance
        .getEntriesByType("resource")
        .filter((r) => /jspdf|qrcode/.test(r.name))
        .map((r) => new URL(r.name).pathname),
      firstContentfulPaintMs:
        performance.getEntriesByName("first-contentful-paint")[0]?.startTime ??
        null,
    }));
    const datasets = [];
    for (const quantidade of [500, 1000, 2000]) {
      // Cada tamanho em uma avaliação separada; permite GC entre datasets.
      datasets.push(
        await page.evaluate(async (n) => {
          const base = new URL(
            "./",
            document.querySelector('script[type="module"]').src,
          );
          const { CFG } = await import(
            new URL("modules/aplicacao/contexto.mjs?v=12", base).href
          );
          const { getHistorico } = await import(
            new URL("modules/aplicacao/historico-repositorio.mjs?v=12", base)
              .href
          );
          const { renderizarHistorico } = await import(
            new URL("modules/aplicacao/historico-interface.mjs?v=12", base).href
          );
          const dataset = Array.from({ length: n }, (_, i) => ({
            numero: `2026-${String(i + 1).padStart(4, "0")}`,
            criadoEm: new Date(Date.UTC(2026, 0, 1, 0, i)).toISOString(),
            atualizadoEm: "2026-12-03T12:00:00Z",
            status: i % 2 ? "Em Diagnóstico" : "Agendamento",
            cliente: {
              nome: `João Cliente ${i}`,
              telefone: "(51) 99999-0000",
              cpf: "529.982.247-25",
            },
            aparelho: {
              marca: "Samsung",
              modelo: `Galaxy ${i % 20}`,
              defeito: "Não liga e tela trincada",
              cor: "Azul",
              tipo: "Celular",
            },
            registros: [
              {
                id: 1,
                categoria: "Serviço",
                descricao: "Avaliação técnica",
                quantidade: 1,
                valor: 100,
              },
            ],
            pagamento: { forma: "PIX", total: 100 },
            checklist: {
              hw: { hw_0: "OK", hw_3: "Defeito" },
              out: { out_0: "Não Testado" },
            },
          }));
          localStorage.setItem(CFG.storageKey, JSON.stringify(dataset));
          const inicioFrio = performance.now();
          getHistorico();
          const leituraFriaMs = performance.now() - inicioFrio;
          const inicioLeituras = performance.now();
          for (let i = 0; i < 100; i++) getHistorico();
          const leitura100Ms = performance.now() - inicioLeituras;
          const busca = document.getElementById("buscaHistorico");
          busca.value = "";
          const primeiro = performance.now();
          renderizarHistorico();
          const primeiraRenderizacaoMs = performance.now() - primeiro;
          const inicioRenders = performance.now();
          for (let i = 0; i < 20; i++) renderizarHistorico();
          const render20Ms = performance.now() - inicioRenders;
          // Custo síncrono da busca/render após o debounce (150ms excluídos).
          const teclasMs = [];
          for (const termo of [
            "J",
            "Jo",
            "Joa",
            "Joao",
            "Joao ",
            "Joao C",
            "Joao Cl",
            "Joao Cli",
            "Joao Clie",
            "Joao Clien",
            "Joao Client",
            "Joao Cliente",
            "Joao Cliente 1",
            "Joao Cliente 10",
            "Joao Cliente 100",
            "Joao Cliente 1000",
          ]) {
            busca.value = termo;
            const inicio = performance.now();
            renderizarHistorico();
            teclasMs.push(performance.now() - inicio);
          }
          const ordenado = [...teclasMs].sort((a, b) => a - b);
          return {
            quantidade: n,
            rawBytes: new Blob([JSON.stringify(dataset)]).size,
            leituraFriaMs,
            leitura100Ms,
            primeiraRenderizacaoMs,
            render20Ms,
            buscaMediaMs: teclasMs.reduce((a, b) => a + b, 0) / teclasMs.length,
            buscaP95Ms: ordenado[Math.ceil(ordenado.length * 0.95) - 1],
            teclasMs,
            cardsMontados: document.querySelectorAll("#listaHistorico .os-card")
              .length,
          };
        }, quantidade),
      );
      console.log(`Dataset ${quantidade} concluído.`);
    }
    const resultado = {
      ambiente: await browser.version(),
      viewport: "390x844",
      boot,
      datasets,
    };
    console.log(JSON.stringify(resultado, null, 2));
    if (process.argv[2])
      fs.writeFileSync(
        process.argv[2],
        JSON.stringify(resultado, null, 2) + "\n",
      );
  } finally {
    await browser.close();
  }
})().catch((erro) => {
  console.error(erro);
  process.exitCode = 1;
});
