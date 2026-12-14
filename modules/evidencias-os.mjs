import {
  itensHardwareDaOS,
  camposEntradaAparelho,
} from "./atendimento-dados.mjs?v=26";
const copiar = (v) => JSON.parse(JSON.stringify(v));
const CAMPOS = [
  "cliente",
  "aparelho",
  "triagem",
  "checklist",
  "fotos",
  "comodato",
  "checkout",
  "diagnostico",
  "diagnosticoSaida",
];
const instante = (v) =>
  typeof v === "string" &&
  /^\d{4}-\d{2}-\d{2}T/.test(v) &&
  Number.isFinite(Date.parse(v));
function snapshot(os, etapa, data) {
  const dados = {};
  for (const k of CAMPOS) if (os[k] !== undefined) dados[k] = copiar(os[k]);
  // Lista positiva: nunca copiar senha/padrão nem propriedades de acesso legadas.
  dados.aparelho = Object.fromEntries(
    [
      "tipo",
      "marca",
      "modelo",
      "cor",
      "imei",
      "serie",
      "defeito",
      "observacao",
      "possuiAcessorios",
      "acessorios",
      "situacaoAcessorios",
      "observacaoAcessorios",
      ...camposEntradaAparelho.map((c) => c.chave),
    ]
      .filter((k) => os.aparelho?.[k] !== undefined)
      .map((k) => [k, os.aparelho[k]]),
  );
  const chave = etapa === "entrada" ? "checkin" : "checkout";
  dados.fotos = {
    [chave]: copiar(os.fotos?.[chave] || []),
    indices: { [chave]: copiar(os.fotos?.indices?.[chave] || {}) },
  };
  dados.checklist = {
    perfil: os.checklist?.perfil || "movel",
    [etapa === "entrada" ? "hw" : "out"]: copiar(
      os.checklist?.[etapa === "entrada" ? "hw" : "out"] || {},
    ),
  };
  if (etapa === "entrada") {
    delete dados.checkout;
    delete dados.diagnosticoSaida;
  }
  return { capturadoEm: data, origem: "primeira-confirmacao-local", dados };
}
function completo(os, etapa) {
  const prefixo = etapa === "entrada" ? "hw" : "out",
    chave = etapa === "entrada" ? "checkin" : "checkout";
  return (
    itensHardwareDaOS(os).every((_, i) =>
      ["OK", "Defeito", "Não Testado"].includes(
        os.checklist?.[prefixo]?.[`${prefixo}_${i}`],
      ),
    ) && os.fotos?.[chave]?.length > 0
  );
}
export function congelarEvidenciasOS(os, anterior, data) {
  if (!instante(data)) throw new Error("Data da evidência inválida.");
  const evidencias = anterior?.evidencias
    ? copiar(anterior.evidencias)
    : { versao: 1 };
  // Pré-check-in não é confirmação física. Não reconstruir uma data passada.
  if (
    !evidencias.entrada &&
    os.workflow?.aparelhoRecebido === true &&
    completo(os, "entrada")
  )
    evidencias.entrada = snapshot(os, "entrada", data);
  if (
    !evidencias.saida &&
    os.workflow?.aparelhoRecebido === true &&
    (os.checkout?.laudoSaidaEnviado === true ||
      os.checkout?.laudoSaidaSalvoLocal === true) &&
    completo(os, "saida")
  )
    evidencias.saida = snapshot(os, "saida", data);
  if (evidencias.entrada || evidencias.saida) os.evidencias = evidencias;
  return os;
}
export function validarEvidenciasOS(valor, validarDados) {
  if (valor == null) return undefined;
  if (valor.versao !== 1 || (!valor.entrada && !valor.saida))
    throw new Error("Evidência congelada inválida.");
  const resultado = { versao: 1 };
  for (const etapa of ["entrada", "saida"]) {
    const s = valor[etapa];
    if (s == null) continue;
    if (
      !instante(s.capturadoEm) ||
      s.origem !== "primeira-confirmacao-local" ||
      !s.dados ||
      Array.isArray(s.dados) ||
      Object.keys(s.dados).some((k) => !CAMPOS.includes(k))
    )
      throw new Error("Snapshot de evidência inválido.");
    const validado = validarDados(s.dados);
    resultado[etapa] = {
      capturadoEm: s.capturadoEm,
      origem: s.origem,
      dados: Object.fromEntries(
        Object.keys(s.dados).map((k) => [k, validado[k]]),
      ),
    };
  }
  return resultado;
}
export function validarTermosSnapshot(s) {
  if (s == null) return undefined;
  if (
    typeof s.versao !== "string" ||
    !/^termos-local-\d+\.\d+\.\d+$/.test(s.versao) ||
    !instante(s.capturadoEm) ||
    typeof s.texto !== "string" ||
    !s.texto.trim() ||
    s.texto.length > 30000
  )
    throw new Error("Snapshot de termos inválido.");
  return { versao: s.versao, capturadoEm: s.capturadoEm, texto: s.texto };
}
