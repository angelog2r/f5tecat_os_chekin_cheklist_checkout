import { adicionarEvidenciasTermosPDF } from "./documento-evidencias-pdf.mjs?v=15";
import { adicionarAssinaturaPDF } from "./assinatura-pdf.mjs?v=15";
import { totalItemOS, descricaoItemOS } from "../itens-orcamento.mjs?v=15";
import { detalhesEntradaAparelho } from "../atendimento-dados.mjs?v=15";
import { itensHardwareDaOS } from "../atendimento-dados.mjs?v=15";
// pdf: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=15";
import {
  CFG,
  fotosComodatoEntradaIds,
  fotosComodatoSaidaIds,
  fotosEntradaIds,
  fotosSaidaCapturaIds,
  itensHardware,
} from "./contexto.mjs?v=15";
import { fmtMoeda, mostrarAlerta } from "./dialogos.mjs?v=15";
import { defeitosMantidosPorEscolha } from "./diagnostico.mjs?v=15";
import { textoEvidenciaAceite } from "./workflow.mjs?v=15";
import { getHistorico, setHistorico } from "./historico-repositorio.mjs?v=15";
import { capturarFotosEtapa } from "./fotos-processamento.mjs?v=15";
import {
  comTravaHistorico,
  exigirRevisaoOS,
} from "./historico-atendimento.mjs?v=15";
import { calcularDataGarantia } from "./mensagens.mjs?v=15";

import { carregarJSPDF, gerarQRCodeDataURL } from "./bibliotecas.mjs?v=15";

// Orçamento salvo é documento de proposta, não comprovante de execução/pagamento.
const ehOrcamentoPDF = (os) =>
  ["Em Orçamento", "Orçamento Final Enviado"].includes(os.status);

export async function prepararFotosAtendimentoPDF(
  os,
  incluirEntrada = true,
  incluirSaida = true,
) {
  // Nunca misturar os anexos abertos de outra OS com o documento do histórico.
  if (os.numero !== estado.osSessaoNumero) return os;
  const entradaIds = incluirEntrada
    ? [...fotosEntradaIds, ...fotosComodatoEntradaIds]
    : [];
  const saidaIds = incluirSaida
    ? [...fotosSaidaCapturaIds, ...fotosComodatoSaidaIds]
    : [];
  if (
    ![...entradaIds, ...saidaIds].some(
      (id) => document.getElementById(id)?.files.length,
    )
  )
    return os;
  // Captura inclusive anexos novos ainda não salvos e fotos do reserva que
  // continuem anexadas, independentemente da disponibilidade atual do comodato.
  // Uma falha de leitura impede o PDF; não gera documento faltando uma foto.
  const anterior = os.fotos || {};
  const entrada = incluirEntrada
    ? await capturarFotosEtapa(
        entradaIds,
        anterior.checkin || [],
        anterior.indices?.checkin || {},
      )
    : {
        fotos: anterior.checkin || [],
        indices: anterior.indices?.checkin || {},
      };
  const saida = incluirSaida
    ? await capturarFotosEtapa(
        saidaIds,
        anterior.checkout || [],
        anterior.indices?.checkout || {},
      )
    : {
        fotos: anterior.checkout || [],
        indices: anterior.indices?.checkout || {},
      };
  const fotos = {
    ...anterior,
    checkin: entrada.fotos,
    checkout: saida.fotos,
    indices: {
      ...anterior.indices,
      checkin: entrada.indices,
      checkout: saida.indices,
    },
  };
  await comTravaHistorico(() => {
    const historico = getHistorico(),
      salva = historico.find((item) => item.numero === os.numero);
    if (salva) {
      exigirRevisaoOS(os.numero, anterior, salva.fotos || {});
      salva.fotos = fotos;
      setHistorico(historico);
    }
  });
  return { ...os, fotos };
}

export function opcaoConteudoPDF(id, opcoes = {}) {
  return opcoes.conteudo?.[id] ?? Boolean(document.getElementById(id)?.checked);
}

