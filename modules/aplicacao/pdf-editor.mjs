// pdf-editor: contratos ES explícitos, sem efeitos na importação.
import { cadastroClienteValido } from "./pagamento.mjs?v=12";
import { preservarEncerramentoOS } from "./workflow.mjs?v=12";
import { estado } from "./estado.mjs?v=12";
import { mostrarAlerta } from "./dialogos.mjs?v=12";
import {
  assinaturaRevisaoOS,
  getHistorico,
  setHistorico,
} from "./historico-repositorio.mjs?v=12";
import { comTravaHistorico } from "./historico-atendimento.mjs?v=12";
import { renderizarHistorico } from "./historico-interface.mjs?v=12";
import { gerarPDFA4, gerarPDFTermico } from "./pdf.mjs?v=12";

const solucaoPDF = (os) =>
  os.diagnostico?.solucaoCustom ||
  os.checkout?.servicosRealizados ||
  (os.registros || [])
    .filter((r) => r.selecionado !== false && r.categoria === "Serviço")
    .map((r) => r.descricao)
    .join(", ") ||
  "";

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
  document.getElementById("editSolucao").value = solucaoPDF(os);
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

let gerandoPDF = false;
export async function aplicarEdicaoPDF() {
  if (gerandoPDF) return false;
  gerandoPDF = true;
  const botao = document.getElementById("btnSalvarPDF");
  botao.disabled = true;
  try {
    return await salvarEGerarPDF();
  } finally {
    gerandoPDF = false;
    botao.disabled = false;
  }
}

async function salvarEGerarPDF() {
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
    if (!cadastroClienteValido({ ...atual.cliente, ...edicao.cliente }))
      throw new Error(
        "Confira nome, CPF e telefones antes de salvar. Para não informar o CPF, use 0.",
      );
    const anterior = { ...atual };
    let alterado = false;
    for (const secao of ["cliente", "entrega", "aparelho"])
      for (const [chave, texto] of Object.entries(edicao[secao]))
        if ((atual[secao]?.[chave] || "").trim() !== texto) {
          atual[secao] = { ...atual[secao], [chave]: texto };
          alterado = true;
        }
    if (edicao.solucao !== solucaoPDF(atual).trim()) {
      atual.diagnostico = {
        ...atual.diagnostico,
        solucaoCustom: edicao.solucao,
      };
      alterado = true;
    }
    if (edicao.observacao !== (atual.observacaoPDF || "").trim()) {
      if (edicao.observacao) atual.observacaoPDF = edicao.observacao;
      else delete atual.observacaoPDF;
      alterado = true;
    }
    if (alterado) {
      preservarEncerramentoOS(atual, anterior);
      atual.atualizadoEm = new Date().toISOString();
      setHistorico(h);
    }
    // Uma falha da biblioteca pode ser repetida sem perder a revisão já salva.
    estado.revisaoEdicaoPDF = assinaturaRevisaoOS(atual);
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
  const revisaoSalva = estado.revisaoEdicaoPDF;
  try {
    if (formato === "58mm")
      await gerarPDFTermico(numero, 58, os, { propagarErros: true });
    else await gerarPDFA4(numero, os, { propagarErros: true });
  } catch {
    throw new Error(
      "Dados preservados. Não foi possível gerar o PDF. Tente novamente neste editor.",
    );
  }
  if (
    estado.osEmEdicaoPDF === numero &&
    estado.revisaoEdicaoPDF === revisaoSalva
  )
    fecharEditorPDF();
  renderizarHistorico();
}
