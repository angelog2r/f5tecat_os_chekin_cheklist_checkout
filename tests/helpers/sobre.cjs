/* global document, window */
// O Sobre (#bootScreen) não fecha sozinho: o teste o fecha como o usuário
// faria (Esc). Espera o app inicializar e fecha o Sobre só se estiver aberto.
// Se a página navegar no meio (ex.: "Recarregar"), repete no novo documento.
async function fecharSobre(page) {
  for (let tentativa = 0; ; tentativa++) {
    await page.waitForFunction(() => window.F5TECBoot);
    try {
      const aberto = await page.evaluate(
        () => !!document.getElementById("bootScreen")?.open,
      );
      if (aberto) await page.keyboard.press("Escape");
      await page.waitForFunction(
        () => !document.getElementById("bootScreen").open,
      );
      return;
    } catch (erro) {
      if (tentativa >= 2) throw erro;
    }
  }
}

module.exports = { fecharSobre };
