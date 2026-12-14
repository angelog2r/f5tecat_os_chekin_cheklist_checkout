import { erroValor } from "../validacao-valores.mjs?v=26";
// pagamento: contratos ES explícitos, sem efeitos na importação.
import {
  CFG,
  TAXAS_PARCELAMENTO,
  calcularPagamento,
  parseNumeroDecimal,
  sessao,
  validarCPF,
  whatsappValido,
} from "./contexto.mjs?v=26";
import {
  fmtMoeda,
  fmtPct,
  respostaEmNegritoWhatsApp,
  totalCat,
  registrosSelecionados,
} from "./dialogos.mjs?v=26";
import { atualizarResumoEscolhasCliente } from "./escolhas-servicos.mjs?v=26";

export function cadastroClienteValido(cliente) {
  return Boolean(
    cliente.nome &&
    whatsappValido(cliente.telefone) &&
    (!cliente.cpf || validarCPF(cliente.cpf)) &&
    (!cliente.telefoneAdicional || whatsappValido(cliente.telefoneAdicional)),
  );
}

export function popularParcelas() {
  const s = document.getElementById("parcelasCartao");
  s.replaceChildren();
  for (let i = 1; i <= 18; i++) {
    const o = document.createElement("option");
    o.value = String(i);
    o.textContent = i === 1 ? "1x (à vista)" : `${i}x`;
    s.appendChild(o);
  }
}

export function atualizarTaxaCartao() {
  const p = document.getElementById("parcelasCartao").value;
  const taxa =
    TAXAS_PARCELAMENTO[p] != null
      ? TAXAS_PARCELAMENTO[p]
      : CFG.taxaCartaoPadrao;
  document.getElementById("taxaCartao").value = Number(taxa)
    .toFixed(2)
    .replace(".", ",");
}

export function validarTroco(total = obterDadosPagamento().totalFinal) {
  const campo = document.getElementById("valorTroco");
  const exigido =
    document.getElementById("formaPagamento").value === "Dinheiro" &&
    document.getElementById("precisaTroco").value === "Sim";
  const valor = erroValor(campo.value, { positivo: true })
    ? NaN
    : parseNumeroDecimal(campo.value);
  const valido =
    !exigido || (Number.isFinite(valor) && valor >= total && valor > 0);
  campo.setCustomValidity(
    valido
      ? ""
      : "Informe um valor de troco válido, igual ou maior que o total.",
  );
  return valido;
}

export function revalidarCamposCliente() {
  const cpf = document.getElementById("cpf");
  cpf.setCustomValidity(
    !cpf.value.trim() || validarCPF(cpf.value) ? "" : "CPF inválido",
  );
  ["telefone", "telefoneAdicional"].forEach((id) => {
    const campo = document.getElementById(id);
    campo.setCustomValidity(
      !campo.value.trim() || whatsappValido(campo.value)
        ? ""
        : "Informe DDD + número válido",
    );
  });
}

export function obterDadosPagamento() {
  const totalBase = totalCat("Peça") + totalCat("Serviço");
  const calculo = calcularPagamento({
    total: totalBase,
    forma: document.getElementById("formaPagamento").value,
    parcelas: document.getElementById("parcelasCartao").value,
    taxaTexto: document.getElementById("taxaCartao").value,
  });
  return {
    ...calculo,
    definido:
      Number.isSafeInteger(Math.round(totalBase * 100)) &&
      registrosSelecionados().every((r) => r.valor > 0) &&
      Number.isSafeInteger(Math.round(calculo.totalFinal * 100)),
    taxaValida:
      calculo.taxaValida &&
      !erroValor(document.getElementById("taxaCartao").value, {
        percentual: true,
      }),
    precisaTroco: document.getElementById("precisaTroco").value === "Sim",
    valorTroco: document.getElementById("valorTroco").value,
  };
}

