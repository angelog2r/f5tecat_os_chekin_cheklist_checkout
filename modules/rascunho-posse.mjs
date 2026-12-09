// Coordenação efêmera por documento. Não importa DOM, storage ou credenciais.
// Web Locks mantém a posse até destruir o documento; sem Locks não promete exclusividade.
export function criarCoordenadorRascunho({ prefixo, novaChave, obterLocks }) {
  let estado = Object.freeze({
    abaRascunho: novaChave(),
    posseRascunho: false,
    origemRascunho: null,
    geracaoRascunho: null,
  });
  const atualizar = (patch) => {
    estado = Object.freeze({ ...estado, ...patch });
  };
  function adquirir(candidata) {
    atualizar({ abaRascunho: candidata, posseRascunho: false });
    const locks = obterLocks();
    if (!locks?.request) return;
    return new Promise((resolve) => {
      const independente = () => {
        atualizar({ abaRascunho: novaChave(), posseRascunho: false });
        resolve();
      };
      function tentar(id, tentativa) {
        try {
          locks
            .request(`${prefixo}posse:${id}`, { ifAvailable: true }, (lock) => {
              if (!lock) {
                if (tentativa < 2) tentar(novaChave(), tentativa + 1);
                else independente();
                return;
              }
              atualizar({ abaRascunho: id, posseRascunho: true });
              resolve();
              return new Promise(() => {}); // liberada ao destruir o documento
            })
            .catch(independente);
        } catch {
          independente();
        }
      }
      tentar(candidata, 0);
    });
  }
  return Object.freeze({
    obterEstado: () => estado,
    adquirir,
    preparar({ repositorio, parse, temNovoLink }) {
      let anterior,
        retomavel = false;
      try {
        anterior = repositorio.lerIdentidade();
        atualizar({ geracaoRascunho: repositorio.lerGeracao() });
        if (anterior && /^[a-zA-Z0-9-]{1,80}$/.test(anterior)) {
          atualizar({ origemRascunho: prefixo + anterior });
          retomavel =
            parse(repositorio.lerRaw(estado.origemRascunho))?.posseRascunho ===
            true;
        }
      } catch {
        /* armazenamento indisponível/cópia inválida: não reutiliza identidade */
      }
      // sessionStorage herdado só retoma identidade mediante posse exclusiva.
      return adquirir(
        !temNovoLink() && retomavel ? anterior : estado.abaRascunho,
      );
    },
    definirGeracao(geracaoRascunho) {
      atualizar({ geracaoRascunho });
    },
    restaurarPosse(anterior) {
      // Recuperação inválida volta à identidade anterior, sem alterar origem/geração.
      atualizar({
        abaRascunho: anterior.abaRascunho,
        posseRascunho: anterior.posseRascunho,
      });
    },
  });
}
