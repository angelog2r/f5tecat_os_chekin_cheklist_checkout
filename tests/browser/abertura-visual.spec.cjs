const { test, expect } = require("@playwright/test");
const path = require("node:path");
const fs = require("node:fs/promises");

for (const [width, height] of [
  [390, 844],
  [1280, 900],
]) {
  test(`abertura com PNG transparente, rosto opaco e título sem quadro — ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.route("https://**/*", (r) => r.abort());
    await page.clock.install();
    await page.goto("./?sem-instrumentacao=1");
    await page.waitForFunction(() => window.F5TECBoot);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
    await page.clock.runFor(5000);
    await expect(page.locator("#presentationPanel")).toBeVisible();
    const titulo = page.locator("#presentationTitle");
    await expect(titulo).toBeFocused();
    await expect(titulo).toHaveText("Sobre a F5 Tec");
    await expect(titulo).toHaveCSS("outline-style", "none");
    await expect(titulo).toHaveCSS("border-top-width", "0px");
    await expect(titulo).toHaveCSS("box-shadow", "none");
    await expect(page.locator(".presentation-eyebrow")).toHaveText(
      "ASSISTÊNCIA TÉCNICA · F5 Tec",
    );
    await expect(page.locator("#presentationDescription > p")).toHaveText([
      "Somos a F5 Tec, assistência técnica e atualização tecnológica focada em oferecer soluções rápidas e práticas.",
      "Cuidamos de todo o processo - buscamos, consertamos e entregamos seu dispositivo. E, se precisar, emprestamos um celular enquanto o seu está em manutenção.",
      "F5 Tec: conforto, agilidade e tecnologia ao seu alcance!",
    ]);
    const img = page.locator(".presentation-logo");
    await expect(img).toHaveCSS("mix-blend-mode", "normal");
    const prova = await img.evaluate(async (el) => {
      await el.decode();
      const ler = (imagem) => {
        const c = document.createElement("canvas");
        c.width = imagem.naturalWidth;
        c.height = imagem.naturalHeight;
        const ctx = c.getContext("2d");
        ctx.drawImage(imagem, 0, 0);
        return (x, y) => Array.from(ctx.getImageData(x, y, 1, 1).data);
      };
      const original = new Image();
      original.src = "./logo-f5tec.png";
      await original.decode();
      const novo = ler(el),
        antigo = ler(original);
      return {
        tamanho: [el.naturalWidth, el.naturalHeight],
        original: [original.naturalWidth, original.naturalHeight],
        fundo: [
          [0, 0],
          [1523, 703],
          [400, 350],
          [720, 200],
        ].map(([x, y]) => novo(x, y)[3]),
        detalhes: [
          [575, 447],
          [499, 291],
          [582, 200],
        ].map(([x, y]) => ({ novo: novo(x, y), antigo: antigo(x, y) })),
      };
    });
    expect(prova.tamanho).toEqual([1524, 704]);
    expect(prova.tamanho).toEqual(prova.original);
    expect(prova.fundo).toEqual([0, 0, 0, 0]);
    for (const detalhe of prova.detalhes) {
      expect(detalhe.novo).toEqual(detalhe.antigo);
      expect(detalhe.novo[3]).toBe(255);
    }
    expect(
      await page
        .locator("#bootScreen")
        .evaluate((el) => el.scrollWidth <= innerWidth),
    ).toBe(true);
    const pasta = path.resolve(
      require("node:os").tmpdir(),
      "f5tec-evidencias/abertura-visual",
    );
    await fs.mkdir(pasta, { recursive: true });
    await page.screenshot({ path: path.join(pasta, `abertura-${width}.png`) });
    await page.clock.runFor(10000);
    await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
  });
}
