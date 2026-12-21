// Converte reais não negativos em centavos inteiros com arredondamento decimal.
// A leitura é pura: não migra nem regrava os valores históricos.
export function reaisParaCentavos(valor, quantidade = 1) {
  const numero = Number(valor);
  if (
    !Number.isFinite(numero) ||
    numero < 0 ||
    !Number.isSafeInteger(quantidade) ||
    quantidade < 0
  )
    return NaN;
  const [mantissa, expoente = "0"] = String(numero).toLowerCase().split("e");
  const [inteira, fracao = ""] = mantissa.split(".");
  let numerador = BigInt(inteira + fracao) * BigInt(quantidade) * 100n;
  const escala = fracao.length - Number(expoente);
  let denominador = 1n;
  if (escala > 0) denominador = 10n ** BigInt(escala);
  else if (escala < 0) numerador *= 10n ** BigInt(-escala);
  const resultado = (numerador + denominador / 2n) / denominador;
  return resultado <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(resultado) : NaN;
}

// Desconto monetário no total da linha, nunca por unidade ou percentual.
// Registros antigos sem desconto mantêm seu cálculo original.
export function calcularItemOS(item) {
  if (
    !item ||
    !Number.isSafeInteger(item.quantidade) ||
    item.quantidade < 1 ||
    typeof item.valor !== "number" ||
    !Number.isFinite(item.valor) ||
    item.valor < 0
  )
    throw new Error("Quantidade ou preço do item inválido.");
  const brutoCentavos = reaisParaCentavos(item.valor, item.quantidade);
  const desconto = item.desconto ?? 0;
  const descontoCentavos = reaisParaCentavos(desconto);
  if (
    !Number.isSafeInteger(brutoCentavos) ||
    typeof desconto !== "number" ||
    !Number.isFinite(desconto) ||
    desconto < 0 ||
    !Number.isSafeInteger(descontoCentavos) ||
    Math.abs(desconto * 100 - descontoCentavos) > 0.000001 ||
    descontoCentavos > brutoCentavos
  )
    throw new Error(
      "Desconto inválido: use reais com até duas casas, entre zero e o valor total da linha.",
    );
  return {
    brutoCentavos,
    descontoCentavos,
    totalCentavos: brutoCentavos - descontoCentavos,
  };
}
// A forma de exibição legada continua intacta; resumos em centavos evitam
// multiplicar preços decimais em ponto flutuante antes do arredondamento.
export function centavosItemOS(item) {
  return calcularItemOS(item).totalCentavos;
}
export function totalItemOS(item) {
  return item.desconto == null || item.desconto === 0
    ? item.quantidade * item.valor
    : calcularItemOS(item).totalCentavos / 100;
}
export function descricaoItemOS(item) {
  if (!item.desconto) return item.descricao;
  const desconto = calcularItemOS(item).descontoCentavos / 100;
  return `${item.descricao} (desconto na linha: ${desconto.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })})`;
}

// Normalização apenas para sugestões/apresentação; nunca mescla linhas financeiras.
export const chaveDescricao = (texto) =>
  String(texto)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.;]+$/, "");
export function descricoesUnicas(lista) {
  const vistos = new Set();
  return lista
    .map((v) => v.trim().replace(/\s+/g, " "))
    .filter((v) => {
      const k = chaveDescricao(v);
      if (!k || vistos.has(k)) return false;
      vistos.add(k);
      return true;
    });
}
