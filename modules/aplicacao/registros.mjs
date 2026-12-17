import { chaveDescricao } from "../itens-orcamento.mjs?v=26";
import { erroValor } from "../validacao-valores.mjs?v=26";
import {
  totalItemOS,
  descricaoItemOS,
  calcularItemOS,
} from "../itens-orcamento.mjs?v=26";
// registros: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  CFG,
  ajustesChecklist,
  hardwareAtual,
  parseNumeroDecimal,
} from "./contexto.mjs?v=26";
import {
  fmtMoeda,
  mostrarAlerta,
  radioValor,
  registrosSelecionados,
  respostaEmNegritoWhatsApp,
  totalCat,
} from "./dialogos.mjs?v=26";
import { atualizarStatusReparo } from "./status-reparo.mjs?v=26";
import { invalidarAprovacaoFinanceira } from "./orcamento.mjs?v=26";
import { renderizarPagamento } from "./pagamento.mjs?v=26";
import { atualizarEstadoEnvio } from "./envio-estado.mjs?v=26";
import { campoWorkflow } from "./workflow.mjs?v=26";
import { atualizarPrioridadesChecklist } from "./escolhas-servicos.mjs?v=26";
import { agendarSalvamentoRascunho } from "./rascunho.mjs?v=26";

export function registrarAjusteChecklist(r, campo, valor) {
  invalidarAprovacaoFinanceira();
  if (r.origem !== "checklist" || !r.chave) return;
  ajustesChecklist[r.chave] = {
    ...(ajustesChecklist[r.chave] || {}),
    [campo]: valor,
  };
}

export function recuperarChecklistDeAjustesLegados(ajustes) {
  // Versões antigas apagavam o rádio ao remover a peça. Um ajuste salvo de
  // uma peça automática é evidência do Defeito anterior; nunca sobrescreve resposta.
  if (!ajustes || typeof ajustes !== "object" || Array.isArray(ajustes)) return;
  hardwareAtual().forEach((_, i) => {
    const chave = `hw_${i}`,
      ajuste = ajustes[chave];
    if (
      !ajuste ||
      typeof ajuste !== "object" ||
      Array.isArray(ajuste) ||
      document.querySelector(`input[name="${chave}"]:checked`)
    )
      return;
    if (
      (Number.isFinite(ajuste.valor) && ajuste.valor >= 0) ||
      (Number.isInteger(ajuste.quantidade) && ajuste.quantidade > 0)
    ) {
      document.querySelector(
        `input[name="${chave}"][value="Defeito"]`,
      ).checked = true;
    }
  });
}

export function reconstruirAjustesChecklist() {
  Object.keys(ajustesChecklist).forEach((k) => delete ajustesChecklist[k]);
  estado.registrosOS
    .filter((r) => r.origem === "checklist" && r.chave)
    .forEach((r) => {
      ajustesChecklist[r.chave] = {
        quantidade: r.quantidade,
        valor: r.valor,
        ...(r.desconto != null ? { desconto: r.desconto } : {}),
      };
    });
  hardwareAtual().forEach((_, i) => {
    const chave = `hw_${i}`;
    if (
      radioValor(chave) === "Defeito" &&
      !estado.registrosOS.some((r) => r.id === `checklist_${chave}`)
    )
      ajustesChecklist[chave] = { removido: true };
  });
  estado.moDispensada =
    hardwareAtual().some((_, i) => radioValor(`hw_${i}`) === "Defeito") &&
    !estado.registrosOS.some((r) => r.id === "checklist_mao_de_obra");
}

function erroMonetario(campo, texto) {
  campo.setCustomValidity(texto);
  campo.setAttribute("aria-invalid", String(Boolean(texto)));
  let erro = campo.parentElement.querySelector(".erro-monetario");
  if (!erro) {
    erro = document.createElement("small");
    erro.className = "erro-monetario text-danger";
    erro.setAttribute("role", "alert");
    campo.parentElement.append(erro);
  }
  erro.textContent = texto;
}

