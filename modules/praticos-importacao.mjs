import {
  lerCSVClientes,
  lerXLSXClientes,
} from "./clientes-importacao.mjs?v=26";
import { parseNumeroDecimal, proximoNumeroOS } from "../utils.mjs?v=26";

export const CAMPOS_OS_PRATICOS = Object.freeze([
  ["numero", "Número da OS (obrigatório)"],
  ["cliente", "Cliente"],
  ["telefone", "Telefone do cliente"],
  ["cpf", "CPF do cliente"],
  ["marca", "Marca do aparelho"],
  ["modelo", "Modelo do aparelho"],
  ["defeito", "Defeito relatado"],
  ["valor", "Valor informado (não significa pagamento recebido)"],
  ["status", "Status"],
  ["etapa", "Etapa atual"],
  ["criadoEm", "Data de criação"],
  ["atualizadoEm", "Data de atualização"],
  ["observacao", "Observação"],
]);

function conferirMatriz(linhas) {
  if (
    !Array.isArray(linhas) ||
    linhas.length < 2 ||
    linhas.length > 5001 ||
    linhas.some(
      (linha) =>
        !Array.isArray(linha) ||
        linha.length > 100 ||
        linha.some(
          (celula) => typeof celula !== "string" || celula.length > 4000,
        ),
    )
  )
    throw new Error(
      "Arquivo exige cabeçalho e até 5.000 linhas, 100 colunas e 4.000 caracteres por célula.",
    );
  return linhas;
}

export function lerCSVPraticOS(texto, separador) {
  return lerCSVClientes(texto, separador);
}

export function lerXLSXPraticOS(bytes, DOMParser) {
  return lerXLSXClientes(bytes, DOMParser);
}

function lerData(texto) {
  const s = String(texto || "").trim();
  if (!s) return "";
  let data;
  const br =
    /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(
      s,
    );
  if (br) {
    const [, d, m, a, h = "0", min = "0", seg = "0"] = br;
    if (+h > 23 || +min > 59 || +seg > 59) throw new Error("data inválida");
    data = new Date(+a, +m - 1, +d, +h, +min, +seg);
    if (
      data.getFullYear() !== +a ||
      data.getMonth() !== +m - 1 ||
      data.getDate() !== +d
    )
      throw new Error("data inválida");
  } else if (
    /^\d{1,6}(?:\.\d+)?$/.test(s) &&
    Number(s) > 0 &&
    Number(s) < 100000
  ) {
    // Número serial Excel (base 1899-12-30), incluindo fração de hora.
    data = new Date(Date.UTC(1899, 11, 30) + Number(s) * 86400000);
  } else {
    data = new Date(s);
    if (!Number.isFinite(data.getTime())) throw new Error("data inválida");
  }
  return data.toISOString();
}

