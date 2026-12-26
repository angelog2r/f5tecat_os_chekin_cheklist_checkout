import { dataCivil, REGRAS_FERIADO } from "./expediente-local.mjs?v=26";
import { exigirSemTransacaoLocal } from "./transacao-local.mjs?v=26";
import {
  CAMPOS_RECURSOS,
  colecoesRecursos,
  recursosVazios,
  validarReferenciasRecursos,
} from "./recursos-locais.mjs?v=26";
// Fase 2 local: dados internos separados da evidência da OS e de mensagens/PDFs.
import {
  dataCivilValida,
  ETAPAS_QUADRO,
  etapaOperacional,
  operacaoEncerrada,
  resumoOperacional,
} from "./operacao-os.mjs?v=26";
import { valorRegistradoOS } from "./painel-os.mjs?v=26";
import { saldoClienteOS, aptaParaCobranca } from "./financeiro.mjs?v=26";

const id = (v) => typeof v === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(v);
const numeroOS = (v) => typeof v === "string" && /^\d{4}-\d{4,10}$/.test(v);
const texto =
  (max, vazio = true) =>
  (v) =>
    typeof v === "string" && v.length <= max && (vazio || !!v.trim());
const instante = (v) =>
  typeof v === "string" &&
  /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(v) &&
  Number.isFinite(Date.parse(v));
export const TIPOS_AGENDA = Object.freeze(["Entrega", "Coleta", "Visita"]);
export const TIPOS_APARELHO = Object.freeze([
  "Smartphone",
  "PC / Notebook",
  "Tablet",
  "Outro Eletrônico",
]);
const dataHora = (v) =>
  typeof v === "string" &&
  /^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(v) &&
  dataCivilValida(v.slice(0, 10));