export function criarItemRegistro(r) {
  const item = document.createElement("div");
  item.className = "registro-item";
  item.dataset.registroId = String(r.id);
  const det = document.createElement("div");
  const desc = document.createElement("strong");
  desc.textContent = descricaoItemOS(r);
  if (r.origem === "checklist") {
    const origem = document.createElement("small");
    origem.className = "registro-origem";
    origem.textContent = " sugerido pelo checklist";
    desc.appendChild(origem);
  }
  const edicao = document.createElement("div");
  edicao.className = "registro-edicao";
  const qtd = document.createElement("input");
  qtd.type = "number";
  qtd.min = "1";
  qtd.step = "1";
  qtd.value = String(r.quantidade);
  qtd.placeholder = "1";
  qtd.title = "Quantidade";
  qtd.setAttribute("aria-label", `Quantidade de ${descricaoItemOS(r)}`);
  qtd.addEventListener("change", () => {
    const v = Number(qtd.value);
    if (!Number.isSafeInteger(v) || v < 1) {
      erroMonetario(qtd, "Informe uma quantidade inteira maior que zero.");
      return;
    }
    try {
      calcularItemOS({ ...r, quantidade: v });
    } catch (erro) {
      erroMonetario(qtd, erro.message);
      return;
    }
    r.quantidade = v;
    registrarAjusteChecklist(r, "quantidade", v);
    renderizarRegistrosOS();
    agendarSalvamentoRascunho();
  });
  const val = document.createElement("input");
  val.type = "text";
  val.inputMode = "decimal";
  val.className = "registro-valor-input";
  val.value = r.valor > 0 ? Number(r.valor).toFixed(2).replace(".", ",") : "";
  val.placeholder = "0,00";
  val.title = "Valor unitário";
  val.setAttribute("aria-label", `Valor unitário de ${descricaoItemOS(r)}`);
  val.addEventListener("change", () => {
    const texto = val.value.trim();
    const v = texto === "" ? 0 : parseNumeroDecimal(texto);
    if (
      erroValor(texto, { positivo: true, opcional: true }) ||
      !Number.isFinite(v) ||
      (texto !== "" && v <= 0)
    ) {
      erroMonetario(
        val,
        "Informe um valor maior que zero, ou deixe vazio para A definir.",
      );
      return;
    }
    try {
      calcularItemOS({ ...r, valor: v });
    } catch (erro) {
      erroMonetario(val, erro.message);
      return;
    }
    r.valor = v;
    registrarAjusteChecklist(r, "valor", v);
    renderizarRegistrosOS();
    agendarSalvamentoRascunho();
  });
  const escolha = document.createElement("label");
  escolha.className = "checkbox-row registro-escolha";
  const incluir = document.createElement("input");
  incluir.type = "checkbox";
  incluir.className = "registro-selecionado";
  incluir.checked = r.selecionado !== false;
  incluir.disabled = String(r.id).startsWith("taxa_");
  const texto = document.createElement("span");
  texto.textContent = "Incluir no orçamento final";
  incluir.addEventListener("change", () => {
    invalidarAprovacaoFinanceira();
    r.selecionado = incluir.checked;
    renderizarRegistrosOS();
    atualizarEstadoEnvio();
    agendarSalvamentoRascunho();
  });
  escolha.append(incluir, texto);
  const desconto = document.createElement("input");
  desconto.type = "text";
  desconto.inputMode = "decimal";
  desconto.className = "registro-valor-input";
  desconto.value = r.desconto ? r.desconto.toFixed(2).replace(".", ",") : "";
  desconto.placeholder = "0,00";
  desconto.title = "Desconto em reais no total da linha";
  desconto.setAttribute("aria-label", `Desconto na linha de ${r.descricao}`);
  desconto.disabled = String(r.id).startsWith("taxa_");
  desconto.addEventListener("change", () => {
    const valor =
      desconto.value.trim() === ""
        ? 0
        : parseNumeroDecimal(desconto.value.trim());
    try {
      calcularItemOS({ ...r, desconto: valor });
    } catch (erro) {
      erroMonetario(desconto, erro.message);
      return;
    }
    r.desconto = valor;
    registrarAjusteChecklist(r, "desconto", valor);
    renderizarRegistrosOS();
    agendarSalvamentoRascunho();
  });
  for (const [rotulo, campo] of [
    ["Qtd", qtd],
    ["Valor unitário (R$)", val],
    ["Desconto (R$)", desconto],
  ]) {
    const label = document.createElement("label");
    label.textContent = rotulo;
    label.append(campo);
    edicao.append(label);
  }
  det.append(desc, edicao, escolha);
  const dir = document.createElement("div");
  dir.className = "registro-valor";
  const tot = document.createElement("div");
  tot.className = "registro-valor";
  tot.textContent = r.valor > 0 ? fmtMoeda(totalItemOS(r)) : "A definir";
  const rem = document.createElement("button");
  rem.type = "button";
  rem.className = "btn-remover";
  rem.textContent = "Remover";
  rem.onclick = () => removerRegistroOS(r.id);
  dir.append(tot, rem);
  item.append(det, dir);
  return item;
}

