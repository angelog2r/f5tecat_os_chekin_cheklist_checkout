import { totalItemOS } from "../itens-orcamento.mjs?v=26";
// dialogos: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  ehPCAtual,
  HORARIO_MAX,
  HORARIO_MIN,
  normalizarWhatsapp,
  whatsappValido,
} from "./contexto.mjs?v=26";

export const fmtMoeda = (v) =>
  !Number.isFinite(Number(v ?? 0))
    ? "A definir"
    : Number(v ?? 0).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      });

export const fmtPct = (v) =>
  Number(v || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

export const fmtData = (iso) => {
  try {
    return new Date(iso).toLocaleString("pt-BR");
  } catch {
    return iso || "";
  }
};

export const registrosSelecionados = () =>
  estado.registrosOS.filter((r) => r.selecionado !== false);

export const totalCat = (cat) =>
  registrosSelecionados()
    .filter((r) => r.categoria === cat)
    .reduce((t, r) => {
      const total = t + totalItemOS(r);
      return Number.isSafeInteger(Math.round(total * 100)) ? total : NaN;
    }, 0);

export const radioValor = (n) => {
  // Respostas antigas de reserva não se aplicam ao perfil PC, mesmo ocultas.
  if (n === "comodato" && ehPCAtual()) return "Não";
  const el = document.querySelector(
    `input[name="${n}"]:checked, select[name="${n}"]`,
  );
  return el?.value || "Não informado";
};

export function respostaEmNegritoWhatsApp(valor) {
  const texto = String(valor || "")
    .replace(/\*/g, "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return `*${texto || "—"}*`;
}

export const formatarMensagemWhatsApp = (texto) =>
  String(texto)
    .replace(
      /(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\uFE0E|\uFE0F|\u200D|\u20E3|[\u{E0020}-\u{E007F}])/gu,
      (c, i, original) =>
        c === "⭐" || (c === "\uFE0F" && original[i - 1] === "⭐") ? c : "",
    )
    .replace(/[ \t]+\n/g, "\n");

export function obterDiaSemanaLocal(valor) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}$/.exec(valor);
  if (!m) return "";
  const ano = Number(m[1]),
    mes = Number(m[2]),
    dia = Number(m[3]);
  const data = new Date(ano, mes - 1, dia);
  if (
    data.getFullYear() !== ano ||
    data.getMonth() !== mes - 1 ||
    data.getDate() !== dia
  )
    return "";
  return data.toLocaleDateString("pt-BR", { weekday: "long" });
}

export function formatarDataHoraLocal(valor) {
  if (!valor) return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(valor);
  if (m) {
    const diaSemana = obterDiaSemanaLocal(valor);
    if (diaSemana)
      return `${diaSemana}, ${m[3]}/${m[2]}/${m[1]} às ${m[4]}:${m[5]}`;
  }
  return valor;
}

export function horarioComercial(horario) {
  if (!horario || !/^\d{2}:\d{2}$/.test(horario)) return false;
  const h = Number(horario.slice(0, 2)),
    m = Number(horario.slice(3, 5));
  if (h > 23 || m > 59) return false;
  const minutos = h * 60 + m;
  return minutos >= HORARIO_MIN * 60 && minutos <= HORARIO_MAX * 60;
}

export function mostrarOpcoesDialogo(mensagem, titulo, opcoes) {
  return new Promise((resolve) => {
    const dlg = document.getElementById("dialogoModal");
    dlg.classList.toggle("dialogo-reiniciar", titulo === "Novo Atendimento");
    const focoAnterior = document.activeElement;
    document.getElementById("dialogoTitulo").textContent = titulo;
    document.getElementById("dialogoMensagem").textContent = mensagem;
    const container = document.getElementById("dialogoBotoes");
    container.replaceChildren();
    opcoes.forEach((op) => {
      const btn = document.createElement("button");
      btn.type = "submit";
      btn.value = op.valor;
      btn.textContent = op.label;
      if (op.primario) btn.classList.add("btn-primary");
      container.appendChild(btn);
    });
    dlg.returnValue = "";
    const h = () => {
      dlg.removeEventListener("close", h);
      if (focoAnterior?.focus && document.contains(focoAnterior)) {
        try {
          focoAnterior.focus();
        } catch {
          /* Foco anterior pode ter sido removido; não interromper o fechamento. */
        }
      }
      resolve(dlg.returnValue);
    };
    dlg.addEventListener("close", h);
    dlg.showModal();
  });
}

export const mostrarAlerta = (msg, titulo) =>
  mostrarOpcoesDialogo(msg, titulo || "Aviso", [
    { valor: "ok", label: "OK", primario: true },
  ]);

export async function confirmarAcao(msg, titulo, ok, cancel) {
  const r = await mostrarOpcoesDialogo(msg, titulo || "Confirmar", [
    { valor: "cancel", label: cancel || "Cancelar" },
    { valor: "ok", label: ok || "Confirmar", primario: true },
  ]);
  return r === "ok";
}

export function getWhatsappCliente() {
  const raw = document.getElementById("telefone")?.value || "";
  return whatsappValido(raw) ? normalizarWhatsapp(raw) : null;
}
