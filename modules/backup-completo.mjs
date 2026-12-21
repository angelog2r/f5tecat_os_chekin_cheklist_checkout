import {
  exigirSemTransacaoLocal,
  exigirSemRecuperacaoPendente,
} from "./transacao-local.mjs?v=26";
import {
  validarGestaoLocal,
  gestaoVazia,
  chaveGestaoLocal,
} from "./gestao-local.mjs?v=26";
import { validarClientes } from "./clientes-importacao.mjs?v=26";
// Backup dos dados SALVOS, incluindo os bytes das fotos da OS (não links temporários).
// Não inclui credenciais do aparelho, rascunhos nem conteúdo remoto de fotos do catálogo.
import {
  validarHistorico,
  sha256,
  LIMITE_BACKUP_BYTES,
  validarCabecalhoFoto,
} from "../utils.mjs?v=26";
import { validarCatalogo } from "./catalogo.mjs?v=26";
import { validarLancamentos } from "./financeiro.mjs?v=26";
import { validarRevendas } from "./revenda.mjs?v=26";

export function chavesBackupCompleto(base) {
  return [
    base,
    base + "_catalogo_v1",
    base + "_financeiro_v1",
    base + ":sequencias",
    base + "_clientes_v1",
    chaveGestaoLocal(base),
    base + "_revendas_v1",
  ];
}
export function lerBaseCompleta(storage, base) {
  exigirSemTransacaoLocal(storage, base);
  exigirSemRecuperacaoPendente(storage, base);
  return chavesBackupCompleto(base).map((k) => storage.getItem(k));
}
function sequencias(valor) {
  if (!valor || Array.isArray(valor) || typeof valor !== "object")
    throw new Error("Contador de OS inválido.");
  const copia = {};
  for (const [ano, numero] of Object.entries(valor)) {
    if (
      !/^\d{4}$/.test(ano) ||
      !Number.isSafeInteger(numero) ||
      numero < 0 ||
      numero > 9999999999
    )
      throw new Error("Contador de OS inválido.");
    copia[ano] = numero;
  }
  return copia;
}
function lista(raw, validar) {
  const obj = raw === null ? { formato: 1, itens: [] } : JSON.parse(raw);
  if (obj?.formato !== 1) throw new Error("Formato local desconhecido.");
  return validar(obj.itens);
}
// CRC dos blocos PNG detecta corrupção também depois do cabeçalho.
const crcPngTabela = Uint32Array.from({ length: 256 }, (_, n) => {
  let valor = n;
  for (let bit = 0; bit < 8; bit++)
    valor = valor & 1 ? 0xedb88320 ^ (valor >>> 1) : valor >>> 1;
  return valor >>> 0;
});
function validarPngCompleto(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let posicao = 8,
    imagem = false,
    fim = false;
  while (posicao + 12 <= bytes.length) {
    const tamanho = view.getUint32(posicao);
    const inicio = posicao + 4;
    const fimDados = inicio + 4 + tamanho;
    if (fimDados + 4 > bytes.length)
      throw new Error(
        "Foto PNG truncada: não pôde ser decodificada com segurança.",
      );
    let crc = 0xffffffff;
    for (let i = inicio; i < fimDados; i++)
      crc = crcPngTabela[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    if ((crc ^ 0xffffffff) >>> 0 !== view.getUint32(fimDados))
      throw new Error(
        "Integridade da foto PNG inválida: não pôde ser decodificada com segurança.",
      );
    const tipo = String.fromCharCode(...bytes.subarray(inicio, inicio + 4));
    if (tipo === "IDAT") imagem = true;
    if (tipo === "IEND") {
      if (tamanho !== 0 || fimDados + 4 !== bytes.length)
        throw new Error(
          "Final da foto PNG inválido: não pôde ser decodificada com segurança.",
        );
      fim = true;
      break;
    }
    posicao = fimDados + 4;
  }
  if (!imagem || !fim)
    throw new Error(
      "Foto PNG incompleta: não pôde ser decodificada com segurança.",
    );
}
function conferirFotos(ordens) {
  let fotos = 0;
  const registros = ordens.flatMap((os) => [
    os,
    ...[os.evidencias?.entrada?.dados, os.evidencias?.saida?.dados].filter(
      Boolean,
    ),
  ]);
  for (const os of registros) {
    for (const etapa of ["checkin", "checkout"])
      for (const foto of os.fotos?.[etapa] || []) {
        // Verifica toda a codificação base64 em blocos, sem duplicar a foto inteira.
        // O cabeçalho é inspecionado separadamente; isso não decodifica a imagem.
        const dados = foto.split(",")[1];
        const png = foto.startsWith("data:image/png;base64,");
        const completos = png
          ? new Uint8Array(Math.floor((dados.length * 3) / 4))
          : null;
        let escritos = 0;
        for (let i = 0; i < dados.length; i += 65536) {
          const bloco = atob(dados.slice(i, i + 65536));
          if (completos) {
            for (let j = 0; j < bloco.length; j++)
              completos[escritos++] = bloco.charCodeAt(j);
          }
        }
        const bytes = atob(dados.slice(0, 349528));
        validarCabecalhoFoto(Uint8Array.from(bytes, (c) => c.charCodeAt(0)));
        if (completos) validarPngCompleto(completos.subarray(0, escritos));
        fotos++;
      }
  }
  return fotos;
}
function validarPayload(p) {
  if (!p || typeof p !== "object")
    throw new Error("Conteúdo de backup inválido.");
  const ordens = validarHistorico(p.ordens);
  conferirFotos(ordens);
  const gestaoLocal = validarGestaoLocal(p.gestaoLocal ?? gestaoVazia());
  const clientes = validarClientes(p.clientes ?? []);
  const ids = new Set(clientes.map((c) => c.id));
  if (
    [
      ...gestaoLocal.aparelhos,
      ...gestaoLocal.vinculos,
      ...gestaoLocal.contratos,
    ].some((a) => !ids.has(a.clienteId))
  )
    throw new Error(
      "Gestão local contém vínculo com cliente ausente da agenda.",
    );
  return {
    ordens,
    catalogo: validarCatalogo(p.catalogo),
    manuais: validarLancamentos(p.manuais),
    clientes,
    sequencias: sequencias(p.sequencias),
    gestaoLocal,
    revendas: validarRevendas(p.revendas ?? []),
  };
}
export async function criarBackupCompleto(raws, versao) {
  const payload = validarPayload({
    ordens: raws[0] === null ? [] : JSON.parse(raws[0]),
    catalogo: lista(raws[1], validarCatalogo),
    manuais: lista(raws[2], validarLancamentos),
    sequencias: raws[3] === null ? {} : JSON.parse(raws[3]),
    clientes: lista(raws[4] ?? null, validarClientes),
    gestaoLocal: raws[5] == null ? gestaoVazia() : JSON.parse(raws[5]),
    revendas: lista(raws[6] ?? null, validarRevendas),
  });
  const resultado = {
    formato: "f5tec-completo",
    versao: 4,
    aplicativo: versao,
    criadoEm: new Date().toISOString(),
    fotos: conferirFotos(payload.ordens),
    payload,
    sha256: await sha256(JSON.stringify(payload)),
  };
  if (
    new TextEncoder().encode(JSON.stringify(resultado)).length >
    LIMITE_BACKUP_BYTES
  )
    throw new Error(
      "Backup completo excede o limite de 50 MiB; nenhum arquivo incompleto foi gerado.",
    );
  return resultado;
}
export async function validarBackupCompleto(entrada) {
  if (
    entrada?.formato !== "f5tec-completo" ||
    ![1, 2, 3, 4].includes(entrada.versao) ||
    typeof entrada.sha256 !== "string" ||
    !/^[a-f0-9]{64}$/.test(entrada.sha256)
  )
    throw new Error("Formato de backup completo inválido.");
  if (
    new TextEncoder().encode(JSON.stringify(entrada)).length >
    LIMITE_BACKUP_BYTES
  )
    throw new Error("Backup excede o limite de 50 MiB.");
  if ((await sha256(JSON.stringify(entrada.payload))) !== entrada.sha256)
    throw new Error(
      "Integridade do backup inválida. Nenhum dado foi restaurado.",
    );
  const payload = validarPayload(entrada.payload);
  if (conferirFotos(payload.ordens) !== entrada.fotos)
    throw new Error("Contagem de fotos não confere.");
  return payload;
}
function normalizarEsperado(esperado) {
  if (!Array.isArray(esperado) || esperado.length < 4 || esperado.length > 7)
    throw new Error("Snapshot de restauração inválido.");
  return [...esperado, ...Array(7 - esperado.length).fill(null)];
}
export function exigirBaseInalterada(storage, base, esperado) {
  if (
    JSON.stringify(lerBaseCompleta(storage, base)) !==
    JSON.stringify(normalizarEsperado(esperado))
  )
    throw new Error(
      "A base mudou durante a operação. Atualize e tente novamente; nada foi substituído.",
    );
}
function aplicar(storage, chaves, valores) {
  chaves.forEach((k, i) => {
    if (valores[i] === null) storage.removeItem(k);
    else storage.setItem(k, valores[i]);
  });
}
// Journal com valores anteriores, escrito ANTES de qualquer substituição. Em caso de
// encerramento inesperado, o boot reverte o conjunto, em vez de aceitar metade da restauração.
export function recuperarRestauracaoCompleta(storage, base) {
  const chave = base + ":restauracao-completa",
    raw = storage.getItem(chave);
  if (raw === null) return false;
  const dados = JSON.parse(raw);
  if (
    ![1, 2, 3, 4].includes(dados?.versao) ||
    !Array.isArray(dados.antes) ||
    dados.antes.length < 4 ||
    dados.antes.length > 7 ||
    dados.antes.some((v) => v !== null && typeof v !== "string")
  )
    throw new Error(
      "Journal de restauração inválido. Preserve os dados locais antes de recuperar.",
    );
  aplicar(
    storage,
    chavesBackupCompleto(base).slice(0, dados.antes.length),
    dados.antes,
  );
  storage.removeItem(chave);
  return true;
}
export function restaurarBaseCompleta(storage, base, payload, esperado) {
  esperado = normalizarEsperado(esperado);
  const p = validarPayload(payload),
    chaves = chavesBackupCompleto(base),
    chave = base + ":restauracao-completa";
  if (storage.getItem(chave) !== null)
    throw new Error(
      "Existe uma restauração interrompida. Recarregue para recuperar antes de continuar.",
    );
  exigirBaseInalterada(storage, base, esperado);
  // Sequências jamais retrocedem ao restaurar um backup antigo.
  const contadores = sequencias(
    esperado[3] === null ? {} : JSON.parse(esperado[3]),
  );
  for (const [ano, n] of Object.entries(p.sequencias))
    contadores[ano] = Math.max(contadores[ano] || 0, n);
  const anteriores =
    esperado[0] === null ? [] : validarHistorico(JSON.parse(esperado[0]));
  for (const os of [...anteriores, ...p.ordens]) {
    const m = /^(\d{4})-(\d+)$/.exec(os.numero);
    if (m) contadores[m[1]] = Math.max(contadores[m[1]] || 0, Number(m[2]));
  }
  const novos = [
    JSON.stringify(p.ordens),
    JSON.stringify({ formato: 1, itens: p.catalogo }),
    JSON.stringify({ formato: 1, itens: p.manuais }),
    JSON.stringify(contadores),
    JSON.stringify({ formato: 1, itens: p.clientes }),
    JSON.stringify(p.gestaoLocal),
    JSON.stringify({ formato: 1, itens: p.revendas }),
  ];
  storage.setItem(chave, JSON.stringify({ versao: 4, antes: esperado }));
  try {
    aplicar(storage, chaves, novos);
    storage.removeItem(chave);
  } catch {
    try {
      recuperarRestauracaoCompleta(storage, base);
    } catch {
      throw new Error(
        "Restauração interrompida. Não continue editando; recarregue para recuperar o conjunto anterior. O journal foi preservado.",
      );
    }
    throw new Error(
      "Restauração cancelada; conjunto anterior recuperado. Verifique o espaço e as permissões do navegador.",
    );
  }
  return p;
}