export function renderizarRegistrosOS() {
  ["Peça", "Serviço"].forEach((cat) => {
    const cont = document.getElementById(
      cat === "Peça" ? "listaPecas" : "listaServicos",
    );
    cont.replaceChildren();
    const regs = estado.registrosOS.filter((r) => r.categoria === cat);
    if (!regs.length) {
      const v = document.createElement("small");
      v.className = "text-muted";
      v.textContent = cat === "Peça" ? "Nenhuma peça." : "Nenhum serviço.";
      cont.appendChild(v);
      return;
    }
    regs.forEach((r) => cont.appendChild(criarItemRegistro(r)));
  });
  document.getElementById("totalPecas").textContent = fmtMoeda(
    estado.registrosOS.some(
      (r) =>
        r.selecionado !== false && r.categoria === "Peça" && !(r.valor > 0),
    )
      ? NaN
      : totalCat("Peça"),
  );
  document.getElementById("totalServicos").textContent = fmtMoeda(
    estado.registrosOS.some(
      (r) =>
        r.selecionado !== false && r.categoria === "Serviço" && !(r.valor > 0),
    )
      ? NaN
      : totalCat("Serviço"),
  );
  const indefinido = estado.registrosOS.some(
    (r) => r.selecionado !== false && !(r.valor > 0),
  );
  document.getElementById("totalGeral").textContent = indefinido
    ? "A definir"
    : fmtMoeda(totalCat("Peça") + totalCat("Serviço"));
  renderizarPreOrcamento();
  renderizarPagamento();
}

export function fmtItemValor(valor) {
  return valor > 0 ? fmtMoeda(valor) : "A definir";
}

export const itensSemPreco = () =>
  registrosSelecionados().filter((r) => !(Number(r.valor) > 0));

export function renderizarPreOrcamento() {
  const area = document.getElementById("areaPreOrcamento"),
    cont = document.getElementById("conteudoPreOrcamento");
  if (!area || !cont) return;
  if (!estado.registrosOS.length) {
    area.classList.add("hidden");
    cont.replaceChildren();
    return;
  }
  area.classList.remove("hidden");
  cont.replaceChildren();
  ["Peça", "Serviço"].forEach((cat) => {
    const regs = estado.registrosOS.filter((r) => r.categoria === cat);
    if (!regs.length) return;
    const titulo = document.createElement("div");
    titulo.className = "pre-titulo";
    titulo.textContent = cat === "Peça" ? "Peças" : "Serviços";
    cont.appendChild(titulo);
    regs.forEach((r) => {
      const linha = document.createElement("div");
      linha.className = "pre-linha";
      linha.textContent = `${descricaoItemOS(r)} — ${r.quantidade}× ${fmtItemValor(r.valor)} = ${r.valor > 0 ? fmtMoeda(totalItemOS(r)) : "A definir"}`;
      cont.appendChild(linha);
    });
  });
  const total = document.createElement("div");
  total.className = "pre-total";
  total.textContent = `Total estimado: ${itensSemPreco().length ? "A definir" : fmtMoeda(totalCat("Peça") + totalCat("Serviço"))}`;
  const nota = document.createElement("small");
  nota.className = "field-note";
  nota.textContent = "Valores estimados informados pelo técnico.";
  cont.append(total, nota);
  atualizarStatusReparo();
}

