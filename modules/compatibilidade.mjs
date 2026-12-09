import { criarCoordenadorRascunho } from './rascunho-posse.mjs?v=1';
import * as formularioRascunho from './rascunho-formulario.mjs?v=1';
import { criarRepositorioRascunhos } from './rascunhos.mjs?v=1';
import { criarRepositorioFotos } from './rascunho-fotos.mjs?v=1';
import { criarContadorOS } from './contador-os.mjs?v=1';
import { criarRepositorioHistorico, assinaturaRevisaoOS } from './historico.mjs?v=1';
import { criarSessao } from './sessao.mjs?v=1';
import * as dados from './atendimento-dados.mjs?v=1';
import { validarLinkFotoPublica, montarMensagemComLinksFotos } from './fotos-links.mjs?v=1';
import { uploadFotoPublica } from './fotos-upload.mjs?v=1';

// Única ponte com o legado nesta etapa; retirar quando os consumidores forem módulos.
export function instalarCompatibilidade(root) {
  root.F5TECModulos = Object.freeze({
    dados,
    formularioRascunho,
    rascunhos: Object.freeze({ criarRepositorioRascunhos, criarRepositorioFotos, criarCoordenadorRascunho }),
    sequencias: Object.freeze({ criarContadorOS }),
    historico: Object.freeze({ criarRepositorioHistorico, assinaturaRevisaoOS }),
    sessao: criarSessao(),
    fotos: Object.freeze({ validarLinkFotoPublica, montarMensagemComLinksFotos, uploadFotoPublica })
  });
}
