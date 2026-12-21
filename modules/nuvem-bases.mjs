import { validarClientes } from "./clientes-importacao.mjs?v=26";
import { validarCatalogo } from "./catalogo.mjs?v=26";
import { validarLancamentos } from "./financeiro.mjs?v=26";
import { carimboNuvem } from "./nuvem-sincronizacao.mjs?v=26";
import { exigirSemRecuperacaoPendente } from "./transacao-local.mjs?v=26";
const uuid = (v) =>
  typeof v === "string" &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const validadores = {
  catalogo: validarCatalogo,
  clientes: validarClientes,
  manuais: validarLancamentos,
};
const chaveBase = (base, tipo) =>
  base +
  (tipo === "catalogo"
    ? "_catalogo_v1"
    : tipo === "clientes"
      ? "_clientes_v1"
      : "_financeiro_v1");
export function recuperarJournalBaseNuvem(storage, base, tipo) {
  if (!Object.hasOwn(validadores, tipo)) throw new Error("Base desconhecida.");
  const k = chaveBase(base, tipo),
    j = k + ":nuvem-journal",
    raw = storage.getItem(j);
  if (raw === null) return false;
  const s = JSON.parse(raw);
  if (
    s?.versao !== 1 ||
    !Array.isArray(s.antes) ||
    s.antes.length !== 2 ||
    s.antes.some((v) => v !== null && typeof v !== "string")
  )
    throw new Error("Journal de base da nuvem inválido.");
  [k, k + ":nuvem-sync"].forEach((chave, i) => {
    if (s.antes[i] === null) storage.removeItem(chave);
    else storage.setItem(chave, s.antes[i]);
  });
  storage.removeItem(j);
  return true;
}
// Executar sob a mesma Web Lock do histórico. Estado durável inclui o pedido
// exato para repetir após perda de resposta. Nunca mescla lançamentos por nome.
export async function sincronizarBaseNuvem({
  storage,
  base,
  tipo,
  api,
  empresa,
  papel,
  novoId,
}) {
  if (
    !base.includes(":cloud:") ||
    !Object.hasOwn(validadores, tipo) ||
    !uuid(empresa) ||
    !uuid(api.usuario()?.id) ||
    !["administrador", "tecnico", "atendente"].includes(papel)
  )
    throw new Error("Contexto de base inválido.");
  if (tipo === "manuais" && papel !== "administrador")
    throw new Error("Manuais exigem administrador.");
  exigirSemRecuperacaoPendente(storage, base);
  const validar = validadores[tipo],
    k = chaveBase(base, tipo),
    meta = k + ":nuvem-sync",
    journal = k + ":nuvem-journal";
  if (storage.getItem(journal) !== null)
    throw new Error("Recarregue para recuperar aplicação interrompida.");
  const contexto = {
    empresa,
    usuario: api.usuario().id,
    papel,
    projeto: api.projeto,
  };
  function ler() {
    const raw = storage.getItem(k),
      o = raw === null ? { formato: 1, itens: [] } : JSON.parse(raw);
    if (o?.formato !== 1) throw new Error("Formato local inválido.");
    return { raw, dados: validar(o.itens) };
  }
  let s =
    storage.getItem(meta) === null ? null : JSON.parse(storage.getItem(meta));
  const hashValido = (v) => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
  if (
    s &&
    (s.versao !== 1 ||
      JSON.stringify(s.contexto) !== JSON.stringify(contexto) ||
      !Number.isSafeInteger(s.revisao) ||
      s.revisao < 0 ||
      !hashValido(s.hash))
  )
    throw new Error("Vínculo/revisão de base inválido ou de outra conta.");
  async function enviar() {
    const m = s.pendente;
    if (!m) return;
    if (
      papel !== "administrador" ||
      !uuid(m.operacao) ||
      !Number.isSafeInteger(m.revisao) ||
      m.revisao < 0 ||
      !hashValido(m.hash) ||
      (await carimboNuvem(validar(m.dados))) !== m.hash
    )
      throw new Error("Fila de base inválida; preserve os dados.");
    exigirSemRecuperacaoPendente(storage, base);
    const revisao = await api.rpc("f5_salvar_base", {
      p_empresa: empresa,
      p_tipo: tipo,
      p_revisao: m.revisao,
      p_dados: validar(m.dados),
      p_mutacao: m.operacao,
    });
    if (revisao !== m.revisao + 1)
      throw new Error("Confirmação de base inválida; preserve a fila.");
    s = { versao: 1, contexto, revisao, hash: m.hash };
    exigirSemRecuperacaoPendente(storage, base);
    storage.setItem(meta, JSON.stringify(s));
  }
  if (s?.pendente) await enviar();
  const local = ler();
  let r = await api.rpc("f5_ler_base", { p_empresa: empresa, p_tipo: tipo });
  function remoto(v) {
    if (!v || !Number.isSafeInteger(v.revisao) || v.revisao < 0)
      throw new Error("Revisão remota inválida.");
    return { ...v, dados: validar(v.dados) };
  }
  r = remoto(r);
  const hash = await carimboNuvem(local.dados),
    hashRemoto = await carimboNuvem(r.dados);
  if (s && r.revisao < s.revisao)
    throw new Error("Revisão de base retrocedeu. Preserve a cópia local.");
  const alterada = s ? hash !== s.hash : local.dados.length > 0;
  let enviou = false;
  if (hash !== hashRemoto && alterada) {
    if ((s && r.revisao !== s.revisao) || (!s && r.dados.length > 0))
      throw new Error(
        "Base alterada nos dois dispositivos ou sem vínculo. Nada será mesclado/sobrescrito automaticamente.",
      );
    if (papel !== "administrador")
      throw new Error(
        "Catálogo local divergiu. Somente administrador pode enviar alterações; preserve a cópia.",
      );
    s = {
      versao: 1,
      contexto,
      revisao: r.revisao,
      hash: s?.hash || (await carimboNuvem([])),
      pendente: {
        operacao: novoId(),
        revisao: r.revisao,
        hash,
        dados: local.dados,
      },
    };
    exigirSemRecuperacaoPendente(storage, base);
    storage.setItem(meta, JSON.stringify(s));
    await enviar();
    enviou = true;
    r = remoto(
      await api.rpc("f5_ler_base", { p_empresa: empresa, p_tipo: tipo }),
    );
    if (r.revisao !== s.revisao || (await carimboNuvem(r.dados)) !== s.hash)
      throw new Error(
        "Base remota mudou após envio. Preserve os dados e sincronize de novo.",
      );
  }
  const antes = [storage.getItem(k), storage.getItem(meta)],
    novoEstado = {
      versao: 1,
      contexto,
      revisao: r.revisao,
      hash: await carimboNuvem(r.dados),
    };
  if (antes[0] !== local.raw)
    throw new Error(
      "Base local mudou durante a rede. A edição nova não foi apagada.",
    );
  exigirSemRecuperacaoPendente(storage, base);
  storage.setItem(journal, JSON.stringify({ versao: 1, antes }));
  try {
    storage.setItem(k, JSON.stringify({ formato: 1, itens: r.dados }));
    storage.setItem(meta, JSON.stringify(novoEstado));
    storage.removeItem(journal);
  } catch {
    try {
      recuperarJournalBaseNuvem(storage, base, tipo);
    } catch {
      throw new Error(
        "Falha de base; recarregue para recuperar o journal preservado.",
      );
    }
    throw new Error("Falha de gravação; base anterior recuperada.");
  }
  return { tipo, itens: r.dados.length, enviou };
}
