import { camposEntradaAparelho } from "./atendimento-dados.mjs?v=12";
// Contratos dos campos: sem janela, armazenamento ou efeitos no import.
// Estado, posse, permissões e transições continuam sob coordenação do núcleo.
export function coletarCamposRascunho(document) {
  const dados = { fields: {}, radios: {}, checks: {} };
  document
    .querySelectorAll(
      "#formOS input[id], #formOS select[id], #formOS textarea[id]",
    )
    .forEach((el) => {
      if (
        el.closest("[data-fora-rascunho]") ||
        el.id === "senha" ||
        ["file", "radio", "checkbox"].includes(el.type)
      )
        return;
      dados.fields[el.id] = el.value;
    });
  document
    .querySelectorAll("#formOS input[type=radio]:checked")
    .forEach((el) => {
      dados.radios[el.name] = el.value;
    });
  document.querySelectorAll("#formOS input[type=checkbox]").forEach((el) => {
    if (el.id) dados.checks[el.id] = el.checked;
  });
  return dados;
}

export function validarConteudoRascunho(
  dados,
  { validarHistorico, validarRecebimentos, parse },
) {
  if (!dados || typeof dados !== "object" || Array.isArray(dados))
    throw new Error("Rascunho inválido.");
  for (const [grupo, tipo] of [
    ["fields", "string"],
    ["radios", "string"],
    ["checks", "boolean"],
  ]) {
    const valores = dados[grupo] || {};
    if (
      typeof valores !== "object" ||
      Array.isArray(valores) ||
      Object.values(valores).some(
        (v) => typeof v !== tipo || (tipo === "string" && v.length > 20000),
      )
    ) {
      throw new Error("Campos do rascunho inválidos.");
    }
  }
  for (const { id, limite } of camposEntradaAparelho) {
    if (dados.fields?.[id]?.length > limite)
      throw new Error("Dados de entrada do aparelho excedem o limite.");
  }
  const registrosValidados = validarHistorico([
    { numero: "2000-0001", registros: dados.registrosOS || [] },
  ])[0].registros;
  const canceladosValidados = validarHistorico([
    { numero: "2000-0001", registros: dados.registrosCancelados || [] },
  ])[0].registros;
  if (dados.fields?.recebimentosJSON) {
    try {
      validarRecebimentos(parse(dados.fields.recebimentosJSON));
    } catch {
      throw new Error("Rascunho de recebimentos inválido.");
    }
  }
  return { registrosValidados, canceladosValidados };
}

// Chamar somente após validar o conteúdo, antes das projeções/regras de negócio.
export function restaurarCamposRascunho(
  document,
  dados,
  escapeCSS,
  prepararPerfil = () => {},
) {
  Object.entries(dados.fields || {}).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (
      el &&
      el.closest("#formOS") &&
      el.id !== "senha" &&
      !["file", "checkbox", "radio"].includes(el.type) &&
      typeof val === "string"
    )
      el.value = val;
  });
  prepararPerfil();
  Object.entries(dados.radios || {}).forEach(([name, val]) => {
    const el = document.querySelector(
      `input[name="${escapeCSS(name)}"][value="${escapeCSS(val)}"]`,
    );
    if (el?.closest("#formOS") && typeof val === "string") el.checked = true;
  });
  if (!dados.fields?.statusReparo && dados.radios?.statusReparo) {
    document.getElementById("statusReparo").value =
      dados.radios.statusReparo === "Negada"
        ? "Reprovado"
        : dados.radios.statusReparo;
  }
  Object.entries(dados.checks || {}).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (
      el?.closest("#formOS") &&
      el.type === "checkbox" &&
      typeof val === "boolean"
    )
      el.checked = val;
  });
}
