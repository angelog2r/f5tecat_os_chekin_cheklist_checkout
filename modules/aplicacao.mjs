import { prepararFinanceiro } from "./aplicacao/financeiro-interface.mjs?v=14";
import { prepararCatalogo } from "./aplicacao/catalogo-interface.mjs?v=14";
import { conectarEdicaoCadastro } from "./aplicacao/cadastro-editor.mjs?v=14";
import {
  prepararAmbiente,
  sessaoDocumento,
  conectarGuia,
} from "./ambiente.mjs?v=14";
import { obterFotoSalva } from "./aplicacao/acesso-navegacao.mjs?v=14";
import { validarCPF } from "../utils.mjs?v=14";
import { prepararContexto } from "./aplicacao/contexto.mjs?v=14";
import { prepararChecklists } from "./aplicacao/checklists.mjs?v=14";
import { conectarEventosFormulario } from "./aplicacao/eventos-formulario.mjs?v=14";
import { prepararAcessoNavegacao } from "./aplicacao/acesso-navegacao.mjs?v=14";
import { prepararLinksAtendimento } from "./aplicacao/links-atendimento.mjs?v=14";
import { prepararFotosInterface } from "./aplicacao/fotos-interface.mjs?v=14";
import { prepararHistoricoRepositorio } from "./aplicacao/historico-repositorio.mjs?v=14";
import { prepararHistoricoInterface } from "./aplicacao/historico-interface.mjs?v=14";
import { prepararRascunho } from "./aplicacao/rascunho.mjs?v=14";
import { inicializarAtendimento } from "./aplicacao/atendimento.mjs?v=14";

// Composição explícita. Os módulos importam seus contratos diretamente: não há
// registro/ponte global de ações. Inicializações que tocam DOM/storage são adiadas.
export function iniciarAplicacao(root) {
  prepararAmbiente(root);
  prepararContexto();
  prepararChecklists();
  conectarEventosFormulario();
  prepararAcessoNavegacao();
  prepararLinksAtendimento();
  prepararFotosInterface();
  prepararHistoricoRepositorio();
  prepararHistoricoInterface();
  prepararRascunho();
  prepararCatalogo(root);
  prepararFinanceiro(root);
  conectarEdicaoCadastro();
  const pronto = inicializarAtendimento();
  return Object.freeze({
    pronto,
    iniciarGuia(iniciarFluxoGuiado) {
      const guia = iniciarFluxoGuiado({
        root,
        obterEstado: sessaoDocumento.obterEstado,
        obterFotoSalva,
        validarCPF,
      });
      conectarGuia(guia);
      return guia;
    },
  });
}
