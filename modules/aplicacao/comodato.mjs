// comodato: contratos ES explícitos, sem efeitos na importação.
import { ehPCAtual, sessao } from "./contexto.mjs?v=26";
import { radioValor } from "./dialogos.mjs?v=26";
import { temComodatoDisponibilizado } from "./agendamento-entrega.mjs?v=26";
import { cacheFotosBase64 } from "./fotos-processamento.mjs?v=26";
import { obterFotoSalva } from "./acesso-navegacao.mjs?v=27";

export function atualizarCamposComodato() {
  const simCliente = radioValor("comodato").startsWith("Sim");
  const temDisp = radioValor("disponibilidadeComodato") === "Sim";
  const requerDadosComodato =
    simCliente && sessao.obterEstado().modoAtual === "tecnico" && temDisp;
  document
    .querySelectorAll('input[name="disponibilidadeComodato"]')
    .forEach((el) => {
      el.required = simCliente && sessao.obterEstado().modoAtual === "tecnico";
    });
  document
    .getElementById("areaComodato")
    .classList.toggle(
      "hidden",
      !simCliente || sessao.obterEstado().modoAtual !== "tecnico",
    );
  document
    .getElementById("avisoComodatoIndisponivel")
    .classList.toggle(
      "hidden",
      !simCliente ||
        sessao.obterEstado().modoAtual !== "tecnico" ||
        radioValor("disponibilidadeComodato") !== "Não",
    );
  atualizarVisibilidadeAgendamentoColeta();
  document
    .getElementById("avisoComodatoCliente")
    .classList.toggle(
      "hidden",
      !simCliente || sessao.obterEstado().modoAtual === "tecnico",
    );
  [
    "comodatoMarca",
    "comodatoModelo",
    "comodatoCor",
    "comodatoFotoFrente",
    "comodatoFotoVerso",
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.required = requerDadosComodato;
  });
  if (simCliente && sessao.obterEstado().modoAtual === "tecnico") {
    document
      .getElementById("camposComodato")
      .classList.toggle("hidden", !temDisp);
  } else {
    document.getElementById("camposComodato").classList.add("hidden");
  }
}

export function atualizarVisibilidadeAgendamentoColeta() {
  const coleta = document.getElementById("servicoEntrega").value === "Sim";
  const comodatoSolicitado = radioValor("comodato").startsWith("Sim");
  document
    .getElementById("areaAgendamentoColeta")
    .classList.toggle(
      "hidden",
      sessao.obterEstado().modoAtual !== "tecnico" ||
        (!coleta && !comodatoSolicitado),
    );
  document
    .getElementById("informacoesAgendamentoColeta")
    .classList.toggle("hidden", !coleta);
  document
    .getElementById("areaBotaoPropostaAgendamento")
    .classList.toggle(
      "hidden",
      sessao.obterEstado().modoAtual !== "tecnico" ||
        (!coleta && !comodatoSolicitado),
    );
}

export function pendenciasComodatoTecnico() {
  const pendencias = [];
  if (!radioValor("comodato").startsWith("Sim")) return pendencias;
  const disponibilidade = radioValor("disponibilidadeComodato");
  if (disponibilidade === "Não") return pendencias;
  if (disponibilidade !== "Sim")
    return [
      {
        texto: "Confirme se há aparelho em comodato disponível (aba 2).",
        modo: "tecnico",
        seletor: 'input[name="disponibilidadeComodato"]',
      },
    ];
  const campos = {
    comodatoMarca: "marca do aparelho reserva",
    comodatoModelo: "modelo do aparelho reserva",
    comodatoCor: "cor do aparelho reserva",
  };
  Object.entries(campos).forEach(([id, nome]) => {
    if (!document.getElementById(id).value.trim())
      pendencias.push({
        texto: `Comodato: preencha ${nome} (aba 2).`,
        modo: "tecnico",
        seletor: `#${id}`,
      });
  });
  [
    ["comodatoFotoFrente", "frente"],
    ["comodatoFotoVerso", "verso"],
  ].forEach(([id, nome]) => {
    if (
      !document.getElementById(id).files.length &&
      !obterFotoSalva("checkin", id)
    )
      pendencias.push({
        texto: `Comodato: anexe a foto de ${nome} (aba 2).`,
        modo: "tecnico",
        seletor: `#${id}`,
      });
  });
  return pendencias;
}

