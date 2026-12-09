// Lista única para desenvolvimento e publicação; não expõe o snapshot legado.
const base = [
  'index.html', 'politica-privacidade.html', 'boot.js', 'boot.css', 'style.css', 'utils.mjs',
  'app-entry.mjs',
  'modules/aplicacao/acesso-navegacao.mjs',
  'modules/aplicacao/agendamento-entrega.mjs',
  'modules/aplicacao/atendimento.mjs',
  'modules/aplicacao/backup.mjs',
  'modules/aplicacao/bibliotecas.mjs',
  'modules/aplicacao/calendario.mjs',
  'modules/aplicacao/checklists.mjs',
  'modules/aplicacao/comodato.mjs',
  'modules/aplicacao/contexto.mjs',
  'modules/aplicacao/diagnostico.mjs',
  'modules/aplicacao/dialogos.mjs',
  'modules/aplicacao/envio-estado.mjs',
  'modules/aplicacao/envio-formulario.mjs',
  'modules/aplicacao/envio-mensagens.mjs',
  'modules/aplicacao/estado.mjs',
  'modules/aplicacao/escolhas-servicos.mjs',
  'modules/aplicacao/eventos-formulario.mjs',
  'modules/aplicacao/fotos-interface.mjs',
  'modules/aplicacao/fotos-processamento.mjs',
  'modules/aplicacao/historico-acoes.mjs',
  'modules/aplicacao/historico-atendimento.mjs',
  'modules/aplicacao/historico-interface.mjs',
  'modules/aplicacao/historico-repositorio.mjs',
  'modules/aplicacao/links-atendimento.mjs',
  'modules/aplicacao/mensagens.mjs',
  'modules/aplicacao/orcamento.mjs',
  'modules/aplicacao/pagamento.mjs',
  'modules/aplicacao/pdf-editor.mjs',
  'modules/aplicacao/pdf.mjs',
  'modules/aplicacao/rascunho.mjs',
  'modules/aplicacao/registros.mjs',
  'modules/aplicacao/restauracao-atendimento.mjs',
  'modules/aplicacao/status-reparo.mjs',
  'modules/aplicacao/workflow.mjs',
  'modules/aplicacao.mjs', 'modules/ambiente.mjs', 'modules/atendimento-dados.mjs',
  'modules/contador-os.mjs', 'modules/historico.mjs', 'modules/fotos-links.mjs', 'modules/fotos-upload.mjs', 'modules/sessao.mjs', 'modules/fluxo-guiado.mjs',
  'modules/rascunho-posse.mjs', 'modules/rascunho-formulario.mjs', 'modules/rascunhos.mjs', 'modules/rascunho-fotos.mjs', 'config.mjs', 'logo-f5tec.png', 'vendor/jspdf.umd.min.js',
  'vendor/lz-string.min.js', 'vendor/qrcode.min.js',
  'vendor/bootstrap-icons.LICENSE', 'vendor/jspdf.LICENSE', 'vendor/lz-string.LICENSE', 'vendor/qrcodejs.LICENSE'
];

// A principal usa Dark Tech sem mudar suas chaves de dados; o laboratório
// /dark-tech/ usa páginas geradas; assets e lógica são compartilhados com a raiz.
const publicos = [...base, 'dark-tech.css'];
module.exports = [...publicos, 'dark-tech/index.html', 'dark-tech/politica-privacidade.html'];