const campos = {
  ...CAMPOS_RECURSOS,
  feriados: {
    id,
    nome: texto(100, false),
    data: (v) => v === "" || dataCivil(v),
    regra: (v) => REGRAS_FERIADO.includes(v),
    anual: (v) => typeof v === "boolean",
  },
  aparelhos: {
    id,
    clienteId: id,
    tipo: (v) => TIPOS_APARELHO.includes(v),
    marca: texto(100, false),
    modelo: texto(200, false),
    cor: texto(100),
    estadoEntrada: texto(2000),
  },
  vinculos: {
    numero: numeroOS,
    clienteId: id,
    aparelhoId: (v) => v === "" || id(v),
  },
  comentarios: {
    id,
    numero: numeroOS,
    texto: texto(4000, false),
    em: instante,
  },
  agenda: {
    id,
    numero: numeroOS,
    tipo: (v) => TIPOS_AGENDA.includes(v),
    inicio: dataHora,
    observacao: texto(1000),
  },
  avaliacoes: {
    numero: numeroOS,
    nota: (v) => Number.isInteger(v) && v >= 1 && v <= 5,
    comentario: texto(2000),
    em: instante,
  },
};
export function gestaoVazia() {
  return {
    formato: 1,
    feriados: [],
    aparelhos: [],
    vinculos: [],
    comentarios: [],
    agenda: [],
    avaliacoes: [],
    ...recursosVazios(),
  };
}
export function validarGestaoLocal(valor = gestaoVazia()) {
  if (
    !valor ||
    valor.formato !== 1 ||
    Object.keys(valor).some(
      (k) => !["formato", ...Object.keys(campos)].includes(k),
    )
  )
    throw new Error(
      "Formato da gestão local inválido. Preserve a base original.",
    );
  const copia = { formato: 1 };
  const baseAnterior = !colecoesRecursos.some((k) => Object.hasOwn(valor, k));
  for (const [lista, esquema] of Object.entries(campos)) {
    const itens =
      valor[lista] === undefined &&
      (lista === "feriados" ||
        (baseAnterior && colecoesRecursos.includes(lista)))
        ? []
        : valor[lista];
    if (!Array.isArray(itens) || itens.length > 10000)
      throw new Error(`Lista local inválida: ${lista}.`);
    const vistos = new Set();
    copia[lista] = itens.map((item) => {
      if (
        !item ||
        Object.keys(item).some((k) => !Object.hasOwn(esquema, k)) ||
        Object.entries(esquema).some(([k, validar]) => !validar(item[k]))
      )
        throw new Error(
          `Registro local inválido: ${lista}. Não inclua senhas, IMEI ou campos desconhecidos.`,
        );
      if (
        lista === "feriados" &&
        item.regra === "data" &&
        !dataCivil(item.data)
      )
        throw new Error("Informe uma data válida para o fechamento local.");
      const chave = item.id ?? item.numero;
      if (vistos.has(chave))
        throw new Error(`Registro local duplicado: ${lista}.`);
      vistos.add(chave);
      return {
        ...item,
        ...(lista === "contratos"
          ? { itens: item.itens.map((i) => ({ ...i })) }
          : {}),
      };
    });
  }
  for (const v of copia.vinculos) {
    if (
      v.aparelhoId &&
      !copia.aparelhos.some(
        (a) => a.id === v.aparelhoId && a.clienteId === v.clienteId,
      )
    )
      throw new Error("Vínculo de aparelho/cliente inválido.");
  }
  validarReferenciasRecursos(copia);
  return copia;
}
export function chaveGestaoLocal(base) {
  return base + "_gestao_local_v1";
}
export function lerGestaoLocal(storage, base) {
  exigirSemTransacaoLocal(storage, base);
  const raw = storage.getItem(chaveGestaoLocal(base));
  if (raw && raw.length > 8000000)
    throw new Error("Gestão local acima de 8 MB; preserve o backup.");
  return {
    raw,
    dados: validarGestaoLocal(raw === null ? gestaoVazia() : JSON.parse(raw)),
  };
}
export function serializarGestaoLocal(dados) {
  const raw = JSON.stringify(validarGestaoLocal(dados));
  if (raw.length > 8000000) throw new Error("Gestão local acima de 8 MB.");
  return raw;
}
export function gravarGestaoLocal(storage, base, dados, esperado) {
  exigirSemTransacaoLocal(storage, base);
  const validado = validarGestaoLocal(dados);
  if (storage.getItem(chaveGestaoLocal(base)) !== esperado)
    throw new Error(
      "A gestão local mudou em outra aba. Atualize antes de salvar.",
    );
  const raw = serializarGestaoLocal(validado);
  storage.setItem(chaveGestaoLocal(base), raw);
  return validado;
}
export function vincularOS(dados, os, clienteId, aparelhoId = "") {
  if (!os || !numeroOS(os.numero)) throw new Error("Selecione uma OS salva.");
  if (dados.vinculos.some((v) => v.numero === os.numero))
    throw new Error(
      "A OS já possui vínculo. O vínculo histórico não será reescrito.",
    );
  return validarGestaoLocal({
    ...dados,
    vinculos: [...dados.vinculos, { numero: os.numero, clienteId, aparelhoId }],
  });
}
export function adicionarComentario(dados, os, comentario) {
  if (!os) throw new Error("Selecione uma OS salva.");
  return validarGestaoLocal({
    ...dados,
    comentarios: [...dados.comentarios, { ...comentario, numero: os.numero }],
  });
}
export function registrarAvaliacao(dados, os, entrada) {
  if (
    !os ||
    !["Concluído", "Entregue", "Cancelado", "Sem Reparo"].includes(os.status)
  )
    throw new Error(
      "Registre a avaliação somente após encerrar a OS pelo fluxo.",
    );
  return validarGestaoLocal({
    ...dados,
    avaliacoes: [
      ...dados.avaliacoes.filter((a) => a.numero !== os.numero),
      { ...entrada, numero: os.numero },
    ],
  });
}
export function resumoClienteLocal(dados, clienteId, ordens) {
  const numeros = new Set(
    dados.vinculos
      .filter((v) => v.clienteId === clienteId)
      .map((v) => v.numero),
  );
  const historico = ordens.filter((o) => numeros.has(o.numero));
  let gastoCentavos = 0,
    saldoCentavos = 0,
    semTotal = 0;
  for (const os of historico) {
    const saldo = saldoClienteOS(os);
    gastoCentavos += saldo.pagoCentavos;
    if (aptaParaCobranca(os)) {
      if (saldo.faltaCentavos == null) semTotal++;
      else saldoCentavos += saldo.faltaCentavos;
    }
  }
  if (
    !Number.isSafeInteger(gastoCentavos) ||
    !Number.isSafeInteger(saldoCentavos)
  )
    throw new Error(
      "Totais do cliente acima do limite seguro. Confira os valores das OS.",
    );
  return { historico, gastoCentavos, saldoCentavos, semTotal };
}
// Situações de filtro do quadro/lista. Reutiliza o resumo operacional e o
// saldo financeiro já existentes; não cria fonte de verdade nova.
export const FILTROS_GESTAO = Object.freeze([
  "Todas",
  "Abertas",
  "Atrasadas",
  "Orçamentos",
  "Paradas",
  "Sem receber",
  "Concluídas",
]);