export function atualizarAreaComodatoDevolucao() {
  const area = document.getElementById("areaComodatoDevolucao");
  if (!area) return;
  const mostrar =
    temComodatoDisponibilizado() &&
    sessao.obterEstado().modoAtual === "checkout";
  document
    .getElementById("controleOcorrenciaComodato")
    .classList.toggle("hidden", !mostrar);
  area.classList.toggle(
    "hidden",
    sessao.obterEstado().modoAtual !== "checkout" || ehPCAtual(),
  );
  document
    .getElementById("camposRecolhimentoComodato")
    .classList.toggle("hidden", !mostrar);
  const recolhido = document.getElementById("chkComodatoRecolhido").checked;
  document
    .getElementById("detalhesComodatoRecolhido")
    .classList.toggle("hidden", !mostrar || !recolhido);
  const solicitado = radioValor("comodato").startsWith("Sim");
  document.getElementById("statusRecolhimentoComodato").textContent = mostrar
    ? recolhido
      ? "Recolhimento registrado. Confira o estado e as fotos abaixo."
      : "Recolhimento pendente. Registre o estado e as fotos quando receber o aparelho."
    : solicitado && radioValor("disponibilidadeComodato") !== "Não"
      ? "Disponibilidade do comodato ainda não confirmada na aba 2."
      : "Nenhum aparelho em comodato disponibilizado neste atendimento.";
  const linhaRecolhimento = document.getElementById("linhaChkComodato");
  const checkboxRecolhimento = document.getElementById("chkComodatoRecolhido");
  if (linhaRecolhimento) linhaRecolhimento.classList.toggle("hidden", !mostrar);
  if (checkboxRecolhimento) checkboxRecolhimento.required = mostrar;
  document
    .querySelectorAll('input[name="comodatoEstadoDevolucao"]')
    .forEach((el, idx) => {
      el.required = mostrar && recolhido && idx === 0;
    });
  const observacao = document.getElementById("comodatoObsDevolucao");
  if (observacao) observacao.required = false;
  ["comodatoDevFrente", "comodatoDevVerso", "comodatoDevIMEI"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.required = mostrar && recolhido;
  });
  atualizarFotosReutilizadasComodato(mostrar && recolhido);
  if (!mostrar) return;
  const info = document.getElementById("infoComodatoDevolucao");
  const marca = document.getElementById("comodatoMarca").value.trim();
  const modelo = document.getElementById("comodatoModelo").value.trim();
  const cor = document.getElementById("comodatoCor").value.trim();
  const obs = document.getElementById("comodatoObservacao").value.trim();
  const linha = (titulo, valor) => {
    const div = document.createElement("div");
    const rotulo = document.createElement("strong");
    rotulo.textContent = titulo;
    div.append(rotulo, document.createTextNode(` ${valor}`));
    return div;
  };
  info.replaceChildren(
    linha(
      "Aparelho emprestado:",
      `${marca} ${modelo}${cor ? ` (${cor})` : ""}`,
    ),
    linha("Descrição na entrega do comodato:", obs || "—"),
  );
}

// Referências explícitas por posição: nunca confundir fotos do cliente e reserva.
export const fotosEntregaPorDevolucao = Object.freeze({
  comodatoDevFrente: "comodatoFotoFrente",
  comodatoDevVerso: "comodatoFotoVerso",
  comodatoDevIMEI: "comodatoFotoIMEI",
});
export function podeReutilizarFotosComodato() {
  return (
    temComodatoDisponibilizado() &&
    radioValor("comodatoEstadoDevolucao") === "OK" &&
    !document.getElementById("resolucaoAvaria").value
  );
}
export function fotoEntregaComodato(id) {
  const origem = fotosEntregaPorDevolucao[id];
  if (!origem) return null;
  const arquivo = document.getElementById(origem)?.files?.[0];
  return arquivo
    ? cacheFotosBase64.get(arquivo) || null
    : obterFotoSalva("checkin", origem);
}
export function obterFotoReutilizadaComodato(id) {
  return podeReutilizarFotosComodato() &&
    document.getElementById(`reutilizar_${id}`)?.checked
    ? fotoEntregaComodato(id)
    : null;
}
export function fotosReutilizadasComodato() {
  return Object.keys(fotosEntregaPorDevolucao).filter((id) =>
    Boolean(obterFotoReutilizadaComodato(id)),
  );
}
export function atualizarFotosReutilizadasComodato(mostrar) {
  const permitido = podeReutilizarFotosComodato();
  for (const id of Object.keys(fotosEntregaPorDevolucao)) {
    const checkbox = document.getElementById(`reutilizar_${id}`);
    const foto = fotoEntregaComodato(id);
    if (!permitido) checkbox.checked = false;
    checkbox.disabled = !permitido || !foto;
    document
      .getElementById(`opcaoReutilizar_${id}`)
      .classList.toggle("hidden", !mostrar || !permitido || !foto);
    const previa = document.getElementById(`previaReutilizar_${id}`);
    const selecionada = obterFotoReutilizadaComodato(id) || "";
    previa.classList.toggle("hidden", !selecionada);
    if (
      (previa.querySelector("img")?.getAttribute("src") || "") !== selecionada
    ) {
      previa.replaceChildren();
      if (selecionada) {
        const img = document.createElement("img");
        img.src = selecionada;
        img.alt =
          "Foto da entrega selecionada para o recolhimento sem novas avarias";
        previa.appendChild(img);
      }
    }
    const input = document.getElementById(id);
    input.required = mostrar && !selecionada;
  }
}
