const { test, expect } = require("@playwright/test");

// Padrão único de botão (o do "Sobre a F5 Tec"): arredondado, vidro 3D
// perceptível em todos os clicáveis; selecionado neutro nos segmentados.

async function abrirCliente(page, width) {
  await page.setViewportSize({ width, height: 844 });
  await page.route("https://**/*", (route) => route.abort());
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#bootScreen")).not.toHaveAttribute("open", "");
  await expect(page.locator("#teczinhoAvatar")).toBeVisible();
}

for (const width of [390, 1280]) {
  test(`botões do fluxo e rodapé no padrão vidro 3D — ${width}px`, async ({
    page,
  }) => {
    await abrirCliente(page, width);
    const medido = await page.evaluate(() => {
      const medir = (seletor) => {
        const el = document.querySelector(seletor);
        const css = getComputedStyle(el);
        return {
          raio: css.borderRadius,
          sombra: css.boxShadow,
          brilho: css.backgroundImage,
        };
      };
      return {
        avancar: medir("#flowNext"),
        novo: medir("#flowNewService"),
        sobre: medir("#btnSobreF5Tec"),
        contato: medir(".site-footer-extra summary"),
        areaTecnica: medir("#acessoTecnico > summary"),
        linkContato: medir(".site-footer-links a"),
      };
    });
    for (const [nome, estilo] of Object.entries(medido)) {
      expect(estilo.raio, nome).toBe("999px");
      expect(estilo.sombra, nome).not.toBe("none");
      expect(estilo.brilho, nome).toContain("linear-gradient");
    }
    // "Voltar" nasce desabilitado no primeiro passo (sem sombra por
    // projeto); habilitado no segundo, segue o mesmo padrão.
    await page.locator("#cliente").fill("Cliente sintético dos botões");
    await page.locator("#flowNext").click();
    await expect(page.locator("#flowBack")).toBeEnabled();
    const voltar = await page.evaluate(() => {
      const css = getComputedStyle(document.querySelector("#flowBack"));
      return {
        raio: css.borderRadius,
        sombra: css.boxShadow,
        brilho: css.backgroundImage,
      };
    });
    expect(voltar.raio).toBe("999px");
    expect(voltar.sombra).not.toBe("none");
    expect(voltar.brilho).toContain("linear-gradient");
    // Pills Sim/Não: controle segmentado (moldura única arredondada no
    // grupo; segmentos retos por dentro) com selecionado neutro da paleta
    // — sem verde/vermelho de semáforo nem vermelho de erro.
    const cores = await page.evaluate(() => {
      const coresDe = (nome, classe) => {
        const pill = document
          .querySelector(`.radio-pill.${classe} input[name="${nome}"]`)
          ?.closest(".radio-pill");
        const input = pill?.querySelector("input");
        if (!pill || !input) return null;
        const antes = getComputedStyle(pill).backgroundColor;
        input.checked = true;
        const depois = getComputedStyle(pill).backgroundColor;
        const raio = getComputedStyle(pill).borderRadius;
        input.checked = false;
        return { antes, depois, raio };
      };
      return {
        positivo: coresDe("disponibilidadeComodato", "option-positive"),
        negativo: coresDe("disponibilidadeComodato", "option-negative"),
      };
    });
    for (const pill of [cores.positivo, cores.negativo]) {
      expect(pill).not.toBeNull();
      expect(pill.raio).toBe("0px");
      expect(pill.depois).not.toBe(pill.antes);
    }
    const canais = (cor) =>
      cor
        .match(/[\d.]+/g)
        .slice(0, 3)
        .map(Number);
    const [rp, gp, bp] = canais(cores.positivo.depois);
    const [rn, gn, bn] = canais(cores.negativo.depois);
    // Neutro igual nos dois lados: o azul da ação domina (nada de
    // verde de acerto num lado e vermelho de erro no outro).
    expect(bp).toBeGreaterThanOrEqual(rp);
    expect(bp).toBeGreaterThanOrEqual(gp);
    expect(bn).toBeGreaterThanOrEqual(rn);
    expect(bn).toBeGreaterThanOrEqual(gn);
    expect(cores.positivo.depois).toBe(cores.negativo.depois);
  });
}
