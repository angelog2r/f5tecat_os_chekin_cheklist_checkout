// Repositório por documento/ambiente. Nenhum acesso a storage/DOM/rede no import.
// Alternativa congelar+clonar: o validador produz somente árvores JSON seguras.
// Reutiliza strings imutáveis (inclusive fotos) sem serializar todo o histórico.
function copiarHistorico(dados) {
  if (dados === null || typeof dados !== "object") return dados;
  if (Array.isArray(dados)) {
    const copia = new Array(dados.length);
    for (let i = 0; i < dados.length; i++) copia[i] = copiarHistorico(dados[i]);
    return copia;
  }
  const copia = {};
  for (const chave of Object.keys(dados))
    copia[chave] = copiarHistorico(dados[chave]);
  return copia;
}
function congelarHistorico(dados) {
  if (dados && typeof dados === "object" && !Object.isFrozen(dados)) {
    Object.values(dados).forEach(congelarHistorico);
    Object.freeze(dados);
  }
  return dados;
}

export function assinaturaRevisaoOS(os) {
  if (!os) return null;
  const texto = JSON.stringify(os);
  let a = 2166136261,
    b = 5381;
  for (let i = 0; i < texto.length; i++) {
    const c = texto.charCodeAt(i);
    a = Math.imul(a ^ c, 16777619);
    b = Math.imul(b, 33) ^ c;
  }
  return `${texto.length}:${a >>> 0}:${b >>> 0}`;
}

export function criarRepositorioHistorico({
  armazenamento,
  chave,
  validar,
  parse,
  stringify,
  executarComTrava,
}) {
  let cache = Object.freeze({ raw: undefined, parsed: Object.freeze([]) });
  function lerSnapshot() {
    const raw = armazenamento.getItem(chave);
    if (raw !== cache.raw)
      cache = Object.freeze({
        raw,
        parsed: congelarHistorico(raw ? validar(parse(raw)) : []),
      });
    return cache;
  }
  return Object.freeze({
    lerSnapshot,
    ler: () => copiarHistorico(lerSnapshot().parsed),
    comTrava: (acao) => executarComTrava(chave, acao),
    gravar(historico, { recuperar = false, antesDeGravar } = {}) {
      let validado;
      try {
        validado = validar(historico);
      } catch {
        throw new Error(
          "Não foi possível salvar: o histórico contém dados inválidos. Revise os campos ou recupere um backup; o original foi preservado.",
        );
      }
      try {
        const raw = stringify(validado);
        let anterior = [];
        try {
          anterior = lerSnapshot().parsed;
        } catch {
          if (!recuperar) throw new Error("Histórico anterior inválido.");
        }
        // Reserva números antes de escrever, como no fluxo legado. Falha não atualiza cache.
        antesDeGravar(anterior, validado);
        armazenamento.setItem(chave, raw);
        cache = Object.freeze({ raw, parsed: congelarHistorico(parse(raw)) });
        return validado;
      } catch (erro) {
        /* eslint-disable preserve-caught-error -- Causas brutas de parse/storage podem conter dados pessoais; o contrato devolve só mensagens públicas. */
        if (
          erro.name === "QuotaExceededError" ||
          erro.name === "NS_ERROR_DOM_QUOTA_REACHED"
        )
          throw new Error(
            "Não foi possível salvar o histórico: espaço do navegador esgotado. Exporte um backup e libere espaço.",
          );
        if (erro.name === "SecurityError" || erro.name === "NotAllowedError")
          throw new Error(
            "Não foi possível salvar o histórico: acesso ao armazenamento negado. Confira as permissões do navegador.",
          );
        if (erro.codigo === "CONTADOR_OS_INVALIDO")
          throw new Error(
            "Não foi possível salvar o histórico: contador de OS inválido. Preserve os dados e recupere uma cópia antes de continuar.",
          );
        throw new Error(
          "Não foi possível salvar o histórico. Verifique o espaço e as permissões do navegador; exporte um backup.",
        );
        /* eslint-enable preserve-caught-error */
      }
    },
  });
}
