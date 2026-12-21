import {
  lerGestaoLocal,
  validarGestaoLocal,
  serializarGestaoLocal,
} from "../gestao-local.mjs?v=26";
import { sincronizarConsumos } from "../recursos-locais.mjs?v=26";
import {
  executarTransacaoLocal,
  exigirSemTransacaoLocal,
  exigirSemRecuperacaoPendente,
} from "../transacao-local.mjs?v=26";
// historico-repositorio: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=26";
import {
  STORAGE_KEY,
  proximoNumeroOS,
  sessao,
  validarHistorico,
} from "./contexto.mjs?v=26";
import { mostrarAlerta } from "./dialogos.mjs?v=26";
import { mostrarConflitoHistorico } from "./historico-atendimento.mjs?v=26";
import { salvarRascunho } from "./rascunho.mjs?v=26";
import { criarRepositorioHistorico } from "../historico.mjs?v=26";
import { assinaturaRevisaoOS as calcularAssinaturaRevisao } from "../historico.mjs?v=26";
import { criarContadorOS } from "../contador-os.mjs?v=26";

export let repositorioHistorico;

export const lerCacheHistorico = () => repositorioHistorico.lerSnapshot();

export function falhaLeituraHistorico() {
  if (!estado.erroHistoricoAvisado) {
    estado.erroHistoricoAvisado = true;
    setTimeout(
      () =>
        mostrarAlerta(
          "O histórico está indisponível ou inválido. Os dados originais não foram alterados. Recupere um backup antes de continuar.",
          "Falha no histórico",
        ),
      0,
    );
  }
  return { raw: undefined, parsed: [] };
}

export function fonteHistorico() {
  try {
    return lerCacheHistorico();
  } catch {
    return falhaLeituraHistorico();
  }
}

export const getHistorico = () => {
  try {
    return repositorioHistorico.ler();
  } catch {
    return falhaLeituraHistorico().parsed;
  }
};

export const assinaturaRevisaoOS = (os) => calcularAssinaturaRevisao(os);

export const setHistorico = (h, recuperar = false, pacoteGestao = null) => {
  if (estado.conflitoHistorico && !recuperar)
    throw new Error(
      "Esta OS foi alterada em outra aba. Preserve seu rascunho e reabra a OS pelo histórico antes de salvar.",
    );
  if (estado.erroHistoricoAvisado && !recuperar)
    throw new Error(
      "Histórico indisponível: recarregue após recuperar os dados.",
    );
  if (estado.osSessaoNumero && estado.revisaoOSSessao !== null && !recuperar) {
    const atual = getHistorico().find(
      (o) => o.numero === estado.osSessaoNumero,
    );
    if (assinaturaRevisaoOS(atual) !== estado.revisaoOSSessao) {
      estado.conflitoHistorico = true;
      mostrarConflitoHistorico();
      throw new Error(
        "Esta OS mudou em outra aba. Reabra-a pelo histórico antes de salvar.",
      );
    }
  }
  exigirSemTransacaoLocal(localStorage, STORAGE_KEY);
  exigirSemRecuperacaoPendente(localStorage, STORAGE_KEY);
  const leitura = lerGestaoLocal(localStorage, STORAGE_KEY);
  if (pacoteGestao && pacoteGestao.esperado !== leitura.raw)
    throw new Error("A gestão mudou em outra aba. Atualize antes de gerar OS.");
  const origem = pacoteGestao?.dados || leitura.dados;
  const dados = validarGestaoLocal(
    recuperar
      ? origem
      : sincronizarConsumos(
          origem,
          origem.pecasEstoque.length ? validarHistorico(h) : h,
          new Date().toISOString(),
          () => crypto.randomUUID(),
        ),
  );
  const alterouGestao = JSON.stringify(dados) !== JSON.stringify(leitura.dados);
  const gravar = () =>
    repositorioHistorico.gravar(h, {
      recuperar,
      antesDeGravar: preservarSequenciasOS,
    });
  if (alterouGestao && !navigator.locks?.request)
    throw new Error(
      "Contratos e baixa de estoque exigem navegador com Web Locks em HTTPS. Nenhuma OS foi alterada.",
    );
  const validado = alterouGestao
    ? executarTransacaoLocal(
        localStorage,
        STORAGE_KEY,
        {
          historicoEsperado: lerCacheHistorico().raw,
          gestaoEsperada: leitura.raw,
          gestaoNova: serializarGestaoLocal(dados),
        },
        gravar,
      )
    : gravar();
  document.dispatchEvent(new Event("f5tec:historico-atualizado"));
  estado.erroHistoricoAvisado = false;
  estado.revisaoOSSessao = assinaturaRevisaoOS(
    validado.find((o) => o.numero === estado.osSessaoNumero),
  );
};