export function renderizarPagamento() {
  const d = obterDadosPagamento();
  validarTroco(d.totalFinal);
  document.getElementById("resumoFormaPagamento").textContent =
    d.forma || "Não informada";
  const cartao = d.forma === "Cartão de Crédito",
    dinheiro = d.forma === "Dinheiro";
  document.getElementById("linhaParcelas").classList.toggle("hidden", !cartao);
  document.getElementById("linhaAcrescimo").classList.toggle("hidden", !cartao);
  document
    .getElementById("linhaTroco")
    .classList.toggle("hidden", !dinheiro || !d.precisaTroco);
  if (cartao) {
    document.getElementById("resumoParcelas").textContent =
      d.definido && d.taxaValida
        ? `${d.parcelas}x de ${fmtMoeda(d.valorParcela)}`
        : "A definir";
    document.getElementById("resumoAcrescimo").textContent = d.taxaValida
      ? `${fmtPct(d.taxa)}% (${fmtMoeda(d.acrescimo)})`
      : "Informe a taxa";
  }
  if (dinheiro && d.precisaTroco)
    document.getElementById("resumoTroco").textContent = d.valorTroco
      ? `R$ ${d.valorTroco}`
      : "Informe";
  document.getElementById("totalComPagamento").textContent = fmtMoeda(
    d.definido && (!cartao || d.taxaValida) ? d.totalFinal : NaN,
  );
  atualizarResumoEscolhasCliente();
}

export function toggleTroco() {
  const p = document.getElementById("precisaTroco").value === "Sim";
  document.getElementById("campoValorTroco").classList.toggle("hidden", !p);
  document.getElementById("valorTroco").required = p;
  renderizarPagamento();
}

export function atualizarCamposPagamento() {
  const ativo = sessao.obterEstado().modoAtual === "os",
    forma = document.getElementById("formaPagamento").value;
  const cartao = ativo && forma === "Cartão de Crédito",
    pix = ativo && forma === "PIX",
    dinheiro = ativo && forma === "Dinheiro";
  document.getElementById("formaPagamento").disabled = !ativo;
  document.getElementById("campoParcelas").classList.toggle("hidden", !cartao);
  document
    .getElementById("campoTaxaCartao")
    .classList.toggle("hidden", !cartao);
  document.getElementById("avisoPix").classList.toggle("hidden", !pix);
  document
    .getElementById("campoDinheiro")
    .classList.toggle("hidden", !dinheiro);
  document.getElementById("parcelasCartao").disabled = !cartao;
  document.getElementById("taxaCartao").disabled = !cartao;
  document.getElementById("parcelasCartao").required = cartao;
  document.getElementById("taxaCartao").required = cartao;
  if (cartao && !document.getElementById("taxaCartao").value.trim())
    atualizarTaxaCartao();
  renderizarPagamento();
}

export function gerarResumoPagamento() {
  const d = obterDadosPagamento();
  if (!d.definido || (d.forma === "Cartão de Crédito" && !d.taxaValida))
    return "*FORMA DE PAGAMENTO*\n- Total a definir — confira preços e taxa antes de aprovar.";
  let r = "*FORMA DE PAGAMENTO*\n";
  if (!d.forma) return r + "- Não informada";
  r += `- Forma: *${d.forma}*\n`;
  if (d.forma === "Cartão de Crédito") {
    r += `- Parcelas: *${d.parcelas}x de ${fmtMoeda(d.valorParcela)}*\n`;
    r += `- Taxa: *${fmtPct(d.taxa)}%* (acréscimo ${respostaEmNegritoWhatsApp(fmtMoeda(d.acrescimo))})\n- As taxas são de responsabilidade da operadora/administradora da maquininha e podem mudar a qualquer momento, sem aviso prévio.\n`;
  } else if (d.forma === "PIX") r += `- PIX: *${CFG.pix}*\n`;
  else if (d.forma === "Dinheiro")
    r += `- Troco: *${d.precisaTroco ? (validarTroco(d.totalFinal) ? `Sim, para ${fmtMoeda(parseNumeroDecimal(d.valorTroco))}` : "Valor inválido — revise antes de enviar") : "Não (exato)"}*\n`;
  r += `- Total a pagar: ${respostaEmNegritoWhatsApp(fmtMoeda(d.totalFinal))}`;
  return r;
}
