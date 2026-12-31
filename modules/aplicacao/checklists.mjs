// checklists: contratos ES explícitos, sem efeitos na importação.
import { ajustesChecklist, saidaPorEscolha } from "./contexto.mjs?v=26";
import {
  obterItensHardware,
  perfilDoTipo,
} from "../atendimento-dados.mjs?v=26";
import {
  invalidarAprovacaoFinanceira,
  invalidarLaudoSaida,
} from "./orcamento.mjs?v=26";
import { estado } from "./estado.mjs?v=26";
import { itensTriagem } from "./contexto.mjs?v=26";
import {
  atualizarCamposComodato,
  atualizarVisibilidadeAgendamentoColeta,
} from "./comodato.mjs?v=26";
import { sincronizarPecasChecklist } from "./registros.mjs?v=26";
import {
  atualizarCamposAgendamento,
  atualizarDiaSemanaColeta,
  atualizarDiaSemanaRetirada,
  atualizarResumoAgendamento,
} from "./calendario.mjs?v=26";
import { renderizarDiagnostico } from "./diagnostico.mjs?v=26";
import { atualizarStatusOS } from "./historico-interface.mjs?v=26";
import { atualizarPrioridadesChecklist } from "./escolhas-servicos.mjs?v=26";

export function criarGrupoOpcoes(
  contId,
  lista,
  opcoesPadrao,
  prefixo,
  obrigatorio = false,
) {
  const cont = document.getElementById(contId);
  if (!cont) return;
  cont.replaceChildren();
  lista.forEach((item, idx) => {
    const nome = typeof item === "string" ? item : item.label,
      chave = typeof item === "string" ? prefixo + idx : item.id,
      ops = typeof item === "string" ? opcoesPadrao : item.opcoes;
    const fs = document.createElement("fieldset");
    fs.className = "field";
    const lg = document.createElement("legend");
    lg.textContent = nome;
    fs.appendChild(lg);
    const grp = document.createElement("div");
    grp.className = "radio-group";
    grp.id = "grp_" + chave;
    fs.appendChild(grp);
    cont.appendChild(fs);
    ops.forEach((op) => {
      const pill = document.createElement("label");
      pill.className = "radio-pill";
      if (op === "Sim" || op.startsWith("Sim ") || op === "OK")
        pill.classList.add("option-positive");
      else if (op === "Não" || op === "Defeito")
        pill.classList.add("option-negative");
      else if (
        ["Não sei", "Não precisa", "Não Testado", "Reiniciando"].includes(op)
      )
        pill.classList.add("option-indecisive");
      const inp = document.createElement("input");
      inp.type = "radio";
      inp.name = chave;
      inp.value = op;
      if (obrigatorio) inp.required = true;
      if (chave === "comodato")
        inp.addEventListener("change", atualizarCamposComodato);
      if (chave.startsWith("hw_"))
        inp.addEventListener("change", sincronizarPecasChecklist);
      pill.appendChild(inp);
      if (chave === "comodato" && op.startsWith("Sim")) {
        inp.setAttribute("aria-label", op);
        pill.appendChild(document.createTextNode("Sim"));
      } else pill.appendChild(document.createTextNode(op));
      grp.appendChild(pill);
    });
    if (chave.startsWith("hw_")) {
      const label = document.createElement("label");
      label.className = "checkbox-row hidden";
      label.id = `linhaPrioridade_${chave}`;
      const prioridade = document.createElement("input");
      prioridade.type = "checkbox";
      prioridade.id = `prioridade_${chave}`;
      prioridade.addEventListener("change", () => {
        renderizarDiagnostico();
      });
      label.append(prioridade, document.createTextNode("Prioridade no reparo"));
      fs.appendChild(label);
    }
  });
}

export function atualizarCampoAcessorios() {
  ["campoListaAcessorios", "campoAcessoriosSaida"].forEach(
    (id) => (document.getElementById(id).hidden = true),
  );
  [
    "possuiAcessorios",
    "acessorios",
    "situacaoAcessorios",
    "observacaoAcessorios",
    "situacaoAcessoriosSaida",
    "observacaoAcessoriosSaida",
  ].forEach((id) => {
    const campo = document.getElementById(id);
    campo.disabled = true;
    campo.required = false;
  });
}

export function atualizarCamposEntrega() {
  const sim = document.getElementById("servicoEntrega").value === "Sim";
  document.getElementById("camposEntrega").classList.toggle("hidden", !sim);
  document.getElementById("enderecoEntrega").required = sim;
  document.getElementById("dataHoraRetirada").required = sim;
  if (!sim) {
    [
      "enderecoEntrega",
      "pontoReferencia",
      "dataHoraRetirada",
      "dataHoraColetaTecnico",
    ].forEach((id) => (document.getElementById(id).value = ""));
    document
      .querySelectorAll('input[name="confirmacaoAgendamento"]')
      .forEach((r) => (r.checked = false));
    document
      .querySelectorAll('input[name="clienteConfirmouAgendamento"]')
      .forEach((r) => (r.checked = false));
  }
  if (
    !estado.osSessaoNumero &&
    [
      "Pré-Check-in Recebido",
      "Agendamento Pendente",
      "Em Diagnóstico",
      "Agendamento",
    ].includes(estado.statusOSAtual)
  ) {
    atualizarStatusOS("Pré-Check-in Recebido");
  }
  atualizarDiaSemanaRetirada();
  atualizarDiaSemanaColeta();
  atualizarResumoAgendamento();
  atualizarCamposAgendamento();
  atualizarVisibilidadeAgendamentoColeta();
}

