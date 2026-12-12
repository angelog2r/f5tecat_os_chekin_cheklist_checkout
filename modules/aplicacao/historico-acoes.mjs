import { registrarEtapaOperacional } from "../operacao-os.mjs?v=12";
// historico-acoes: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=12";
import {
  CFG,
  STATUS_OS,
  STORAGE_KEY,
  novaChaveFotosRascunho,
  sessao,
} from "./contexto.mjs?v=12";
import { confirmarAcao, mostrarAlerta } from "./dialogos.mjs?v=12";
import {
  comodatoLiberado,
  validarTransicaoOS,
  preservarEncerramentoOS,
} from "./workflow.mjs?v=12";
import {
  avisarFotosRascunho,
  cacheLinksFotos,
} from "./fotos-interface.mjs?v=12";
import {
  getHistorico,
  lerCacheHistorico,
  preservarSequenciasOS,
  setHistorico,
} from "./historico-repositorio.mjs?v=12";
import { sincronizarStatusEtapas } from "./historico-atendimento.mjs?v=12";
import { renderizarHistorico } from "./historico-interface.mjs?v=12";
import { notificarCheckout } from "./envio-mensagens.mjs?v=12";
import {
  CHAVE_GERACAO_RASCUNHO,
  chaveRascunhoDaAba,
  coordenadorRascunho,
  outrosRascunhos,
} from "./rascunho.mjs?v=12";
import { reiniciarFormulario } from "./atendimento.mjs?v=12";
import { fotosRascunho } from "../ambiente.mjs?v=12";

export function executarAcao(acao) {
  const falha = (e) =>
    sessao.obterEstado().modoAtual === "checkout"
      ? notificarCheckout(e.message || "Não foi possível concluir a ação.")
      : mostrarAlerta(e.message || "Não foi possível concluir a ação.", "Erro");
  try {
    return Promise.resolve(acao()).catch(falha);
  } catch (e) {
    return Promise.resolve(falha(e));
  }
}

export function alterarStatusOS(numero, novoStatus) {
  if (!STATUS_OS.some((s) => s.key === novoStatus))
    throw new Error("Status inválido.");
  const h = getHistorico(),
    idx = h.findIndex((o) => o.numero === numero);
  if (idx < 0) return;
  validarTransicaoOS(h[idx], novoStatus);
  const anterior = { ...h[idx] };
  h[idx].status = novoStatus;
  h[idx].atualizadoEm = new Date().toISOString();
  registrarEtapaOperacional(h[idx], anterior, h[idx].atualizadoEm);
  preservarEncerramentoOS(h[idx], anterior);
  setHistorico(h);
  if (estado.osSessaoNumero === numero) {
    estado.statusOSAtual = novoStatus;
    sincronizarStatusEtapas(novoStatus);
  }
  renderizarHistorico();
}

export async function excluirOS(numero) {
  const os = getHistorico().find((o) => o.numero === numero);
  if (os?.comodato?.disponivel && !comodatoLiberado(os))
    throw new Error(
      "Conclua o recolhimento e a ocorrência do comodato antes de excluir esta OS.",
    );
  const ok = await confirmarAcao(
    `Excluir a OS ${numero}? Esta ação não pode ser desfeita.`,
    "Excluir OS",
    "Excluir",
    "Cancelar",
  );
  if (!ok) return;
  const h = getHistorico().filter((o) => o.numero !== numero);
  setHistorico(h);
  if (estado.osSessaoNumero === numero) estado.osSessaoNumero = null;
  renderizarHistorico();
}

export async function limparHistorico() {
  const ok = await confirmarAcao(
    "Excluir TODAS as ordens, o rascunho e os dados do atendimento neste navegador? Backups baixados e mensagens enviadas não serão apagados. Exporte um backup se necessário.",
    "Limpar dados locais",
    "Apagar tudo",
    "Cancelar",
  );
  if (!ok) return;
  // Interrompe salvamentos agendados para não recriar dados pessoais após apagar.
  clearTimeout(estado.salvandoRascunhoId);
  clearTimeout(estado.ocultarAvisoRascunhoId);
  try {
    preservarSequenciasOS(lerCacheHistorico().parsed);
    coordenadorRascunho.definirGeracao(novaChaveFotosRascunho());
    localStorage.setItem(
      CHAVE_GERACAO_RASCUNHO,
      coordenadorRascunho.obterEstado().geracaoRascunho,
    );
    for (const { chave } of outrosRascunhos()) localStorage.removeItem(chave);
    localStorage.removeItem(chaveRascunhoDaAba());
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(CFG.rascunhoKey);
  } catch {
    throw new Error(
      "Não foi possível apagar os dados locais. Verifique as permissões do navegador.",
    );
  }
  estado.erroHistoricoAvisado = false;
  cacheLinksFotos.clear();
  reiniciarFormulario();
  try {
    await fotosRascunho?.excluir();
  } catch {
    avisarFotosRascunho(
      "Histórico apagado, mas não foi possível apagar todas as fotos locais. Remova os dados do site no navegador.",
      true,
    );
  }
  renderizarHistorico();
  await mostrarAlerta(
    "Histórico, rascunho e atendimento removidos deste navegador. Cópias externas devem ser excluídas separadamente.",
    "Dados locais apagados",
  );
}
