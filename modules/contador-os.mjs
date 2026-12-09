// Contador durável por ambiente. Importar/construir não lê nem grava storage.
// A exclusão do histórico não reduz os máximos; a coordenação entre abas fica no chamador.
export function criarContadorOS({
  armazenamento,
  chave,
  parse,
  stringify,
  obterAno,
  proximoNumeroOS,
}) {
  function ler() {
    try {
      const valor = parse(armazenamento.getItem(chave) || "{}");
      if (
        !valor ||
        typeof valor !== "object" ||
        Array.isArray(valor) ||
        Object.entries(valor).some(
          ([ano, n]) =>
            !/^\d{4}$/.test(ano) ||
            !Number.isSafeInteger(n) ||
            n < 0 ||
            n > 9999999999,
        )
      )
        throw new Error();
      return valor;
    } catch (erro) {
      if (erro.name === "SecurityError" || erro.name === "NotAllowedError")
        throw erro;
      const falha = new Error(
        "Contador de OS inválido. Preserve o armazenamento e recupere uma cópia antes de continuar.",
      );
      falha.codigo = "CONTADOR_OS_INVALIDO";
      throw falha;
    }
  }
  function preservar(...historicos) {
    const sequencias = ler();
    for (const h of historicos)
      for (const os of h) {
        const [ano, numero] = os.numero.split("-");
        sequencias[ano] = Math.max(sequencias[ano] || 0, Number(numero));
      }
    armazenamento.setItem(chave, stringify(sequencias));
  }

  return Object.freeze({
    ler,
    preservar,
    proximo(historico) {
      const ano = obterAno();
      return proximoNumeroOS(historico, ano, ler()[ano] || 0);
    },
  });
}
