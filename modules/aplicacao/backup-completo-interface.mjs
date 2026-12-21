import {
  recuperarTransacaoLocal,
  chaveTransacaoLocal,
} from "../transacao-local.mjs?v=26";
import { aplicarConfigNuvem } from "../nuvem-ambiente.mjs?v=26";
import { recuperarNuvemNoInicio } from "../nuvem-persistencia.mjs?v=26";
import { criarConfiguracao } from "../../config.mjs?v=26";
import {
  criarBackupCompleto,
  validarBackupCompleto,
  lerBaseCompleta,
  exigirBaseInalterada,
  restaurarBaseCompleta,
  recuperarRestauracaoCompleta,
} from "../backup-completo.mjs?v=26";
import { CFG, LIMITE_BACKUP_BYTES } from "./contexto.mjs?v=26";
import { baixarJSON } from "./backup.mjs?v=26";
import { confirmarAcao } from "./dialogos.mjs?v=26";

export async function conferirImagensBackup(root, payload) {
  const imagens = new Set();
  for (const os of payload.ordens) {
    if (os.assinatura) imagens.add(os.assinatura.imagem);
    for (const registro of [
      os,
      os.evidencias?.entrada?.dados,
      os.evidencias?.saida?.dados,
    ].filter(Boolean))
      for (const etapa of ["checkin", "checkout"])
        for (const foto of registro.fotos?.[etapa] || []) imagens.add(foto);
  }
  for (const src of imagens) {
    const img = new root.Image();
    try {
      img.src = src;
      await img.decode();
      if (!img.naturalWidth || !img.naturalHeight)
        throw new Error("Dimensão inválida.");
    } catch {
      throw new Error(
        "Uma imagem incorporada não pôde ser decodificada. Nenhum backup completo foi emitido/restaurado; preserve o original e recupere a foto antes de continuar.",
      );
    } finally {
      img.src = "";
    }
  }
}
export async function recuperarBackupNoInicio(root) {
  const cfg = aplicarConfigNuvem(
    root,
    criarConfiguracao(
      root.document.documentElement.dataset.ambiente === "laboratorio",
    ),
  );
  let transacaoPendente = null;
  try {
    transacaoPendente = root.localStorage.getItem(
      chaveTransacaoLocal(cfg.storageKey),
    );
  } catch {
    /* Os bloqueios locais existentes cuidarão de acesso negado. */
  }
  if (transacaoPendente !== null) {
    if (!root.navigator.locks?.request)
      throw new Error(
        "Reabra em navegador com Web Locks para recuperar a transação local interrompida.",
      );
    await root.navigator.locks.request(cfg.storageKey, () =>
      recuperarTransacaoLocal(root.localStorage, cfg.storageKey),
    );
  }
  await recuperarNuvemNoInicio(root, cfg.storageKey);
  let raw;
  try {
    raw = root.localStorage.getItem(cfg.storageKey + ":restauracao-completa");
  } catch {
    // Sem acesso a storage, manter os avisos e bloqueios existentes do repositório.
    return;
  }
  if (raw === null) return;
  if (!root.navigator.locks?.request)
    throw new Error(
      "Reabra em navegador com Web Locks para recuperar a restauração interrompida.",
    );
  await root.navigator.locks.request(cfg.storageKey, () =>
    recuperarRestauracaoCompleta(root.localStorage, cfg.storageKey),
  );
}
export function prepararBackupCompleto(root) {
  const d = root.document,
    area = d.getElementById("backupCompletoLocal");
  if (!area) return;
  let ocupado = false;
  const aviso = (s) => {
    d.getElementById("backupCompletoAviso").textContent = s;
  };
  if (!root.navigator.locks?.request)
    aviso(
      "Este navegador ou contexto não oferece Web Locks. Você ainda pode baixar o backup; para restaurar com segurança, transfira-o a um perfil compatível em HTTPS. Não limpe os dados atuais.",
    );
  async function executar(acao) {
    if (ocupado) return;
    ocupado = true;
    try {
      await acao();
    } catch (e) {
      aviso(e.message);
    } finally {
      ocupado = false;
    }
  }
  d.getElementById("backupCompletoExportar").addEventListener("click", () =>
    executar(async () => {
      const antes = lerBaseCompleta(root.localStorage, CFG.storageKey);
      const backup = await criarBackupCompleto(antes, CFG.versao);
      await conferirImagensBackup(root, backup.payload);
      exigirBaseInalterada(root.localStorage, CFG.storageKey, antes);
      baixarJSON(
        backup,
        `f5tec_completo_${new Date().toISOString().slice(0, 10)}.json`,
      );
      aviso(
        `Download solicitado: ${backup.payload.ordens.length} OS, ${backup.fotos} fotos incorporadas, ${backup.payload.catalogo.length} itens de catálogo e ${backup.payload.manuais.length} lançamentos manuais e ${backup.payload.clientes.length} clientes de agenda; gestão local com ${backup.payload.gestaoLocal.aparelhos.length} aparelhos, ${backup.payload.gestaoLocal.comentarios.length} comentários internos, ${backup.payload.gestaoLocal.agenda.length} agendamentos e ${backup.payload.gestaoLocal.avaliacoes.length} avaliações, ${backup.payload.gestaoLocal.contratos.length} contratos e ${backup.payload.gestaoLocal.movimentosEstoque.length} movimentos de estoque. Confira o arquivo baixado e teste a restauração em outro perfil de navegador.`,
      );
    }),
  );
  d.getElementById("backupCompletoImportar").addEventListener("click", () =>
    d.getElementById("backupCompletoArquivo").click(),
  );
  d.getElementById("backupCompletoArquivo").addEventListener("change", (e) =>
    executar(async () => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (!file) return;
      if (file.size > LIMITE_BACKUP_BYTES)
        throw new Error("O backup excede 50 MiB.");
      if (!root.navigator.locks?.request)
        throw new Error(
          "Restauração completa exige navegador com Web Locks (Chrome/Firefox atual em HTTPS). Nenhum dado foi alterado.",
        );
      const payload = await validarBackupCompleto(
        JSON.parse(await file.text()),
      );
      await conferirImagensBackup(root, payload);
      const antes = lerBaseCompleta(root.localStorage, CFG.storageKey);
      const copiaAnterior = await criarBackupCompleto(antes, CFG.versao);
      await conferirImagensBackup(root, copiaAnterior.payload);
      const ok = await confirmarAcao(
        `Substituir os dados SALVOS por ${payload.ordens.length} OS, ${payload.catalogo.length} itens e ${payload.manuais.length} lançamentos manuais e ${payload.clientes.length} clientes de agenda, além da gestão local (aparelhos, vínculos, comentários, agenda, avaliações, contratos e estoque)? As fotos incorporadas serão restauradas. A cópia anterior será baixada primeiro. Rascunhos e anexos ainda não salvos não pertencem ao backup; salve-os antes. Após restaurar, recarregue para continuar.`,
        "Restaurar backup completo",
        "Restaurar conjunto",
        "Cancelar",
      );
      if (!ok) return;
      await root.navigator.locks.request(CFG.storageKey, () => {
        exigirBaseInalterada(root.localStorage, CFG.storageKey, antes);
        baixarJSON(copiaAnterior, "f5tec_completo_antes_restauracao.json");
        restaurarBaseCompleta(
          root.localStorage,
          CFG.storageKey,
          payload,
          antes,
        );
      });
      aviso(
        `Conjunto restaurado: ${payload.ordens.length} OS e fotos incorporadas, catálogo, agenda de clientes, lançamentos manuais e gestão local. Recarregue a página antes de editar; rascunhos antigos não foram importados nem apagados.`,
      );
      for (const campo of d.querySelectorAll("button, input, select, textarea"))
        campo.disabled = true;
      d.getElementById("backupCompletoRecarregar").disabled = false;
      d.getElementById("backupCompletoRecarregar").hidden = false;
    }),
  );
  d.getElementById("backupCompletoRecarregar").addEventListener("click", () =>
    root.location.reload(),
  );
}
