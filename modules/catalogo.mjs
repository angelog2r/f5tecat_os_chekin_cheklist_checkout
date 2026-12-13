// Catálogo local independente das OS. Preços em centavos, sem estoque.
export const LIMITE_CATALOGO = 500;
export function precoCatalogoCentavos(texto) {
  if (
    typeof texto !== "string" ||
    !/^\d{1,8}(?:[.,]\d{1,2})?$/.test(texto.trim())
  )
    throw new Error(
      "Informe o preço sem milhares, com até duas casas decimais.",
    );
  const [inteiro, fracao = ""] = texto.trim().replace(",", ".").split(".");
  return Number(inteiro) * 100 + Number(fracao.padEnd(2, "0"));
}
export function validarCatalogo(lista) {
  if (!Array.isArray(lista) || lista.length > LIMITE_CATALOGO)
    throw new Error("Catálogo inválido ou acima do limite de 500 itens.");
  const ids = new Set();
  return lista.map((item) => {
    if (
      !item ||
      typeof item !== "object" ||
      typeof item.id !== "string" ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(item.id) ||
      ids.has(item.id)
    )
      throw new Error("Identificação inválida ou duplicada no catálogo.");
    ids.add(item.id);
    if (
      !["Peça", "Serviço"].includes(item.categoria) ||
      typeof item.descricao !== "string" ||
      !item.descricao.trim() ||
      item.descricao.trim().length > 200 ||
      !Number.isSafeInteger(item.precoCentavos) ||
      item.precoCentavos < 0 ||
      item.precoCentavos > 9999999999 ||
      typeof item.ativo !== "boolean" ||
      typeof item.foto !== "string" ||
      item.foto.length > 2000
    )
      throw new Error(
        "Confira categoria, descrição, preço, foto e situação do item.",
      );
    if (item.foto) {
      let url;
      try {
        url = new URL(item.foto);
      } catch {
        throw new Error("A foto deve usar um endereço HTTPS público.");
      }
      if (url.protocol !== "https:" || url.username || url.password)
        throw new Error("A foto deve usar um endereço HTTPS sem credenciais.");
    }
    return {
      id: item.id,
      categoria: item.categoria,
      descricao: item.descricao.trim(),
      precoCentavos: item.precoCentavos,
      foto: item.foto,
      ativo: item.ativo,
    };
  });
}
export function copiarItemCatalogo(item) {
  const [validado] = validarCatalogo([item]);
  if (!validado.ativo)
    throw new Error("Item inativo não pode ser adicionado à OS.");
  return {
    categoria: validado.categoria,
    descricao: validado.descricao,
    quantidade: 1,
    valor: validado.precoCentavos / 100,
  };
}
export function criarRepositorioCatalogo({ storage, chave }) {
  if (typeof chave !== "string" || !chave.endsWith("_catalogo_v1"))
    throw new Error("Chave do catálogo inválida.");
  function ler() {
    const original = storage.getItem(chave);
    if (original !== null && original.length > 1500000)
      throw new Error(
        "Catálogo local excede o limite; preserve o original antes de recuperar.",
      );
    const dados =
      original === null ? { formato: 1, itens: [] } : JSON.parse(original);
    if (dados?.formato !== 1)
      throw new Error("Formato do catálogo não reconhecido.");
    return { original, itens: validarCatalogo(dados.itens) };
  }
  function salvar(itens, originalEsperado) {
    const validos = validarCatalogo(itens);
    if (storage.getItem(chave) !== originalEsperado)
      throw new Error(
        "O catálogo mudou em outra aba. Recarregue antes de salvar.",
      );
    // setItem atômico: quota/permissão negada não deve aparentar sucesso na UI.
    storage.setItem(chave, JSON.stringify({ formato: 1, itens: validos }));
    return ler();
  }
  return Object.freeze({ ler, salvar });
}
