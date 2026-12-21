import {
  validarEvidenciasOS,
  validarTermosSnapshot,
} from "./modules/evidencias-os.mjs?v=26";
import { validarAssinaturaOS } from "./modules/assinatura-os.mjs?v=26";
import { validarFinanceiroOS } from "./modules/financeiro.mjs?v=26";
import { calcularItemOS } from "./modules/itens-orcamento.mjs?v=26";
import {
  validarOperacaoOS,
  operacaoEncerrada,
} from "./modules/operacao-os.mjs?v=26";
import { camposEntradaAparelho } from "./modules/atendimento-dados.mjs?v=26";
// Utilitários puros: nenhuma instalação global ou efeito de DOM.
// IDs operacionais independentes das chaves usadas para fotos.
function novoIdentificadorOperacional(root = globalThis) {
  if (root.crypto?.randomUUID) return root.crypto.randomUUID();
  if (!root.crypto?.getRandomValues)
    throw new Error(
      "Este navegador não permite gerar identificadores seguros. Nenhum registro foi criado.",
    );
  const bytes = root.crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

// ================= ESCAPE HTML =================
// Não escapamos "/" porque:
//   - em innerHTML, "/" é inofensivo;
//   - em URLs, seria transformado em "&#47;&#47;" e ficaria ilegível.
// Só seria necessário escapar "/" se o valor fosse interpolado dentro
// de um <script> inline — o que não é o caso aqui.
const HTML_ENTITIES = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

/**
 * Escapa caracteres especiais de HTML (&, <, >, ", ').
 * @param {*} valor
 * @returns {string}
 */
function escapeHTML(valor) {
  return String(valor == null ? "" : valor).replace(
    /[&<>"']/g,
    (ch) => HTML_ENTITIES[ch],
  );
}

// ================= SHA-256 =================
// Browser: usa `crypto.subtle` (assíncrono, exige HTTPS ou localhost).
// Node (testes): cai para `require("crypto")`.
// Se nenhum estiver disponível, lança erro — cabe ao chamador tratar.
async function sha256(texto) {
  const cripto = globalThis.crypto;
  if (cripto && cripto.subtle && cripto.subtle.digest) {
    const bytes = new TextEncoder().encode(String(texto));
    const hash = await cripto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(hash))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  if (typeof require === "function") {
    try {
      return require("crypto")
        .createHash("sha256")
        .update(String(texto))
        .digest("hex");
    } catch (_) {
      /* Sem crypto Node: a falha explícita abaixo continua sendo o fallback. */
    }
  }
  throw new Error("SHA-256 não disponível neste ambiente");
}
/* #endregion [BLOCO 01: UMD, ESCAPE HTML E SHA-256] - FIM */

/* #region [BLOCO 02: CPF E TELEFONE (VALIDAÇÃO E MÁSCARA)] - INÍCIO */
// ================= CPF =================
// Validação matemática dos dois dígitos verificadores.
// Rejeita sequências repetidas, exceto o marcador explícito de CPF não informado.
/**
 * Valida CPF pelo algoritmo módulo 11; aceita 0 ou onze zeros como não informado.
 * @param {string} valor
 * @returns {boolean}
 */
function validarCPF(valor) {
  const entrada = String(valor ?? "").trim();
  // Exceção de cadastro, não um CPF real nem uma validação fiscal.
  if (["0", "00000000000", "000.000.000-00"].includes(entrada)) return true;
  const cpf = entrada.replace(/\D/g, "");
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  let soma = 0;
  for (let i = 0; i < 9; i++) soma += Number(cpf[i]) * (10 - i);
  let d1 = (soma * 10) % 11;
  if (d1 === 10) d1 = 0;
  if (d1 !== Number(cpf[9])) return false;
  soma = 0;
  for (let i = 0; i < 10; i++) soma += Number(cpf[i]) * (11 - i);
  let d2 = (soma * 10) % 11;
  if (d2 === 10) d2 = 0;
  return d2 === Number(cpf[10]);
}

// Máscara de CPF: 000.000.000-00. Trunca em 11 dígitos e ignora o resto.
function mascaraCPF(valor) {
  const d = String(valor || "")
    .replace(/\D/g, "")
    .slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1-$2");
}

// ================= TELEFONE =================
// Máscara de telefone brasileiro: (DDD) 99999-9999 ou (DDD) 9999-9999.
//
// Comportamento com DDI:
//   - 10 ou 11 dígitos → tratado como DDD + número (não mexe)
//   - 12 ou 13 dígitos começando com "55" → remove o DDI "55" antes
//     de formatar. O DDD "55" (Santa Maria/RS) tem 10 ou 11 dígitos,
//     então não é afetado por essa regra.
function mascaraTelefone(valor) {
  let d = String(valor || "").replace(/\D/g, "");
  if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
  d = d.slice(0, 11);
  if (!d) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10)
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
/* #endregion [BLOCO 02: CPF E TELEFONE (VALIDAÇÃO E MÁSCARA)] - FIM */

/* #region [BLOCO 03: WHATSAPP, HORÁRIO COMERCIAL E TEXTO] - INÍCIO */
// ================= WHATSAPP =================
// Converte o telefone do cadastro para o formato aceito pelo wa.me:
// 55 + DDD + número, sem "+", espaços ou pontuação.
//
// Regra aplicada:
//   - 10 ou 11 dígitos → sempre prefixa "55" (país + DDD + número).
//     Isso cobre o caso do DDD 55 (Santa Maria/RS): "(55) 99999-1234"
//     vira "5555999991234" e não perde o DDI.
//   - 12 ou 13 dígitos → assume que o DDI "55" já está presente.
//     Não altera; só remove zeros à esquerda.
function normalizarWhatsapp(valor) {
  let d = String(valor || "").replace(/\D/g, "");
  d = d.replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  return d;
}

// Validação de formato. Não é possível confirmar a existência da conta
// WhatsApp sem consultar um serviço externo; aqui verificamos DDI, DDD e
// quantidade de dígitos para evitar abrir uma conversa inválida.
function whatsappValido(valor) {
  const numero = normalizarWhatsapp(valor);
  if (!/^55\d{10,11}$/.test(numero)) return false;
  const ddd = Number(numero.slice(2, 4));
  return ddd >= 11 && ddd <= 99;
}

// ================= HORÁRIO COMERCIAL =================
// Recebe uma data/hora local no formato `YYYY-MM-DDTHH:MM`.
// O atendimento da F5TEC é somente das 9h às 17h.
function horarioComercialValido(valor) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(
    String(valor || ""),
  );
  if (!m) return false;
  const ano = Number(m[1]),
    mes = Number(m[2]),
    dia = Number(m[3]);
  const hora = Number(m[4]),
    min = Number(m[5]);
  if (hora > 23 || min > 59) return false;
  const data = new Date(ano, mes - 1, dia);
  if (
    data.getFullYear() !== ano ||
    data.getMonth() !== mes - 1 ||
    data.getDate() !== dia
  )
    return false;
  const minutos = hora * 60 + min;
  return minutos >= 9 * 60 && minutos <= 17 * 60;
}

// ================= TEXTO =================
// Normaliza para busca: NFD + remove diacríticos + colapsa espaços.
// "João  da Silva" → "Joao da Silva"
function normalizarTexto(texto) {
  const str = String(texto == null ? "" : texto);
  // ASCII já está em NFD e não contém marcas diacríticas; mantenha espaços idênticos.
  if (!/[^\p{ASCII}]/u.test(str)) return str.replace(/\s+/g, " ").trim();
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
/* #endregion [BLOCO 03: WHATSAPP, HORÁRIO COMERCIAL E TEXTO] - FIM */

/* #region [BLOCO 04: PAGAMENTO, NÚMERO DE OS E EXPORTAÇÃO] - INÍCIO */
// ================= PAGAMENTO =================
/**
 * Converte string numérica (BR "1.234,56" ou EN "1234.56") para Number.
 * Retorna NaN para entrada vazia ou inválida.
 * @param {*} valor
 * @returns {number}
 */
function parseNumeroDecimal(valor) {
  let texto = String(valor == null ? "" : valor).trim();
  if (!texto) return NaN;
  // Aceita apenas notação decimal BR ou EN, sem hexadecimais/exponentes/Infinity.
  if (!/^[+-]?(?:\d+(?:[.,]\d+)?|\d{1,3}(?:\.\d{3})+,\d+)$/.test(texto))
    return NaN;
  if (texto.includes(",")) texto = texto.replace(/\./g, "").replace(",", ".");
  const numero = Number(texto);
  return Number.isFinite(numero) ? numero : NaN;
}

// Calcula total com cartão de crédito (acréscimo por taxa) e valor da parcela.
// `taxaTexto` aceita tanto "12,5" (formato BR) quanto "12.5" (formato EN).
// Também remove separador de milhar quando presente:
//   "1.234,56" → 1234.56
//   "12,5"     → 12.5
//   "12.5"     → 12.5
//   ""         → taxaValida = false (taxa tratada como 0)
function calcularPagamento(entrada) {
  const e = entrada || {};
  const totalNumero = Number(e.total);
  const total =
    Number.isFinite(totalNumero) && totalNumero >= 0 ? totalNumero : 0;
  const forma = e.forma || "";
  const parcelasNumero = Number(e.parcelas);
  const parcelas =
    Number.isInteger(parcelasNumero) &&
    parcelasNumero >= 1 &&
    parcelasNumero <= 18
      ? parcelasNumero
      : 1;

  const taxaNumero = parseNumeroDecimal(e.taxaTexto);
  const taxaValida = Number.isFinite(taxaNumero) && taxaNumero >= 0;
  const taxa = taxaValida ? taxaNumero : 0;

  let totalFinal = total;
  let acrescimo = 0;
  if (forma === "Cartão de Crédito" && taxa > 0) {
    totalFinal = total * (1 + taxa / 100);
    acrescimo = totalFinal - total;
  }

  return {
    forma,
    total,
    parcelas,
    taxa,
    taxaValida,
    acrescimo,
    totalFinal,
    valorParcela: totalFinal / parcelas,
  };
}

// ================= NÚMERO DE OS =================
// Gera o próximo número no formato AAAA-NNNN, reiniciando a contagem por ano.
// `historico` pode vir de `localStorage` — por isso o `Array.isArray` defensivo.
function proximoNumeroOS(historico, ano, ultimoReservado = 0) {
  const anoRef = ano || new Date().getFullYear();
  const lista = Array.isArray(historico) ? historico : [];
  const numeros = lista
    .map((os) => String((os && os.numero) || ""))
    .filter((n) => new RegExp("^" + anoRef + "-\\d{4,}$").test(n))
    .map((n) => parseInt(n.split("-")[1], 10) || 0);
  if (
    !Number.isSafeInteger(ultimoReservado) ||
    ultimoReservado < 0 ||
    ultimoReservado >= 9999999999
  )
    throw new Error("Sequência de OS inválida ou esgotada.");
  const proximo =
    numeros.reduce((max, n) => (n > max ? n : max), ultimoReservado) + 1;
  if (proximo > 9999999999) throw new Error("Sequência de OS esgotada.");
  return `${anoRef}-${String(proximo).padStart(4, "0")}`;
}

// Decodificador compatível com o formato URI do LZString 1.5, com orçamento
// DURANTE a expansão (não depois de alocar o resultado). A biblioteca e sua
// licença MIT permanecem em vendor/; compressão e links antigos não mudam.
function descomprimirLZLimitado(entrada, limite = 64000) {
  if (
    typeof entrada !== "string" ||
    entrada.length > 24000 ||
    !Number.isInteger(limite) ||
    limite < 1 ||
    limite > 64000
  )
    throw new Error("Link inválido.");
  entrada = entrada.replace(/ /g, "+"); // compatibilidade com query/hash legados
  const alfabeto =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$";
  let indice = 0,
    posicao = 0,
    valor = 0;
  function bits(n) {
    let resultado = 0;
    for (let i = 0; i < n; i++) {
      if (!posicao) {
        if (indice >= entrada.length)
          throw new Error("Link compactado incompleto.");
        valor = alfabeto.indexOf(entrada[indice++]);
        if (valor < 0) throw new Error("Link compactado inválido.");
        posicao = 32;
      }
      if (valor & posicao) resultado += 2 ** i;
      posicao >>= 1;
    }
    return resultado;
  }
  const primeiro = bits(2);
  if (primeiro === 2) return "";
  if (primeiro > 1) throw new Error("Link compactado inválido.");
  let w = String.fromCharCode(bits(primeiro === 0 ? 8 : 16));
  const dicionario = [0, 1, 2, w],
    partes = [w];
  let tamanho = w.length,
    quantidade = 4,
    ampliar = 4,
    largura = 3;
  for (;;) {
    let codigo = bits(largura);
    if (codigo === 2) return partes.join("");
    if (codigo === 0 || codigo === 1) {
      dicionario[quantidade++] = String.fromCharCode(
        bits(codigo === 0 ? 8 : 16),
      );
      codigo = quantidade - 1;
      ampliar--;
    }
    if (!ampliar) {
      ampliar = 2 ** largura;
      largura++;
    }
    const trecho =
      typeof dicionario[codigo] === "string"
        ? dicionario[codigo]
        : codigo === quantidade
          ? w + w[0]
          : null;
    if (trecho === null) throw new Error("Link compactado inválido.");
    if (trecho.length > limite - tamanho)
      throw new Error(
        "O conteúdo do link excede o limite de 64000 caracteres.",
      );
    tamanho += trecho.length;
    partes.push(trecho);
    dicionario[quantidade++] = w + trecho[0];
    ampliar--;
    w = trecho;
    if (!ampliar) {
      ampliar = 2 ** largura;
      largura++;
    }
  }
}

const LIMITE_FOTO_BYTES = 20 * 1024 * 1024,
  LIMITE_FOTO_PIXELS = 32000000;
function validarTamanhoFoto(arquivo) {
  if (
    !arquivo ||
    !Number.isSafeInteger(arquivo.size) ||
    arquivo.size <= 0 ||
    arquivo.size > LIMITE_FOTO_BYTES
  )
    throw new Error("Selecione uma foto de até 20 MiB.");
  if (
    arquivo.type &&
    !["image/jpeg", "image/png", "image/webp"].includes(
      arquivo.type.toLowerCase(),
    )
  )
    throw new Error(
      "Use foto JPEG, PNG ou WebP. Exporte HEIC/HEIF para JPEG antes de selecionar.",
    );
}
// Lê somente o cabeçalho, antes de entregar a imagem ao decodificador do
// navegador. Cabeçalhos enormes/truncados e formatos não suportados falham fechados.
function validarCabecalhoFoto(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tem = (i, n) => i >= 0 && i + n <= bytes.length;
  const texto = (i, n) => String.fromCharCode(...bytes.subarray(i, i + n));
  let largura = 0,
    altura = 0;
  if (
    tem(0, 24) &&
    texto(0, 8) === "\x89PNG\r\n\x1a\n" &&
    texto(12, 4) === "IHDR" &&
    v.getUint32(8) === 13
  ) {
    largura = v.getUint32(16);
    altura = v.getUint32(20);
  } else if (tem(0, 12) && texto(0, 4) === "RIFF" && texto(8, 4) === "WEBP") {
    const tipo = texto(12, 4);
    if (tipo === "VP8X" && tem(20, 10)) {
      // Animação pode ter muitos frames apesar de um canvas pequeno.
      if (bytes[20] & 2)
        throw new Error("Use uma foto estática, sem animação.");
      largura = 1 + bytes[24] + bytes[25] * 256 + bytes[26] * 65536;
      altura = 1 + bytes[27] + bytes[28] * 256 + bytes[29] * 65536;
    } else if (tipo === "VP8L" && tem(20, 5) && bytes[20] === 0x2f) {
      largura = 1 + ((bytes[21] | (bytes[22] << 8)) & 0x3fff);
      altura =
        1 +
        (((bytes[22] >> 6) | (bytes[23] << 2) | (bytes[24] << 10)) & 0x3fff);
    } else if (
      tipo === "VP8 " &&
      tem(23, 7) &&
      texto(23, 3) === "\x9d\x01\x2a"
    ) {
      largura = v.getUint16(26, true) & 0x3fff;
      altura = v.getUint16(28, true) & 0x3fff;
    }
  } else if (tem(0, 2) && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (tem(i, 4)) {
      if (bytes[i++] !== 0xff) break;
      while (tem(i, 1) && bytes[i] === 0xff) i++;
      if (!tem(i, 3)) break;
      const marcador = bytes[i++];
      if (marcador === 0xda || marcador === 0xd9) break;
      const n = v.getUint16(i);
      if (n < 2 || !tem(i, n)) break;
      if (
        [
          0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd,
          0xce, 0xcf,
        ].includes(marcador) &&
        n >= 7
      ) {
        altura = v.getUint16(i + 3);
        largura = v.getUint16(i + 5);
        break;
      }
      i += n;
    }
  }
  if (!largura || !altura)
    throw new Error(
      "Cabeçalho de foto inválido ou não suportado. Use JPEG, PNG ou WebP.",
    );
  if (
    largura > 16384 ||
    altura > 16384 ||
    largura * altura > LIMITE_FOTO_PIXELS
  )
    throw new Error(
      "A foto excede o limite de 32 megapixels. Reduza a resolução antes de selecionar.",
    );
  return { largura, altura };
}

const LIMITE_BACKUP_BYTES = 50 * 1024 * 1024;

/** Clona JSON não confiável, rejeita chaves perigosas e limita complexidade.
 * Senhas e padrões antigos são descartados, inclusive na exportação. */
function sanitizarDados(valor) {
  let nos = 0;
  function visitar(v, profundidade) {
    if (++nos > 200000 || profundidade > 20)
      throw new Error("Dados muito complexos.");
    if (v === null || typeof v === "boolean") return v;
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && v.length <= 5 * 1024 * 1024) return v;
    if (Array.isArray(v))
      return v.map((item) => visitar(item, profundidade + 1));
    if (
      !v ||
      typeof v !== "object" ||
      Object.prototype.toString.call(v) !== "[object Object]"
    )
      throw new Error("Tipo de dado inválido.");
    const copia = {};
    for (const [chave, item] of Object.entries(v)) {
      if (["__proto__", "constructor", "prototype"].includes(chave))
        throw new Error("Chave não permitida.");
      if (["senha", "senhaAbas", "sequenciaPadrao"].includes(chave)) continue;
      copia[chave] = visitar(item, profundidade + 1);
    }
    return copia;
  }
  return visitar(valor, 0);
}

/** Valida o formato das estruturas usadas pela interface. Aceita campos
 * opcionais legados, mas nunca importa parcialmente um backup inválido. */
function validarRecebimentos(valor) {
  if (!Array.isArray(valor) || valor.length > 1000)
    throw new Error("Lista de recebimentos inválida.");
  const ids = new Map(),
    estornados = new Set();
  let soma = 0;
  for (const r of valor) {
    if (
      !r ||
      typeof r !== "object" ||
      typeof r.id !== "string" ||
      !/^[a-zA-Z0-9-]{1,80}$/.test(r.id) ||
      ids.has(r.id) ||
      !Number.isSafeInteger(r.centavos) ||
      r.centavos === 0 ||
      !["PIX", "Dinheiro", "Cartão de Crédito"].includes(r.forma) ||
      typeof r.data !== "string" ||
      !Number.isFinite(Date.parse(r.data))
    )
      throw new Error("Recebimento inválido.");
    if (r.centavos < 0) {
      const original = ids.get(r.estornoDe);
      if (
        !original ||
        original.centavos <= 0 ||
        original.centavos !== -r.centavos ||
        original.forma !== r.forma ||
        estornados.has(r.estornoDe)
      )
        throw new Error("Estorno inválido.");
      estornados.add(r.estornoDe);
    } else if (r.estornoDe != null)
      throw new Error("Estorno deve ter valor negativo.");
    soma += r.centavos;
    if (!Number.isSafeInteger(soma) || soma < 0)
      throw new Error("Total de recebimentos inválido.");
    ids.set(r.id, r);
  }
  return valor.map((r) => ({
    id: r.id,
    centavos: r.centavos,
    forma: r.forma,
    data: r.data,
    ...(r.estornoDe ? { estornoDe: r.estornoDe } : {}),
  }));
}

function validarHistorico(valor) {
  if (!Array.isArray(valor) || valor.length > 2000)
    throw new Error("Esperada uma lista com até 2000 OS.");
  const lista = sanitizarDados(valor),
    numeros = new Set();
  const objeto = (v) =>
    v !== null && typeof v === "object" && !Array.isArray(v);
  const exigir = (condicao, campo) => {
    if (!condicao) throw new Error(`Campo inválido: ${campo}.`);
  };
  const texto = (v) => typeof v === "string" && v.length <= 20000;
  const numero = (v) => typeof v === "number" && Number.isFinite(v) && v >= 0;
  function campos(obj, tipos, caminho) {
    exigir(objeto(obj), caminho);
    for (const [chave, tipo] of Object.entries(tipos)) {
      if (obj[chave] == null) continue;
      exigir(tipo(obj[chave]), `${caminho}.${chave}`);
    }
  }
  function itens(registros, caminho) {
    exigir(Array.isArray(registros) && registros.length <= 5000, caminho);
    for (const r of registros) {
      exigir(objeto(r), caminho);
      exigir(["Peça", "Serviço"].includes(r.categoria), `${caminho}.categoria`);
      exigir(texto(r.descricao), `${caminho}.descricao`);
      exigir(
        Number.isInteger(r.quantidade) && r.quantidade > 0,
        `${caminho}.quantidade`,
      );
      exigir(
        numero(r.valor) && Number.isFinite(r.valor * r.quantidade),
        `${caminho}.valor`,
      );
      if (r.desconto != null) {
        try {
          calcularItemOS(r);
        } catch {
          exigir(false, `${caminho}.desconto`);
        }
      }
      campos(
        r,
        {
          selecionado: (v) => typeof v === "boolean",
          custoRepassado: (v) => typeof v === "boolean",
          origem: texto,
          chave: texto,
          id: (v) => texto(v) || numero(v),
        },
        caminho,
      );
    }
  }
  const textos = (nomes) =>
    Object.fromEntries(nomes.split(" ").map((n) => [n, texto]));
  const listaTextos = (v) => Array.isArray(v) && v.every(texto);
  for (const os of lista) {
    exigir(
      objeto(os) &&
        typeof os.numero === "string" &&
        /^\d{4}-\d{4,10}$/.test(os.numero),
      "numero",
    );
    exigir(!numeros.has(os.numero), "numero duplicado");
    numeros.add(os.numero);
    campos(os, textos("status criadoEm atualizadoEm observacaoPDF"), "OS");
    if (os.encerradoEm != null)
      exigir(
        typeof os.encerradoEm === "string" &&
          Number.isFinite(Date.parse(os.encerradoEm)),
        "OS.encerradoEm",
      );
    const secoes = {
      cliente: textos("nome cpf telefone telefoneAdicional"),
      aparelho: textos(
        "marca modelo cor tipo defeito observacao possuiAcessorios acessorios situacaoAcessorios observacaoAcessorios",
      ),
      entrega: textos(
        "servico endereco referencia dataHora agendamentoConfirmado dataHoraColetaTecnico origemNovaData clienteConfirmouAgendamento",
      ),
      checkout: {
        formatoComprovantePDF: (v) => ["", "a4", "58mm"].includes(v),
        solicitacaoPDF: (v) => ["", "Sim", "Não"].includes(v),
        ...textos(
          "confirmacaoAparelhoTestado confirmacaoComodatoRecolhido tipoEntregaFinal enderecoEntregaFinal dataHoraAgendamento servicosRealizados preferenciaPDF situacaoAcessoriosSaida observacaoAcessoriosSaida origemAgendamentoEntrega respostaAgendamentoEntrega",
        ),
        aparelhoTestado: (v) => typeof v === "boolean",
        pagamentoRecebido: (v) => typeof v === "boolean",
        financeiroAprovado: (v) => typeof v === "boolean",
        laudoSaidaSalvoLocal: (v) => typeof v === "boolean",
        laudoSaidaEnviado: (v) => typeof v === "boolean",
        resumoFinalEnviado: (v) => typeof v === "boolean",
        saidaPorEscolha: listaTextos,
        servicosAutomaticos: (v) => typeof v === "boolean",
      },
      pagamento: {
        ...textos("forma valorTroco"),
        parcelas: (v) => Number.isInteger(v) && v >= 1 && v <= 18,
        taxa: numero,
        acrescimo: numero,
        total: numero,
        precisaTroco: (v) => typeof v === "boolean",
      },
      diagnostico: {
        ...textos("statusReparo solucaoRecomendada solucaoCustom"),
        defeitos: listaTextos,
        naoTestados: listaTextos,
        ok: numero,
      },
      diagnosticoSaida: {
        defeitos: listaTextos,
        naoTestados: listaTextos,
        ok: numero,
      },
      comodato: {
        ...textos("disponibilidade marca modelo cor observacao"),
        solicitado: (v) => typeof v === "boolean",
        disponivel: (v) => typeof v === "boolean",
        recolhido: (v) => typeof v === "boolean",
        devolucao: objeto,
      },
      preOrcamento: {
        prioridades: listaTextos,
        observacao: texto,
        enviado: (v) => typeof v === "boolean",
        salvoLocal: (v) => typeof v === "boolean",
      },
      fotos: {},
      checklist: { perfil: (v) => ["movel", "pc"].includes(v) },
      triagem: {},
    };
    for (const [secao, tipos] of Object.entries(secoes)) {
      if (os[secao] == null) os[secao] = {};
      campos(os[secao], tipos, secao);
    }
    for (const { chave, limite } of camposEntradaAparelho) {
      const valor = os.aparelho[chave];
      if (valor != null)
        exigir(
          typeof valor === "string" && valor.length <= limite,
          `aparelho.${chave}`,
        );
    }
    for (const valores of [
      os.triagem,
      os.checklist.hw || {},
      os.checklist.out || {},
    ]) {
      exigir(
        objeto(valores) && Object.values(valores).every(texto),
        "triagem/checklist",
      );
    }
    if (os.comodato.devolucao)
      campos(
        os.comodato.devolucao,
        {
          ...textos("estado observacao"),
          fotosReutilizadas: (v) =>
            Array.isArray(v) &&
            v.length <= 3 &&
            v.every((id) =>
              [
                "comodatoDevFrente",
                "comodatoDevVerso",
                "comodatoDevIMEI",
              ].includes(id),
            ),
        },
        "comodato.devolucao",
      );
    if (os.termosSnapshot != null)
      os.termosSnapshot = validarTermosSnapshot(os.termosSnapshot);
    if (os.evidencias != null)
      os.evidencias = validarEvidenciasOS(
        os.evidencias,
        (dados) => validarHistorico([{ ...dados, numero: os.numero }])[0],
      );
    if (os.assinatura != null)
      os.assinatura = validarAssinaturaOS(os.assinatura);
    if (os.financeiro != null)
      os.financeiro = validarFinanceiroOS(os.financeiro, os);
    if (os.venda != null) {
      const v = os.venda;
      exigir(
        objeto(v) &&
          typeof v.dataVenda === "string" &&
          Number.isFinite(Date.parse(v.dataVenda)) &&
          typeof v.forma === "string" &&
          Number.isInteger(v.parcelas) &&
          v.parcelas >= 1 &&
          v.parcelas <= 18 &&
          Array.isArray(v.itens) &&
          Number.isSafeInteger(v.custoRepassadoCentavos) &&
          v.custoRepassadoCentavos >= 0 &&
          Number.isSafeInteger(v.lucroMaoDeObraCentavos) &&
          v.lucroMaoDeObraCentavos >= 0 &&
          Number.isSafeInteger(v.totalCentavos) &&
          v.totalCentavos ===
            v.custoRepassadoCentavos + v.lucroMaoDeObraCentavos,
        "venda",
      );
      itens(v.itens, "venda.itens");
    }
    if (os.registros == null) os.registros = [];
    itens(os.registros, "registros");
    if (os.preOrcamento.registrosOriginais != null)
      itens(
        os.preOrcamento.registrosOriginais,
        "preOrcamento.registrosOriginais",
      );
    if (os.preOrcamento.registrosCancelados != null)
      itens(
        os.preOrcamento.registrosCancelados,
        "preOrcamento.registrosCancelados",
      );
    if (os.preOrcamento.escolhasCliente != null) {
      campos(
        os.preOrcamento.escolhasCliente,
        {
          analisouDiagnostico: (v) => typeof v === "boolean",
          observacao: texto,
          formaPagamento: texto,
          itensSelecionados: listaTextos,
          itensAdiados: listaTextos,
        },
        "preOrcamento.escolhasCliente",
      );
    }
    for (const etapa of ["checkin", "checkout"]) {
      const fotos = os.fotos[etapa];
      if (fotos != null)
        exigir(
          Array.isArray(fotos) &&
            fotos.length <= 100 &&
            fotos.every(
              (f) =>
                typeof f === "string" &&
                /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(
                  f,
                ),
            ),
          `fotos.${etapa}`,
        );
    }
    if (os.fotos.indices != null) {
      exigir(objeto(os.fotos.indices), "fotos.indices");
      for (const indices of Object.values(os.fotos.indices))
        exigir(
          objeto(indices) &&
            Object.values(indices).every(
              (n) => Number.isInteger(n) && n >= 0 && n < 100,
            ),
          "fotos.indices",
        );
    }
    if (os.workflow != null) {
      campos(
        os.workflow,
        {
          ...textos(
            "decisaoTaxaDiagnostico referenciaAceite localidadeDeslocamento comodatoUnidade comodatoKit resolucaoAvaria motivoResolucaoAvaria",
          ),
          desistenciaSemRecebimento: (v) => typeof v === "boolean",
          confirmacaoRecebimentoExplicita: (v) => typeof v === "boolean",
          aparelhoRecebido: (v) => typeof v === "boolean",
          comodatoEntregue: (v) => typeof v === "boolean",
        },
        "workflow",
      );
      exigir(
        ["", "cobrar", "isentar", undefined].includes(
          os.workflow.decisaoTaxaDiagnostico,
        ),
        "decisão de diagnóstico",
      );
      exigir(
        ["", "km", "local", undefined].includes(
          os.workflow.localidadeDeslocamento,
        ),
        "localidade",
      );
      exigir(
        ["", "pendente", "resolvida", undefined].includes(
          os.workflow.resolucaoAvaria,
        ),
        "resolução de avaria",
      );
      if (os.workflow.recebimentos != null)
        os.workflow.recebimentos = validarRecebimentos(
          os.workflow.recebimentos,
        );
    }
    if (os.status === "Negada") os.status = "Reprovado";
    validarOperacaoOS(os.operacao);
    if (
      operacaoEncerrada(os) &&
      os.operacao?.paradas?.at(-1) &&
      !os.operacao.paradas.at(-1).fim
    )
      throw new Error("OS encerrada não pode ter parada ativa.");
  }
  return lista;
}

export {
  novoIdentificadorOperacional,
  escapeHTML,
  sha256,
  validarCPF,
  mascaraCPF,
  mascaraTelefone,
  normalizarWhatsapp,
  whatsappValido,
  horarioComercialValido,
  normalizarTexto,
  parseNumeroDecimal,
  calcularPagamento,
  proximoNumeroOS,
  sanitizarDados,
  validarHistorico,
  validarRecebimentos,
  LIMITE_BACKUP_BYTES,
  descomprimirLZLimitado,
  validarTamanhoFoto,
  validarCabecalhoFoto,
  LIMITE_FOTO_BYTES,
  LIMITE_FOTO_PIXELS,
};
