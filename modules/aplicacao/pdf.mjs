import { paginarSetoresA4 } from "../paginacao-a4.mjs?v=26";
import {
  adicionarEvidenciasTermosPDF,
  paragrafosEvidenciasPDF,
} from "./documento-evidencias-pdf.mjs?v=26";
import { adicionarAssinaturaPDF } from "./assinatura-pdf.mjs?v=26";
import { totalItemOS, descricaoItemOS } from "../itens-orcamento.mjs?v=26";
import { detalhesEntradaAparelho } from "../atendimento-dados.mjs?v=26";
import { itensHardwareDaOS } from "../atendimento-dados.mjs?v=26";
// pdf: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  CFG,
  fotosComodatoEntradaIds,
  fotosComodatoSaidaIds,
  fotosEntradaIds,
  fotosSaidaCapturaIds,
  itensHardware,
} from "./contexto.mjs?v=26";
import { fmtMoeda, mostrarAlerta } from "./dialogos.mjs?v=26";
import { defeitosMantidosPorEscolha } from "./diagnostico.mjs?v=26";
import { textoEvidenciaAceite } from "./workflow.mjs?v=26";
import { getHistorico, setHistorico } from "./historico-repositorio.mjs?v=26";
import { capturarFotosEtapa } from "./fotos-processamento.mjs?v=26";
import {
  comTravaHistorico,
  exigirRevisaoOS,
} from "./historico-atendimento.mjs?v=26";
import { calcularDataGarantia } from "./mensagens.mjs?v=31.1";

