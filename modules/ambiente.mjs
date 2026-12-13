import { aplicarConfigNuvem } from "./nuvem-ambiente.mjs?v=26";
import { criarConfiguracao } from "../config.mjs?v=26";
import { criarSessao } from "./sessao.mjs?v=26";
import { criarRepositorioFotos } from "./rascunho-fotos.mjs?v=26";

// Dependências com ciclo de vida por documento. Nenhum acesso ao DOM/storage
// na importação. Configuração e sessão nunca são restauradas de um link público.
export let configuracao, sessaoDocumento, fotosRascunho;
let guia;
export function prepararAmbiente(root) {
  configuracao = aplicarConfigNuvem(
    root,
    criarConfiguracao(
      root.document.documentElement.dataset.ambiente === "laboratorio",
      new URL("../", import.meta.url).href,
    ),
  );
  const versaoBoot = root.document.getElementById("bootVersion");
  if (versaoBoot) versaoBoot.textContent = `v${configuracao.versao}`;
  sessaoDocumento = criarSessao();
  fotosRascunho = criarRepositorioFotos({
    obterIndexedDB: () => root.indexedDB,
    obterBanco: () => configuracao.fotosRascunhoDB,
  });
}
export function guiaAtual() {
  return guia;
}
export function conectarGuia(apresentacao) {
  guia = apresentacao;
}
