// Armazenamento textual de rascunhos. Estado do formulário e posse ficam no chamador.
export function criarRepositorioRascunhos({
  armazenamento,
  sessao,
  chave,
  parse,
  stringify,
  sanitizar,
}) {
  const chaves = Object.freeze({
    legada: chave,
    prefixo: `${chave}:aba:`,
    sessao: `${chave}:sessao`,
    geracao: `${chave}:geracao`,
  });
  const chaveDaAba = (aba) => chaves.prefixo + aba;
  return Object.freeze({
    chaves,
    chaveDaAba,
    lerIdentidade: () => sessao.getItem(chaves.sessao),
    lerGeracao: () => armazenamento.getItem(chaves.geracao),
    lerRaw: (origem) => armazenamento.getItem(origem),
    lerParaRestaurar: (origem, aba) =>
      armazenamento.getItem(origem || chaveDaAba(aba)) ??
      armazenamento.getItem(chave),
    listarOutros(aba, rotular) {
      const itens = [];
      for (let i = 0; i < armazenamento.length; i++) {
        const origem = armazenamento.key(i);
        if (!origem.startsWith(chaves.prefixo) || origem === chaveDaAba(aba))
          continue;
        try {
          itens.push({
            chave: origem,
            rotulo: rotular(parse(armazenamento.getItem(origem))),
          });
        } catch {
          itens.push({
            chave: origem,
            rotulo: "Rascunho inválido — preserve uma cópia antes de remover",
          });
        }
      }
      return itens;
    },
    removerDaAba(aba) {
      armazenamento.removeItem(chaveDaAba(aba));
      const raw = armazenamento.getItem(chave);
      if (raw) {
        try {
          const dados = parse(raw);
          if (!dados.abaRascunho || dados.abaRascunho === aba)
            armazenamento.removeItem(chave);
        } catch {
          /* Preserva espelho inválido para recuperação manual. */
        }
      }
    },
    gravar(dados, aba, geracao) {
      if (armazenamento.getItem(chaves.geracao) !== geracao) {
        const erro = new Error(
          "Os dados locais foram limpos em outra aba. Recarregue antes de iniciar outro atendimento.",
        );
        erro.codigo = "RASCUNHO_GERACAO_ALTERADA";
        throw erro;
      }
      const raw = stringify(sanitizar(dados));
      armazenamento.setItem(chaveDaAba(aba), raw);
      try {
        sessao.setItem(chaves.sessao, aba);
      } catch {
        /* recuperação pela lista local */
      }
      try {
        armazenamento.setItem(chave, raw);
      } catch {
        /* cópia da aba já é durável */
      }
    },
  });
}
