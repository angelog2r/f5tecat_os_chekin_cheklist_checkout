import { validarClientes } from "./clientes-importacao.mjs?v=15";
// Backup dos dados SALVOS, incluindo os bytes das fotos da OS (não links temporários).
// Não inclui credenciais do aparelho, rascunhos nem conteúdo remoto de fotos do catálogo.
import {
  validarHistorico,
  sha256,
  LIMITE_BACKUP_BYTES,
  validarCabecalhoFoto,
} from "../utils.mjs?v=15";
import { validarCatalogo } from "./catalogo.mjs?v=15";
import { validarLancamentos } from "./financeiro.mjs?v=15";

export function chavesBackupCompleto(base) {
  return [
    base,
    base + "_catalogo_v1",
    base + "_financeiro_v1",
    base + ":sequencias",
    base + "_clientes_v1",
  ];
}
export function lerBaseCompleta(storage, base) {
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
        // Decodifica o cabeçalho, não apenas a sintaxe de uma URL; recusa dados falsos.
        const bytes = atob(foto.split(",")[1].slice(0, 349528));
        validarCabecalhoFoto(Uint8Array.from(bytes, (c) => c.charCodeAt(0)));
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
  return {
    ordens,
    catalogo: validarCatalogo(p.catalogo),
    manuais: validarLancamentos(p.manuais),
    clientes: validarClientes(p.clientes ?? []),
    sequencias: sequencias(p.sequencias),
  };
}
export async function criarBackupCompleto(raws, versao) {
  const payload = validarPayload({
    ordens: raws[0] === null ? [] : JSON.parse(raws[0]),
    catalogo: lista(raws[1], validarCatalogo),
    manuais: lista(raws[2], validarLancamentos),
    sequencias: raws[3] === null ? {} : JSON.parse(raws[3]),
    clientes: lista(raws[4] ?? null, validarClientes),
  });
  const resultado = {
    formato: "f5tec-completo",
    versao: 2,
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
    ![1, 2].includes(entrada.versao) ||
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
export function exigirBaseInalterada(storage, base, esperado) {
  if (
    JSON.stringify(lerBaseCompleta(storage, base)) !==
    JSON.stringify(esperado.length === 4 ? [...esperado, null] : esperado)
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
    ![1, 2].includes(dados?.versao) ||
    !Array.isArray(dados.antes) ||
    ![4, 5].includes(dados.antes.length) ||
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
  if (esperado.length === 4) esperado = [...esperado, null];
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
  ];
  storage.setItem(chave, JSON.stringify({ versao: 2, antes: esperado }));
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