export function planejarImportacaoPraticOS(
  linhas,
  mapa,
  existentes,
  sequencias = {},
) {
  conferirMatriz(linhas);
  if (!mapa || typeof mapa !== "object")
    throw new Error("Mapeamento inválido.");
  const mapeamento = Object.fromEntries(
    CAMPOS_OS_PRATICOS.map(([campo]) => [campo, mapa[campo] ?? -1]),
  );
  const usados = new Set();
  for (const [campo] of CAMPOS_OS_PRATICOS) {
    const indice = mapeamento[campo];
    if (!Number.isInteger(indice) || indice < -1 || indice >= linhas[0].length)
      throw new Error("Mapeamento de coluna inválido.");
    if (indice >= 0 && usados.has(indice))
      throw new Error("Não mapeie a mesma coluna para dois campos.");
    if (indice >= 0) usados.add(indice);
  }
  if (mapeamento.numero < 0)
    throw new Error("Mapeie a coluna do número da OS.");
  const numerosAtuais = new Set(existentes.map((os) => os.numero));
  const referenciasAtuais = new Set(
    existentes
      .map((os) => os.origemImportacaoPraticOS?.numeroOriginal)
      .filter((numero) => typeof numero === "string")
      .map((numero) => numero.normalize("NFKC").toUpperCase()),
  );
  const numerosArquivo = new Set();
  const referenciasArquivo = new Set();
  const numerosOriginaisValidos = new Set(
    linhas
      .slice(1)
      .map((linha) => String(linha[mapeamento.numero] || "").trim())
      .filter((numero) => /^\d{4}-\d{4,10}$/.test(numero)),
  );
  const contadores =
    sequencias && typeof sequencias === "object" ? sequencias : {};
  const importadas = [],
    ignoradas = [];
  let somaArquivoCentavos = 0,
    somaImportadaCentavos = 0,
    valoresValidosNoArquivo = 0;
  const desconhecidas = linhas[0]
    .map((cabecalho, indice) => ({ cabecalho, indice }))
    .filter(({ indice }) => !usados.has(indice));

  linhas.slice(1).forEach((linha, indiceLinha) => {
    const numeroLinha = indiceLinha + 2;
    const valorBruto =
      mapeamento.valor >= 0 ? String(linha[mapeamento.valor] || "").trim() : "";
    const valor = valorBruto ? parseNumeroDecimal(valorBruto) : NaN;
    if (
      Number.isFinite(valor) &&
      valor >= 0 &&
      Number.isSafeInteger(Math.round(valor * 100))
    ) {
      const cents = Math.round(valor * 100);
      if (!Number.isSafeInteger(somaArquivoCentavos + cents))
        throw new Error("Total de valores do arquivo excede o limite seguro.");
      somaArquivoCentavos += cents;
      valoresValidosNoArquivo++;
    }
    try {
      const numeroOriginal = String(linha[mapeamento.numero] || "").trim();
      if (!numeroOriginal)
        throw new Error("número original da OS não informado");
      if (numeroOriginal.length > 200)
        throw new Error("número original excede o tamanho permitido");
      const referencia = numeroOriginal.normalize("NFKC").toUpperCase();
      if (referenciasAtuais.has(referencia))
        throw new Error("OS PraticOS já importada; não foi duplicada");
      if (referenciasArquivo.has(referencia))
        throw new Error("número original duplicado no próprio arquivo");
      const numeroPraticOSValido = /^\d{4}-\d{4,10}$/.test(numeroOriginal);
      if (numeroPraticOSValido && numerosAtuais.has(numeroOriginal))
        throw new Error("OS já existe no histórico; não foi sobrescrita");
      const dadoValor = mapeamento.valor >= 0 && valorBruto ? valor : NaN;
      if (
        valorBruto &&
        (!Number.isFinite(dadoValor) ||
          dadoValor < 0 ||
          !Number.isSafeInteger(Math.round(dadoValor * 100)))
      )
        throw new Error("valor inválido");
      const ler = (campo) =>
        mapeamento[campo] >= 0
          ? String(linha[mapeamento[campo]] || "").trim()
          : "";
      const criadoEm = lerData(ler("criadoEm"));
      const atualizadoEm = lerData(ler("atualizadoEm"));
      let numero = numeroOriginal;
      if (!numeroPraticOSValido) {
        const ano = criadoEm
          ? new Date(criadoEm).getFullYear()
          : new Date().getFullYear();
        const ultimoReservado = contadores[ano] ?? 0;
        if (
          !Number.isSafeInteger(ultimoReservado) ||
          ultimoReservado < 0 ||
          ultimoReservado >= 9999999999
        )
          throw new Error(
            "Contador local de OS inválido; preserve os dados e revise o backup.",
          );
        const reservadas = [...numerosOriginaisValidos].map((numero) => ({
          numero,
        }));
        numero = proximoNumeroOS(
          [...existentes, ...importadas.map((item) => item.os), ...reservadas],
          ano,
          ultimoReservado,
        );
      }
      if (numerosAtuais.has(numero) || numerosArquivo.has(numero))
        throw new Error("número interno já existe; gere uma nova prévia");
      const etapa = ler("etapa");
      const observacao = ler("observacao");
      const notas = [etapa && `Etapa PraticOS: ${etapa}`, observacao]
        .filter(Boolean)
        .join("\n");
      const valorCentavos = Number.isFinite(dadoValor)
        ? Math.round(dadoValor * 100)
        : null;
      const valorNormalizado =
        valorCentavos === null ? NaN : valorCentavos / 100;
      const os = {
        numero,
        status: ler("status"),
        ...(criadoEm ? { criadoEm } : {}),
        ...(atualizadoEm ? { atualizadoEm } : {}),
        cliente: {
          nome: ler("cliente"),
          ...(ler("telefone") ? { telefone: ler("telefone") } : {}),
          ...(ler("cpf") ? { cpf: ler("cpf") } : {}),
        },
        aparelho: {
          ...(ler("marca") ? { marca: ler("marca") } : {}),
          ...(ler("modelo") ? { modelo: ler("modelo") } : {}),
          ...(ler("defeito") ? { defeito: ler("defeito") } : {}),
        },
        ...(notas ? { observacaoPDF: notas } : {}),
        registros:
          valorCentavos === null
            ? []
            : [
                {
                  categoria: "Serviço",
                  descricao:
                    "Valor informado no arquivo PraticOS (pagamento não confirmado)",
                  quantidade: 1,
                  valor: valorNormalizado,
                },
              ],
        fotos: {},
        origemImportacaoPraticOS: { numeroOriginal, etapa },
      };
      if (
        os.cliente.nome.length > 200 ||
        os.aparelho.marca?.length > 200 ||
        os.aparelho.modelo?.length > 200 ||
        os.aparelho.defeito?.length > 20000 ||
        notas.length > 20000
      )
        throw new Error("campo excede o tamanho permitido");
      numerosArquivo.add(numero);
      referenciasArquivo.add(referencia);
      if (valorCentavos !== null) somaImportadaCentavos += valorCentavos;
      importadas.push({ linha: numeroLinha, os, valorCentavos });
    } catch (erro) {
      ignoradas.push({ linha: numeroLinha, motivo: erro.message });
    }
  });
  return {
    importadas,
    ignoradas,
    desconhecidas,
    linhasArquivo: linhas.length - 1,
    somaArquivoCentavos,
    somaImportadaCentavos,
    valoresValidosNoArquivo,
    totalValoresDiferem: somaArquivoCentavos !== somaImportadaCentavos,
  };
}