export function prepararChecklists() {
  criarGrupoOpcoes("perguntasTriagem", itensTriagem, [], "", true);
  atualizarPerfilAtendimento({ restaurar: true });
}

// Não renomear campos hw_/out_: perfil + tipo identificam seu significado salvo.
// Ao trocar perfis, respostas e ajustes automáticos incompatíveis são descartados;
// anexos, triagem comum e registros manuais não são renomeados/reinterpretados.
export function atualizarPerfilAtendimento({ restaurar = false, perfil } = {}) {
  const proximo = ["pc", "movel"].includes(perfil)
    ? perfil
    : perfilDoTipo(document.getElementById("tipo").value);
  const mudou = estado.perfilChecklist !== proximo;
  if (mudou) {
    estado.perfilChecklist = proximo;
    criarGrupoOpcoes(
      "listaHardware",
      obterItensHardware(proximo),
      ["OK", "Defeito", "Não Testado"],
      "hw_",
    );
    criarGrupoOpcoes(
      "listaHardwareSaida",
      obterItensHardware(proximo),
      ["OK", "Defeito", "Não Testado"],
      "out_",
    );
    if (!restaurar) {
      invalidarAprovacaoFinanceira();
      invalidarLaudoSaida();
      estado.preOrcamentoEnviado = false;
      estado.registrosOS = estado.registrosOS.filter(
        (r) =>
          r.origem !== "checklist" && !String(r.id).startsWith("checklist_"),
      );
      estado.registrosCancelados = estado.registrosCancelados.filter(
        (r) =>
          r.origem !== "checklist" && !String(r.id).startsWith("checklist_"),
      );
      Object.keys(ajustesChecklist).forEach((k) => delete ajustesChecklist[k]);
      saidaPorEscolha.clear();
      estado.moDispensada = false;
      document.getElementById("clienteAnalisouDiagnostico").checked = false;
      document.getElementById("avisoTrocaPerfil").classList.remove("hidden");
      sincronizarPecasChecklist();
      renderizarDiagnostico();
    }
  }
  document.getElementById("perfilChecklist").value = proximo;
  document
    .getElementById("escopoChecklistPC")
    .classList.toggle("hidden", proximo !== "pc");
  const pc = proximo === "pc";
  document
    .querySelectorAll('.terms-box [data-termos-perfil="movel"]')
    .forEach((el) => {
      el.hidden = pc;
    });
  document.getElementById("ajudaSenhaDispositivo").textContent = pc
    ? "Informe a senha de acesso ao computador ou Sem senha. Uso somente no check-in enviado à assistência; não é salva no histórico, rascunho ou backup."
    : "Informe a senha ou desenhe o padrão abaixo. Se não houver bloqueio, informe Sem senha. Uso somente no check-in enviado à assistência; não é salva no histórico, rascunho ou backup.";
  document.getElementById("modelo").placeholder = pc
    ? "Ex.: ThinkPad T14"
    : "Ex.: Galaxy A52s";
  const ajudaSenha = document.getElementById("senha")?.closest(".field");
  if (ajudaSenha) {
    const padrao = ajudaSenha.querySelector(".pattern-helper");
    if (padrao) padrao.hidden = pc;
    document.getElementById("senha").placeholder = pc
      ? "Senha de acesso ao computador ou Sem senha"
      : "Senha de desbloqueio ou Sem senha";
  }
  document.querySelector("#btnEnviarConfirmacaoColeta span").textContent = pc
    ? "Enviar agendamento ao cliente"
    : "Enviar agendamento e comodato ao cliente";
  document
    .getElementById("grp_comodato")
    ?.closest("fieldset")
    .classList.toggle("hidden", pc);
  document.getElementById("btnAparelhoNaoLiga").textContent = pc
    ? "PC Não Liga"
    : "Aparelho Não Liga";
  const fotos = pc
    ? [
        "Frente *",
        "Verso *",
        "Tela / Monitor",
        "Teclado",
        "Portas e laterais",
        "Etiqueta / serial",
      ]
    : ["Frente *", "Verso *", "Foto 3", "Foto 4", "Foto 5", "Foto 6"];
  fotos.forEach((rotulo, i) => {
    document.querySelector(`label[for="fotoEntrada${i + 1}"]`).textContent =
      rotulo;
  });
  document.querySelector('label[for="fotoSaida7"]').textContent = pc
    ? "Etiqueta / serial *"
    : "IMEI *";
  document.querySelector("#fotosSaida > legend").textContent = pc
    ? "Fotos de Saída * (Frente, Verso e etiqueta / serial obrigatórias)"
    : "Fotos de Saída * (Frente, Verso e IMEI obrigatórias)";
  if (!restaurar) atualizarCamposComodato();
  atualizarPrioridadesChecklist();
}
