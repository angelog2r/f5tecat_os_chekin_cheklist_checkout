import { recuperarJournalBaseNuvem } from "./nuvem-bases.mjs?v=26";
import { exigirSemRecuperacaoPendente } from "./transacao-local.mjs?v=26";
import { validarHistorico } from "../utils.mjs?v=26";
import {
  carimboNuvem,
  validarEstadoNuvem,
} from "./nuvem-sincronizacao.mjs?v=26";
const chaves = (base) => [base, base + ":nuvem-sync", base + ":sequencias"];
function aplicar(storage, base, valores) {
  chaves(base).forEach((k, i) => {
    if (valores[i] === null) storage.removeItem(k);
    else storage.setItem(k, valores[i]);
  });
}
export function recuperarJournalNuvem(storage, base) {
  const chave = base + ":nuvem-journal",
    raw = storage.getItem(chave);
  if (raw === null) return false;
  const j = JSON.parse(raw);
  if (
    j?.versao !== 1 ||
    !Array.isArray(j.antes) ||
    j.antes.length !== 3 ||
    j.antes.some((v) => v !== null && typeof v !== "string")
  )
    throw new Error("Journal da nuvem inválido. Preserve os originais.");
  aplicar(storage, base, j.antes);
  storage.removeItem(chave);
  return true;
}
export async function recuperarNuvemNoInicio(root, base) {
  let raw;
  try {
    raw = [
      base + ":nuvem-journal",
      base + "_catalogo_v1:nuvem-journal",
      base + "_financeiro_v1:nuvem-journal",
      base + "_clientes_v1:nuvem-journal",
    ].some((k) => root.localStorage.getItem(k) !== null);
  } catch {
    return;
  }
  if (!raw) return;
  if (!root.navigator.locks?.request)
    throw new Error(
      "Reabra em navegador com Web Locks para recuperar o cache da nuvem.",
    );
  await root.navigator.locks.request(base, () => {
    recuperarJournalNuvem(root.localStorage, base);
    for (const tipo of ["catalogo", "manuais", "clientes"])
      recuperarJournalBaseNuvem(root.localStorage, base, tipo);
  });
}
export function criarPersistenciaNuvem(storage, base) {
  if (typeof base !== "string" || !base.includes(":cloud:"))
    throw new Error("Sincronização só pode gravar em cache isolado da nuvem.");
  function lerLocal() {
    exigirSemRecuperacaoPendente(storage, base);
    return validarHistorico(JSON.parse(storage.getItem(base) || "[]"));
  }
  return Object.freeze({
    lerLocal,
    lerEstado() {
      exigirSemRecuperacaoPendente(storage, base);
      const raw = storage.getItem(base + ":nuvem-sync");
      return raw === null ? null : validarEstadoNuvem(JSON.parse(raw));
    },
    gravarEstado(s) {
      exigirSemRecuperacaoPendente(storage, base);
      storage.setItem(
        base + ":nuvem-sync",
        JSON.stringify(validarEstadoNuvem(s)),
      );
    },
    async aplicarLocal(dados, s, esperado) {
      exigirSemRecuperacaoPendente(storage, base);
      const antes = chaves(base).map((k) => storage.getItem(k)),
        raw = antes[0];
      if (
        (await carimboNuvem(validarHistorico(JSON.parse(raw || "[]")))) !==
          esperado ||
        storage.getItem(base) !== raw
      )
        throw new Error(
          "A base local mudou antes da aplicação. Cópia atual preservada.",
        );
      const validos = validarHistorico(dados),
        estado = validarEstadoNuvem(s),
        seq = JSON.parse(antes[2] || "{}");
      if (
        !seq ||
        Array.isArray(seq) ||
        typeof seq !== "object" ||
        Object.entries(seq).some(
          ([ano, n]) =>
            !/^\d{4}$/.test(ano) ||
            !Number.isSafeInteger(n) ||
            n < 0 ||
            n > 9999999999,
        )
      )
        throw new Error("Contador local inválido.");
      for (const os of [...validos, ...JSON.parse(raw || "[]")]) {
        const [ano, n] = os.numero.split("-");
        seq[ano] = Math.max(seq[ano] || 0, Number(n));
      }
      if (chaves(base).some((k, i) => storage.getItem(k) !== antes[i]))
        throw new Error("Cache mudou em outra aba. Nada foi aplicado.");
      const journal = base + ":nuvem-journal";
      if (storage.getItem(journal) !== null)
        throw new Error(
          "Existe uma aplicação interrompida; recarregue para recuperar.",
        );
      exigirSemRecuperacaoPendente(storage, base);
      storage.setItem(journal, JSON.stringify({ versao: 1, antes }));
      try {
        aplicar(storage, base, [
          JSON.stringify(validos),
          JSON.stringify(estado),
          JSON.stringify(seq),
        ]);
        storage.removeItem(journal);
      } catch {
        try {
          recuperarJournalNuvem(storage, base);
        } catch {
          throw new Error(
            "Aplicação interrompida. Recarregue para recuperar; journal preservado.",
          );
        }
        throw new Error(
          "Falha de gravação. Cache anterior recuperado; originais preservados.",
        );
      }
    },
  });
}
