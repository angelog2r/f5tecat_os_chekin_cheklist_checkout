// Persistência local explícita. Não abre janela, não chama rede e não marca
// documentos como enviados. A captura/validação de fotos permanece no núcleo.
import { estado } from "./estado.mjs?v=26";
import { sessao, validarCPF } from "./contexto.mjs?v=26";
import { salvarOS } from "./historico-atendimento.mjs?v=26";
import { getHistorico } from "./historico-repositorio.mjs?v=26";
import { alternarModo } from "./acesso-navegacao.mjs?v=26";
import { registrarAceiteLocal } from "./workflow.mjs?v=26";
import {
  atualizarEstadoEnvio,
  obterPendenciasDiagnostico,
} from "./envio-estado.mjs?v=26";
import {
  checklistSaidaCompleto,
  atualizarVisibilidadeChecklistFinalizacao,
} from "./diagnostico.mjs?v=26";
import {
  statusTecnicoAtualizado,
  orcamentoProntoParaEnvio,
} from "./orcamento.mjs?v=26";
import { obterServicosRealizados } from "./escolhas-servicos.mjs?v=26";
import { salvarRascunho } from "./rascunho.mjs?v=26";

export function prepararSalvamentoLocal(root) {
  const d = root.document,
    btn = d.getElementById("salvarOSLocal"),
    aviso = d.getElementById("salvarOSLocalAviso");
  if (!btn) return;
  let ocupado = false;
  async function salvar() {
    if (ocupado || sessao.obterEstado().enviando) return;
    ocupado = true;
    btn.disabled = true;
    aviso.textContent = "Salvando neste navegador…";
    // Somente flags do fluxo podem ser revertidas em falha. O repositório mantém
    // seus próprios locks, revisões, validação e preservação do registro anterior.
    const flags = {
      financeiroAprovado: estado.financeiroAprovado,
      preOrcamentoSalvoLocal: estado.preOrcamentoSalvoLocal,
      laudoSaidaSalvoLocal: estado.laudoSaidaSalvoLocal,
    };
    let persistido = false;
    try {
      const modo = sessao.obterEstado().modoAtual;
      if (
        modo !== "cliente" &&
        !sessao.obterEstado().abasProtegidasDesbloqueadas
      )
        throw new Error("Acesse a área da assistência com a senha local.");
      if (d.querySelector(".registro-edicao [aria-invalid=true]"))
        throw new Error(
          "Corrija os valores indicados junto aos itens antes de salvar.",
        );
      let status,
        proximo = null;
      const atual = getHistorico().find(
        (os) => os.numero === estado.osSessaoNumero,
      );
      if (
        atual &&
        ["Concluído", "Cancelado", "Entregue", "Sem Reparo"].includes(
          atual.status,
        )
      )
        throw new Error(
          "OS já encerrada. Consulte ou reabra pelo histórico antes de editar.",
        );
      if (modo === "cliente") {
        if (
          !atualizarEstadoEnvio() ||
          !validarCPF(d.getElementById("cpf").value) ||
          !d.getElementById("aceiteTermos").checked
        )
          throw new Error(
            "Confira os dados do cliente, o checklist e o aceite dos termos antes de salvar.",
          );
        registrarAceiteLocal();
        status = "Pré-Check-in Recebido";
      } else if (modo === "tecnico") {
        const pendencias = obterPendenciasDiagnostico();
        if (pendencias.length)
          throw new Error(pendencias.map((p) => p.texto).join(" "));
        estado.preOrcamentoSalvoLocal = true;
        status = "Laudo Preliminar Concluído";
        proximo = "os";
      } else if (modo === "os") {
        if (!statusTecnicoAtualizado() || !orcamentoProntoParaEnvio())
          throw new Error(
            "Confira o recebimento na bancada, os valores e a resposta real ao orçamento.",
          );
        const resposta = d.getElementById("statusReparo").value;
        if (resposta === "Aprovado" || resposta === "Cancelamento") {
          estado.financeiroAprovado = true; // autoriza execução/devolução, não quitação
          status = resposta === "Cancelamento" ? "Reprovado" : "Em Manutenção";
          proximo = "checkout";
        } else status = "Em Orçamento";
      } else if (modo === "checkout") {
        if (
          !estado.financeiroAprovado ||
          !checklistSaidaCompleto() ||
          !obterServicosRealizados()
        )
          throw new Error(
            "Confira a aprovação e complete o checklist, os serviços realizados e as evidências de saída.",
          );
        if (!estado.laudoSaidaSalvoLocal && !estado.laudoSaidaEnviado) {
          estado.laudoSaidaSalvoLocal = true;
          status = "Check-out Concluído";
        } else {
          if (!atualizarEstadoEnvio())
            throw new Error(
              "Registre o aceite da entrega/retirada e conclua as conferências finais antes de encerrar.",
            );
          status =
            d.getElementById("statusReparo").value === "Cancelamento"
              ? "Cancelado"
              : "Concluído";
        }
      } else
        throw new Error(
          "Abra o atendimento para salvar. O histórico é uma consulta.",
        );
      const numero = await salvarOS(status);
      persistido = true;
      salvarRascunho();
      if (proximo) {
        if (proximo === "checkout")
          d.getElementById("btnModoCheckout").disabled = false;
        alternarModo(proximo);
      }
      atualizarVisibilidadeChecklistFinalizacao();
      atualizarEstadoEnvio();
      aviso.textContent = `OS ${numero} salva localmente — ${status}. Nenhuma mensagem ou arquivo foi enviado. Faça backup completo para preservar os dados fora deste navegador.`;
    } catch (e) {
      if (!persistido) Object.assign(estado, flags);
      aviso.textContent =
        e.message ||
        "Não foi possível salvar. Preserve o atendimento e tente novamente.";
    } finally {
      ocupado = false;
      btn.disabled = false;
    }
  }
  btn.addEventListener("click", salvar);
}