export function adicionarRegistroOS() {
  const cat = document.getElementById("categoriaRegistro").value,
    desc = document.getElementById("descricaoRegistro").value.trim();
  const qtd = Number(
      document.getElementById("quantidadeRegistro").value.trim(),
    ),
    valRaw = document.getElementById("valorRegistro").value.trim(),
    val = valRaw === "" ? 0 : parseNumeroDecimal(valRaw);
  if (!desc) {
    document.getElementById("descricaoRegistro").focus();
    mostrarAlerta("Informe a descrição.");
    return;
  }
  if (!Number.isSafeInteger(qtd) || qtd < 1) {
    document.getElementById("quantidadeRegistro").focus();
    erroMonetario(
      document.getElementById("quantidadeRegistro"),
      "Informe uma quantidade inteira maior que zero.",
    );
    return;
  }
  if (
    erroValor(valRaw, { positivo: true, opcional: true }) ||
    !Number.isFinite(val) ||
    (valRaw !== "" && val <= 0)
  ) {
    const campo = document.getElementById("valorRegistro");
    erroMonetario(
      campo,
      "Informe um valor maior que zero, ou deixe vazio para A definir.",
    );
    campo.focus();
    return;
  }
  const repetido = estado.registrosOS.find(
    (r) =>
      r.categoria === cat &&
      chaveDescricao(r.descricao) === chaveDescricao(desc),
  );
  if (repetido) {
    erroMonetario(
      document.getElementById("descricaoRegistro"),
      "Este item já está no orçamento. Edite a quantidade/valor da linha existente em vez de duplicar a sugestão.",
    );
    return;
  }
  erroMonetario(document.getElementById("descricaoRegistro"), "");
  const descontoRaw = document.getElementById("descontoRegistro").value.trim();
  const desconto = descontoRaw === "" ? 0 : parseNumeroDecimal(descontoRaw);
  try {
    calcularItemOS({ quantidade: qtd, valor: val, desconto });
  } catch (erro) {
    erroMonetario(document.getElementById("descontoRegistro"), erro.message);
    return;
  }
  erroMonetario(document.getElementById("descontoRegistro"), "");
  erroMonetario(document.getElementById("valorRegistro"), "");
  invalidarAprovacaoFinanceira();
  estado.registrosOS.push({
    id: estado.proximoRegistroId++,
    categoria: cat,
    descricao: desc,
    quantidade: qtd,
    valor: val,
    ...(desconto > 0 ? { desconto } : {}),
    ...(cat === "Serviço"
      ? {
          custoRepassado:
            document.getElementById("naturezaRegistro").value ===
            "custo-repassado",
        }
      : {}),
  });
  document.getElementById("descricaoRegistro").value = "";
  document.getElementById("quantidadeRegistro").value = "1";
  document.getElementById("valorRegistro").value = "";
  document.getElementById("descontoRegistro").value = "";
  document.getElementById("descricaoRegistro").focus();
  renderizarRegistrosOS();
  agendarSalvamentoRascunho();
}

export function removerRegistroOS(id) {
  invalidarAprovacaoFinanceira();
  const removido = estado.registrosOS.find((r) => r.id === id);
  estado.registrosOS = estado.registrosOS.filter((r) => r.id !== id);
  if (id === "taxa_Taxa de Deslocamento") {
    document.getElementById("chkTaxaDeslocamento").checked = false;
    document
      .getElementById("campoDistanciaDeslocamento")
      ?.classList.add("hidden");
  }
  if (id === "taxa_Taxa de Diagnóstico")
    document.getElementById("chkTaxaDiagnostico").checked = false;
  if (id === "checklist_mao_de_obra") estado.moDispensada = true;
  if (removido?.origem === "checklist" && removido.chave) {
    // Retirar uma peça do orçamento não desfaz o teste já registrado na bancada.
    ajustesChecklist[removido.chave] = {
      ...(ajustesChecklist[removido.chave] || {}),
      removido: true,
    };
  }
  renderizarRegistrosOS();
  agendarSalvamentoRascunho();
}

export function toggleTaxaDeslocamento() {
  const chk = document.getElementById("chkTaxaDeslocamento");
  document.getElementById("inputDistancia").required = chk.checked;
  document
    .getElementById("campoDistanciaDeslocamento")
    .classList.toggle("hidden", !chk.checked);
  atualizarTaxaDeslocamento();
}

export function atualizarTaxaDeslocamento() {
  const chk = document.getElementById("chkTaxaDeslocamento"),
    raw = document.getElementById("inputDistancia").value;
  const dist = Number(raw),
    id = "taxa_Taxa de Deslocamento";
  const local = campoWorkflow("localidadeDeslocamento").value === "local";
  if (
    !chk.checked ||
    (!local && (raw === "" || !Number.isFinite(dist) || dist <= 0))
  ) {
    estado.registrosOS = estado.registrosOS.filter((r) => r.id !== id);
    renderizarRegistrosOS();
    return;
  }
  const valor = local
    ? CFG.taxaDeslocamentoArroioDoSal
    : dist * 2 * CFG.valorKm;
  const exist = estado.registrosOS.find((r) => r.id === id);
  if (exist) {
    exist.valor = valor;
    exist.descricao = `Taxa de Deslocamento (${dist} km de ida × 2 = ${dist * 2} km)`;
  } else
    estado.registrosOS.push({
      id,
      categoria: "Serviço",
      descricao: `Taxa de Deslocamento (${dist} km de ida × 2 = ${dist * 2} km)`,
      quantidade: 1,
      valor,
    });
  if (local) {
    const r = estado.registrosOS.find((r) => r.id === id);
    r.descricao = "Taxa de Deslocamento (Arroio do Sal — fixo)";
  }
  renderizarRegistrosOS();
}

