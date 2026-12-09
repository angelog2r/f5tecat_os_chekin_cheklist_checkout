// checklists: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=3";
import { itensHardware, itensTriagem } from "./contexto.mjs?v=3";
import {
  atualizarCamposComodato,
  atualizarVisibilidadeAgendamentoColeta,
} from "./comodato.mjs?v=3";
import { sincronizarPecasChecklist } from "./registros.mjs?v=3";
import {
  atualizarCamposAgendamento,
  atualizarDiaSemanaColeta,
  atualizarDiaSemanaRetirada,
  atualizarResumoAgendamento,
} from "./calendario.mjs?v=3";
import { renderizarDiagnostico } from "./diagnostico.mjs?v=3";
import { atualizarStatusOS } from "./historico-interface.mjs?v=3";
import { atualizarPrioridadesChecklist } from "./escolhas-servicos.mjs?v=3";

export function criarGrupoOpcoes(contId, lista, opcoesPadrao, prefixo) {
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
      if (chave === "comodato")
        inp.addEventListener("change", atualizarCamposComodato);
      if (chave.startsWith("hw_"))
        inp.addEventListener("change", sincronizarPecasChecklist);
      pill.appendChild(inp);
      pill.appendChild(document.createTextNode(op));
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
  criarGrupoOpcoes("perguntasTriagem", itensTriagem, [], "");
  criarGrupoOpcoes(
    "listaHardware",
    itensHardware,
    ["OK", "Defeito", "Não Testado"],
    "hw_",
  );
  criarGrupoOpcoes(
    "listaHardwareSaida",
    itensHardware,
    ["OK", "Defeito", "Não Testado"],
    "out_",
  );
  atualizarPrioridadesChecklist();
}
