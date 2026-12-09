// Lista única para desenvolvimento e publicação; não expõe o snapshot legado.
const base = [
  'index.html', 'politica-privacidade.html', 'boot.js', 'boot.css', 'style.css', 'script.js', 'utils.js',
  'app-entry.mjs', 'modules/compatibilidade.mjs', 'modules/atendimento-dados.mjs',
  'modules/contador-os.mjs', 'modules/historico.mjs', 'modules/fotos-links.mjs', 'modules/fotos-upload.mjs', 'modules/sessao.mjs', 'modules/fluxo-guiado.mjs',
  'modules/rascunho-posse.mjs', 'modules/rascunho-formulario.mjs', 'modules/rascunhos.mjs', 'modules/rascunho-fotos.mjs', 'config.js', 'logo-f5tec.png', 'vendor/jspdf.umd.min.js',
  'vendor/lz-string.min.js', 'vendor/qrcode.min.js',
  'vendor/bootstrap-icons.LICENSE', 'vendor/jspdf.LICENSE', 'vendor/lz-string.LICENSE', 'vendor/qrcodejs.LICENSE'
];

// A principal usa Dark Tech sem mudar suas chaves de dados; o laboratório
// /dark-tech/ usa páginas geradas; assets e lógica são compartilhados com a raiz.
const publicos = [...base, 'dark-tech.css'];
module.exports = [...publicos, 'dark-tech/index.html', 'dark-tech/politica-privacidade.html'];
