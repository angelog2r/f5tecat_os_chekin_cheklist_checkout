// Apenas contexto público de CACHE. Papel aqui não é autorização: o banco sempre
// consulta auth.uid() e sua associação atual. Senha/JWT nunca são persistidos.
import { validarConfiguracaoNuvem } from "./nuvem-api.mjs?v=26";
const uuid = (s) =>
  typeof s === "string" &&
  /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s);
export let contextoNuvem = null,
  clienteNuvem = null,
  configuracaoLegada = null;
export function validarContextoNuvem(c) {
  if (
    !c ||
    !uuid(c.empresa) ||
    !uuid(c.usuario) ||
    !["administrador", "tecnico", "atendente"].includes(c.papel)
  )
    throw new Error("Contexto de cache da nuvem inválido.");
  const cfg = validarConfiguracaoNuvem(c.url, c.chave);
  return { empresa: c.empresa, usuario: c.usuario, papel: c.papel, ...cfg };
}
export function aplicarConfigNuvem(root, cfg) {
  configuracaoLegada = cfg;
  clienteNuvem = null;
  let raw;
  try {
    raw = root.sessionStorage.getItem(cfg.storageKey + ":nuvem-contexto");
  } catch {
    contextoNuvem = null;
    return cfg;
  }
  contextoNuvem = raw === null ? null : validarContextoNuvem(JSON.parse(raw));
  if (!contextoNuvem) return cfg;
  const c = contextoNuvem,
    projeto = new URL(c.url).hostname.split(".")[0],
    sufixo = `:cloud:${projeto}:${c.empresa}:${c.usuario}:${c.papel}`;
  return Object.freeze({
    ...cfg,
    storageKey: cfg.storageKey + sufixo,
    rascunhoKey: cfg.rascunhoKey + sufixo,
    fotosRascunhoDB: `${cfg.fotosRascunhoDB}_cloud_${projeto}_${c.empresa}_${c.usuario}_${c.papel}`,
  });
}
export function escolherCacheNuvem(root, c) {
  if (!configuracaoLegada) throw new Error("Ambiente indisponível.");
  root.sessionStorage.setItem(
    configuracaoLegada.storageKey + ":nuvem-contexto",
    JSON.stringify(validarContextoNuvem(c)),
  );
}
export function voltarCacheLocal(root) {
  clienteNuvem = null;
  root.sessionStorage.removeItem(
    configuracaoLegada.storageKey + ":nuvem-contexto",
  );
}
export function conectarContaNuvem(api, empresa) {
  const c = contextoNuvem;
  if (
    !c ||
    api.usuario()?.id !== c.usuario ||
    api.projeto !== c.url ||
    empresa.id !== c.empresa ||
    empresa.papel !== c.papel
  )
    throw new Error(
      "Selecione o cache da conta/empresa/papel atual e recarregue antes de sincronizar.",
    );
  clienteNuvem = api;
}
export async function reservarNumeroNuvem(ano) {
  if (!contextoNuvem) return null;
  if (!clienteNuvem || clienteNuvem.usuario()?.id !== contextoNuvem.usuario)
    throw new Error(
      "No cache da nuvem, entre na conta para reservar número de uma nova OS. Rascunho e fotos locais foram preservados.",
    );
  const numero = await clienteNuvem.rpc("f5_reservar_numero", {
    p_empresa: contextoNuvem.empresa,
    p_ano: ano,
  });
  if (
    typeof numero !== "string" ||
    !new RegExp(`^${ano}-\\d{4,10}$`).test(numero)
  )
    throw new Error("Reserva de número inválida; nenhuma OS foi criada.");
  return numero;
}
export function desconectarContaNuvem() {
  clienteNuvem = null;
}
