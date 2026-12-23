/* global document, window */
// O Sobre (#bootScreen) não fecha sozinho: o teste o fecha como o usuário
// faria (Esc). Espera o app inicializar e fecha o Sobre só se estiver aberto.
async function fecharSobre(page) {
  await page.waitForFunction(() => window.F5TECBoot);
  const aberto = await page.evaluate(
    () => !!document.getElementById("bootScreen")?.open,
  );
  if (aberto) await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.getElementById("bootScreen").open);
}

module.exports = { fecharSobre };
