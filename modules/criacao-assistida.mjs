// Criação assistida de OS: extração local (só texto, sem rede) de campos a
// partir da descrição digitada/ditada. Os campos devolvidos são sugestões
// revisáveis e editáveis — a OS nunca é salva sozinha a partir daqui.
// Sem campo de e-mail nem de IMEI, por desenho.
const MARCAS = Object.freeze([
  ["Samsung", /\bsamsung\b/i],
  ["Apple", /\b(iphone|apple)\b/i],
  ["Motorola", /\b(motorola|moto\s?[a-z]\w*)\b/i],
  ["Xiaomi", /\b(xiaomi|redmi|poco)\b/i],
  ["LG", /\blg\b/i],
  ["Sony", /\bsony\b/i],
  ["Nokia", /\bnokia\b/i],
  ["Asus", /\basus\b/i],
  ["Lenovo", /\blenovo\b/i],
  ["HP", /\bhp\b/i],
  ["Dell", /\bdell\b/i],
  ["Positivo", /\bpositivo\b/i],
  ["Multilaser", /\bmultilaser\b/i],
  ["TCL", /\btcl\b/i],
  ["Realme", /\brealme\b/i],
]);

const MODELOS_CONHECIDOS = Object.freeze([
  [/galaxy\s+([a-z0-9][\w-]*)/i, "Galaxy "],
  [/iphone\s+([a-z0-9][\w]*(?:\s+(?:pro|max|plus|mini))?)/i, "iPhone "],
  [/moto\s+([a-z0-9][\w-]*(?:\s+(?:plus|power|play|edge))?)/i, "Moto "],
  [/redmi\s+([a-z0-9][\w-]*)/i, "Redmi "],
  [/poco\s+([a-z0-9][\w-]*)/i, "Poco "],
]);

const PALAVRAS_DEFEITO =
  /(não liga|nao liga|tela (?:quebrada|trincada|rachada)|bateria|carrega|molh|ca[ií]u|trav|reinicia|sem sinal|não funciona|nao funciona|quebrad|trincad|deslig|superaquec|esquenta|defeito|problema|consert|reparo)/i;

function limparNome(bruto) {
  if (!bruto) return "";
  const nome = bruto
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[\s,;:.]+$/, "")
    .slice(0, 60)
    .trim();
  if (/\d/.test(nome)) return "";
  return nome;
}

function extrairNome(texto) {
  const rotulo = /(?:^|[\n;])\s*(?:nome|cliente)\s*:\s*([^\n,;]+)/i.exec(texto);
  if (rotulo) return limparNome(rotulo[1]);
  const pronome =
    /\b(?:[Mm]e chamo|[Ss]ou)\s+(?:o|a)?\s*([A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+(?:\s+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+){0,3})/.exec(
      texto,
    );
  if (pronome) return limparNome(pronome[1]);
  const tratamento =
    /\b(?:sr\.?|sra\.?|senhor(?:a)?|dona)\s+([A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+(?:\s+(?:de\s+)?[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+){0,3})/i.exec(
      texto,
    );
  if (tratamento) return limparNome(tratamento[1]);
  return "";
}

function extrairTelefone(texto) {
  const achado =
    /\(?\d{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4}\b|\b\d{11}\b|\b\d{10}\b/.exec(texto);
  if (!achado) return "";
  const digitos = achado[0].replace(/\D/g, "");
  if (digitos.length !== 10 && digitos.length !== 11) return "";
  return achado[0].trim();
}

function extrairMarcaModelo(texto) {
  let marca = "";
  for (const [nome, padrao] of MARCAS) {
    if (padrao.test(texto)) {
      marca = nome;
      break;
    }
  }
  let modelo = "";
  for (const [padrao, prefixo] of MODELOS_CONHECIDOS) {
    const achado = padrao.exec(texto);
    if (achado) {
      modelo = (prefixo + achado[1]).trim().replace(/\s+/g, " ");
      break;
    }
  }
  if (!modelo && marca) {
    const escapada = marca.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const depois = new RegExp(
      `\\b${escapada}\\b\\s*[:\\-]?\\s*([A-Za-z0-9][^\\n,;.]{0,28})`,
      "i",
    ).exec(texto);
    if (depois) {
      modelo = depois[1]
        .trim()
        .replace(/^(modelo|aparelho|celular|telefone)\s+/i, "")
        .split(
          /\b(?:com|de|do|da|e|para)\s+(?:tela|bateria|defeito|problema)\b/i,
        )[0]
        .trim()
        .slice(0, 32)
        .trim();
    }
  }
  return { marca, modelo };
}

function extrairDefeito(texto) {
  const rotulo = /(?:defeito|problema|sintoma)\s*:\s*([^\n;]+)/i.exec(texto);
  if (rotulo) return rotulo[1].trim().slice(0, 200);
  for (const clausula of texto.split(/[\n;.]/)) {
    for (const sub of clausula.split(",")) {
      const parte = sub
        .replace(/^\s*(?:e|mas|porém)\s+/i, "")
        .replace(/^\s*(?:meu|minha|o|a|ele|ela)\s+/i, "")
        .trim();
      if (parte && PALAVRAS_DEFEITO.test(parte)) return parte.slice(0, 200);
    }
  }
  return "";
}

export function extrairCamposAssistidos(texto) {
  const limpo = typeof texto === "string" ? texto : "";
  const { marca, modelo } = extrairMarcaModelo(limpo);
  return {
    nome: extrairNome(limpo),
    telefone: extrairTelefone(limpo),
    marca,
    modelo,
    defeito: extrairDefeito(limpo),
    observacao: limpo.trim().slice(0, 2000),
  };
}