export function adicionarTaxaDiagnostico() {
  const id = "taxa_Taxa de Diagnóstico";
  if (document.getElementById("chkTaxaDiagnostico").checked) {
    if (!estado.registrosOS.some((r) => r.id === id))
      estado.registrosOS.push({
        id,
        categoria: "Serviço",
        descricao: "Taxa de Diagnóstico",
        quantidade: 1,
        valor: CFG.taxaDiagnostico,
      });
  } else estado.registrosOS = estado.registrosOS.filter((r) => r.id !== id);
  renderizarRegistrosOS();
}

export function sincronizarPecasChecklist() {
  atualizarPrioridadesChecklist();
  if (radioValor("statusReparo") === "Cancelamento") return;
  const antes = JSON.stringify(estado.registrosOS);
  hardwareAtual().forEach((item, i) => {
    const chave = `hw_${i}`,
      id = `checklist_${chave}`,
      comDefeito = radioValor(chave) === "Defeito",
      existente = estado.registrosOS.find((r) => r.id === id);
    const ajuste = ajustesChecklist[chave] || {};
    if (!comDefeito) delete ajuste.removido;
    if (
      comDefeito &&
      !existente &&
      !ajuste.removido &&
      !estado.registrosOS.some(
        (r) =>
          r.categoria === "Peça" &&
          chaveDescricao(r.descricao) === chaveDescricao(item),
      )
    ) {
      estado.registrosOS.push({
        id,
        origem: "checklist",
        chave,
        categoria: "Peça",
        descricao: item,
        quantidade:
          Number.isInteger(ajuste.quantidade) && ajuste.quantidade > 0
            ? ajuste.quantidade
            : 1,
        valor: Number.isFinite(ajuste.valor) ? ajuste.valor : 0,
        ...(ajuste.desconto != null ? { desconto: ajuste.desconto } : {}),
      });
    } else if (!comDefeito && existente)
      estado.registrosOS = estado.registrosOS.filter((r) => r.id !== id);
  });
  const idMO = "checklist_mao_de_obra",
    temDefeito = hardwareAtual().some(
      (_, i) => radioValor(`hw_${i}`) === "Defeito",
    );
  if (!temDefeito) {
    estado.registrosOS = estado.registrosOS.filter((r) => r.id !== idMO);
    estado.moDispensada = false;
  } else if (
    !estado.moDispensada &&
    !estado.registrosOS.some(
      (r) =>
        r.id === idMO ||
        (r.categoria === "Serviço" &&
          chaveDescricao(r.descricao) === chaveDescricao("Mão de obra (MO)")),
    )
  ) {
    const ajusteMO = ajustesChecklist.mao_de_obra || {};
    estado.registrosOS.push({
      id: idMO,
      origem: "checklist",
      chave: "mao_de_obra",
      categoria: "Serviço",
      descricao: "Mão de obra (MO)",
      quantidade: 1,
      valor: Number.isFinite(ajusteMO.valor) ? ajusteMO.valor : 0,
    });
  }
  if (JSON.stringify(estado.registrosOS) !== antes)
    invalidarAprovacaoFinanceira();
  renderizarRegistrosOS();
  agendarSalvamentoRascunho();
}

export function gerarResumoRegistrosOS() {
  if (!estado.registrosOS.length)
    return "*PEÇAS E SERVIÇOS*\n- Nenhum registro.";
  let r = "*PEÇAS E SERVIÇOS*\n";
  ["Peça", "Serviço"].forEach((cat) => {
    const regs = registrosSelecionados().filter((x) => x.categoria === cat);
    r += `\n*${cat === "Peça" ? "Peças" : "Serviços"}*\n`;
    if (!regs.length) r += "- Nenhum\n";
    else
      regs.forEach(
        (x) =>
          (r += `- ${descricaoItemOS(x)}: ${respostaEmNegritoWhatsApp(`${x.quantidade} × ${fmtMoeda(x.valor)} = ${fmtMoeda(totalItemOS(x))}`)}\n`),
      );
  });
  r += `\n- Total peças: ${respostaEmNegritoWhatsApp(fmtMoeda(totalCat("Peça")))}\n- Total serviços: ${respostaEmNegritoWhatsApp(fmtMoeda(totalCat("Serviço")))}\n- Total: ${respostaEmNegritoWhatsApp(fmtMoeda(totalCat("Peça") + totalCat("Serviço")))}`;
  return r;
}