export function projetarKanban(
  ordens,
  { busca = "", apenas = "Todas", agora = new Date() } = {},
) {
  const colunas = [...ETAPAS_QUADRO, "Outros estados / legados"].map(
    (etapa) => ({
      etapa,
      ordens: [],
      centavos: 0,
      semValor: 0,
    }),
  );
  for (const os of ordens) {
    if (
      !`${os.numero} ${os.cliente?.nome || ""} ${os.aparelho?.marca || ""} ${os.aparelho?.modelo || ""}`
        .toLocaleLowerCase("pt-BR")
        .includes(busca.trim().toLocaleLowerCase("pt-BR"))
    )
      continue;
    const r = resumoOperacional(os, agora);
    if (!situacaoPassaFiltro(os, r, apenas)) continue;
    const coluna =
      colunas.find((c) => c.etapa === etapaOperacional(os)) || colunas.at(-1);
    const valor = valorRegistradoOS(os);
    if (valor === null) coluna.semValor++;
    else if (coluna.centavos !== null) {
      const soma = coluna.centavos + valor;
      coluna.centavos = Number.isSafeInteger(soma) ? soma : null;
    }
    coluna.ordens.push({ os, resumo: r });
  }
  return colunas;
}

// Filtro unificado para quadro e lista, sem duplicar lógica de cálculo.
export function situacaoPassaFiltro(os, resumo, apenas) {
  if (apenas === "Todas") return true;
  if (apenas === "Abertas")
    return !operacaoEncerrada(os) && etapaOperacional(os) !== "Pronto";
  if (apenas === "Atrasadas") return resumo.atrasoDias > 0;
  if (apenas === "Orçamentos") {
    const etapa = etapaOperacional(os);
    return etapa === "Aguardando aprovação" || etapa === "Aguardando peça";
  }
  if (apenas === "Paradas") return !!resumo.parada;
  if (apenas === "Sem receber") {
    const saldo = saldoClienteOS(os);
    return saldo.faltaCentavos !== null && saldo.faltaCentavos > 0;
  }
  if (apenas === "Concluídas") return operacaoEncerrada(os);
  return true;
}

