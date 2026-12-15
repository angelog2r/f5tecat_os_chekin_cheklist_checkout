const { test, expect } = require("@playwright/test");
const fs = require("node:fs");
const foto =
  "data:image/jpeg;base64," +
  fs.readFileSync("tests/fixtures/photo-probe.jpg").toString("base64");
for (const ambiente of ["./", "./dark-tech/"])
  test(`Orçamento ao fim e fotos de comodato reutilizadas só sem avarias em ${ambiente}`, async ({
    page,
  }) => {
    const erros = [];
    page.on("pageerror", (e) => erros.push(e.message));
    await page.route("https://**/*", (r) => r.abort());
    await page.route("**/modules/fluxo-guiado.mjs*", (r) => r.abort());
    await page.goto(ambiente);
    await page.waitForFunction(
      () => window.F5TECBoot && !document.getElementById("bootScreen").open,
    );
    await page.evaluate((foto) => {
      setHistorico([
        {
          numero: "2026-0001",
          comodato: {
            solicitado: true,
            disponivel: true,
            disponibilidade: "Sim",
          },
          fotos: {
            checkin: [foto, foto, foto],
            indices: {
              checkin: {
                comodatoFotoFrente: 0,
                comodatoFotoVerso: 1,
                comodatoFotoIMEI: 2,
              },
            },
          },
        },
      ]);
      osSessaoNumero = "2026-0001";
      document.querySelector(
        'input[name="comodato"][value="Sim (Sujeito a disponibilidade)"]',
      ).checked = true;
      document.querySelector(
        'input[name="disponibilidadeComodato"][value="Sim"]',
      ).checked = true;
      alternarModo("os", true);
    }, foto);
    const botao = await page.locator(".btn-submit").boundingBox(),
      campo = await page.locator("#statusReparoField").boundingBox();
    expect(campo.y).toBeGreaterThan(botao.y + botao.height);
    await page.locator("#statusReparo").selectOption("Pendente");
    await page.evaluate(() => {
      alternarModo("checkout", true);
      document.getElementById("chkComodatoRecolhido").checked = true;
      document.querySelector(
        'input[name="comodatoEstadoDevolucao"][value="OK"]',
      ).checked = true;
      atualizarAreaComodatoDevolucao();
    });
    await expect(page.locator("#statusReparoField")).toBeHidden();
    for (const id of [
      "comodatoDevFrente",
      "comodatoDevVerso",
      "comodatoDevIMEI",
    ]) {
      await page.locator(`#reutilizar_${id}`).check();
      await expect(page.locator(`#previaReutilizar_${id} img`)).toBeVisible();
      expect(await page.locator(`#${id}`).evaluate((e) => e.required)).toBe(
        false,
      );
    }
    expect(
      await page.evaluate(
        () =>
          obterFotosAtendimentoPorCategoria().find((g) =>
            g.titulo.includes("DEVOLUÇÃO"),
          ).arquivos.length,
      ),
    ).toBe(3);
    const snapshot = await page.evaluate(async () => {
      const fotos = await capturarFotosOS();
      const os = getHistorico()[0];
      os.fotos = fotos;
      os.comodato.recolhido = true;
      os.comodato.devolucao = {
        estado: "OK",
        fotosReutilizadas: fotosReutilizadasComodato(),
      };
      setHistorico([os]);
      return os;
    });
    expect(snapshot.comodato.devolucao.fotosReutilizadas).toHaveLength(3);
    await page.evaluate(() => {
      carregarOSNoFormulario("2026-0001");
      alternarModo("checkout", true);
      document.getElementById("chkComodatoRecolhido").checked = true;
    });
    await expect(page.locator("#reutilizar_comodatoDevFrente")).toBeChecked();
    await page
      .locator('input[name="comodatoEstadoDevolucao"][value="Defeito"]')
      .check();
    await expect(
      page.locator("#reutilizar_comodatoDevFrente"),
    ).not.toBeChecked();
    expect(
      await page.evaluate(() =>
        obterFotoSalva("checkout", "comodatoDevFrente"),
      ),
    ).toBeNull();
    expect(
      await page.locator("#comodatoDevFrente").evaluate((e) => e.required),
    ).toBe(true);
    await page
      .locator("#comodatoDevFrente")
      .setInputFiles("tests/fixtures/photo-probe.jpg");
    await expect(
      page
        .locator("#comodatoDevFrente")
        .locator("..")
        .locator(".foto-preview img"),
    ).toBeVisible();
    expect(
      await page.evaluate(async () => {
        const fotos = await capturarFotosOS(getHistorico()[0].fotos);
        return (
          Number.isInteger(fotos.indices.checkout.comodatoDevFrente) &&
          fotos.indices.checkout.comodatoDevVerso === undefined
        );
      }),
    ).toBe(true);
    expect(erros).toEqual([]);
  });
