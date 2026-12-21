// Experimento isolado de compare-and-swap em IndexedDB. Não integra a aplicação,
// não migra localStorage e não oferece segurança contra código que não coopera.
const LOJA = "registros";

export async function abrirRepositorioTransacionalExperimental({
  indexedDB,
  nome,
  validar,
}) {
  if (
    !indexedDB?.open ||
    typeof nome !== "string" ||
    !nome ||
    typeof validar !== "function"
  )
    throw new Error("IndexedDB e configuração válidos são necessários.");
  const banco = await new Promise((resolve, reject) => {
    const pedido = indexedDB.open(nome, 1);
    let rejeitado = false;
    pedido.onupgradeneeded = () => {
      pedido.result.createObjectStore(LOJA);
    };
    pedido.onblocked = () => {
      rejeitado = true;
      reject(new Error("Abertura do banco bloqueada."));
    };
    pedido.onerror = () =>
      reject(pedido.error || new Error("Falha ao abrir banco."));
    pedido.onsuccess = () => {
      if (rejeitado) pedido.result.close();
      else resolve(pedido.result);
    };
  });
  banco.onversionchange = () => banco.close();

  function validarChave(chave) {
    if (typeof chave !== "string" || !chave || chave.length > 200)
      throw new Error("Chave inválida.");
  }
  function estado(raw) {
    if (raw === undefined) return { revisao: 0, valor: null };
    if (
      !raw ||
      typeof raw !== "object" ||
      Array.isArray(raw) ||
      !Number.isSafeInteger(raw.revisao) ||
      raw.revisao < 1 ||
      !("valor" in raw)
    )
      throw new Error("Registro transacional inválido; preserve os dados.");
    return { revisao: raw.revisao, valor: validar(raw.valor) };
  }
  function executar(chave, alteracao) {
    validarChave(chave);
    return new Promise((resolve, reject) => {
      let resultado, falha;
      let tx;
      try {
        tx = banco.transaction(LOJA, alteracao ? "readwrite" : "readonly");
      } catch (erro) {
        reject(erro);
        return;
      }
      const loja = tx.objectStore(LOJA);
      const pedido = loja.get(chave);
      pedido.onsuccess = () => {
        try {
          const anterior = estado(pedido.result);
          resultado = alteracao ? alteracao(anterior, loja) : anterior;
        } catch (erro) {
          falha = erro;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(resultado);
      tx.onabort = () =>
        reject(falha || tx.error || new Error("Transação interrompida."));
      tx.onerror = () => {};
    });
  }
  return Object.freeze({
    ler(chave) {
      return executar(chave);
    },
    compararEGravar(chave, revisao, valor) {
      if (
        !Number.isSafeInteger(revisao) ||
        revisao < 0 ||
        revisao >= Number.MAX_SAFE_INTEGER
      )
        return Promise.reject(new Error("Revisão inválida."));
      let valido;
      try {
        valido = structuredClone(validar(valor));
      } catch (erro) {
        return Promise.reject(erro);
      }
      return executar(chave, (anterior, loja) => {
        if (anterior.revisao !== revisao)
          throw new Error("Conflito: o registro mudou antes da gravação.");
        const proximo = { revisao: revisao + 1, valor: valido };
        loja.put(proximo, chave);
        return proximo;
      });
    },
    fechar() {
      banco.close();
    },
  });
}