export function obterFotosBase64(os, opcoes = {}) {
  return {
    checkin: opcaoConteudoPDF("pdfIncluirFotosCheckin", opcoes)
      ? os.evidencias?.entrada?.dados.fotos?.checkin || os.fotos?.checkin || []
      : [],
    checkout: opcaoConteudoPDF("pdfIncluirFotosCheckout", opcoes)
      ? os.evidencias?.saida?.dados.fotos?.checkout || os.fotos?.checkout || []
      : [],
  };
}

export function adicionarChecklistPDF(
  doc,
  y,
  maxY,
  pageW,
  titulo,
  checklistObj,
  itemList = itensHardware,
) {
  const margin = 14,
    maxW = pageW - 28;
  if (y > maxY - 20) {
    doc.addPage();
    y = 15;
  }
  doc.setFillColor(235, 235, 235);
  doc.rect(margin, y - 4, maxW, 7, "F");
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text(titulo, margin + 2, y + 1);
  y += 8;
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  const itens = Object.entries(checklistObj || {}).filter(
    ([_, v]) => v && v !== "Não informado",
  );
  if (!itens.length) {
    doc.text("Nenhum item registrado.", margin + 2, y);
    return y + 5;
  }
  for (let i = 0; i < itemList.length; i++) {
    const key = titulo.toLowerCase().includes("entrada")
        ? `hw_${i}`
        : `out_${i}`,
      valor = checklistObj[key];
    if (!valor || valor === "Não informado") continue;
    if (y > maxY - 10) {
      doc.addPage();
      y = 15;
    }
    doc.setFont("helvetica", "bold");
    doc.text(`${itemList[i]}:`, margin + 2, y);
    doc.setFont("helvetica", "normal");
    let cor = [0, 0, 0];
    if (valor === "OK") cor = [21, 128, 61];
    else if (valor === "Defeito") cor = [185, 28, 28];
    else if (valor === "Não Testado") cor = [180, 83, 9];
    doc.setTextColor(cor[0], cor[1], cor[2]);
    doc.text(valor, margin + 55, y);
    doc.setTextColor(0, 0, 0);
    y += 4;
  }
  return y + 4;
}

export function adicionarFotosPDF(doc, y, maxY, pageW, titulo, fotos, maxW) {
  if (!fotos?.length) return y;
  const margin = 14,
    imgW = (maxW - 10) / 2,
    imgH = imgW * 1.2;
  if (y + 8 + imgH > maxY) {
    doc.addPage();
    y = 15;
  }
  doc.setFillColor(235, 235, 235);
  doc.rect(margin, y - 4, maxW, 7, "F");
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.text(titulo, margin + 2, y + 1);
  y += 8;
  for (let i = 0; i < fotos.length; i += 2) {
    if (y + imgH > maxY) {
      doc.addPage();
      y = 15;
    }
    for (let coluna = 0; coluna < 2 && i + coluna < fotos.length; coluna++) {
      doc.addImage(
        fotos[i + coluna],
        "JPEG",
        margin + coluna * (imgW + 10),
        y,
        imgW,
        imgH,
      );
    }
    y += imgH + 5;
  }
  return y + 4;
}

