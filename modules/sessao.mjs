// Estado efêmero por documento. Não importa DOM, storage, rede ou credenciais.
// As ações não autenticam ninguém: senha e regras de transição seguem no núcleo.
export function criarSessao() {
  let estado = Object.freeze({
    modoAtual: "cliente",
    abasProtegidasDesbloqueadas: false,
    modoProtegidoPendente: null,
    enviando: false,
  });
  const atualizar = (patch) => {
    estado = Object.freeze({ ...estado, ...patch });
  };
  return Object.freeze({
    obterEstado: () => estado,
    definirModo(modoAtual) {
      if (
        !["cliente", "tecnico", "os", "checkout", "historico"].includes(
          modoAtual,
        )
      )
        return false;
      atualizar({ modoAtual });
      return true;
    },
    definirAcessoDesbloqueado(valor) {
      atualizar({ abasProtegidasDesbloqueadas: Boolean(valor) });
    },
    solicitarModoProtegido(modoProtegidoPendente) {
      atualizar({ modoProtegidoPendente });
    },
    consumirModoProtegido() {
      const modo = estado.modoProtegidoPendente;
      atualizar({ modoProtegidoPendente: null });
      return modo;
    },
    cancelarModoProtegido() {
      atualizar({ modoProtegidoPendente: null });
    },
    iniciarEnvio() {
      if (estado.enviando) return false;
      atualizar({ enviando: true });
      return true;
    },
    finalizarEnvio() {
      atualizar({ enviando: false });
    },
  });
}
