import { validarCPF } from "../utils.mjs?v=26";
import { unzipSync } from "../vendor/fflate.mjs";
export function validarClientes(lista) {
  if (!Array.isArray(lista) || lista.length > 5000)
    throw new Error("Agenda de clientes inválida ou acima de 5.000 registros.");
  const ids = new Set();
  return lista.map((c) => {
    if (
      !c ||
      typeof c.id !== "string" ||
      !/^[a-zA-Z0-9_-]{1,100}$/.test(c.id) ||
      ids.has(c.id)
    )
      throw new Error("Identificação de cliente inválida/duplicada.");
    ids.add(c.id);
    for (const [k, limite] of [
      ["nome", 200],
      ["cpf", 14],
      ["telefone", 30],
      ["telefoneAdicional", 30],
      ["endereco", 500],
    ])
      if (typeof c[k] !== "string" || c[k].length > limite)
        throw new Error("Campos do cliente inválidos.");
    if (
      c.email != null &&
      (typeof c.email !== "string" ||
        c.email.length > 254 ||
        (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)))
    )
      throw new Error("E-mail do cliente inválido.");
    const cpf = c.cpf.replace(/\D/g, "");
    if (!c.nome.trim() || !cpf || (cpf !== "0" && !validarCPF(cpf)))
      throw new Error("Nome ou CPF inválido. Use 0 para CPF não informado.");
    for (const tel of [c.telefone, c.telefoneAdicional])
      if (tel.trim() && !/^\d{10,13}$/.test(tel.replace(/\D/g, "")))
        throw new Error(
          "Telefone inválido; use 10 a 13 dígitos ou deixe vazio.",
        );
    return {
      id: c.id,
      nome: c.nome.trim(),
      cpf,
      telefone: c.telefone.trim(),
      telefoneAdicional: c.telefoneAdicional.trim(),
      endereco: c.endereco.trim(),
      ...(c.email != null ? { email: c.email.trim() } : {}),
    };
  });
}
function conferirMatriz(linhas) {
  if (
    linhas.length < 2 ||
    linhas.length > 5001 ||
    linhas.some(
      (l) =>
        l.length > 100 ||
        l.some((c) => typeof c !== "string" || c.length > 4000),
    )
  )
    throw new Error(
      "Planilha exige cabeçalho e até 5.000 linhas, 100 colunas e 4.000 caracteres por célula.",
    );
  return linhas;
}
export function lerCSVClientes(texto, separador) {
  if (typeof texto !== "string" || texto.length > 5000000)
    throw new Error("CSV inválido ou acima de 5 MB.");
  texto = texto.replace(/^\uFEFF/, "");
  if (separador === undefined) {
    const primeira = texto.split(/\r?\n/, 1)[0];
    separador =
      primeira.split(";").length > primeira.split(",").length ? ";" : ",";
  }
  if (![",", ";", "\t"].includes(separador))
    throw new Error("Separador inválido.");
  const linhas = [];
  let linha = [],
    campo = "",
    aspas = false,
    fechado = false;
  const salvar = () => {
    linha.push(campo);
    if (linha.some((c) => c.trim())) linhas.push(linha);
    linha = [];
    campo = "";
    fechado = false;
  };
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (aspas) {
      if (c === '"') {
        if (texto[i + 1] === '"') {
          campo += '"';
          i++;
        } else {
          aspas = false;
          fechado = true;
        }
      } else campo += c;
    } else if (c === '"') {
      if (campo || fechado) throw new Error("Aspas CSV fora de posição.");
      aspas = true;
    } else if (c === separador) {
      linha.push(campo);
      campo = "";
      fechado = false;
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      salvar();
    } else {
      if (fechado && !/\s/.test(c)) throw new Error("Conteúdo após aspas CSV.");
      if (!fechado) campo += c;
    }
    if (campo.length > 4000 || linha.length > 100 || linhas.length > 5001)
      throw new Error("CSV acima dos limites de linhas/colunas/células.");
  }
  if (aspas) throw new Error("CSV com aspas não fechadas.");
  salvar();
  return conferirMatriz(linhas);
}
// Leitura XLSX local, sem fórmulas/macros/links externos. Limites verificados
// no diretório ZIP ANTES de descomprimir os poucos XMLs permitidos.
export function lerXLSXClientes(bytes, DOMParser) {
  if (!(bytes instanceof Uint8Array) || bytes.length > 5000000)
    throw new Error("XLSX inválido ou acima de 5 MB.");
  let soma = 0,
    entradas = 0;
  const arquivos = unzipSync(bytes, {
    filter(f) {
      if (++entradas > 1000) throw new Error("XLSX com arquivos demais.");
      const aceitar =
        /^xl\/(?:workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/sheet\d+\.xml)$/.test(
          f.name,
        );
      if (aceitar) {
        soma += f.originalSize;
        if (f.originalSize > 6000000 || soma > 12000000)
          throw new Error("XLSX descomprimido excede 12 MB.");
      }
      return aceitar;
    },
  });
  function xml(path) {
    const data = arquivos[path];
    if (!data) throw new Error("Estrutura XLSX incompleta.");
    const texto = new TextDecoder("utf-8", { fatal: true }).decode(data);
    if (/<!DOCTYPE|<!ENTITY/i.test(texto))
      throw new Error("DTD/entidades não são permitidas.");
    const doc = new DOMParser().parseFromString(texto, "application/xml");
    if (doc.getElementsByTagName("parsererror").length)
      throw new Error("XML de planilha inválido.");
    return doc;
  }
  const todos = (n, tag) => [...n.getElementsByTagNameNS("*", tag)],
    wb = xml("xl/workbook.xml"),
    sheet = todos(wb, "sheet")[0];
  if (!sheet) throw new Error("XLSX sem planilha.");
  const rid = sheet.getAttribute("r:id"),
    rel = todos(xml("xl/_rels/workbook.xml.rels"), "Relationship").find(
      (r) => r.getAttribute("Id") === rid,
    );
  if (!rel || rel.getAttribute("TargetMode") === "External")
    throw new Error("Referência de planilha inválida.");
  const target = rel.getAttribute("Target"),
    path = target?.startsWith("/xl/") ? target.slice(1) : "xl/" + target;
  if (!/^xl\/worksheets\/sheet\d+\.xml$/.test(path))
    throw new Error("Caminho de planilha não permitido.");
  const strings = arquivos["xl/sharedStrings.xml"]
    ? todos(xml("xl/sharedStrings.xml"), "si").map((si) =>
        todos(si, "t")
          .map((t) => t.textContent)
          .join(""),
      )
    : [];
  const linhas = [];
  for (const row of todos(xml(path), "row")) {
    const linha = [];
    for (const c of todos(row, "c")) {
      const ref = /^([A-Z]{1,3})\d+$/.exec(c.getAttribute("r") || "");
      if (!ref) throw new Error("Célula XLSX sem referência válida.");
      const indice =
        [...ref[1]].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
      if (indice >= 100) throw new Error("XLSX excede 100 colunas.");
      if (todos(c, "f").length)
        throw new Error(
          "Não importe fórmulas: salve os dados como valores antes.",
        );
      const t = c.getAttribute("t"),
        v = todos(c, "v")[0]?.textContent || "";
      let valor =
        t === "s"
          ? strings[Number(v)]
          : t === "inlineStr"
            ? todos(c, "t")
                .map((t) => t.textContent)
                .join("")
            : v;
      if (typeof valor !== "string" || valor.length > 4000)
        throw new Error("Célula XLSX inválida/acima do limite.");
      linha[indice] = valor;
    }
    for (let i = 0; i < linha.length; i++) linha[i] ??= "";
    if (linha.some((c) => c.trim())) linhas.push(linha);
    if (linhas.length > 5001) throw new Error("XLSX excede 5.000 clientes.");
  }
  return {
    planilha: sheet.getAttribute("name") || "primeira",
    linhas: conferirMatriz(linhas),
  };
}
export function planejarImportacaoClientes(linhas, mapa, existentes, novoId) {
  conferirMatriz(linhas);
  const atuais = validarClientes(existentes),
    novos = [],
    erros = [],
    vistos = new Set();
  for (const [k, v] of Object.entries(mapa)) {
    if (
      !["nome", "cpf", "telefone", "telefoneAdicional", "endereco"].includes(
        k,
      ) ||
      !Number.isInteger(v) ||
      v < -1 ||
      v >= linhas[0].length
    )
      throw new Error("Mapeamento de coluna inválido.");
    if (v >= 0) {
      if (vistos.has(v))
        throw new Error("Não mapeie a mesma coluna para dois campos.");
      vistos.add(v);
    }
  }
  if (!Number.isInteger(mapa.nome) || mapa.nome < 0)
    throw new Error("Mapeie a coluna do nome.");
  const chave = (c) =>
    c.cpf !== "0"
      ? "cpf:" + c.cpf
      : "semcpf:" +
        c.nome
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .toLowerCase() +
        ":" +
        c.telefone.replace(/\D/g, "");
  const conhecidos = new Set(atuais.map(chave));
  linhas.slice(1).forEach((linha, i) => {
    try {
      const dado = { id: novoId() };
      for (const k of [
        "nome",
        "cpf",
        "telefone",
        "telefoneAdicional",
        "endereco",
      ])
        dado[k] = mapa[k] >= 0 ? linha[mapa[k]]?.trim() || "" : "";
      dado.cpf ||= "0";
      if (
        Object.values(dado).some(
          (v) => /^[=+@]/.test(v) && !/^\+\d[\d\s()-]+$/.test(v),
        )
      )
        throw new Error("Conteúdo de fórmula não é aceito como cadastro.");
      const c = validarClientes([dado])[0],
        key = chave(c);
      if (conhecidos.has(key))
        throw new Error(
          "Cadastro/CPF já presente; nada será mesclado ou atualizado.",
        );
      conhecidos.add(key);
      novos.push(c);
    } catch (e) {
      erros.push({ linha: i + 2, motivo: e.message });
    }
  });
  if (atuais.length + novos.length > 5000)
    throw new Error("A agenda excederia 5.000 clientes.");
  return { novos, erros, total: linhas.length - 1 };
}
