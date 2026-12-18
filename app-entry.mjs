// Ambos ambientes compartilham o mesmo grafo ES; o HTML declara o ambiente.
// Uma falha transitória ao abrir a página pela primeira vez não deve obrigar
// a pessoa a descobrir e acionar uma recarga manual.
const aguardar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function importarComRetry(url) {
  try {
    return await import(url);
  } catch (primeiraFalha) {
    await aguardar(180);
    try {
      // A query nova contorna entradas de erro transitório do mapa de módulos.
      return await import(`${url}&tentativa=2`);
    } catch (segundaFalha) {
      throw new AggregateError(
        [primeiraFalha, segundaFalha],
        `Falha ao carregar ${url} após nova tentativa.`,
        { cause: segundaFalha },
      );
    }
  }
}

async function recuperarComRetry(recuperar) {
  try {
    await recuperar(window);
  } catch (primeiraFalha) {
    await aguardar(180);
    try {
      // A recuperação local é idempotente e protegida por Web Locks/journal.
      await recuperar(window);
    } catch (segundaFalha) {
      throw new AggregateError(
        [primeiraFalha, segundaFalha],
        "Não foi possível concluir a recuperação local na primeira abertura.",
        { cause: segundaFalha },
      );
    }
  }
}

try {
  const [backup, app, teczinho] = await Promise.all([
    importarComRetry("./modules/aplicacao/backup-completo-interface.mjs?v=26"),
    importarComRetry("./modules/aplicacao.mjs?v=26&interface=1"),
    importarComRetry("./modules/teczinho.mjs?v=31.0"),
  ]);
  await recuperarComRetry(backup.recuperarBackupNoInicio);
  const aplicacao = app.iniciarAplicacao(window);
  // Termine a restauração e a montagem do formulário antes do guia alterar a
  // apresentação dos campos. Isso elimina a corrida da abertura sem cache.
  await aplicacao.pronto;
  // Teczinho acompanha só a área do cliente (a página do formulário).
  if (window.document.getElementById("formOS"))
    teczinho.iniciarTeczinho(window.document, { momento: "chegada" });
  try {
    const guia = await importarComRetry("./modules/fluxo-guiado.mjs?v=31.2");
    aplicacao.iniciarGuia(guia.iniciarFluxoGuiado);
  } catch (error) {
    console.warn("Guia indisponível; formulário completo mantido.", error);
  }
} catch (error) {
  console.error("Falha ao iniciar o sistema.", error);
  window.F5TECBoot?.fail(
    "Não foi possível carregar o sistema. Os dados locais foram preservados; tente novamente em instantes.",
  );
}
