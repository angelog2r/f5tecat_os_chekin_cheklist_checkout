// Correção cadastral de OS encerrada: grava snapshot sem refazer o atendimento.
import { estado } from "./estado.mjs?v=8";
import { validarCPF, whatsappValido } from "./contexto.mjs?v=8";
import {
  assinaturaRevisaoOS,
  getHistorico,
  setHistorico,
} from "./historico-repositorio.mjs?v=8";
import { comTravaHistorico } from "./historico-atendimento.mjs?v=8";
import { renderizarHistorico } from "./historico-interface.mjs?v=8";
import { revalidarCamposCliente } from "./pagamento.mjs?v=8";
import { salvarRascunho } from "./rascunho.mjs?v=8";

const campos = {
  nome: "cadastroNome",
  cpf: "cadastroCpf",
  telefone: "cadastroTelefone",
  telefoneAdicional: "cadastroTelefoneAdicional",
};
const encerrada = (os) =>
  ["Concluído", "Cancelado", "Entregue", "Sem Reparo"].includes(os?.status);
const el = (id) => document.getElementById(id);
let edicao = null;
let salvando = false;
let focoAnterior = null;

export function abrirEdicaoCadastro(numero) {
  const os = getHistorico().find((item) => item.numero === numero);
  if (!encerrada(os))
    throw new Error("Abra uma OS encerrada para corrigir o cadastro.");
  focoAnterior = document.activeElement;
  edicao = { numero, revisao: assinaturaRevisaoOS(os) };
  for (const [chave, id] of Object.entries(campos))
    el(id).value = os.cliente?.[chave] || "";
  el("retornoEdicaoCadastro").textContent = "";
  el("dialogoEditarCadastro").showModal();
}

export async function salvarEdicaoCadastro() {
  if (!edicao || salvando) return false;
  const alvo = edicao;
  const cliente = Object.fromEntries(
    Object.entries(campos).map(([chave, id]) => [chave, el(id).value.trim()]),
  );
  if (
    !cliente.nome ||
    !whatsappValido(cliente.telefone) ||
    (cliente.cpf && !validarCPF(cliente.cpf)) ||
    (cliente.telefoneAdicional && !whatsappValido(cliente.telefoneAdicional))
  ) {
    el("retornoEdicaoCadastro").textContent =
      "Confira nome, CPF e telefones antes de salvar. Para não informar o CPF, use 0.";
    return false;
  }
  salvando = true;
  el("btnSalvarCadastro").disabled = true;
  try {
    await comTravaHistorico(() => {
      if (edicao !== alvo)
        throw new Error("O editor mudou. Reabra o cadastro.");
      const h = getHistorico(),
        os = h.find((item) => item.numero === alvo.numero);
      if (!encerrada(os) || assinaturaRevisaoOS(os) !== alvo.revisao)
        throw new Error(
          "Esta OS mudou ou foi excluída. Feche e reabra o cadastro antes de salvar.",
        );
      // Não altera atualizadoEm: ele é usado como data de encerramento/garantia.
      os.cliente = { ...os.cliente, ...cliente };
      setHistorico(h);
    });
    if (estado.osSessaoNumero === alvo.numero) {
      for (const [chave, id] of Object.entries({
        nome: "cliente",
        cpf: "cpf",
        telefone: "telefone",
        telefoneAdicional: "telefoneAdicional",
      }))
        el(id).value = cliente[chave];
      revalidarCamposCliente();
      salvarRascunho();
    }
    renderizarHistorico();
    el("dialogoEditarCadastro").close();
    return true;
  } catch (erro) {
    el("retornoEdicaoCadastro").textContent =
      erro.message ||
      "Não foi possível salvar. Nenhuma confirmação de gravação foi feita.";
    return false;
  } finally {
    salvando = false;
    el("btnSalvarCadastro").disabled = false;
  }
}

export function conectarEdicaoCadastro() {
  el("formEditarCadastro").addEventListener("submit", (event) => {
    event.preventDefault();
    void salvarEdicaoCadastro();
  });
  el("btnCancelarCadastro").addEventListener("click", () =>
    el("dialogoEditarCadastro").close(),
  );
  el("dialogoEditarCadastro").addEventListener("close", () => {
    edicao = null;
    if (focoAnterior?.isConnected) focoAnterior.focus();
    focoAnterior = null;
  });
}
