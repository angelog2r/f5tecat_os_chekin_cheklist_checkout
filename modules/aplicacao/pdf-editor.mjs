// pdf-editor: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=2";
import { mostrarAlerta } from "./dialogos.mjs?v=2";
import {
  assinaturaRevisaoOS,
  getHistorico,
  setHistorico,
} from "./historico-repositorio.mjs?v=2";
import { comTravaHistorico } from "./historico-atendimento.mjs?v=2";
import { renderizarHistorico } from "./historico-interface.mjs?v=2";
import { gerarPDFA4, gerarPDFTermico } from "./pdf.mjs?v=2";

export function abrirMenuPDF(numero) {
  const os = getHistorico().find((o) => o.numero === numero);
  if (!os) {
    mostrarAlerta("OS não encontrada.", "Erro");
    return;
  }
  estado.osEmEdicaoPDF = numero;
  estado.revisaoEdicaoPDF = assinaturaRevisaoOS(os);
  estado.ultimoFocoAntesPDF = document.activeElement;
  document.getElementById("editCliente").value = os.cliente?.nome || "";
  document.getElementById("editCpf").value = os.cliente?.cpf || "";
  document.getElementById("editTelefone").value = os.cliente?.telefone || "";
  document.getElementById("editEndereco").value = os.entrega?.endereco || "";
  document.getElementById("editMarca").value = os.aparelho?.marca || "";
  document.getElementById("editModelo").value = os.aparelho?.modelo || "";
  document.getElementById("editCor").value = os.aparelho?.cor || "";
  document.getElementById("editTipo").value = os.aparelho?.tipo || "";
  document.getElementById("editDefeito").value = os.aparelho?.defeito || "";
  document.getElementById("editSolucao").value =
    os.diagnostico?.solucaoCustom ||
    os.checkout?.servicosRealizados ||
    (os.registros || [])
      .filter((r) => r.selecionado !== false && r.categoria === "Serviço")
      .map((r) => r.descricao)
      .join(", ") ||
    "";
  document.getElementById("editObsPDF").value = os.observacaoPDF || "";
  document.getElementById("editFormaPagamento").value =
    os.pagamento?.forma || "";
  document.getElementById("pdfIncluirCheckin").checked = Boolean(
    os.checklist?.hw,
  );
  document.getElementById("pdfIncluirLaudo").checked = Boolean(os.diagnostico);
  document.getElementById("pdfIncluirCheckout").checked = Boolean(
    os.checklist?.out,
  );
  document.getElementById("pdfIncluirFotosCheckin").checked = true;
  document.getElementById("pdfIncluirFotosCheckout").checked = true;
  document.querySelectorAll('input[name="formatoPDF"]').forEach((r) => {
    r.checked =
      r.value === (os.checkout?.preferenciaPDF === "58mm" ? "58mm" : "a4");
  });
  document.getElementById("dialogoEditarPDF").showModal();
}

export function fecharEditorPDF() {
  estado.osEmEdicaoPDF = null;
  estado.revisaoEdicaoPDF = null;
  document.getElementById("dialogoEditarPDF").close();
  if (
    estado.ultimoFocoAntesPDF?.focus &&
    document.contains(estado.ultimoFocoAntesPDF)
  ) {
    try {
      estado.ultimoFocoAntesPDF.focus();
    } catch {
      /* Foco anterior pode ter sido removido; não interromper o fechamento. */
    }
  }
  estado.ultimoFocoAntesPDF = null;
}

export async function aplicarEdicaoPDF() {
  if (!estado.osEmEdicaoPDF) return;
  const numero = estado.osEmEdicaoPDF,
    revisao = estado.revisaoEdicaoPDF;
  const valor = (id) => document.getElementById(id).value.trim();
  // Pagamento é somente consulta neste editor. Alterações financeiras passam
  // exclusivamente pela aba 3, que recalcula valores e invalida a aprovação.
  const edicao = {
    cliente: {
      nome: valor("editCliente"),
      cpf: valor("editCpf"),
      telefone: valor("editTelefone"),
    },
    entrega: { endereco: valor("editEndereco") },
    aparelho: {
      marca: valor("editMarca"),
      modelo: valor("editModelo"),
      cor: valor("editCor"),
      tipo: valor("editTipo"),
      defeito: valor("editDefeito"),
    },
    solucao: valor("editSolucao"),
    observacao: valor("editObsPDF"),
    forma: valor("editFormaPagamento"),
  };
  const formato =
    document.querySelector('input[name="formatoPDF"]:checked')?.value || "a4";
  const os = await comTravaHistorico(() => {
    if (estado.osEmEdicaoPDF !== numero || estado.revisaoEdicaoPDF !== revisao)
      throw new Error(
        "O editor de PDF mudou. Reabra o documento antes de salvar.",
      );
    const h = getHistorico(),
      idx = h.findIndex((o) => o.numero === numero);
    if (idx < 0 || assinaturaRevisaoOS(h[idx]) !== revisao)
      throw new Error(
        "Esta OS foi alterada ou excluída enquanto o editor de PDF estava aberto. Feche e reabra o editor antes de salvar.",
      );
    const atual = h[idx];
    if (edicao.forma !== (atual.pagamento?.forma || ""))
      throw new Error(
        "Altere a forma de pagamento na aba 3 e aprove novamente os valores antes de gerar o PDF.",
      );
    atual.cliente = { ...atual.cliente, ...edicao.cliente };
    atual.entrega = { ...atual.entrega, ...edicao.entrega };
    atual.aparelho = { ...atual.aparelho, ...edicao.aparelho };
    if (edicao.solucao)
      atual.diagnostico = {
        ...atual.diagnostico,
        solucaoCustom: edicao.solucao,
      };
    if (edicao.observacao) atual.observacaoPDF = edicao.observacao;
    else delete atual.observacaoPDF;
    atual.atualizadoEm = new Date().toISOString();
    setHistorico(h);
    // Não deixar o formulário aberto da mesma OS sobrescrever as correções
    // cadastrais no próximo salvamento. Não limpa anexos nem dispara mudanças financeiras.
    if (estado.osSessaoNumero === numero) {
      const campos = {
        cliente: edicao.cliente.nome,
        cpf: edicao.cliente.cpf,
        telefone: edicao.cliente.telefone,
        enderecoEntrega: edicao.entrega.endereco,
        marca: edicao.aparelho.marca,
        modelo: edicao.aparelho.modelo,
        cor: edicao.aparelho.cor,
        tipo: edicao.aparelho.tipo,
        defeito: edicao.aparelho.defeito,
      };
      for (const [id, texto] of Object.entries(campos))
        document.getElementById(id).value = texto;
    }
    return atual;
  });
  fecharEditorPDF();
  if (formato === "58mm") await gerarPDFTermico(numero, 58, os);
  else await gerarPDFA4(numero, os);
  renderizarHistorico();
}
