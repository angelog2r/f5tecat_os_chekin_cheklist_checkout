export const MODOS_ATENDIMENTO = Object.freeze([
  "cliente",
  "tecnico",
  "os",
  "checkout",
  "historico",
]);
export const ABAS_GESTAO = Object.freeze({
  inicio: "Início",
  quadro: "Quadro",
  lista: "Lista",
  calendario: "Calendário",
  cadastros: "Clientes e aparelhos",
  interna: "OS interna",
  lembretes: "Lembretes",
  contratos: "Contratos",
  estoque: "Estoque",
});
export const MODOS_SISTEMA = Object.freeze([
  ...MODOS_ATENDIMENTO,
  "financeiro",
  "catalogo",
  ...Object.keys(ABAS_GESTAO),
  "importacao",
  "assinatura",
  "backup",
  "recuperacao",
  "equipe",
  "configuracoes",
]);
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
      if (!MODOS_SISTEMA.includes(modoAtual)) return false;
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