// Lista plana das OS após o mesmo filtro/busca do quadro. A ordenação segue
// data de criação decrescente; não recalcula valores, reutiliza o resumo.
export function projetarLista(
  ordens,
  { busca = "", apenas = "Todas", agora = new Date() } = {},
) {
  return projetarKanban(ordens, { busca, apenas, agora })
    .flatMap((c) => c.ordens)
    .sort(
      (a, b) => new Date(b.os.criadoEm || 0) - new Date(a.os.criadoEm || 0),
    );
}
export function calendarioMensal(dados, ordens, mes) {
  if (
    typeof mes !== "string" ||
    !/^\d{4}-(?:0[1-9]|1[0-2])$/.test(mes) ||
    !dataCivilValida(mes + "-01")
  )
    throw new Error("Informe um mês válido.");
  const eventos = dados.agenda.map((e) => ({
    ...e,
    origem: "Agenda da assistência",
  }));
  for (const os of ordens) {
    const coleta = os.entrega?.dataHoraColetaTecnico || os.entrega?.dataHora;
    if (os.entrega?.servico === "Sim" && dataHora(coleta))
      eventos.push({
        id: "coleta-" + os.numero,
        numero: os.numero,
        tipo: "Coleta",
        inicio: coleta,
        observacao: "Coleta de entrada — confira a confirmação na OS",
        origem: "Agendamento salvo na OS",
      });
    const inicio = os.checkout?.dataHoraAgendamento;
    if (dataHora(inicio))
      eventos.push({
        id: "os-" + os.numero,
        numero: os.numero,
        tipo: /coleta/i.test(os.checkout?.tipoEntregaFinal || "")
          ? "Coleta"
          : /visita/i.test(os.checkout?.tipoEntregaFinal || "")
            ? "Visita"
            : "Entrega",
        inicio,
        observacao: os.checkout?.tipoEntregaFinal || "",
        origem: "Agendamento salvo na OS",
      });
  }
  const dias = Number(
    new Date(
      Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)), 0),
    ).getUTCDate(),
  );
  return Array.from({ length: dias }, (_, i) => {
    const dia = `${mes}-${String(i + 1).padStart(2, "0")}`;
    return {
      dia,
      eventos: eventos
        .filter((e) => e.inicio.slice(0, 10) === dia)
        .sort((a, b) => a.inicio.localeCompare(b.inicio)),
    };
  });
}
export function mensagemManualLocal(os, tipo) {
  if (!os) throw new Error("Selecione uma OS salva.");
  const nome = os.cliente?.nome || "cliente";
  if (tipo === "Pronto") {
    if (etapaOperacional(os) !== "Pronto")
      throw new Error("O aviso de pronto exige uma OS na etapa Pronto.");
    return `Olá, ${nome}! Aqui é da F5 Tec. O atendimento da OS ${os.numero} está pronto para combinar a entrega. Entre em contato para confirmar o horário. Este aviso não confirma pagamento nem entrega.`;
  }
  if (tipo !== "Pagamento" || !aptaParaCobranca(os))
    throw new Error("Esta OS não possui cobrança consolidada disponível.");
  const saldo = saldoClienteOS(os);
  if (!saldo.faltaCentavos)
    throw new Error("Não há saldo definido pendente nesta OS.");
  return `Olá, ${nome}! Aqui é da F5 Tec. Há um saldo de ${(saldo.faltaCentavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} na OS ${os.numero}. Fale conosco para conferir e combinar a quitação integral na entrega. Se já efetuou o pagamento, avise a assistência para conferência. Este lembrete não registra pagamento.`;
}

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
  [/redmi\s+((?:note\s+)?\d{1,3}|[a-z0-9][\w-]*(?:\s+\d{1,3})?)/i, "Redmi "],
  [/poco\s+([a-z0-9][\w-]*(?:\s+(?:pro|max|plus))?)/i, "Poco "],
]);

const PALAVRAS_DEFEITO_FORTE =
  /(não liga|nao liga|tela|bateria|carrega|molh|ca[ií]u|trav|reinicia|sem sinal|não funciona|nao funciona|quebrad|trincad|deslig|superaquec|esquenta)/i;
