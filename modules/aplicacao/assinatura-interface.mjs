import {
  criarAssinaturaOS,
  contextoDocumentoOS,
} from "../assinatura-os.mjs?v=26";
import { CFG, sha256 } from "./contexto.mjs?v=26";
import {
  repositorioHistorico,
  setHistorico,
} from "./historico-repositorio.mjs?v=26";
import {
  comTravaHistorico,
  exigirRevisaoOS,
} from "./historico-atendimento.mjs?v=26";
import { confirmarAcao } from "./dialogos.mjs?v=26";

export function prepararAssinatura(root) {
  const d = root.document,
    area = d.getElementById("assinaturaLocal");
  if (!area) return;
  const el = (s) => d.getElementById("assinatura" + s);
  let contexto,
    desenhando = false,
    pontos = 0,
    ocupado = false;
  const aviso = (s) => {
    el("Aviso").textContent = s;
  };
  function limpar() {
    contexto ||= el("Tela").getContext("2d");
    if (!contexto)
      throw new Error("Seu navegador não permite desenhar a assinatura.");
    contexto.fillStyle = "#fff";
    contexto.fillRect(0, 0, 600, 200);
    contexto.strokeStyle = "#111";
    contexto.lineWidth = 3;
    contexto.lineCap = "round";
    pontos = 0;
    desenhando = false;
  }
  function atualizar() {
    try {
      const anterior = el("OS").value;
      el("OS").replaceChildren();
      const vazio = d.createElement("option");
      vazio.value = "";
      vazio.textContent = "Selecione uma OS encerrada";
      el("OS").append(vazio);
      for (const os of repositorioHistorico
        .ler()
        .filter((o) =>
          ["Concluído", "Entregue", "Cancelado", "Sem Reparo"].includes(
            o.status,
          ),
        )) {
        const opt = d.createElement("option");
        opt.value = os.numero;
        opt.disabled = Boolean(os.assinatura);
        opt.textContent = `${os.numero} · ${os.cliente?.nome || "Sem nome"}${os.assinatura ? " · assinatura já preservada" : ""}`;
        el("OS").append(opt);
      }
      el("OS").value = anterior;
    } catch (e) {
      el("OS").replaceChildren();
      aviso(e.message);
    }
  }
  function ponto(e) {
    const r = el("Tela").getBoundingClientRect();
    return [
      ((e.clientX - r.left) * 600) / r.width,
      ((e.clientY - r.top) * 200) / r.height,
    ];
  }
  el("Tela").addEventListener("pointerdown", (e) => {
    if (ocupado || e.isPrimary === false) return;
    try {
      if (!contexto) limpar();
      e.preventDefault();
      const [x, y] = ponto(e);
      contexto.beginPath();
      contexto.moveTo(x, y);
      desenhando = true;
      el("Tela").setPointerCapture(e.pointerId);
    } catch (erro) {
      aviso(erro.message);
    }
  });
  el("Tela").addEventListener("pointermove", (e) => {
    if (!desenhando || ocupado) return;
    const [x, y] = ponto(e);
    contexto.lineTo(x, y);
    contexto.stroke();
    pontos++;
  });
  for (const tipo of ["pointerup", "pointercancel", "lostpointercapture"])
    el("Tela").addEventListener(tipo, () => {
      desenhando = false;
    });
  el("Limpar").addEventListener("click", () => {
    try {
      limpar();
      aviso("Desenho limpo. Nenhuma OS foi alterada.");
    } catch (e) {
      aviso(e.message);
    }
  });
  el("OS").addEventListener("change", () => {
    if (contexto) limpar();
    el("Nome").value = "";
  });
  el("Atualizar").addEventListener("click", atualizar);
  el("Salvar").addEventListener("click", async () => {
    if (ocupado) return;
    ocupado = true;
    try {
      const numero = el("OS").value,
        nome = el("Nome").value.trim();
      if (!nome || pontos < 2)
        throw new Error(
          "Informe o nome do signatário e desenhe a assinatura. Captura é opcional; não impede a conclusão sem assinatura.",
        );
      const anterior = repositorioHistorico
        .ler()
        .find((o) => o.numero === numero);
      if (!anterior) throw new Error("Selecione uma OS encerrada.");
      const assinatura = criarAssinaturaOS(anterior, {
        nome,
        data: new Date().toISOString(),
        contextoSHA256: await sha256(contextoDocumentoOS(anterior)),
        imagem: el("Tela").toDataURL("image/png"),
      });
      if (
        !(await confirmarAcao(
          `Confirma que ${nome} conferiu o documento da OS ${numero} e autorizou guardar este desenho? Isso não autentica a identidade nem é assinatura digital certificada.`,
          "Guardar evidência de assinatura",
          "Guardar assinatura",
          "Cancelar",
        ))
      )
        return;
      await comTravaHistorico(() => {
        const todas = repositorioHistorico.ler(),
          atual = todas.find((o) => o.numero === numero);
        exigirRevisaoOS(numero, anterior, atual);
        if (!atual) throw new Error("OS não encontrada.");
        atual.assinatura = assinatura;
        atual.atualizadoEm = new Date().toISOString();
        setHistorico(todas);
      });
      limpar();
      el("Nome").value = "";
      atualizar();
      aviso(
        "Evidência preservada na OS. PDF só aplica a imagem ao conteúdo correspondente; alterações posteriores não reutilizam a assinatura.",
      );
    } catch (e) {
      aviso(e.message);
    } finally {
      ocupado = false;
    }
  });
  area.addEventListener("toggle", () => {
    if (area.open) atualizar();
  });
  root.addEventListener("storage", (e) => {
    if (e.key === CFG.storageKey || e.key === null)
      aviso(
        "Histórico alterado em outra aba; atualize a lista antes de guardar.",
      );
  });
  d.getElementById("formOS").addEventListener("reset", () => {
    if (contexto) limpar();
  });
}
