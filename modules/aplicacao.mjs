import { prepararDatasPtBR } from "./datas-ptbr.mjs?v=26";
import { prepararValidacaoValores } from "./validacao-valores.mjs?v=26";
import { prepararGestaoLocal } from "./aplicacao/gestao-local-interface.mjs?v=31.1";
import { prepararConfiguracoes } from "./aplicacao/configuracoes-interface.mjs?v=31.1";
import { prepararSalvamentoLocal } from "./aplicacao/salvar-local.mjs?v=26";
import { prepararUnificacao } from "./unificacao-interface.mjs?v=26";
import { prepararClientes } from "./aplicacao/clientes-interface.mjs?v=26";
import { prepararImportacaoPraticOS } from "./aplicacao/praticos-interface.mjs?v=27";
import { prepararNuvem } from "./aplicacao/nuvem-interface.mjs?v=31.1";
import { prepararBackupCompleto } from "./aplicacao/backup-completo-interface.mjs?v=26";
import { prepararAssinatura } from "./aplicacao/assinatura-interface.mjs?v=26";
import { prepararFinanceiro } from "./aplicacao/financeiro-interface.mjs?v=26";
import { prepararCatalogo } from "./aplicacao/catalogo-interface.mjs?v=26";
import { conectarEdicaoCadastro } from "./aplicacao/cadastro-editor.mjs?v=26";
import {
  prepararAmbiente,
  sessaoDocumento,
  conectarGuia,
} from "./ambiente.mjs?v=26";
import { obterFotoSalva } from "./aplicacao/acesso-navegacao.mjs?v=27";
import { validarCPF } from "../utils.mjs?v=26";
import { prepararContexto } from "./aplicacao/contexto.mjs?v=26";
import { prepararChecklists } from "./aplicacao/checklists.mjs?v=26";
import { conectarEventosFormulario } from "./aplicacao/eventos-formulario.mjs?v=27";
import { prepararAcessoNavegacao } from "./aplicacao/acesso-navegacao.mjs?v=27";
import { prepararLinksAtendimento } from "./aplicacao/links-atendimento.mjs?v=26";
import { prepararFotosInterface } from "./aplicacao/fotos-interface.mjs?v=26";
import { prepararHistoricoRepositorio } from "./aplicacao/historico-repositorio.mjs?v=26";
import { prepararHistoricoInterface } from "./aplicacao/historico-interface.mjs?v=26";
import { prepararRascunho } from "./aplicacao/rascunho.mjs?v=26";
import { inicializarAtendimento } from "./aplicacao/atendimento.mjs?v=27";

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
  prepararAssinatura(root);
  prepararBackupCompleto(root);
  prepararUnificacao(root);
  conectarEdicaoCadastro();
  prepararNuvem(root);
  prepararClientes(root);
  prepararImportacaoPraticOS(root);
  prepararSalvamentoLocal(root);
  prepararGestaoLocal(root);
  prepararConfiguracoes(root);
  const pronto = inicializarAtendimento();
  prepararDatasPtBR(root);
  prepararValidacaoValores(root);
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