const PALAVRAS_DEFEITO_GENERICO = /(defeito|problema|consert|reparo)/i;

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
  const rotulo =
    /(?:^|[\n;])\s*(?:nome|cliente|responsável|responsavel|contato|pessoa)\s*[:\-–—]\s*([^\n,;]+)/i.exec(
      texto,
    );
  if (rotulo) return limparNome(rotulo[1]);
  const meuNome =
    /\bmeu nome (?:é|e)\s+([A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+(?:\s+(?:de|da|do|das|dos)\s+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+|\s+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+){0,3})/i.exec(
      texto,
    );
  if (meuNome) return limparNome(meuNome[1]);
  const nomeParaConserto =
    /^\s*([A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+(?:\s+(?:de|da|do|das|dos)\s+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+|\s+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+){1,2})\s+para\s+(?:conserto|reparo|consertar|arrumar|avalia)/i.exec(
      texto,
    );
  if (nomeParaConserto) {
    const limpo = limparNome(nomeParaConserto[1]);
    const primeiro = limpo.split(" ")[0].toLowerCase();
    const ehMarca = MARCAS.some(
      ([nomeMarca]) => nomeMarca.toLowerCase() === primeiro,
    );
    if (limpo && !ehMarca) return limpo;
  }
  const nomeVerbo =
    /^\s*([A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+(?:\s+(?:de|da|do|das|dos)\s+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+|\s+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+){1,2})\s+(?:ligou|chamou|mandou|enviou|disse|pediu|compareceu|entrou em contato)\b/i.exec(
      texto,
    );
  if (nomeVerbo) {
    const limpo = limparNome(nomeVerbo[1]);
    const primeiro = limpo.split(" ")[0].toLowerCase();
    const ehMarca = MARCAS.some(
      ([nomeMarca]) => nomeMarca.toLowerCase() === primeiro,
    );
    if (limpo && !ehMarca) return limpo;
  }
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
  const para =
    /\bpara\s+(?:o|a)?\s*([A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+(?:\s+(?:de\s+)?[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+){1,3})\b/.exec(
      texto,
    );
  if (para) {
    const limpo = limparNome(para[1]);
    if (limpo) return limpo;
  }
  // Nome no começo do texto ("Maria Exemplo — (51) 99999-0000, iPhone 12"):
  // palavras capitalizadas seguidas de separador, telefone ou marca.
  const inicio =
    /^\s*([A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+(?:\s+(?:de|da|do|das|dos)\s+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+|\s+[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]+){1,3})\s*(?:[-–—,;:|]|\b(?:tel|telefone|whats|whatsapp|celular)\b|\(\d{2}\)|\d{2}[\s.]\d{4,})/.exec(
      texto,
    );
  if (inicio) {
    const limpo = limparNome(inicio[1]);
    const primeiro = limpo.split(" ")[0].toLowerCase();
    const naoNome = new Set([
      "preciso",
      "precisa",
      "quero",
      "quer",
      "meu",
      "minha",
      "o",
      "a",
      "esse",
      "essa",
      "este",
      "esta",
      "aparelho",
      "celular",
      "telefone",
      "problema",
      "defeito",
      "atendimento",
      "cliente",
    ]);
    const ehMarca = MARCAS.some(
      ([nomeMarca]) => nomeMarca.toLowerCase() === primeiro,
    );
    if (limpo && !naoNome.has(primeiro) && !ehMarca) return limpo;
  }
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

function extrairDefeito(texto, nome = "") {
  const rotulo = /(?:defeito|problema|sintoma)\s*:\s*([^\n;]+)/i.exec(texto);
  if (rotulo) return rotulo[1].trim().slice(0, 200);
  const partes = [];
  for (const clausula of texto.split(/[\n;.]/)) {
    for (const sub of clausula.split(",")) {
      const parte = sub
        .replace(/^\s*(?:e|mas|porém)\s+/i, "")
        .replace(/^\s*(?:meu|minha|o|a|ele|ela)\s+/i, "")
        .trim();
      if (!parte) continue;
      if (nome && parte.toLowerCase().startsWith(nome.toLowerCase())) continue;
      partes.push(parte);
    }
  }
  for (const padrao of [PALAVRAS_DEFEITO_FORTE, PALAVRAS_DEFEITO_GENERICO]) {
    const achado = partes.find((parte) => padrao.test(parte));
    if (achado) return achado.slice(0, 200);
  }
  return "";
}

export function extrairCamposAssistidos(texto) {
  const limpo = typeof texto === "string" ? texto : "";
  const { marca, modelo } = extrairMarcaModelo(limpo);
  const nome = extrairNome(limpo);
  return {
    nome,
    telefone: extrairTelefone(limpo),
    marca,
    modelo,
    defeito: extrairDefeito(limpo, nome),
    observacao: limpo.trim().slice(0, 2000),
  };
}
