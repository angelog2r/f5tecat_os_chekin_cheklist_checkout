import {
  CAMPOS_OS_PRATICOS,
  lerCSVPraticOS,
  lerXLSXPraticOS,
  planejarImportacaoPraticOS,
} from "../praticos-importacao.mjs?v=27";
import {
  criarBackupCompleto,
  exigirBaseInalterada,
  lerBaseCompleta,
} from "../backup-completo.mjs?v=26";
import { conferirImagensBackup } from "./backup-completo-interface.mjs?v=26";
import { baixarJSON } from "./backup.mjs?v=26";
import { CFG } from "./contexto.mjs?v=26";
import { getHistorico, setHistorico } from "./historico-repositorio.mjs?v=26";
import { contextoNuvem } from "../nuvem-ambiente.mjs?v=26";
import { confirmarAcao } from "./dialogos.mjs?v=26";

export function prepararImportacaoPraticOS(root) {
  const d = root.document,
    area = d.getElementById("praticosImportacao");
  if (!area) return;
  const el = (id) => d.getElementById("praticos" + id);
  let matriz = null,
    plano = null,
    antes = null,
    backupGerado = false,
    ocupado = false;
  const aviso = (texto) => {
    el("Aviso").textContent = texto;
  };
  const permiteGravar = () =>
    !contextoNuvem || contextoNuvem.papel === "administrador";
  const invalidar = () => {
    plano = null;
    antes = null;
    backupGerado = false;
    el("Aplicar").disabled = true;
    el("Backup").disabled = true;
    el("ConfirmacaoBackup").checked = false;
    el("ConfirmacaoBackup").disabled = true;
    el("Previa").replaceChildren();
  };
  async function executar(acao) {
    if (ocupado) return;
    ocupado = true;
    try {
      await acao();
    } catch (erro) {
      aviso(erro.message);
    } finally {
      ocupado = false;
      atualizarBotoes();
    }
  }
  function atualizarBotoes() {
    el("Backup").disabled = !plano || !permiteGravar() || backupGerado;
    el("ConfirmacaoBackup").disabled = !backupGerado;
    el("Aplicar").disabled =
      !plano ||
      !backupGerado ||
      !el("ConfirmacaoBackup").checked ||
      !permiteGravar();
  }
  el("Arquivo").addEventListener("change", () =>
    executar(async () => {
      invalidar();
      matriz = null;
      if (!permiteGravar())
        throw new Error("Importação no cache de nuvem exige administrador.");
      const arquivo = el("Arquivo").files?.[0];
      el("Arquivo").value = "";
      if (!arquivo) return;
      if (arquivo.size > 5000000) throw new Error("Arquivo acima de 5 MB.");
      if (/\.xlsx$/i.test(arquivo.name))
        matriz = lerXLSXPraticOS(
          new Uint8Array(await arquivo.arrayBuffer()),
          root.DOMParser,
        ).linhas;
      else if (/\.csv$/i.test(arquivo.name))
        matriz = lerCSVPraticOS(
          await arquivo.text(),
          el("Separador").value || undefined,
        );
      else throw new Error("Use CSV UTF-8 ou XLSX, sem macros/fórmulas.");
      el("Mapeamento").replaceChildren();
      for (const [campo, rotulo] of CAMPOS_OS_PRATICOS) {
        const label = d.createElement("label"),
          select = d.createElement("select");
        select.id = "praticosColuna_" + campo;
        label.htmlFor = select.id;
        label.textContent = rotulo;
        const ignorar = d.createElement("option");
        ignorar.value = "-1";
        ignorar.textContent = "Não mapear";
        select.append(ignorar);
        matriz[0].forEach((cabecalho, i) => {
          const option = d.createElement("option");
          option.value = String(i);
          option.textContent = `${i + 1}: ${cabecalho.slice(0, 100) || "sem título"}`;
          select.append(option);
        });
        select.addEventListener("change", invalidar);
        el("Mapeamento").append(label, select);
      }
      aviso(
        `${matriz.length - 1} linhas lidas. Mapeie cada campo explicitamente e confira todos os dados antes de gravar. Nenhuma alteração feita.`,
      );
    }),
  );
  el("Prever").addEventListener("click", () =>
    executar(async () => {
      invalidar();
      if (!matriz) throw new Error("Escolha um arquivo CSV/XLSX primeiro.");
      if (!permiteGravar())
        throw new Error("Importação no cache de nuvem exige administrador.");
      const snapshot = lerBaseCompleta(root.localStorage, CFG.storageKey);
      antes = JSON.stringify(snapshot);
      const mapa = Object.fromEntries(
        CAMPOS_OS_PRATICOS.map(([campo]) => [
          campo,
          Number(
            el("Mapeamento").querySelector(`#praticosColuna_${campo}`).value,
          ),
        ]),
      );
      const sequencias = snapshot[3] === null ? {} : JSON.parse(snapshot[3]);
      plano = planejarImportacaoPraticOS(
        matriz,
        mapa,
        getHistorico(),
        sequencias,
      );
      const lista = el("Previa");
      lista.replaceChildren();
      const resumo = d.createElement("p");
      resumo.textContent = `Prévia: ${plano.importadas.length} OS novas; ${plano.ignoradas.length} ignoradas; valores numéricos reconhecidos no arquivo (${plano.valoresValidosNoArquivo} linhas): ${formatar(plano.somaArquivoCentavos)}; valores das OS que serão importadas: ${formatar(plano.somaImportadaCentavos)}. Nenhuma OS existente será alterada.`;
      lista.append(resumo);
      for (const item of plano.importadas) {
        const li = d.createElement("li"),
          os = item.os;
        li.textContent = `Linha ${item.linha} · OS local ${os.numero} · referência PraticOS ${os.origemImportacaoPraticOS.numeroOriginal} · ${os.cliente.nome || "cliente não informado"} · ${[os.aparelho.marca, os.aparelho.modelo].filter(Boolean).join(" ") || "aparelho não informado"} · defeito: ${os.aparelho.defeito || "não informado"} · valor: ${item.valorCentavos === null ? "não informado" : formatar(item.valorCentavos)} · status: ${os.status || "não informado"} · etapa: ${os.origemImportacaoPraticOS.etapa || "não informada"} · data: ${os.criadoEm || "não informada"}`;
        lista.append(li);
      }
      for (const item of plano.ignoradas) {
        const li = d.createElement("li");
        li.textContent = `Ignorar linha ${item.linha}: ${item.motivo}`;
        lista.append(li);
      }
      const desconhecidas = d.createElement("p");
      desconhecidas.textContent = plano.desconhecidas.length
        ? `Colunas NÃO mapeadas (não serão importadas): ${plano.desconhecidas.map((x) => `${x.indice + 1}: ${x.cabecalho || "sem título"}`).join(" · ")}`
        : "Todas as colunas foram mapeadas.";
      lista.append(desconhecidas);
      aviso(
        "Prévia calculada somente na memória do navegador. Gere e guarde o backup completo antes de liberar a gravação.",
      );
    }),
  );
  el("Backup").addEventListener("click", () =>
    executar(async () => {
      if (!plano || !permiteGravar())
        throw new Error(
          "Gere uma prévia e confira a permissão antes do backup.",
        );
      const raws = lerBaseCompleta(root.localStorage, CFG.storageKey);
      if (JSON.stringify(raws) !== antes)
        throw new Error("A base mudou após a prévia. Gere nova prévia.");
      const backup = await criarBackupCompleto(raws, CFG.versao);
      await conferirImagensBackup(root, backup.payload);
      exigirBaseInalterada(root.localStorage, CFG.storageKey, raws);
      baixarJSON(
        backup,
        `f5tec_completo_antes_importacao_praticos_${new Date().toISOString().slice(0, 10)}.json`,
      );
      backupGerado = true;
      aviso(
        "Backup completo gerado e download solicitado. Confira que o arquivo foi salvo em local seguro e marque a confirmação abaixo; sem isso a gravação fica bloqueada.",
      );
    }),
  );
  el("ConfirmacaoBackup").addEventListener("change", atualizarBotoes);
  el("Aplicar").addEventListener("click", () =>
    executar(async () => {
      if (
        !plano ||
        !backupGerado ||
        !el("ConfirmacaoBackup").checked ||
        !permiteGravar()
      )
        throw new Error(
          "Prévia, backup completo gerado e confirmação de arquivo guardado são obrigatórios.",
        );
      if (!plano.importadas.length)
        throw new Error("Nenhuma OS nova válida para gravar.");
      if (!root.navigator.locks?.request)
        throw new Error(
          "Importação exige Web Locks em HTTPS. Nenhuma OS foi alterada.",
        );
      if (
        !(await confirmarAcao(
          `Adicionar ${plano.importadas.length} OS novas e ignorar ${plano.ignoradas.length}? O histórico atual será preservado; nenhuma OS existente será sobrescrita.`,
          "Importar OS PraticOS",
          "Adicionar novas OS",
          "Cancelar",
        ))
      )
        return;
      const selecionado = plano;
      await root.navigator.locks.request(CFG.storageKey, () => {
        const atual = lerBaseCompleta(root.localStorage, CFG.storageKey);
        if (JSON.stringify(atual) !== antes || plano !== selecionado)
          throw new Error(
            "A base/prévia mudou. Gere nova prévia e backup antes de importar.",
          );
        const historico = getHistorico();
        const existentes = new Set(historico.map((os) => os.numero));
        const novos = selecionado.importadas
          .map(({ os }) => os)
          .filter((os) => !existentes.has(os.numero));
        if (novos.length !== selecionado.importadas.length)
          throw new Error(
            "Uma OS passou a existir desde a prévia. Nada foi gravado; atualize a prévia.",
          );
        setHistorico([...historico, ...novos]);
      });
      const historicoFinal = getHistorico();
      const porNumero = new Map(
        historicoFinal.map((item) => [item.numero, item]),
      );
      const importadasGravadas = plano.importadas
        .map((item) => ({ ...item, gravada: porNumero.get(item.os.numero) }))
        .filter((item) => item.gravada);
      for (const { gravada } of importadasGravadas)
        root.document.dispatchEvent(
          new root.CustomEvent("f5tec:os-salva", {
            detail: { numero: gravada.numero, os: gravada },
          }),
        );
      const ignoradas = [
        ...plano.ignoradas,
        ...plano.importadas
          .filter(({ os }) => !porNumero.has(os.numero))
          .map(({ linha }) => ({ linha, motivo: "não gravada" })),
      ];
      const valorImportadoFinal = importadasGravadas.reduce(
        (soma, item) => soma + (item.valorCentavos || 0),
        0,
      );
      const resultado = d.createElement("section");
      const p = d.createElement("p");
      p.textContent = `Importação concluída: ${importadasGravadas.length} OS importadas; ${ignoradas.length} ignoradas. Valores numéricos reconhecidos no arquivo (${plano.valoresValidosNoArquivo} linhas): ${formatar(plano.somaArquivoCentavos)}; valores das OS importadas: ${formatar(valorImportadoFinal)}; diferença: ${formatar(plano.somaArquivoCentavos - valorImportadoFinal)}. Fotos: o formato CSV/XLSX importado não contém fotos exportáveis; nenhuma foto existente foi alterada.`;
      resultado.append(p);
      for (const item of ignoradas) {
        const li = d.createElement("p");
        li.textContent = `Linha ${item.linha}: ${item.motivo}`;
        resultado.append(li);
      }
      el("Relatorio").replaceChildren(resultado);
      invalidar();
      aviso(
        "OS adicionadas ao histórico local. O evento de salvamento normal mantém a fila/sincronização existente; nenhuma base remota vazia foi criada ou enviada.",
      );
    }),
  );
}
function formatar(centavos) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(centavos / 100);
}
