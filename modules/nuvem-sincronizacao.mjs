import { validarHistorico, sha256 } from "../utils.mjs?v=26";
const uuid = (s) =>
  typeof s === "string" &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
function ordenar(v) {
  if (Array.isArray(v)) return v.map(ordenar);
  if (v && typeof v === "object")
    return Object.fromEntries(
      Object.keys(v)
        .sort()
        .map((k) => [k, ordenar(v[k])]),
    );
  return v;
}
export const carimboNuvem = (dados) => sha256(JSON.stringify(ordenar(dados)));
export function dadosParaNuvem(os, papel) {
  if (!["administrador", "tecnico", "atendente"].includes(papel))
    throw new Error("Papel de nuvem inválido.");
  const dados = validarHistorico([os])[0];
  if (papel === "tecnico") {
    delete dados.financeiro;
    if (dados.workflow) delete dados.workflow.recebimentos;
  }
  return dados;
}
export function validarOrdensNuvem(lista) {
  if (!Array.isArray(lista) || lista.length > 5000)
    throw new Error("Lista remota inválida.");
  const ids = new Set(),
    numeros = new Set();
  return lista.map((r) => {
    if (
      !uuid(r.id) ||
      ids.has(r.id) ||
      !Number.isSafeInteger(r.revisao) ||
      r.revisao < 1 ||
      typeof r.excluida !== "boolean"
    )
      throw new Error("Revisão/identificação remota inválida.");
    const dados = validarHistorico([r.dados])[0];
    if (numeros.has(dados.numero)) throw new Error("Número remoto duplicado.");
    ids.add(r.id);
    numeros.add(dados.numero);
    return { id: r.id, revisao: r.revisao, excluida: r.excluida, dados };
  });
}
export function validarEstadoNuvem(s) {
  if (s == null) return { versao: 1, bases: {}, fila: [] };
  if (
    s.versao !== 1 ||
    !s.bases ||
    typeof s.bases !== "object" ||
    Array.isArray(s.bases) ||
    !Array.isArray(s.fila) ||
    s.fila.length > 5000
  )
    throw new Error(
      "Metadados de sincronização inválidos. Preserve o original.",
    );
  const bases = {},
    ids = new Set();
  for (const [numero, b] of Object.entries(s.bases)) {
    if (
      !/^\d{4}-\d{4,10}$/.test(numero) ||
      !uuid(b.id) ||
      !Number.isSafeInteger(b.revisao) ||
      b.revisao < 1 ||
      !/^[a-f0-9]{64}$/.test(b.hash)
    )
      throw new Error("Base de revisão inválida.");
    bases[numero] = { id: b.id, revisao: b.revisao, hash: b.hash };
  }
  const fila = s.fila.map((m) => {
    if (
      !uuid(m.operacao) ||
      ids.has(m.operacao) ||
      (m.id !== null && !uuid(m.id)) ||
      !Number.isSafeInteger(m.revisao) ||
      m.revisao < 0 ||
      (m.emEnvio !== undefined && m.emEnvio !== true) ||
      !/^[a-f0-9]{64}$/.test(m.hash)
    )
      throw new Error("Fila de sincronização inválida.");
    ids.add(m.operacao);
    return {
      operacao: m.operacao,
      id: m.id,
      revisao: m.revisao,
      hash: m.hash,
      dados: validarHistorico([m.dados])[0],
      ...(m.emEnvio ? { emEnvio: true } : {}),
    };
  });
  return {
    versao: 1,
    bases,
    fila,
    ...(s.contexto ? { contexto: s.contexto } : {}),
  };
}
export async function planejarSincronizacao(locais, remotas, bases, papel) {
  const local = validarHistorico(locais),
    remoto = validarOrdensNuvem(remotas),
    estado = validarEstadoNuvem({ versao: 1, bases, fila: [] });
  const porNumero = new Map(remoto.map((r) => [r.dados.numero, r])),
    vistos = new Set(),
    enviar = [],
    receber = [],
    conflitos = [];
  for (const os of local) {
    const r = porNumero.get(os.numero),
      b = estado.bases[os.numero],
      dados = dadosParaNuvem(os, papel),
      hash = await carimboNuvem(dados);
    vistos.add(os.numero);
    if (r?.excluida) {
      conflitos.push(
        `${os.numero}: registro arquivado na nuvem. Preserve a cópia local antes de resolver.`,
      );
      continue;
    }
    if (!b) {
      if (r)
        conflitos.push(
          `${os.numero}: número já existe na nuvem, sem vínculo de migração. Não será mesclado por nome ou número.`,
        );
      else enviar.push({ id: null, revisao: 0, dados, hash });
      continue;
    }
    if (!r || b.id !== r.id || r.revisao < b.revisao) {
      conflitos.push(
        `${os.numero}: vínculo/revisão remota mudou. Preserve a cópia local.`,
      );
      continue;
    }
    const alterada = hash !== b.hash;
    if (alterada && r.revisao !== b.revisao)
      conflitos.push(
        `${os.numero}: editada nos dois dispositivos. Nenhuma versão será sobrescrita automaticamente.`,
      );
    else if (alterada)
      enviar.push({ id: r.id, revisao: r.revisao, dados, hash });
    else receber.push(r);
  }
  for (const r of remoto)
    if (!vistos.has(r.dados.numero) && !r.excluida) {
      if (estado.bases[r.dados.numero])
        conflitos.push(
          `${r.dados.numero}: removida localmente, mas ainda existe na nuvem. Exclusão não será propagada automaticamente.`,
        );
      else receber.push(r);
    }
  return { enviar, receber, conflitos };
}
// O chamador fornece persistência isolada por empresa/usuário/papel, trava entre
// abas e aplicação LOCAL+METADADOS atômica com journal. Nunca usa a base legada
// como destino ao simplesmente entrar na conta. Tokens não entram no estado.
export function criarSincronizadorNuvem({
  api,
  empresa,
  papel,
  lerLocal,
  lerEstado,
  gravarEstado,
  aplicarLocal,
  novoId,
  preservarEnviosEmAndamento = false,
}) {
  if (!uuid(empresa)) throw new Error("Empresa de nuvem inválida.");
  if (!["administrador", "tecnico", "atendente"].includes(papel))
    throw new Error("Papel de nuvem inválido.");
  let ocupado = false;
  return Object.freeze({
    async sincronizar() {
      if (ocupado) throw new Error("Sincronização já em andamento.");
      ocupado = true;
      try {
        const usuario = api.usuario()?.id;
        if (!uuid(usuario)) throw new Error("Sessão de nuvem inválida.");
        const contexto = { empresa, usuario, papel, projeto: api.projeto };
        if (typeof api.projeto !== "string" || !api.projeto)
          throw new Error("Projeto de nuvem inválido.");
        const original = await lerEstado();
        let estado = validarEstadoNuvem(original);
        // Estado sem contexto (fila enfileirada antes do primeiro envio) é
        // carimbado agora; só estados já carimbados com outra conta reprovam.
        if (
          original !== null &&
          original !== undefined &&
          estado.contexto &&
          JSON.stringify(ordenar(estado.contexto)) !==
            JSON.stringify(ordenar(contexto))
        )
          throw new Error(
            "Metadados pertencem a outra conta, empresa ou papel. A fila não será enviada.",
          );
        estado = { ...estado, contexto };
        async function esvaziar() {
          while (estado.fila.length) {
            let m = estado.fila[0];
            if ((await carimboNuvem(dadosParaNuvem(m.dados, papel))) !== m.hash)
              throw new Error(
                "Fila mudou de conteúdo/papel. Não reutilize a mesma operação.",
              );
            if (preservarEnviosEmAndamento && !m.emEnvio) {
              m = { ...m, emEnvio: true };
              estado = { ...estado, fila: [m, ...estado.fila.slice(1)] };
              // Persiste a operação exata antes da rede; ela pode já ter sido
              // confirmada mesmo quando a resposta não chega ao dispositivo.
              await gravarEstado(estado);
            }
            const r = await api.rpc("f5_salvar_os", {
              p_empresa: empresa,
              p_os: m.id,
              p_revisao: m.revisao,
              p_dados: dadosParaNuvem(m.dados, papel),
              p_mutacao: m.operacao,
            });
            if (
              !uuid(r?.id) ||
              !Number.isSafeInteger(r.revisao) ||
              r.revisao < 1 ||
              r.numero !== m.dados.numero
            )
              throw new Error(
                "Confirmação remota inválida; mantenha a fila para conferir.",
              );
            estado = {
              ...estado,
              bases: {
                ...estado.bases,
                [r.numero]: { id: r.id, revisao: r.revisao, hash: m.hash },
              },
              fila: estado.fila
                .slice(1)
                .map((pendente) =>
                  preservarEnviosEmAndamento &&
                  pendente.dados.numero === r.numero &&
                  !pendente.emEnvio
                    ? { ...pendente, id: r.id, revisao: r.revisao }
                    : pendente,
                ),
            };
            await gravarEstado(estado);
          }
        }
        await esvaziar();
        const locais = validarHistorico(await lerLocal()),
          esperado = await carimboNuvem(locais);
        const remoto = await api.rpc("f5_ler_ordens", { p_empresa: empresa });
        const plano = await planejarSincronizacao(
          locais,
          remoto,
          estado.bases,
          papel,
        );
        if (plano.conflitos.length) throw new Error(plano.conflitos.join("\n"));
        if (plano.enviar.length) {
          estado = {
            ...estado,
            fila: plano.enviar.map((m) => ({ ...m, operacao: novoId() })),
          };
          await gravarEstado(validarEstadoNuvem(estado));
          await esvaziar();
        }
        const final = validarOrdensNuvem(
          await api.rpc("f5_ler_ordens", { p_empresa: empresa }),
        );
        if (
          (await carimboNuvem(validarHistorico(await lerLocal()))) !== esperado
        )
          throw new Error(
            "A base local mudou durante a rede. Envios confirmados foram registrados na fila; a edição nova não foi apagada. Sincronize novamente.",
          );
        const conferencia = await planejarSincronizacao(
          locais,
          final,
          estado.bases,
          papel,
        );
        if (conferencia.conflitos.length || conferencia.enviar.length)
          throw new Error(
            "A base remota mudou durante a sincronização. Preserve as cópias e atualize antes de aplicar.",
          );
        const dados = conferencia.receber.map((r) => r.dados),
          bases = { ...estado.bases };
        for (const r of conferencia.receber)
          bases[r.dados.numero] = {
            id: r.id,
            revisao: r.revisao,
            hash: await carimboNuvem(dadosParaNuvem(r.dados, papel)),
          };
        // Este callback precisa conferir novamente o carimbo na mesma transação local.
        await aplicarLocal(
          dados,
          { versao: 1, bases, fila: [], contexto },
          esperado,
        );
        return { enviadas: plano.enviar.length, ordens: dados.length };
      } finally {
        ocupado = false;
      }
    },
  });
}
