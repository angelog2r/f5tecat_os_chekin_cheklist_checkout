import { gestaoVazia } from "./gestao-local.mjs?v=26";
import {
  criarBackupCompleto,
  lerBaseCompleta,
  exigirBaseInalterada,
  restaurarBaseCompleta,
} from "./backup-completo.mjs?v=26";

export const BASE_PRINCIPAL = "f5tec_os_history_v1";
export const BASE_ANTERIOR = "f5tec_darktech_os_history_v1";
function semJournal(storage) {
  for (const base of [BASE_PRINCIPAL, BASE_ANTERIOR])
    if (storage.getItem(base + ":restauracao-completa") !== null)
      throw new Error(
        "Há recuperação interrompida. Preserve os dados e conclua a recuperação antes de unificar.",
      );
}
function canonico(v) {
  if (Array.isArray(v))
    return JSON.stringify(v.map((x) => JSON.parse(canonico(x))));
  if (v && typeof v === "object")
    return JSON.stringify(
      Object.fromEntries(
        Object.keys(v)
          .sort()
          .map((k) => [k, JSON.parse(canonico(v[k]))]),
      ),
    );
  return JSON.stringify(v);
}
function unir(a, b, campo, tipo, conflitos) {
  const itens = new Map(a.map((v) => [v[campo], v]));
  for (const v of b) {
    const anterior = itens.get(v[campo]);
    if (anterior && canonico(anterior) !== canonico(v))
      conflitos.push(`${tipo}: ${v[campo]}`);
    else if (!anterior) itens.set(v[campo], v);
  }
  return [...itens.values()];
}
export async function planejarUnificacao(storage, versao = "1.26.0") {
  semJournal(storage);
  const antesPrincipal = lerBaseCompleta(storage, BASE_PRINCIPAL);
  const antesAnterior = lerBaseCompleta(storage, BASE_ANTERIOR);
  const principal = await criarBackupCompleto(antesPrincipal, versao);
  const anterior = await criarBackupCompleto(antesAnterior, versao);
  const a = principal.payload,
    b = anterior.payload,
    conflitos = [];
  const payload = {
    ordens: unir(a.ordens, b.ordens, "numero", "OS", conflitos),
    catalogo: unir(a.catalogo, b.catalogo, "id", "Catálogo", conflitos),
    manuais: unir(a.manuais, b.manuais, "id", "Lançamento manual", conflitos),
    clientes: unir(a.clientes, b.clientes, "id", "Cliente", conflitos),
    sequencias: { ...a.sequencias },
    gestaoLocal: gestaoVazia(),
  };
  for (const lista of Object.keys(gestaoVazia()).filter((k) => k !== "formato"))
    payload.gestaoLocal[lista] = unir(
      a.gestaoLocal[lista],
      b.gestaoLocal[lista],
      ["vinculos", "avaliacoes"].includes(lista) ? "numero" : "id",
      "Gestão local/" + lista,
      conflitos,
    );
  for (const [ano, n] of Object.entries(b.sequencias))
    payload.sequencias[ano] = Math.max(payload.sequencias[ano] || 0, n);
  // Passa a união pelos mesmos limites/validadores do backup/restauração normal.
  let combinado = null;
  if (!conflitos.length) {
    try {
      combinado = await criarBackupCompleto(
        [
          JSON.stringify(payload.ordens),
          JSON.stringify({ formato: 1, itens: payload.catalogo }),
          JSON.stringify({ formato: 1, itens: payload.manuais }),
          JSON.stringify(payload.sequencias),
          JSON.stringify({ formato: 1, itens: payload.clientes }),
          JSON.stringify(payload.gestaoLocal),
        ],
        versao,
      );
    } catch (e) {
      conflitos.push("Limite/validação da união: " + e.message);
    }
  }
  exigirBaseInalterada(storage, BASE_PRINCIPAL, antesPrincipal);
  exigirBaseInalterada(storage, BASE_ANTERIOR, antesAnterior);
  return {
    antesPrincipal,
    antesAnterior,
    principal,
    anterior,
    combinado,
    conflitos,
  };
}
export function conferirPlano(storage, plano) {
  semJournal(storage);
  exigirBaseInalterada(storage, BASE_PRINCIPAL, plano.antesPrincipal);
  exigirBaseInalterada(storage, BASE_ANTERIOR, plano.antesAnterior);
}
export async function aplicarUnificacao(storage, plano) {
  conferirPlano(storage, plano);
  if (plano.conflitos.length || !plano.combinado)
    throw new Error(
      "Há identificadores com conteúdo diferente. Nenhuma OS foi renumerada, somada ou sobrescrita.",
    );
  // Recalcula a partir das bases, não aceita um payload alterado na prévia.
  const atual = await planejarUnificacao(storage, plano.combinado.aplicativo);
  conferirPlano(storage, plano);
  return restaurarBaseCompleta(
    storage,
    BASE_PRINCIPAL,
    atual.combinado.payload,
    plano.antesPrincipal,
  );
}
