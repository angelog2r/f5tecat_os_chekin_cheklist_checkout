// Experimento isolado de compare-and-swap em IndexedDB. Não integra a aplicação,
// não migra localStorage e não oferece segurança contra código que não coopera.
const LOJA = "registros";
function conflitoRevisao() {
  const erro = new Error("Conflito: o registro mudou antes da gravação.");
  erro.codigo = "REVISAO_OBSOLETA";
  return erro;
}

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
  function validarValor(valor, chave) {
    const resultado = validar(valor, chave);
    if (resultado && typeof resultado.then === "function") {
      // Não deixar uma rejeição posterior sem observador ao recusar promessas.
      Promise.resolve(resultado).catch(() => {});
      throw new Error("Validação assíncrona não é permitida.");
    }
    return resultado;
  }
  function estado(raw, chave) {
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
    return { revisao: raw.revisao, valor: validarValor(raw.valor, chave) };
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
          const anterior = estado(pedido.result, chave);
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
    lerConjunto(chaves) {
      try {
        if (!Array.isArray(chaves) || !chaves.length || chaves.length > 100)
          throw new Error("Conjunto de chaves inválido.");
        for (const chave of chaves) validarChave(chave);
        if (new Set(chaves).size !== chaves.length)
          throw new Error("Chave repetida no conjunto.");
      } catch (erro) {
        return Promise.reject(erro);
      }
      const copia = [...chaves];
      return new Promise((resolve, reject) => {
        let tx;
        try {
          tx = banco.transaction(LOJA, "readonly");
        } catch (erro) {
          reject(erro);
          return;
        }
        const loja = tx.objectStore(LOJA),
          resultado = new Array(copia.length);
        let falha;
        copia.forEach((chave, indice) => {
          const pedido = loja.get(chave);
          pedido.onsuccess = () => {
            try {
              resultado[indice] = { chave, ...estado(pedido.result, chave) };
            } catch (erro) {
              falha = erro;
              tx.abort();
            }
          };
        });
        tx.oncomplete = () => resolve(resultado);
        tx.onabort = () =>
          reject(falha || tx.error || new Error("Transação interrompida."));
        tx.onerror = () => {};
      });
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
        valido = structuredClone(validarValor(valor, chave));
      } catch (erro) {
        return Promise.reject(erro);
      }
      return executar(chave, (anterior, loja) => {
        if (anterior.revisao !== revisao) throw conflitoRevisao();
        const proximo = { revisao: revisao + 1, valor: valido };
        loja.put(proximo, chave);
        return proximo;
      });
    },
    compararEGravarConjunto(operacoes) {
      let preparadas;
      try {
        if (
          !Array.isArray(operacoes) ||
          !operacoes.length ||
          operacoes.length > 100
        )
          throw new Error("Conjunto de gravações inválido.");
        const chaves = new Set();
        preparadas = operacoes.map((operacao) => {
          if (!operacao || typeof operacao !== "object")
            throw new Error("Operação inválida.");
          const { chave, revisao, valor } = operacao;
          validarChave(chave);
          if (chaves.has(chave)) throw new Error("Chave repetida no conjunto.");
          chaves.add(chave);
          if (
            !Number.isSafeInteger(revisao) ||
            revisao < 0 ||
            revisao >= Number.MAX_SAFE_INTEGER
          )
            throw new Error("Revisão inválida.");
          return {
            chave,
            revisao,
            valor: structuredClone(validarValor(valor, chave)),
          };
        });
      } catch (erro) {
        return Promise.reject(erro);
      }
      return new Promise((resolve, reject) => {
        let tx;
        try {
          tx = banco.transaction(LOJA, "readwrite");
        } catch (erro) {
          reject(erro);
          return;
        }
        const loja = tx.objectStore(LOJA);
        let restantes = preparadas.length,
          falha;
        const abortar = (erro) => {
          falha = erro;
          tx.abort();
        };
        for (const operacao of preparadas) {
          const pedido = loja.get(operacao.chave);
          pedido.onsuccess = () => {
            try {
              const anterior = estado(pedido.result, operacao.chave);
              if (anterior.revisao !== operacao.revisao)
                throw conflitoRevisao();
              restantes--;
              if (restantes === 0) {
                for (const item of preparadas)
                  loja.put(
                    { revisao: item.revisao + 1, valor: item.valor },
                    item.chave,
                  );
              }
            } catch (erro) {
              abortar(erro);
            }
          };
        }
        tx.oncomplete = () =>
          resolve(
            preparadas.map(({ chave, revisao, valor }) => ({
              chave,
              revisao: revisao + 1,
              valor,
            })),
          );
        tx.onabort = () =>
          reject(falha || tx.error || new Error("Transação interrompida."));
        tx.onerror = () => {};
      });
    },
    fechar() {
      banco.close();
    },
  });
}