import { carregarJSPDF, gerarQRCodeDataURL } from "./bibliotecas.mjs?v=26";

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
    maxY = 283,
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
  const setores = [];
  let atual;
  const secao = (titulo) => {
    atual = { titulo, blocos: [] };
    setores.push(atual);
  };
  const bloco = (altura, desenhar) => atual.blocos.push({ altura, desenhar });
  const texto = (
    valor,
    tamanho = 10,
    estilo = "normal",
    x = 16,
    largura = maxW - 4,
    indivisivel = false,
  ) => {
    doc.setFontSize(tamanho);
    doc.setFont("helvetica", estilo);
    const linhas = doc.splitTextToSize(String(valor || "—"), largura);
    const passo = tamanho === 7 ? 3.5 : 5;
    // Campos extensos podem continuar em blocos; cláusulas permanecem inteiras.
    const limite = Math.floor((maxY - 15 - 8) / passo);
    if (indivisivel && linhas.length > limite)
      throw new Error(
        "Uma cláusula excede a página A4. Revise o texto antes de gerar; nenhuma cláusula será cortada ou reduzida.",
      );
    for (let i = 0; i < linhas.length; i += limite) {
      const parte = linhas.slice(i, i + limite);
      bloco(Math.max(1, parte.length) * passo, (cy) => {
        doc.setFontSize(tamanho);
        doc.setFont("helvetica", estilo);
        if (parte.length === 1) doc.text(parte, x, cy);
        else parte.forEach((linha, i) => doc.text(linha, x, cy + i * passo));
      });
    }
  };
  const campo = (rotulo, valor) => {
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    const label = rotulo + ":";
    const larguraLabel = doc.getTextWidth
      ? doc.getTextWidth(label)
      : label.length * 2.2;
    const x = Math.max(45, 16 + larguraLabel + 3);
    doc.setFont("helvetica", "normal");
    const linhas = doc.splitTextToSize(String(valor || "—"), pageW - 14 - x);
    const limite = Math.floor((maxY - 15 - 8) / 5);
    for (let i = 0; i < linhas.length; i += limite) {
      const parte = linhas.slice(i, i + limite);
      bloco(Math.max(1, parte.length) * 5, (cy) => {
        doc.setFontSize(10);
        doc.setFont("helvetica", "bold");
        doc.text(label, 16, cy);
        doc.setFont("helvetica", "normal");
        if (parte.length === 1) doc.text(parte, x, cy);
        else parte.forEach((linha, i) => doc.text(linha, x, cy + i * 5));
      });
    }
  };
  secao("DADOS DO CLIENTE");
  campo("Nome", cli.nome);
  campo("CPF", cli.cpf || "—");
  campo("Endereço", ent.endereco || "Não informado");
  campo("Telefone", cli.telefone);
  secao("INFORMAÇÕES DO PRODUTO");
  campo("Tipo", ap.tipo);
  campo("Marca", ap.marca);
  campo("Modelo", ap.modelo);
  campo("Cor", ap.cor);
  for (const [rotulo, valor] of detalhesEntradaAparelho(ap))
    campo(rotulo, valor);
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
  texto("Serviços:", 10, "bold");
  servicos.forEach((r) =>
    campo(
      "-",
      `${r.quantidade}× ${descricaoItemOS(r)} — ${fmtMoeda(totalItemOS(r))}`,
    ),
  );
  const totServ = servicos.reduce((t, r) => t + totalItemOS(r), 0),
    totPec = pecas.reduce((t, r) => t + totalItemOS(r), 0);
  texto(`Valor serviços: ${fmtMoeda(totServ)}`, 10, "bold");
  texto("Peças/Produtos:", 10, "bold");
  pecas.forEach((r) =>
    campo(
      "-",
      `${r.quantidade}× ${descricaoItemOS(r)} — ${fmtMoeda(totalItemOS(r))}`,
    ),
  );
  const valorFinal =
    typeof pag.total === "number" &&
    Number.isFinite(pag.total) &&
    pag.total >= 0
      ? pag.total
      : totServ + totPec;
  texto(`Valor peças/produtos: ${fmtMoeda(totPec)}`, 10, "bold");
  texto(`Valor Final: ${fmtMoeda(valorFinal)}`, 12, "bold");
  const formaTxt =
    pag.forma === "Cartão de Crédito" && pag.parcelas > 1
      ? `Cartão de Crédito (${pag.parcelas}x de ${fmtMoeda(valorFinal / pag.parcelas)})`
      : pag.forma || "Não informada";
  texto(`Condição de pagamento: ${formaTxt}`);
  const checklist = (titulo, valores, itens, prefixo) => {
    secao(titulo);
    for (let i = 0; i < itens.length; i++) {
      const v = valores?.[prefixo + i];
      if (!v || v === "Não informado") continue;
      // Cada linha de tabela é uma unidade indivisível.
      bloco(4, (cy) => {
        doc.setFontSize(9);
        doc.setFont("helvetica", "bold");
        doc.text(`${itens[i]}:`, 16, cy);
        doc.setFont("helvetica", "normal");
        const cor =
          v === "OK"
            ? [21, 128, 61]
            : v === "Defeito"
              ? [185, 28, 28]
              : v === "Não Testado"
                ? [180, 83, 9]
                : [0, 0, 0];
        doc.setTextColor(...cor);
        doc.text(v, 69, cy);
        doc.setTextColor(0, 0, 0);
      });
    }
    if (!atual.blocos.length) texto("Nenhum item registrado.", 9);
  };
  if (!os.workflow?.desistenciaSemRecebimento) {
    if (opcaoConteudoPDF("pdfIncluirCheckin", opcoes))
      checklist(
        "CHECKLIST DE ENTRADA (CLIENTE)",
        os.evidencias?.entrada?.dados.checklist?.hw || os.checklist?.hw,
        itensHardwareDaOS(os.evidencias?.entrada?.dados || os),
        "hw_",
      );
    if (opcaoConteudoPDF("pdfIncluirLaudo", opcoes)) {
      secao("Laudo do Diagnóstico");
      campo("Resultado", os.diagnostico?.statusReparo);
      campo(
        "Defeitos Identificados",
        (os.diagnostico?.defeitos || []).join(", ") || "Nenhum",
      );
      campo(
        "Itens Não Testados",
        (os.diagnostico?.naoTestados || []).join(", ") || "Nenhum",
      );
    }
    if (opcaoConteudoPDF("pdfIncluirCheckout", opcoes))
      checklist(
        "CHECKLIST DE SAÍDA (CHECKOUT)",
        os.evidencias?.saida?.dados.checklist?.out || os.checklist?.out,
        itensHardwareDaOS(os.evidencias?.saida?.dados || os),
        "out_",
      );
  }
  const fotos = obterFotosBase64(os, opcoes);
  for (const [titulo, lista] of [
    ["FOTOS DE CHECK-IN (ENTRADA)", fotos.checkin],
    ["FOTOS DE CHECK-OUT (SAÍDA)", fotos.checkout],
  ]) {
    if (!lista.length) continue;
    secao(titulo);
    // Mesmos bytes, ordem, formato e dimensões anteriores; muda só a quebra A4.
    const imgW = (maxW - 10) / 2,
      imgH = imgW * 1.2;
    for (let i = 0; i < lista.length; i += 2) {
      const linha = lista.slice(i, i + 2);
      bloco(imgH + 5, (cy) =>
        linha.forEach((b64, col) =>
          doc.addImage(b64, "JPEG", 14 + col * (imgW + 10), cy, imgW, imgH),
        ),
      );
    }
  }
  if (os.observacaoPDF) {
    secao("OBSERVAÇÕES");
    texto("Obs: " + os.observacaoPDF, 10, "italic");
  }
  const paragrafos = paragrafosEvidenciasPDF(os);
  if (paragrafos.length) {
    secao("EVIDÊNCIAS E TERMOS REGISTRADOS");
    for (const paragrafo of paragrafos)
      texto(paragrafo || " ", 7, "normal", 14, maxW, true);
  }
  if (os.assinatura) {
    secao("ASSINATURA");
    // Mede com o mesmo renderizador da assinatura sem desenhar ou inserir página.
    const comandos = [];
    const medidor = new Proxy(doc, {
      get(alvo, prop) {
        if (["text", "addImage", "setFont", "setFontSize"].includes(prop))
          return (...args) => {
            comandos.push([prop, args]);
            if (prop === "setFont" || prop === "setFontSize")
              alvo[prop](...args);
          };
        if (prop === "addPage")
          throw new Error("Assinatura maior que o bloco A4.");
        const v = alvo[prop];
        return typeof v === "function" ? v.bind(alvo) : v;
      },
    });
    const fim = await adicionarAssinaturaPDF(medidor, os, 15, maxY, pageW, 14);
    bloco(fim - 15, (cy) => {
      for (const [metodo, originais] of comandos) {
        const args = [...originais];
        if (metodo === "text") args[2] += cy - 15;
        if (metodo === "addImage") args[3] += cy - 15;
        doc[metodo](...args);
      }
    });
  }
  if (qrUrl) {
    secao("AVALIAÇÃO DO ATENDIMENTO");
    bloco(48, (cy) => {
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text("Avalie nosso atendimento no Google:", 14, cy);
      doc.addImage(qrUrl, "PNG", 14, cy + 6, 35, 35);
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.text(
        doc.splitTextToSize(
          "Escaneie o QR code com a câmera do celular para avaliar a F5 Tec.\n" +
            CFG.linkAvaliacaoGoogle,
          maxW - 45,
        ),
        52,
        cy + 10,
      );
    });
  }
  secao("REGISTRO DE ACEITE");
  texto(textoEvidenciaAceite(os), 9, "italic", 14, maxW);
  paginarSetoresA4(doc, setores, y, { maxY, largura: pageW });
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
