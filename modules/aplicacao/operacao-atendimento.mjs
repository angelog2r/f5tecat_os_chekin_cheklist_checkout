import { alterarOperacaoOS } from "../operacao-os.mjs?v=12";
import {
  comTravaHistorico,
  exigirRevisaoOS,
} from "./historico-atendimento.mjs?v=12";
import { getHistorico, setHistorico } from "./historico-repositorio.mjs?v=12";
import { renderizarHistorico } from "./historico-interface.mjs?v=12";

export async function salvarOperacaoLocal(numero, acao, valor, referencia) {
  const anterior =
    referencia || getHistorico().find((os) => os.numero === numero);
  if (!anterior) throw new Error("OS não encontrada no histórico.");
  return comTravaHistorico(() => {
    const historico = getHistorico();
    const indice = historico.findIndex((os) => os.numero === numero);
    exigirRevisaoOS(numero, anterior, historico[indice]);
    if (indice < 0) throw new Error("OS não encontrada no histórico.");
    const agora = new Date().toISOString();
    const operacao = alterarOperacaoOS(historico[indice], acao, valor, agora);
    if (!operacao) return false;
    historico[indice].operacao = operacao;
    historico[indice].atualizadoEm = agora;
    setHistorico(historico);
    renderizarHistorico();
    return true;
  });
}
