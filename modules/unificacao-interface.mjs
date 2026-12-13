import { configuracao } from "./ambiente.mjs?v=26";
import {
  planejarUnificacao,
  conferirPlano,
  aplicarUnificacao,
  BASE_PRINCIPAL,
} from "./unificacao-local.mjs?v=26";
import { conferirImagensBackup } from "./aplicacao/backup-completo-interface.mjs?v=26";
import { baixarJSON } from "./aplicacao/backup.mjs?v=26";
import { confirmarAcao } from "./aplicacao/dialogos.mjs?v=26";
export function prepararUnificacao(root) {
  const d = root.document,
    area = d.getElementById("unificacaoLocal");
  if (!area) return;
  if (d.documentElement.dataset.ambiente === "laboratorio") {
    area.hidden = true;
    return;
  }
  const el = (s) => d.getElementById("unificar" + s);
  let plano = null,
    ocupado = false;
  const baixados = new Set();
  function habilitar() {
    el("Aplicar").disabled =
      ocupado ||
      !plano?.combinado ||
      !!plano.conflitos.length ||
      baixados.size !== 2 ||
      !el("Confirmo").checked ||
      !temDadosAnteriores();
  }
  function temDadosAnteriores() {
    const p = plano?.anterior.payload;
    return (
      p &&
      ([p.ordens, p.catalogo, p.manuais, p.clientes].some((a) => a.length) ||
        Object.entries(p.sequencias).some(
          ([ano, n]) => n > (plano.principal.payload.sequencias[ano] || 0),
        ))
    );
  }
  async function executar(acao) {
    if (ocupado) return;
    ocupado = true;
    habilitar();
    try {
      if (configuracao.storageKey !== BASE_PRINCIPAL)
        throw new Error(
          "Volte à base local original antes de conferir dados anteriores. Nenhuma conta remota é usada nesta ação.",
        );
      await acao();
    } catch (e) {
      plano = null;
      baixados.clear();
      el("Aviso").textContent = e.message;
    } finally {
      ocupado = false;
      habilitar();
    }
  }
  el("Conferir").addEventListener("click", () =>
    executar(async () => {
      plano = null;
      baixados.clear();
      el("Confirmo").checked = false;
      const p = await planejarUnificacao(
        root.localStorage,
        configuracao.versao,
      );
      for (const b of [p.principal, p.anterior])
        await conferirImagensBackup(root, b.payload);
      conferirPlano(root.localStorage, p);
      plano = p;
      el("Resumo").textContent =
        `Principal: ${p.principal.payload.ordens.length} OS. Base anterior: ${p.anterior.payload.ordens.length} OS. ${p.combinado ? `Resultado: ${p.combinado.payload.ordens.length} OS, ${p.combinado.payload.catalogo.length} itens, ${p.combinado.payload.manuais.length} lançamentos e ${p.combinado.payload.clientes.length} clientes.` : "União bloqueada por conflito."}`;
      el("Conflitos").replaceChildren();
      for (const conflito of p.conflitos) {
        const li = d.createElement("li");
        li.textContent = conflito;
        el("Conflitos").append(li);
      }
      const rascunho =
        root.localStorage.getItem("f5tec_darktech_os_rascunho_v1") !== null;
      el("Aviso").textContent =
        (p.conflitos.length
          ? "Mesmo identificador, conteúdos diferentes: preserve os dois backups. Nenhum registro será escolhido, renumerado ou substituído por suposição. "
          : temDadosAnteriores()
            ? "Confira a prévia e baixe os dois backups antes de integrar. A base anterior não será apagada. "
            : "Nenhum dado salvo anterior para integrar. ") +
        (rascunho
          ? "Há rascunho antigo preservado. Rascunhos/anexos não salvos não pertencem a esta integração nem ao backup completo; não limpe o armazenamento e solicite recuperação antes de descartá-los."
          : "Rascunhos e anexos não salvos não são transferidos nem apagados.");
    }),
  );
  for (const [id, campo, nome] of [
    ["Principal", "principal", "principal"],
    ["Anterior", "anterior", "base-anterior"],
  ])
    el("Backup" + id).addEventListener("click", () =>
      executar(async () => {
        if (!plano) throw new Error("Confira as bases primeiro.");
        conferirPlano(root.localStorage, plano);
        baixarJSON(plano[campo], `f5tec_antes_unificar_${nome}.json`);
        baixados.add(campo);
        el("Aviso").textContent =
          "Download solicitado. Confira os dois arquivos fora do navegador antes de marcar a confirmação. A origem não foi apagada.";
      }),
    );
  el("Confirmo").addEventListener("change", habilitar);
  el("Aplicar").addEventListener("click", () =>
    executar(async () => {
      if (
        !plano ||
        baixados.size !== 2 ||
        !el("Confirmo").checked ||
        !temDadosAnteriores()
      )
        throw new Error("Confira e guarde os dois backups primeiro.");
      if (!root.navigator.locks?.request)
        throw new Error(
          "Use navegador atual com Web Locks em HTTPS. Nada foi alterado.",
        );
      const atual = plano;
      if (
        !(await confirmarAcao(
          "Integrar os dados salvos da base anterior no principal? Registros idênticos não serão duplicados. Nenhum original será apagado. Rascunhos/anexos não salvos não serão transferidos. Após integrar, recarregue para continuar.",
          "Conferir integração local",
          "Integrar no principal",
          "Cancelar",
        ))
      )
        return;
      await root.navigator.locks.request(BASE_PRINCIPAL, () =>
        root.navigator.locks.request("f5tec_darktech_os_history_v1", () =>
          aplicarUnificacao(root.localStorage, atual),
        ),
      );
      for (const campo of d.querySelectorAll("button,input,select,textarea"))
        campo.disabled = true;
      el("Recarregar").hidden = false;
      el("Recarregar").disabled = false;
      el("Aviso").textContent =
        "Dados salvos integrados no principal. Base anterior preservada. Recarregue antes de editar.";
      plano = null;
    }),
  );
  el("Recarregar").addEventListener("click", () => root.location.reload());
}
