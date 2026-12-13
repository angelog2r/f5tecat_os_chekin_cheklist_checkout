// Persistência local de fotos: dependências tardias; nenhum acesso no import/construção.
export function criarRepositorioFotos({ obterIndexedDB, obterBanco }) {
  let abertura;
  function abrir() {
    if (!obterIndexedDB())
      return Promise.reject(
        new Error("Este navegador não permite salvar fotos do rascunho."),
      );
    const banco = obterBanco();
    if (
      !["f5tec_fotos_rascunho_v1", "f5tec_darktech_fotos_rascunho_v1"].includes(
        banco,
      ) &&
      !/^f5tec_(?:darktech_)?fotos_rascunho_v1_cloud_[a-z0-9]{20}_[a-f0-9-]{36}_[a-f0-9-]{36}_(?:administrador|tecnico|atendente)$/.test(
        banco,
      )
    )
      return Promise.reject(
        new Error(
          "Configuração do banco de fotos indisponível; nenhum banco foi aberto.",
        ),
      );
    if (!abertura)
      abertura = new Promise((resolve, reject) => {
        const pedido = obterIndexedDB().open(banco, 1);
        pedido.onupgradeneeded = () =>
          pedido.result.createObjectStore("fotos", {
            keyPath: ["chave", "id"],
          });
        pedido.onsuccess = () => {
          const db = pedido.result;
          db.onversionchange = () => {
            db.close();
            abertura = null;
          };
          resolve(db);
        };
        pedido.onerror = () => {
          abertura = null;
          reject(pedido.error);
        };
        pedido.onblocked = () => {
          abertura = null;
          reject(
            new Error(
              "Feche outras abas para liberar o armazenamento de fotos.",
            ),
          );
        };
      });
    return abertura;
  }
  async function transacao(modo, executar) {
    const db = await abrir();
    return new Promise((resolve, reject) => {
      const tx = db.transaction("fotos", modo),
        store = tx.objectStore("fotos");
      let resultado;
      tx.oncomplete = () => resolve(resultado);
      tx.onerror = tx.onabort = () =>
        reject(
          tx.error || new Error("Não foi possível gravar as fotos localmente."),
        );
      try {
        executar(store, (valor) => {
          resultado = valor;
        });
      } catch (erro) {
        tx.abort();
        reject(erro);
      }
    });
  }
  return Object.freeze({
    salvar(chave, id, arquivo, aindaValido = () => true) {
      return transacao("readwrite", (store) => {
        // Abertura do banco é assíncrona. Revalida a geração dentro da transação,
        // impedindo gravações atrasadas após limpar dados ou trocar atendimento.
        if (!aindaValido())
          throw new Error("O rascunho mudou durante a gravação da foto.");
        if (arquivo) store.put({ chave, id, arquivo });
        else store.delete([chave, id]);
      });
    },
    ler(chave) {
      return transacao("readonly", (store, resultado) => {
        store.getAll().onsuccess = (event) =>
          resultado(event.target.result.filter((item) => item.chave === chave));
      });
    },
    excluir(chave) {
      return transacao("readwrite", (store) => {
        if (!chave) {
          store.clear();
          return;
        }
        store.openCursor().onsuccess = (event) => {
          const cursor = event.target.result;
          if (!cursor) return;
          if (cursor.value.chave === chave) cursor.delete();
          cursor.continue();
        };
      });
    },
  });
}