export async function gerarPDFA4(numero, dadosCustom, opcoes = {}) {
  let os = dadosCustom || getHistorico().find((o) => o.numero === numero);
  if (!os) {
    await mostrarAlerta("OS não encontrada.", "Erro");
    return;
  }
  if (!opcoes.somenteSnapshot)
    os = await prepararFotosAtendimentoPDF(
      os,
      opcaoConteudoPDF("pdfIncluirFotosCheckin", opcoes),
      opcaoConteudoPDF("pdfIncluirFotosCheckout", opcoes),
    );
  await carregarJSPDF();
  const { jsPDF } = window.jspdf || {};
  if (!jsPDF) {
    if (opcoes.baixar === false || opcoes.propagarErros)
      throw new Error("PDF não carregado.");
    await mostrarAlerta("PDF não carregado.", "Erro");
    return;
  }
  const cli = os.cliente || {},
    ap = os.aparelho || {},
    ent = os.entrega || {},
    pag = os.pagamento || {};
  const dataCriacao = os.criadoEm ? new Date(os.criadoEm) : new Date();
  const dataValida = !Number.isNaN(dataCriacao.getTime())
    ? dataCriacao
    : new Date();
  const qrUrl = await gerarQRCodeDataURL(CFG.linkAvaliacaoGoogle);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth(),
    maxY = 270,
    maxW = pageW - 28;
  let y = 15;
  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.text("F5Tec Assistência Técnica", pageW / 2, y, { align: "center" });
  y += 6;
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text(
    `CPF/CNPJ: ${CFG.cnpj} · Contato: ${CFG.telefoneContato}`,
    pageW / 2,
    y,
    { align: "center" },
  );
  y += 4;
  doc.text(CFG.enderecoEmpresa, pageW / 2, y, { align: "center" });
  y += 6;
  doc.setDrawColor(0, 0, 0);
  doc.line(14, y, pageW - 14, y);
  y += 6;
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(
    ehOrcamentoPDF(os) ? "Orçamento de Serviço" : "Ordem de Serviço",
    pageW / 2,
    y,
    { align: "center" },
  );
  y += 8;
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`O.S. Nº: ${os.numero}`, 14, y);
  const dtStr = dataValida.toLocaleDateString("pt-BR");
  doc.text(`Abertura: ${dtStr}`, pageW - 14, y, { align: "right" });
  y += 5;
  if (ehOrcamentoPDF(os)) {
    doc.setFontSize(8);
    doc.text(
      "Proposta — não comprova aprovação, pagamento ou execução.",
      14,
      y,
    );
    y += 4;
    doc.text(
      "Garantia: 90 dias do encerramento; esta proposta não inicia novo prazo.",
      14,
      y,
    );
  } else {
    const prev = calcularDataGarantia(os);
    doc.text(`Garantia: ${prev.toLocaleDateString("pt-BR")}`, pageW - 14, y, {
      align: "right",
    });
  }
  y += 8;
  const secao = (t) => {
    if (y > maxY - 20) {
      doc.addPage();
      y = 15;
    }
    doc.setFillColor(235, 235, 235);
    doc.rect(14, y - 4, maxW, 7, "F");
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text(t, 16, y + 1);
    y += 8;
  };
  const campo = (label, valor) => {
    if (y > maxY - 10) {
      doc.addPage();
      y = 15;
    }
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    const rotulo = label + ":";
    doc.text(rotulo, 16, y);
    // O rótulo em negrito pode ultrapassar a antiga coluna fixa de 45 mm.
    const larguraRotulo = doc.getTextWidth
      ? doc.getTextWidth(rotulo)
      : rotulo.length * 2.2;
    const inicioValor = Math.max(45, 16 + larguraRotulo + 3);
    doc.setFont("helvetica", "normal");
    const lines = doc.splitTextToSize(
      String(valor || "—"),
      pageW - 14 - inicioValor,
    );
    doc.text(lines, inicioValor, y);
    y += Math.max(1, lines.length) * 5;
  };
  secao("DADOS DO CLIENTE");
  campo("Nome", cli.nome);
  campo("CPF", cli.cpf || "—");
  campo("Endereço", ent.endereco || "Não informado");
  campo("Telefone", cli.telefone);
  y += 3;
  secao("INFORMAÇÕES DO PRODUTO");
  campo("Tipo", ap.tipo);
  campo("Marca", ap.marca);
  campo("Modelo", ap.modelo);
  campo("Cor", ap.cor);
  for (const [rotulo, valor] of detalhesEntradaAparelho(ap)) {
    if (y > maxY - 10) {
      doc.addPage();
      y = 15;
    }
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(`${rotulo}:`, 16, y);
    y += 5;
    doc.setFont("helvetica", "normal");
    for (const linha of doc.splitTextToSize(valor, maxW - 4)) {
      if (y > maxY - 5) {
        doc.addPage();
        y = 15;
      }
      doc.text(linha, 16, y);
      y += 5;
    }
  }
  y += 3;
  secao("DIAGNÓSTICO E SERVIÇO");
  campo("Reclamação", ap.defeito);
  const solucao = os.workflow?.desistenciaSemRecebimento
    ? "Desistência antes do recebimento: sem vistoria, diagnóstico ou reparo."
    : os.diagnostico?.solucaoCustom ||
      os.checkout?.servicosRealizados ||
      (os.registros || [])
        .filter((r) => r.selecionado !== false && r.categoria === "Serviço")
        .map((r) => r.descricao)
        .join(", ") ||
      "A definir";
  campo(ehOrcamentoPDF(os) ? "Serviço proposto" : "Itens arrumados", solucao);
  y += 3;
  const naoReparados = defeitosMantidosPorEscolha(os);
  if (naoReparados.length) {
    secao("DEFEITOS MANTIDOS POR ESCOLHA DO CLIENTE");
    campo("Sem reparo", naoReparados.join(", "));
  }
  secao("VALORES");
  const servicos = (os.registros || []).filter(
      (r) => r.selecionado !== false && r.categoria === "Serviço",
    ),
    pecas = (os.registros || []).filter(
      (r) => r.selecionado !== false && r.categoria === "Peça",
    );
  doc.setFont("helvetica", "bold");
  doc.text("Serviços:", 16, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  servicos.forEach((s) =>
    campo(
      "-",
      `${s.quantidade}× ${descricaoItemOS(s)} — ${fmtMoeda(totalItemOS(s))}`,
    ),
  );
  const totServ = servicos.reduce((t, s) => t + totalItemOS(s), 0);
  doc.setFont("helvetica", "bold");
  doc.text(`Valor serviços: ${fmtMoeda(totServ)}`, 16, y);
  y += 7;
  doc.text("Peças/Produtos:", 16, y);
  y += 5;
  doc.setFont("helvetica", "normal");
  pecas.forEach((p) =>
    campo(
      "-",
      `${p.quantidade}× ${descricaoItemOS(p)} — ${fmtMoeda(totalItemOS(p))}`,
    ),
  );
  const totPec = pecas.reduce((t, p) => t + totalItemOS(p), 0);
  const valorFinal =
    typeof pag.total === "number" &&
    Number.isFinite(pag.total) &&
    pag.total >= 0
      ? pag.total
      : totServ + totPec;
  doc.setFont("helvetica", "bold");
  doc.text(`Valor peças/produtos: ${fmtMoeda(totPec)}`, 16, y);
  y += 7;
  doc.setFontSize(12);
  doc.text(`Valor Final: ${fmtMoeda(valorFinal)}`, 16, y);
  y += 6;
  const formaTxt =
    pag.forma === "Cartão de Crédito" && pag.parcelas > 1
      ? `Cartão de Crédito (${pag.parcelas}x de ${fmtMoeda(valorFinal / pag.parcelas)})`
      : pag.forma || "Não informada";
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`Condição de pagamento: ${formaTxt}`, 16, y);
  y += 8;
  const incCheckin =
      !os.workflow?.desistenciaSemRecebimento &&
      opcaoConteudoPDF("pdfIncluirCheckin", opcoes),
    incLaudo =
      !os.workflow?.desistenciaSemRecebimento &&
      opcaoConteudoPDF("pdfIncluirLaudo", opcoes),
    incCheckout =
      !os.workflow?.desistenciaSemRecebimento &&
      opcaoConteudoPDF("pdfIncluirCheckout", opcoes);
  if (incCheckin)
    y = adicionarChecklistPDF(
      doc,
      y,
      maxY,
      pageW,
      "CHECKLIST DE ENTRADA (CLIENTE)",
      os.evidencias?.entrada?.dados.checklist?.hw || os.checklist?.hw,
      itensHardwareDaOS(os.evidencias?.entrada?.dados || os),
    );
  if (incLaudo) {
    secao("Laudo do Diagnóstico");
    const diag = os.diagnostico || {};
    campo("Resultado", diag.statusReparo || "—");
    campo(
      "Defeitos Identificados",
      (diag.defeitos || []).join(", ") || "Nenhum",
    );
    campo(
      "Itens Não Testados",
      (diag.naoTestados || []).join(", ") || "Nenhum",
    );
    y += 3;
  }
  if (incCheckout)
    y = adicionarChecklistPDF(
      doc,
      y,
      maxY,
      pageW,
      "CHECKLIST DE SAÍDA (CHECKOUT)",
      os.evidencias?.saida?.dados.checklist?.out || os.checklist?.out,
      itensHardwareDaOS(os.evidencias?.saida?.dados || os),
    );
  const fotos = obterFotosBase64(os, opcoes);
  if (fotos.checkin.length)
    y = adicionarFotosPDF(
      doc,
      y,
      maxY,
      pageW,
      "FOTOS DE CHECK-IN (ENTRADA)",
      fotos.checkin,
      maxW,
    );
  if (fotos.checkout.length)
    y = adicionarFotosPDF(
      doc,
      y,
      maxY,
      pageW,
      "FOTOS DE CHECK-OUT (SAÍDA)",
      fotos.checkout,
      maxW,
    );
  if (os.observacaoPDF) {
    if (y > maxY - 15) {
      doc.addPage();
      y = 15;
    }
    doc.setFont("helvetica", "italic");
    const lines = doc.splitTextToSize("Obs: " + os.observacaoPDF, maxW);
    doc.text(lines, 16, y);
    y += Math.max(1, lines.length) * 5;
  }
  y = adicionarEvidenciasTermosPDF(doc, os, y, maxY, pageW, 14);
  y = await adicionarAssinaturaPDF(doc, os, y, maxY, pageW, 14);
  y += 6;
  if (qrUrl) {
    if (y > maxY - 40) {
      doc.addPage();
      y = 15;
    }
    doc.setDrawColor(200, 200, 200);
    doc.line(14, y, pageW - 14, y);
    y += 6;
    doc.setFontSize(11);
    doc.setFont("helvetica", "bold");
    doc.text("Avalie nosso atendimento no Google:", 14, y);
    y += 6;
    doc.addImage(qrUrl, "PNG", 14, y, 35, 35);
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    const reviewLines = doc.splitTextToSize(
      "Escaneie o QR code com a câmera do celular para avaliar a F5Tec.\n" +
        CFG.linkAvaliacaoGoogle,
      maxW - 45,
    );
    doc.text(reviewLines, 52, y + 4);
    y += 40;
  }
  if (y > maxY - 12) {
    doc.addPage();
    y = 15;
  }
  y += 3;
  doc.setFontSize(9);
  doc.setFont("helvetica", "italic");
  const notaAceite = textoEvidenciaAceite(os);
  const lines = doc.splitTextToSize(notaAceite, maxW);
  doc.text(lines, 14, y);
  const nome = ehOrcamentoPDF(os)
    ? `F5Tec_Orcamento_${os.numero}_A4.pdf`
    : `F5Tec_OS_${os.numero}_A4.pdf`;
  if (opcoes.baixar !== false) doc.save(nome);
  return { doc, nome };
}

