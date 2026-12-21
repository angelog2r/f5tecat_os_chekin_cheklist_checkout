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
  return Object.freeze({
    async ler(chave) {
      return apresentar(await repositorio.ler(chave));
    },
    async gravar(chave, revBase, dados) {
      const updatedAt = agora();
      if (!Number.isSafeInteger(updatedAt) || updatedAt < 0)
        throw new Error("Horário de revisão inválido.");
      // Sem mesclagem implícita: revisão antiga é recusada dentro da transação.
      return apresentar(
        await repositorio.compararEGravar(chave, revBase, {
          updatedAt,
          writerId,
          dados,
        }),
      );
    },
    fechar() {
      repositorio.fechar();
    },
  });
}
