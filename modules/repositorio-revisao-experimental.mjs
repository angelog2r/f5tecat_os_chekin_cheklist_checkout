// Camada experimental; não migra nem escreve os dados da aplicação. Todos os
// escritores precisarão adotar o mesmo protocolo antes de qualquer ativação.
import { abrirRepositorioTransacionalExperimental } from "./repositorio-transacional-experimental.mjs";

export async function abrirRepositorioRevisaoExperimental({
  indexedDB,
  nome,
  writerId,
  agora,
  validarDados,
}) {
  if (
    typeof writerId !== "string" ||
    !writerId.trim() ||
    writerId.length > 200 ||
    typeof agora !== "function" ||
    typeof validarDados !== "function"
  )
    throw new Error("Configuração de revisão inválida.");

  // Essa validação roda também sobre o registro anterior, dentro da mesma
  // transação que compara e grava. Um registro malformado nunca é substituído.
  const repositorio = await abrirRepositorioTransacionalExperimental({
    indexedDB,
    nome,
    validar(valor, chave) {
      if (
        !valor ||
        typeof valor !== "object" ||
        Array.isArray(valor) ||
        !Number.isSafeInteger(valor.updatedAt) ||
        valor.updatedAt < 0 ||
        typeof valor.writerId !== "string" ||
        !valor.writerId.trim() ||
        valor.writerId.length > 200 ||
        !Object.hasOwn(valor, "dados")
      )
        throw new Error("Registro de revisão inválido; preserve os dados.");
      const dados = validarDados(valor.dados, chave);
      if (dados && typeof dados.then === "function") {
        Promise.resolve(dados).catch(() => {});
        throw new Error("Validação assíncrona não é permitida.");
      }
      return { updatedAt: valor.updatedAt, writerId: valor.writerId, dados };
    },
  });
  function apresentar({ revisao, valor }) {
    return revisao === 0
      ? { rev: 0, updatedAt: null, writerId: null, dados: null }
      : {
          rev: revisao,
          updatedAt: valor.updatedAt,
          writerId: valor.writerId,
          dados: valor.dados,
        };
  }
  async function tratarConflito(erro, reler) {
    if (erro?.codigo !== "REVISAO_OBSOLETA") throw erro;
    const conflito = new Error(
      "Conflito: outra aba atualizou os dados. Revise sua edição antes de tentar novamente.",
      { cause: erro },
    );
    conflito.codigo = erro.codigo;
    try {
      conflito.atual = await reler();
    } catch {
      // Não inventar estado quando a releitura também falhar.
      conflito.atual = null;
    }
    throw conflito;
  }
  async function lerConjunto(chaves) {
    return (await repositorio.lerConjunto(chaves)).map(
      ({ chave, ...estado }) => ({
        chave,
        ...apresentar(estado),
      }),
    );
  }
  return Object.freeze({
    async ler(chave) {
      return apresentar(await repositorio.ler(chave));
    },
    lerConjunto,
    async gravar(chave, revBase, dados) {
      const updatedAt = agora();
      if (!Number.isSafeInteger(updatedAt) || updatedAt < 0)
        throw new Error("Horário de revisão inválido.");
      // Sem mesclagem implícita: revisão antiga é recusada dentro da transação.
      try {
        return apresentar(
          await repositorio.compararEGravar(chave, revBase, {
            updatedAt,
            writerId,
            dados,
          }),
        );
      } catch (erro) {
        return tratarConflito(erro, async () =>
          apresentar(await repositorio.ler(chave)),
        );
      }
    },
    async gravarConjunto(operacoes) {
      if (!Array.isArray(operacoes)) throw new Error("Conjunto inválido.");
      const updatedAt = agora();
      if (!Number.isSafeInteger(updatedAt) || updatedAt < 0)
        throw new Error("Horário de revisão inválido.");
      const preparadas = operacoes.map((operacao) => ({
        chave: operacao?.chave,
        revisao: operacao?.revBase,
        valor: { updatedAt, writerId, dados: operacao?.dados },
      }));
      try {
        return (await repositorio.compararEGravarConjunto(preparadas)).map(
          ({ chave, ...estado }) => ({ chave, ...apresentar(estado) }),
        );
      } catch (erro) {
        return tratarConflito(erro, () =>
          lerConjunto(preparadas.map(({ chave }) => chave)),
        );
      }
    },
    fechar() {
      repositorio.fechar();
    },
  });
}