export async function gerarPDFTermico(
  numero,
  largura,
  dadosCustom,
  opcoes = {},
) {
  let os = dadosCustom || getHistorico().find((o) => o.numero === numero);
  if (!os) {
    await mostrarAlerta("OS não encontrada.", "Erro");
    return;
  }
  if (!opcoes.somenteSnapshot)
    os = await prepararFotosAtendimentoPDF(
      os,
      opcaoConteudoPDF("pdfIncluirFotosCheckin", opcoes),
      opcaoConteudoPDF("pdfIncluirFotosCheckout", opcoes),
    );
  await carregarJSPDF();
  const { jsPDF } = window.jspdf || {};
  if (!jsPDF) {
    if (opcoes.baixar === false || opcoes.propagarErros)
      throw new Error("PDF não carregado.");
    await mostrarAlerta("PDF não carregado.", "Erro");
    return;
  }
  const cli = os.cliente || {},
    ap = os.aparelho || {},
    ent = os.entrega || {},
    pag = os.pagamento || {};
  const dataCriacao = os.criadoEm ? new Date(os.criadoEm) : new Date();
  const dataValida = !Number.isNaN(dataCriacao.getTime())
    ? dataCriacao
    : new Date();
  const qrUrl = await gerarQRCodeDataURL(CFG.linkAvaliacaoGoogle);
  const doc = new jsPDF({ unit: "mm", format: [largura, 400] });
  const pageW = doc.internal.pageSize.getWidth(),
    margin = 3,
    maxW = pageW - margin * 2,
    maxY = 385;
  let y = 8;
  const txt = (text, size = 8, style = "normal", align) => {
    doc.setFontSize(size);
    doc.setFont("helvetica", style);
    doc.splitTextToSize(String(text || "—"), maxW).forEach((line) => {
      if (y > maxY) {
        doc.addPage();
        y = 8;
      }
      doc.text(line, align === "center" ? pageW / 2 : margin, y, {
        align: align === "center" ? "center" : "left",
      });
      y += 4;
    });
  };
  const linha = () => {
    if (y > maxY) {
      doc.addPage();
      y = 8;
    }
    y += 1;
    doc.line(margin, y, pageW - margin, y);
    y += 3;
  };
  txt("F5Tec Assistência Técnica", 10, "bold", "center");
  txt(`CPF/CNPJ: ${CFG.cnpj}`, 7, "normal", "center");
  txt(`Contato: ${CFG.telefoneContato}`, 7, "normal", "center");
  linha();
  if (ehOrcamentoPDF(os)) txt("ORÇAMENTO DE SERVIÇO", 9, "bold");
  txt(`O.S. Nº: ${os.numero}`, 9, "bold");
  txt(`Data: ${dataValida.toLocaleDateString("pt-BR")}`, 7);
  if (ehOrcamentoPDF(os)) {
    txt("Proposta — não comprova aprovação, pagamento ou execução.", 7);
    txt(
      "Garantia: 90 dias do encerramento; esta proposta não inicia novo prazo.",
      7,
    );
  } else {
    const prev = calcularDataGarantia(os);
    txt(`Garantia: ${prev.toLocaleDateString("pt-BR")}`, 7);
  }
  linha();
  txt("DADOS DO CLIENTE", 9, "bold");
  txt(`Nome: ${cli.nome || "—"}`, 7);
  txt(`CPF: ${cli.cpf || "—"}`, 7);
  txt(`Tel: ${cli.telefone || "—"}`, 7);
  if (ent.endereco) txt(`End: ${ent.endereco}`, 7);
  linha();
  txt("INFORMAÇÕES DO PRODUTO", 9, "bold");
  txt(`Marca: ${ap.marca || "—"}`, 7);
  txt(`Modelo: ${ap.modelo || "—"}`, 7);
  txt(`Cor: ${ap.cor || "—"}`, 7);
  for (const [rotulo, valor] of detalhesEntradaAparelho(ap))
    txt(`${rotulo}: ${valor}`, 7);
  linha();
  txt("DIAGNÓSTICO E SERVIÇO", 9, "bold");
  txt(`Reclamação: ${ap.defeito || "—"}`, 7);
  const solucao = os.workflow?.desistenciaSemRecebimento
    ? "Desistência antes do recebimento: sem vistoria, diagnóstico ou reparo."
    : os.diagnostico?.solucaoCustom ||
      os.checkout?.servicosRealizados ||
      (os.registros || [])
        .filter((r) => r.selecionado !== false && r.categoria === "Serviço")
        .map((r) => r.descricao)
        .join(", ") ||
      "A definir";
  txt(
    `${ehOrcamentoPDF(os) ? "Serviço proposto" : "Itens arrumados"}: ${solucao}`,
    7,
  );
  linha();
  const naoReparados = defeitosMantidosPorEscolha(os);
  if (naoReparados.length) {
    txt("DEFEITOS MANTIDOS POR ESCOLHA DO CLIENTE", 8, "bold");
    txt(naoReparados.join(", "), 7);
    linha();
  }
  txt("VALORES", 9, "bold");
  const servicos = (os.registros || []).filter(
      (r) => r.selecionado !== false && r.categoria === "Serviço",
    ),
    pecas = (os.registros || []).filter(
      (r) => r.selecionado !== false && r.categoria === "Peça",
    );
  servicos.forEach((s) =>
    txt(
      `  ${s.quantidade}x ${descricaoItemOS(s)} - ${fmtMoeda(totalItemOS(s))}`,
      7,
    ),
  );
  const totServ = servicos.reduce((t, s) => t + totalItemOS(s), 0);
  pecas.forEach((p) =>
    txt(
      `  ${p.quantidade}x ${descricaoItemOS(p)} - ${fmtMoeda(totalItemOS(p))}`,
      7,
    ),
  );
  const totPec = pecas.reduce((t, p) => t + totalItemOS(p), 0);
  txt(
    `Total: ${fmtMoeda(typeof pag.total === "number" && Number.isFinite(pag.total) && pag.total >= 0 ? pag.total : totServ + totPec)}`,
    9,
    "bold",
    "center",
  );
  linha();
  const incCheckin =
      !os.workflow?.desistenciaSemRecebimento &&
      opcaoConteudoPDF("pdfIncluirCheckin", opcoes),
    incLaudo =
      !os.workflow?.desistenciaSemRecebimento &&
      opcaoConteudoPDF("pdfIncluirLaudo", opcoes),
    incCheckout =
      !os.workflow?.desistenciaSemRecebimento &&
      opcaoConteudoPDF("pdfIncluirCheckout", opcoes);
  if (incCheckin) {
    txt("CHECKLIST DE ENTRADA", 8, "bold");
    const hw =
      os.evidencias?.entrada?.dados.checklist?.hw || os.checklist?.hw || {};
    itensHardwareDaOS(os.evidencias?.entrada?.dados || os).forEach(
      (item, i) => {
        const v = hw[`hw_${i}`];
        if (v && v !== "Não informado") txt(`${item}: ${v}`, 7);
      },
    );
    linha();
  }
  if (incLaudo) {
    txt("Laudo do Diagnóstico", 8, "bold");
    const d = os.diagnostico || {};
    txt(`Resultado: ${d.statusReparo || "—"}`, 7);
    if (d.defeitos?.length) txt(`Defeitos: ${d.defeitos.join(", ")}`, 7);
    linha();
  }
  if (incCheckout) {
    txt("CHECKLIST DE SAÍDA", 8, "bold");
    const out =
      os.evidencias?.saida?.dados.checklist?.out || os.checklist?.out || {};
    itensHardwareDaOS(os.evidencias?.saida?.dados || os).forEach((item, i) => {
      const v = out[`out_${i}`];
      if (v && v !== "Não informado") txt(`${item}: ${v}`, 7);
    });
    linha();
  }
  const fotos = obterFotosBase64(os, opcoes);
  if (fotos.checkin.length) {
    txt("FOTOS DE CHECK-IN", 8, "bold");
    const imgW = maxW - 4;
    fotos.checkin.forEach((b64) => {
      if (y + imgW * 1.2 > maxY) {
        doc.addPage();
        y = 8;
      }
      doc.addImage(b64, "JPEG", margin + 2, y, imgW, imgW * 1.2);
      y += imgW * 1.2 + 4;
    });
    linha();
  }
  if (fotos.checkout.length) {
    txt("FOTOS DE CHECK-OUT", 8, "bold");
    const imgW = maxW - 4;
    fotos.checkout.forEach((b64) => {
      if (y + imgW * 1.2 > maxY) {
        doc.addPage();
        y = 8;
      }
      doc.addImage(b64, "JPEG", margin + 2, y, imgW, imgW * 1.2);
      y += imgW * 1.2 + 4;
    });
    linha();
  }
  if (os.observacaoPDF) {
    txt(`Obs: ${os.observacaoPDF}`, 6, "italic");
    linha();
  }
  y = adicionarEvidenciasTermosPDF(doc, os, y, 385, pageW, margin);
  y = await adicionarAssinaturaPDF(doc, os, y, 385, pageW, margin);
  if (qrUrl) {
    if (y > 330) {
      doc.addPage();
      y = 8;
    }
    txt("AVALIE NO GOOGLE", 9, "bold", "center");
    const qrSize = largura === 58 ? 35 : 40;
    doc.addImage(qrUrl, "PNG", (pageW - qrSize) / 2, y, qrSize, qrSize);
    y += qrSize + 2;
    txt("Escaneie o QR code acima", 6, "italic", "center");
  }
  y += 4;
  doc.line(margin, y, pageW - margin, y);
  y += 3;
  txt(textoEvidenciaAceite(os), 6, "italic", "center");
  const nome = ehOrcamentoPDF(os)
    ? `F5Tec_Orcamento_${os.numero}_${largura}mm.pdf`
    : `F5Tec_OS_${os.numero}_${largura}mm.pdf`;
  if (opcoes.baixar !== false) doc.save(nome);
  return { doc, nome };
}
