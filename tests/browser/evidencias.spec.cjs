const { test, expect } = require("@playwright/test");
const fs = require("node:fs/promises");
for (const ambiente of ["./", "./dark-tech/"]) {
  test(`Evidências: salvar, corrigir cadastro, baixar original e PDF real com termos em ${ambiente}`, async ({
    page,
  }) => {
    test.setTimeout(120000);
    await page.route("https://**/*", (r) => r.abort());
    await page.goto(ambiente);
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    const antes = await page.evaluate(async () => {
      const foto =
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==";
      setHistorico([
        {
          numero: "2026-9901",
          status: "Em Diagnóstico",
          cliente: {
            nome: "Pessoa fictícia",
            cpf: "0",
            telefone: "(51) 99999-0000",
          },
          aparelho: {
            tipo: "Smartphone",
            marca: "QA",
            modelo: "Modelo original QA",
            cor: "Preto",
            estadoEntrada: "Risco original",
          },
          workflow: {
            aparelhoRecebido: true,
            confirmacaoRecebimentoExplicita: true,
          },
          triagem: { caiu: "Sim", molhou: "Não" },
          checklist: {
            perfil: "movel",
            hw: Object.fromEntries(
              Array.from({ length: 25 }, (_, i) => [`hw_${i}`, "OK"]),
            ),
          },
          fotos: { checkin: [foto], indices: { checkin: { fotoFrente: 0 } } },
        },
      ]);
      carregarOSNoFormulario("2026-9901");
      await salvarOS("Em Diagnóstico");
      const os = getHistorico()[0];
      return { evidencias: os.evidencias, termos: os.termosSnapshot };
    });
    expect(antes.evidencias.entrada.dados.aparelho.modelo).toBe(
      "Modelo original QA",
    );
    expect(antes.termos.texto).toContain("TERMOS DE SERVIÇO");
    await page.evaluate(async () => {
      document.getElementById("modelo").value = "Modelo corrigido QA";
      document.querySelector(".terms-box").textContent =
        "Texto futuro que não pode substituir o snapshot";
      await salvarOS("Em Diagnóstico");
      alternarModo("historico", true);
    });
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "📎 Evidências congeladas", exact: true })
      .click();
    const dados = JSON.parse(
      await fs.readFile(await (await download).path(), "utf8"),
    );
    expect(dados.evidencias).toEqual(antes.evidencias);
    const pdf = await page.evaluate(async () => {
      gerarQRCodeDataURL = async () => null;
      const os = getHistorico()[0];
      const resultado = await gerarPDFA4(os.numero, os, {
        baixar: false,
        somenteSnapshot: true,
        conteudo: { pdfIncluirFotosCheckin: true, pdfIncluirCheckin: true },
      });
      return {
        paginas: resultado.doc.getNumberOfPages(),
        imagens: Object.keys(
          resultado.doc.internal.collections.addImage_images || {},
        ).length,
        tamanho: resultado.doc.output("arraybuffer").byteLength,
        termosPreservados:
          os.termosSnapshot.texto.includes("TERMOS DE SERVIÇO"),
      };
    });
    expect(pdf.paginas).toBeGreaterThan(1);
    expect(pdf.imagens).toBeGreaterThan(0);
    expect(pdf.tamanho).toBeGreaterThan(1000);
    expect(pdf.termosPreservados).toBe(true);
    await page.reload();
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    expect(await page.evaluate(() => getHistorico()[0].evidencias)).toEqual(
      antes.evidencias,
    );
  });
}