export function atualizarVisibilidadeReenvioPreOrcamento() {
  const area = document.getElementById("areaReenviarPreOrcamento");
  if (area) area.classList.remove("hidden");
  const botao = document.getElementById("btnReenviarPreOrcamento");
  if (!botao) return;
  botao.disabled = sessao.obterEstado().enviando;
  botao.setAttribute("aria-disabled", String(botao.disabled));
  botao.querySelector("span").textContent = estado.preOrcamentoEnviado
    ? "Reenviar diagnóstico e pré-orçamento"
    : "Enviar diagnóstico e pré-orçamento";
  botao.title =
    "Pode reenviar após revisar os dados. Este envio não aprova valores nem libera o checkout.";
}

export function marcarPreOrcamentoEnviado(numero) {
  const h = getHistorico(),
    idx = h.findIndex((o) => o.numero === numero);
  if (idx >= 0) {
    const preOrcamento = h[idx].preOrcamento || {};
    h[idx].preOrcamento = {
      ...preOrcamento,
      enviado: true,
      registrosOriginais:
        preOrcamento.registrosOriginais ||
        (h[idx].registros || []).map((r) => ({ ...r })),
    };
    setHistorico(h);
  }
  const primeiro = !estado.preOrcamentoEnviado;
  estado.preOrcamentoEnviado = true;
  if (
    primeiro &&
    ["", "Pendente"].includes(document.getElementById("statusReparo").value)
  ) {
    document.getElementById("statusReparo").value = "Pendente";
    if (idx >= 0) {
      h[idx].diagnostico = { ...h[idx].diagnostico, statusReparo: "Pendente" };
      setHistorico(h);
    }
  }
  salvarRascunho();
  atualizarVisibilidadeReenvioPreOrcamento();
}

export let CHAVE_SEQUENCIAS_OS;

export let contadorOS;

export function lerSequenciasOS() {
  return contadorOS.ler();
}

export function preservarSequenciasOS(...historicos) {
  return contadorOS.preservar(...historicos);
}

export function gerarNumeroOS(h = getHistorico()) {
  return contadorOS.proximo(h);
}

export function prepararHistoricoRepositorio() {
  estado.erroHistoricoAvisado = false;
  repositorioHistorico = criarRepositorioHistorico({
    chave: STORAGE_KEY,
    armazenamento: {
      getItem: (chave) => localStorage.getItem(chave),
      setItem: (chave, raw) => localStorage.setItem(chave, raw),
    },
    validar: (dados) => validarHistorico(dados),
    parse: (raw) => JSON.parse(raw),
    stringify: (dados) => JSON.stringify(dados),
    executarComTrava: (chave, acao) =>
      navigator.locks?.request
        ? navigator.locks.request(chave, acao)
        : Promise.resolve().then(acao),
  });

  CHAVE_SEQUENCIAS_OS = `${STORAGE_KEY}:sequencias`;
  contadorOS = criarContadorOS({
    chave: CHAVE_SEQUENCIAS_OS,
    armazenamento: {
      getItem: (chave) => localStorage.getItem(chave),
      setItem: (chave, raw) => localStorage.setItem(chave, raw),
    },
    parse: (raw) => JSON.parse(raw),
    stringify: (dados) => JSON.stringify(dados),
    obterAno: () => new Date().getFullYear(),
    proximoNumeroOS,
  });
}
