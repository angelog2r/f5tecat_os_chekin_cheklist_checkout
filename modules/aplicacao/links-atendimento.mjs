import { camposEntradaAparelho } from "../atendimento-dados.mjs?v=12";
import { atualizarPerfilAtendimento } from "./checklists.mjs?v=12";
// links-atendimento: contratos ES explícitos, sem efeitos na importação.
import { estado } from "./estado.mjs?v=12";
import {
  URL_BASE_OFICIAL,
  descomprimirLZLimitado,
  itensTriagem,
  mascaraCPF,
  mascaraTelefone,
} from "./contexto.mjs?v=12";
import { mostrarAlerta, radioValor } from "./dialogos.mjs?v=12";
import {
  atualizarCampoAcessorios,
  atualizarCamposEntrega,
} from "./checklists.mjs?v=12";
import { atualizarEstadoEnvio } from "./envio-estado.mjs?v=12";
import { campoWorkflow, validarAceiteReferencia } from "./workflow.mjs?v=12";
import { alternarModo } from "./acesso-navegacao.mjs?v=12";
import { avisarFotosRascunho } from "./fotos-interface.mjs?v=12";
import { getHistorico } from "./historico-repositorio.mjs?v=12";
import { processarFotoArquivo } from "./fotos-processamento.mjs?v=12";
import { carregarOSNoFormulario } from "./restauracao-atendimento.mjs?v=12";

export let ACESSORIOS_LEGADOS;

export let LINK_CAMPOS;

export const SEP_CAMPO = "\u001f";

export const SEP_TRIAGEM = "\u001e";

export let VALORES_CURTOS;

export let VALORES_LONGOS;

export const valorCurto = (v) => VALORES_CURTOS[v] || v;

export const valorLongo = (v) => VALORES_LONGOS[v] || v;

export const modoCurto = (m) =>
  m === "os" ? "O" : m === "tecnico" ? "T" : m || "";

export const modoLongo = (m) =>
  m === "O" ? "os" : m === "T" ? "tecnico" : m || "";

export const lzParaUri = (s) => s.replace(/\+/g, "_").replace(/\$/g, "~");

export const lzDeUri = (s) => s.replace(/_/g, "+").replace(/~/g, "$");

