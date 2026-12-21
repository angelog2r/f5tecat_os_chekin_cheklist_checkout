// Journal restrito ao histórico e à gestão local. Usar sob a trava do histórico.
// Contador reserva números separadamente e nunca retrocede após falha.
export const chaveTransacaoLocal = (base) => base + ":transacao-gestao";
const chaveGestao = (base) => base + "_gestao_local_v1";
// Uma recuperação posterior pode reverter dados mesmo quando a gravação atual
// estiver protegida por trava. Não iniciar operações enquanto houver journal.
export function exigirSemRecuperacaoPendente(storage, base) {
  const chaves = [
    chaveTransacaoLocal(base),
    base + ":restauracao-completa",
    base + ":nuvem-journal",
    base + ":nuvem-sombra-journal",
    base + "_catalogo_v1:nuvem-journal",
    base + "_financeiro_v1:nuvem-journal",
    base + "_clientes_v1:nuvem-journal",
  ];
  if (chaves.some((chave) => storage.getItem(chave) !== null))
    throw new Error(
      "Há uma operação interrompida. Recarregue para tentar recuperar os dados; se o aviso continuar, preserve a base e procure suporte antes de continuar.",
    );
}
export function exigirSemTransacaoLocal(storage, base) {
  if (storage.getItem(chaveTransacaoLocal(base)) !== null)
    throw new Error(
      "Há uma transação local interrompida. Recarregue para recuperar antes de editar ou exportar.",
    );
}
export function recuperarTransacaoLocal(storage, base) {
  const chave = chaveTransacaoLocal(base),
    raw = storage.getItem(chave);
  if (raw === null) return false;
  const journal = JSON.parse(raw);
  if (
    journal?.formato !== 1 ||
    !Array.isArray(journal.antes) ||
    journal.antes.length !== 2 ||
    journal.antes.some((v) => v !== null && typeof v !== "string")
  )
    throw new Error(
      "Journal local inválido. Preserve a base antes de recuperar.",
    );
  [base, chaveGestao(base)].forEach((k, i) => {
    if (journal.antes[i] === null) storage.removeItem(k);
    else storage.setItem(k, journal.antes[i]);
  });
  storage.removeItem(chave);
  return true;
}
export function executarTransacaoLocal(
  storage,
  base,
  { historicoEsperado, gestaoEsperada, gestaoNova },
  gravarHistorico,
) {
  exigirSemTransacaoLocal(storage, base);
  if (storage.getItem(base + ":restauracao-completa") !== null)
    throw new Error(
      "Conclua a restauração interrompida antes de gravar contratos/estoque.",
    );
  if (
    storage.getItem(base) !== historicoEsperado ||
    storage.getItem(chaveGestao(base)) !== gestaoEsperada
  )
    throw new Error(
      "Histórico ou gestão mudou em outra aba. Atualize antes de salvar.",
    );
  storage.setItem(
    chaveTransacaoLocal(base),
    JSON.stringify({ formato: 1, antes: [historicoEsperado, gestaoEsperada] }),
  );
  try {
    const resultado = gravarHistorico();
    storage.setItem(chaveGestao(base), gestaoNova);
    storage.removeItem(chaveTransacaoLocal(base));
    return resultado;
  } catch {
    try {
      recuperarTransacaoLocal(storage, base);
    } catch {
      throw new Error(
        "Transação interrompida. Não edite: recarregue para recuperar o conjunto anterior. Journal preservado.",
      );
    }
    throw new Error(
      "Gravação cancelada; histórico e gestão anteriores recuperados. Confira espaço/permissões do navegador.",
    );
  }
}
