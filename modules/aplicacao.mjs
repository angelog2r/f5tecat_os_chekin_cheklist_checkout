import { conectarEdicaoCadastro } from "./aplicacao/cadastro-editor.mjs?v=12";
import {
  prepararAmbiente,
  sessaoDocumento,
  conectarGuia,
} from "./ambiente.mjs?v=12";
import { obterFotoSalva } from "./aplicacao/acesso-navegacao.mjs?v=12";
import { validarCPF } from "../utils.mjs?v=12";
import { prepararContexto } from "./aplicacao/contexto.mjs?v=12";
import { prepararChecklists } from "./aplicacao/checklists.mjs?v=12";
import { conectarEventosFormulario } from "./aplicacao/eventos-formulario.mjs?v=12";
import { prepararAcessoNavegacao } from "./aplicacao/acesso-navegacao.mjs?v=12";
import { prepararLinksAtendimento } from "./aplicacao/links-atendimento.mjs?v=12";
import { prepararFotosInterface } from "./aplicacao/fotos-interface.mjs?v=12";
import { prepararHistoricoRepositorio } from "./aplicacao/historico-repositorio.mjs?v=12";
import { prepararHistoricoInterface } from "./aplicacao/historico-interface.mjs?v=12";
import { prepararRascunho } from "./aplicacao/rascunho.mjs?v=12";
import { inicializarAtendimento } from "./aplicacao/atendimento.mjs?v=12";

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
