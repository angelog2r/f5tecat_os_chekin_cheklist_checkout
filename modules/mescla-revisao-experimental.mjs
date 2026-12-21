// Mesclagem de três versões exclusivamente experimentais. Não grava dados.
// Conflitos no mesmo identificador exigem escolha explícita; o relógio de um
// aparelho não é prova suficiente para descartar automaticamente outra edição.
function serializar(valor, ancestrais = new Set()) {
  if (valor === null || typeof valor === "string" || typeof valor === "boolean")
    return JSON.stringify(valor);
  if (typeof valor === "number" && Number.isFinite(valor))
    return JSON.stringify(valor);
  if (!valor || typeof valor !== "object" || ancestrais.has(valor))
    throw new Error("Registro não é JSON válido.");
  if (
    !Array.isArray(valor) &&
    Object.getPrototypeOf(valor) !== Object.prototype
  )
    throw new Error("Registro não é JSON válido.");
  ancestrais.add(valor);
  const resultado = Array.isArray(valor)
    ? `[${Array.from(valor, (item) => serializar(item, ancestrais)).join(",")}]`
    : `{${Object.keys(valor)
        .sort()
        .map(
          (chave) =>
            `${JSON.stringify(chave)}:${serializar(valor[chave], ancestrais)}`,
        )
        .join(",")}}`;
  ancestrais.delete(valor);
  return resultado;
}

function indexar(lista) {
  if (!Array.isArray(lista) || lista.length > 5000)
    throw new Error("Lista inválida.");
  const mapa = new Map();
  for (const registro of lista) {
    if (
      !registro ||
      Array.isArray(registro) ||
      typeof registro !== "object" ||
      typeof registro.id !== "string" ||
      !registro.id.trim() ||
      registro.id.length > 200 ||
      !Number.isSafeInteger(registro.updatedAt) ||
      registro.updatedAt < 0 ||
      typeof registro.tombstone !== "boolean" ||
      mapa.has(registro.id)
    )
      throw new Error("Registro de lista inválido ou duplicado.");
    mapa.set(registro.id, { registro, texto: serializar(registro) });
  }
  return mapa;
}

export function mesclarListasExperimentais(base, atual, edicao) {
  const anterior = indexar(base),
    remoto = indexar(atual),
    local = indexar(edicao);
  const ids = new Set([...anterior.keys(), ...remoto.keys(), ...local.keys()]);
  const resultado = [];
  for (const id of ids) {
    const b = anterior.get(id),
      r = remoto.get(id),
      l = local.get(id);
    // Remoção física não é uma exclusão: ela precisa de tombstone para que não
    // seja confundida com uma lista incompleta ou com uma edição desatualizada.
    if (b && (!r || !l))
      throw new Error(`Registro ${id} ausente; use tombstone.`);
    const rMudou = r?.texto !== b?.texto,
      lMudou = l?.texto !== b?.texto;
    if (rMudou && lMudou && r?.texto !== l?.texto)
      throw new Error(`Conflito no registro ${id}; revisão manual necessária.`);
    const escolhido = lMudou ? l : r;
    if (escolhido) resultado.push(structuredClone(escolhido.registro));
  }
  return resultado;
}