export const utf8ToB64Url = (str) => {
  const b = new TextEncoder().encode(str);
  let bin = "";
  for (let i = 0; i < b.length; i++) bin += String.fromCharCode(b[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export const b64UrlToUtf8 = (b) => {
  let s = b.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  const bin = atob(s),
    arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(arr);
};

export function comprimirPayload(texto) {
  if (
    typeof LZString !== "undefined" &&
    LZString.compressToEncodedURIComponent
  ) {
    try {
      return "C" + lzParaUri(LZString.compressToEncodedURIComponent(texto));
    } catch {
      console.warn(
        "Falha ao compactar o link; usando formato compatível alternativo.",
      );
    }
  }
  return "B" + utf8ToB64Url(texto);
}

export function descomprimirPayload(enc) {
  if (!enc || enc.length > 24000) throw new Error("Link vazio ou muito longo.");
  const flag = enc[0],
    corpo = enc.slice(1);
  if (flag === "C" || flag === "L")
    return descomprimirLZLimitado(lzDeUri(corpo));
  if (flag === "B") return b64UrlToUtf8(corpo);
  throw new Error("Formato de link desconhecido.");
}

export function gerarPayloadCompacto(modo) {
  const valores = LINK_CAMPOS.map((id) => {
    const v =
      id && id !== "senha" && !ACESSORIOS_LEGADOS.has(id)
        ? (document.getElementById(id)?.value || "")
            .replaceAll(SEP_CAMPO, " ")
            .replaceAll(SEP_TRIAGEM, " ")
        : "";
    return id === "possuiAcessorios" || id === "servicoEntrega"
      ? valorCurto(v)
      : v;
  });
  const triagem = itensTriagem.map((i) => {
    const v = radioValor(i.id);
    return v === "Não informado" ? "" : valorCurto(v);
  });
  return ["C1", modoCurto(modo), ...valores, triagem.join(SEP_TRIAGEM)].join(
    SEP_CAMPO,
  );
}

export let CAMPOS_ACESSORIOS_LINK;

export let LINK_CAMPOS_C2;

export function gerarPayloadCompactoV2(modo) {
  const valores = LINK_CAMPOS_C2.map((id) =>
    ACESSORIOS_LEGADOS.has(id)
      ? ""
      : (document.getElementById(id)?.value || "")
          .replaceAll(SEP_CAMPO, " ")
          .replaceAll(SEP_TRIAGEM, " "),
  );
  const triagem = itensTriagem
    .map((item) => {
      const indice = item.opcoes.indexOf(radioValor(item.id));
      return indice < 0 ? "-" : String(indice);
    })
    .join("")
    .replace(/-+$/, "");
  while (valores.length && !valores.at(-1)) valores.pop();
  return [
    "C2",
    modo === "tecnico" ? "" : modoCurto(modo),
    triagem,
    ...valores,
  ].join(SEP_CAMPO);
}

export function parsearPayload(raw, modoUrl) {
  if (typeof raw !== "string" || raw.length > 64000)
    throw new Error("Conteúdo do link inválido.");
  if (raw.startsWith("C2" + SEP_CAMPO)) {
    const p = raw.split(SEP_CAMPO),
      dados = {};
    if (
      p.length > LINK_CAMPOS_C2.length + 3 ||
      p[2].length > itensTriagem.length ||
      !/^[0-9-]*$/.test(p[2])
    )
      throw new Error("Triagem compacta inválida.");
    LINK_CAMPOS_C2.forEach((id, i) => {
      if (p[i + 3]) dados[id] = p[i + 3];
    });
    dados.triagem = {};
    [...p[2]].forEach((codigo, i) => {
      if (codigo === "-") return;
      const resposta = itensTriagem[i].opcoes[Number(codigo)];
      if (!resposta) throw new Error("Resposta de triagem inválida.");
      dados.triagem[itensTriagem[i].id] = resposta;
    });
    return { dados, modo: modoLongo(p[1]) || modoUrl || "tecnico" };
  }
  if (raw.startsWith("C1" + SEP_CAMPO)) {
    const p = raw.split(SEP_CAMPO),
      dados = {};
    LINK_CAMPOS.forEach((id, i) => {
      if (!id) return;
      let v = p[i + 2];
      if (v && (id === "possuiAcessorios" || id === "servicoEntrega"))
        v = valorLongo(v);
      if (v) dados[id] = v;
    });
    const triagem = p[LINK_CAMPOS.length + 2];
    if (triagem) {
      const valores = triagem.split(SEP_TRIAGEM);
      dados.triagem = {};
      itensTriagem.forEach((item, i) => {
        if (valores[i]) dados.triagem[item.id] = valorLongo(valores[i]);
      });
    }
    return { dados, modo: modoLongo(p[1]) || modoUrl || "" };
  }
  return { dados: JSON.parse(raw), modo: modoUrl || "" };
}

export function ordensDaReferencia(referencia) {
  if (!referencia) return [];
  return getHistorico().filter((os) => {
    const r = validarAceiteReferencia(os.workflow?.referenciaAceite);
    return (
      r &&
      r.id === referencia.id &&
      r.data === referencia.data &&
      r.versao === referencia.versao
    );
  });
}

export function retomarOSDoLink() {
  const referencia = estado.referenciaLinkPendente;
  estado.referenciaLinkPendente = null;
  const ordens = ordensDaReferencia(referencia);
  if (ordens.length > 1) {
    mostrarAlerta(
      "Há mais de uma OS com esta referência de check-in. Abra o atendimento correto pelo histórico. Nenhum registro foi apagado ou mesclado.",
      "Confira o histórico",
    );
    return false;
  }
  if (ordens.length === 1) carregarOSNoFormulario(ordens[0].numero);
  return true;
}

export function gerarLinkCheckin(modo) {
  const alternativas = (
    campoWorkflow("referenciaAceite").value ||
    camposEntradaAparelho.some(({ id }) =>
      document.getElementById(id).value.trim(),
    )
      ? [gerarPayloadCompactoV2(modo)]
      : [gerarPayloadCompacto(modo), gerarPayloadCompactoV2(modo)]
  ).map(comprimirPayload);
  alternativas.sort((a, b) => a.length - b.length);
  return `${URL_BASE_OFICIAL}#d=${alternativas[0]}`;
}

export function carregarDadosDaURL() {
  const p = new URLSearchParams(window.location.hash.slice(1));
  const legado = new URLSearchParams(window.location.search);
  const d = p.get("d") || legado.get("d"),
    m = p.get("m") || legado.get("m");
  if (!d) return false;
  // Remove dados da barra/histórico da página, inclusive links legados por query.
  const limpa = new URL(window.location.href);
  limpa.searchParams.delete("d");
  limpa.searchParams.delete("m");
  limpa.hash = "";
  window.history.replaceState(null, "", limpa.pathname + limpa.search);
  try {
    const { dados, modo } = parsearPayload(descomprimirPayload(d), m);
    if (!dados || typeof dados !== "object" || Array.isArray(dados))
      throw new Error("Objeto esperado.");
    for (const { id, limite } of camposEntradaAparelho) {
      if (
        dados[id] != null &&
        (typeof dados[id] !== "string" || dados[id].length > limite)
      )
        throw new Error("Identificação de entrada inválida.");
    }
    for (const id of LINK_CAMPOS_C2) {
      if (
        dados[id] != null &&
        (typeof dados[id] !== "string" || dados[id].length > 20000)
      )
        throw new Error("Campo de link inválido.");
    }
    if (
      dados.triagem != null &&
      (typeof dados.triagem !== "object" ||
        Array.isArray(dados.triagem) ||
        !Object.values(dados.triagem).every((v) => typeof v === "string"))
    )
      throw new Error("Triagem inválida.");
    [
      ...camposEntradaAparelho.map(({ id }) => id),
      "cliente",
      "cpf",
      "telefone",
      "telefoneAdicional",
      "marca",
      "modelo",
      "cor",
      "tipo",
      "defeito",
      "observacao",
      "enderecoEntrega",
      "pontoReferencia",
      "dataHoraRetirada",
    ].forEach((id) => {
      if (dados[id] != null) {
        const el = document.getElementById(id);
        if (!el) return;
        el.value =
          id === "cpf"
            ? mascaraCPF(dados[id])
            : id === "telefone" || id === "telefoneAdicional"
              ? mascaraTelefone(dados[id])
              : dados[id];
      }
    });
    if (dados.possuiAcessorios) {
      document.getElementById("possuiAcessorios").value =
        dados.possuiAcessorios;
      atualizarCampoAcessorios();
      if (dados.acessorios)
        document.getElementById("acessorios").value = dados.acessorios;
    }
    CAMPOS_ACESSORIOS_LINK.forEach((id) => {
      if (dados[id] && dados.possuiAcessorios === "Sim")
        document.getElementById(id).value = dados[id];
    });
    if (dados.servicoEntrega) {
      document.getElementById("servicoEntrega").value = dados.servicoEntrega;
      atualizarCamposEntrega();
    }
    atualizarPerfilAtendimento({ restaurar: true });
    if (dados.triagem)
      itensTriagem.forEach((item) => {
        const v = dados.triagem[item.id];
        if (!v || v === "Não informado") return;
        const inp = document.querySelector(
          `input[name="${item.id}"][value="${CSS.escape(v)}"]`,
        );
        if (inp) inp.checked = true;
      });
    const aceite = validarAceiteReferencia(dados.referenciaAceite);
    campoWorkflow("referenciaAceite").value = aceite
      ? JSON.stringify({ ...aceite, origem: "declaracao-via-link" })
      : "";
    campoWorkflow("aceiteTermos").checked = false;
    estado.referenciaLinkPendente = aceite;
    // Um link externo nunca concede acesso nem prova identidade.
    setTimeout(() => alternarModo(modo === "os" ? "os" : "tecnico"), 80);
    return true;
  } catch {
    setTimeout(() => mostrarAlerta("Link inválido.", "Erro"), 200);
    return false;
  }
}

export async function mostrarPreviaFoto(inp) {
  const cont = inp.parentElement;
  let prev = cont.querySelector(".foto-preview");
  if (!prev) {
    prev = document.createElement("div");
    prev.className = "foto-preview";
    cont.appendChild(prev);
  }
  prev.replaceChildren();
  inp.setCustomValidity("");
  const arquivo = inp.files?.[0];
  if (!arquivo) return true;
  try {
    // A prévia também usa o JPEG normalizado. Não decodifica o original via
    // blob: antes da checagem de tamanho/cabeçalho feita pelo pipeline único.
    const base64 = await processarFotoArquivo(
      arquivo,
      inp.labels?.[0]?.textContent.trim() || "foto",
    );
    if (inp.files?.[0] !== arquivo) return false;
    const img = document.createElement("img");
    img.alt = `Prévia: ${inp.labels?.[0]?.textContent.trim() || "foto selecionada"}`;
    img.src = base64;
    prev.appendChild(img);
    return true;
  } catch (erro) {
    if (inp.files?.[0] === arquivo) {
      inp.setCustomValidity(erro.message);
      avisarFotosRascunho(erro.message, true);
      atualizarEstadoEnvio();
    }
    return false;
  }
}

export function prepararLinksAtendimento() {
  ACESSORIOS_LEGADOS = new Set([
    "possuiAcessorios",
    "acessorios",
    "situacaoAcessorios",
    "observacaoAcessorios",
  ]);
  LINK_CAMPOS = [
    "cliente",
    "cpf",
    "telefone",
    "telefoneAdicional",
    "marca",
    "modelo",
    "cor",
    "tipo",
    "possuiAcessorios",
    "acessorios",
    "servicoEntrega",
    "enderecoEntrega",
    "pontoReferencia",
    null,
    "dataHoraRetirada",
    "defeito",
    "observacao",
    "senha",
  ];

  VALORES_CURTOS = {
    Sim: "S",
    Não: "N",
    "Não sei": "I",
    Reiniciando: "R",
    "Sim (Sujeito a disponibilidade)": "C",
  };
  VALORES_LONGOS = Object.fromEntries(
    Object.entries(VALORES_CURTOS).map(([k, v]) => [v, k]),
  );

  CAMPOS_ACESSORIOS_LINK = ["situacaoAcessorios", "observacaoAcessorios"];
  LINK_CAMPOS_C2 = LINK_CAMPOS.filter((id) => id && id !== "senha").concat(
    CAMPOS_ACESSORIOS_LINK,
    "referenciaAceite",
    ...camposEntradaAparelho.map(({ id }) => id),
  );
}
