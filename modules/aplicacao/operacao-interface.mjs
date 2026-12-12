import { operacaoEncerrada, resumoOperacional } from "../operacao-os.mjs?v=12";
import { fmtData } from "./dialogos.mjs?v=12";
import { executarAcao } from "./historico-acoes.mjs?v=12";
import { salvarOperacaoLocal } from "./operacao-atendimento.mjs?v=12";

export function criarControlesOperacao(os) {
  const resumo = resumoOperacional(os);
  const area = document.createElement("div");
  area.className = "os-operacao";
  const linha = document.createElement("p");
  linha.className = "operacao-resumo";
  linha.textContent = `Etapa: ${resumo.etapa}${operacaoEncerrada(os) ? " · OS encerrada" : ""}${resumo.parada ? ` · Parada há ${resumo.diasParada} dia(s)` : ""}${resumo.prazo ? ` · Prazo: ${resumo.prazo.split("-").reverse().join("/")}` : " · Sem prazo"}${resumo.atrasoDias ? ` · Atrasada ${resumo.atrasoDias} dia(s)` : ""}`;
  area.appendChild(linha);
  const detalhes = document.createElement("details");
  const titulo = document.createElement("summary");
  titulo.textContent = "Prazo, parada e eventos";
  detalhes.appendChild(titulo);
  const nota = document.createElement("p");
  nota.className = "field-note";
  nota.textContent =
    "A etapa acompanha o status do fluxo abaixo. Parar não muda a etapa, não suspende o prazo e não confirma recebimento. Dias corridos no calendário local; prazo até o encerramento da OS, separado da agenda de entrega.";
  detalhes.appendChild(nota);
  const campo = (rotulo, tipo) => {
    const grupo = document.createElement("div");
    grupo.className = "field";
    const label = document.createElement("label");
    label.textContent = rotulo;
    const controle = document.createElement(
      tipo === "textarea" ? "textarea" : "input",
    );
    if (tipo !== "textarea") controle.type = tipo;
    controle.disabled = operacaoEncerrada(os);
    // Rótulo implícito: sem IDs do formulário de atendimento. Estes controles
    // pertencem à OS do card e não entram na coleta genérica do rascunho.
    label.appendChild(controle);
    grupo.appendChild(label);
    detalhes.appendChild(grupo);
    return controle;
  };
  const botao = (texto, classe, acao, valor) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = classe;
    btn.textContent = texto;
    btn.disabled = operacaoEncerrada(os);
    btn.onclick = () =>
      executarAcao(async () => {
        btn.disabled = true;
        try {
          await salvarOperacaoLocal(os.numero, acao, valor(), os);
        } finally {
          btn.disabled = operacaoEncerrada(os);
        }
      });
    detalhes.appendChild(btn);
  };
  const prazo = campo("Prazo de conclusão (opcional)", "date");
  prazo.defaultValue = resumo.prazo;
  prazo.value = resumo.prazo;
  prazo.min = "1900-01-01";
  prazo.max = "9999-12-31";
  botao("Salvar prazo", "btn-operacao-prazo", "prazo", () => prazo.value);
  const parada = document.createElement("p");
  parada.className = "operacao-parada";
  parada.textContent = resumo.parada
    ? `Parada: ${resumo.parada.motivo} · Início: ${fmtData(resumo.parada.inicio)} · ${resumo.diasParada} dia(s)`
    : "Sem parada ativa.";
  detalhes.appendChild(parada);
  if (resumo.parada)
    botao("Retomar atendimento", "btn-operacao-retomar", "retomar", () => "");
  else {
    const motivo = campo("Motivo da parada", "textarea");
    motivo.maxLength = 500;
    botao(
      "Registrar parada",
      "btn-operacao-parar",
      "parar",
      () => motivo.value,
    );
  }
  const historico = document.createElement("ul");
  historico.className = "operacao-eventos";
  const item = (texto) => {
    const li = document.createElement("li");
    li.textContent = texto;
    historico.appendChild(li);
  };
  for (const evento of os.operacao?.eventosEtapa || [])
    item(`${fmtData(evento.em)} · ${evento.etapa} · ${evento.status}`);
  for (const p of os.operacao?.paradas || [])
    item(
      `Parada: ${p.motivo} · ${fmtData(p.inicio)} → ${p.fim ? `${fmtData(p.fim)} (${p.fimPor})` : "Em andamento"}`,
    );
  if (!historico.children.length)
    item(
      "Sem eventos operacionais registrados. Datas antigas não foram reconstruídas.",
    );
  detalhes.appendChild(historico);
  area.appendChild(detalhes);
  return area;
}
