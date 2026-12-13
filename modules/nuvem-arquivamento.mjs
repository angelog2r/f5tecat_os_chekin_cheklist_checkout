import {
  carimboNuvem,
  validarOrdensNuvem,
  validarEstadoNuvem,
} from "./nuvem-sincronizacao.mjs?v=15";
// Chamador mantém a Web Lock da base e oferece backup + confirmação explícita.
// Arquivamento remoto não é inferido de uma exclusão local nem apaga pagamentos.
export async function arquivarOSNuvem({
  api,
  empresa,
  papel,
  numero,
  persistencia,
  proteger,
}) {
  if (papel !== "administrador")
    throw new Error(
      "Arquivamento exige administrador; atendente e técnico não excluem.",
    );
  const estado = validarEstadoNuvem(await persistencia.lerEstado()),
    b = estado.bases[numero];
  if (
    estado.contexto?.empresa !== empresa ||
    estado.contexto?.usuario !== api.usuario()?.id ||
    estado.contexto?.projeto !== api.projeto ||
    estado.contexto?.papel !== papel
  )
    throw new Error("Contexto de arquivamento pertence a outra conta/projeto.");
  if (!b || estado.fila.length)
    throw new Error(
      "Sincronize/conserve as pendências antes de arquivar esta OS.",
    );
  const locais = await persistencia.lerLocal(),
    esperado = await carimboNuvem(locais);
  const remotas = validarOrdensNuvem(
      await api.rpc("f5_ler_ordens", { p_empresa: empresa }),
    ),
    r = remotas.find((r) => r.id === b.id);
  if (
    !r ||
    r.dados.numero !== numero ||
    (!r.excluida && r.revisao !== b.revisao)
  )
    throw new Error(
      "A OS remota mudou. Preserve a cópia e sincronize antes de arquivar.",
    );
  if ((await proteger()) !== true) return { cancelado: true };
  if (!r.excluida)
    await api.rpc("f5_excluir_os", {
      p_empresa: empresa,
      p_os: b.id,
      p_revisao: b.revisao,
    });
  const bases = { ...estado.bases };
  delete bases[numero];
  await persistencia.aplicarLocal(
    locais.filter((o) => o.numero !== numero),
    { ...estado, bases },
    esperado,
  );
  return { cancelado: false, numero };
}
