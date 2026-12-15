// Salvamento automático local. Compartilhar permanece manual e independente.
import { estado } from "./estado.mjs?v=26";
import { sessao, validarCPF } from "./contexto.mjs?v=26";
import { salvarOS, coletarDadosOS } from "./historico-atendimento.mjs?v=26";
import { getHistorico } from "./historico-repositorio.mjs?v=26";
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
    form = d.getElementById("formOS"),
    aviso = d.getElementById("salvarOSLocalAviso");
  let ocupado = false,
    pendente = false,
    timer,
    ultima = "";
  const falha = (mensagem) => {
    aviso.textContent = mensagem;
    aviso.classList.remove("hidden");
  };
  async function salvar() {
    if (estado.carregandoRascunho || estado.rascunhoInvalido) return;
    const temEdicao =
      estado.osSessaoNumero ||
      estado.registrosOS.length ||
      [
        "cliente",
        "cpf",
        "telefone",
        "marca",
        "modelo",
        "cor",
        "defeito",
        "observacao",
        "enderecoEntrega",
      ].some((id) => d.getElementById(id).value.trim());
    if (!temEdicao) return;
    if (!salvarRascunho()) {
      falha(
        "O salvamento automático falhou. Verifique espaço e permissões deste navegador; mantenha esta página aberta para não perder os dados.",
      );
      return;
    }
    if (ocupado || sessao.obterEstado().enviando) {
      pendente = true;
      return;
    }
    ocupado = true;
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
        return;
      // Dados incompletos ficam no rascunho: não são falha de persistência e
      // nunca inventam aceite, recebimento, resposta, quitação ou encerramento.
      if (d.querySelector(".registro-edicao [aria-invalid=true]")) return;
      const atual = getHistorico().find(
        (os) => os.numero === estado.osSessaoNumero,
      );
      if (
        atual &&
        ["Concluído", "Cancelado", "Entregue", "Sem Reparo"].includes(
          atual.status,
        )
      )
        return;
      let status;
      if (modo === "cliente") {
        if (
          !atualizarEstadoEnvio() ||
          !validarCPF(d.getElementById("cpf").value) ||
          !d.getElementById("aceiteTermos").checked
        )
          return;
        // Não retrocede uma OS já em bancada/orçamento ao revisar cadastro.
        registrarAceiteLocal();
        status = atual?.status || "Pré-Check-in Recebido";
      } else if (modo === "tecnico") {
        if (obterPendenciasDiagnostico().length) return;
        estado.preOrcamentoSalvoLocal = true;
        status =
          atual &&
          !["Pré-Check-in Recebido", "Laudo Preliminar Concluído"].includes(
            atual.status,
          )
            ? atual.status
            : "Laudo Preliminar Concluído";
      } else if (modo === "os") {
        if (!statusTecnicoAtualizado() || !orcamentoProntoParaEnvio()) return;
        const resposta = d.getElementById("statusReparo").value;
        if (resposta === "Aprovado" || resposta === "Cancelamento") {
          estado.financeiroAprovado = true;
          status = resposta === "Cancelamento" ? "Reprovado" : "Em Manutenção";
        } else status = "Em Orçamento";
      } else if (modo === "checkout") {
        if (
          !estado.financeiroAprovado ||
          !checklistSaidaCompleto() ||
          !obterServicosRealizados()
        )
          return;
        estado.laudoSaidaSalvoLocal = true;
        status = atualizarEstadoEnvio()
          ? d.getElementById("statusReparo").value === "Cancelamento"
            ? "Cancelado"
            : "Concluído"
          : "Check-out Concluído";
      } else return;
      const assinatura = JSON.stringify({
        numero: estado.osSessaoNumero,
        status,
        dados: coletarDadosOS(),
      });
      if (assinatura === ultima) return;
      const numero = await salvarOS(status);
      persistido = true;
      ultima = JSON.stringify({
        numero,
        status,
        dados: JSON.parse(assinatura).dados,
      });
      if (estado.financeiroAprovado)
        d.getElementById("btnModoCheckout").disabled = false;
      salvarRascunho();
      atualizarVisibilidadeChecklistFinalizacao();
      atualizarEstadoEnvio();
      aviso.textContent = "";
      aviso.classList.add("hidden");
      d.dispatchEvent(
        new CustomEvent("f5tec:salvo-automaticamente", {
          detail: { numero, status },
        }),
      );
    } catch (erro) {
      falha(
        erro.message ||
          "O salvamento automático falhou. Mantenha a página aberta e tente novamente.",
      );
    } finally {
      if (!persistido) Object.assign(estado, flags);
      ocupado = false;
      if (pendente) {
        pendente = false;
        agendar();
      }
    }
  }
  function agendar() {
    clearTimeout(timer);
    timer = setTimeout(salvar, 350);
  }
  for (const evento of ["input", "change", "focusout"])
    form.addEventListener(evento, agendar);
  for (const evento of [
    "darktech:modo",
    "f5tec:atendimento-pronto",
    "f5tec:salvar-agora",
  ])
    d.addEventListener(evento, agendar);
  d.addEventListener("darktech:reiniciar", () => {
    ultima = "";
    clearTimeout(timer);
  });
  root.addEventListener("pagehide", salvarRascunho);
}
