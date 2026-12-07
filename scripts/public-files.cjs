// Lista única para desenvolvimento e publicação; não expõe o snapshot legado.
const base = [
  'index.html', 'politica-privacidade.html', 'boot.js', 'boot.css', 'style.css', 'script.js', 'utils.js',
  'rascunho-fotos.js', 'config.js', 'logo-f5tec.png', 'vendor/jspdf.umd.min.js',
  'vendor/lz-string.min.js', 'vendor/qrcode.min.js',
  'vendor/bootstrap-icons.LICENSE', 'vendor/jspdf.LICENSE', 'vendor/lz-string.LICENSE', 'vendor/qrcodejs.LICENSE'
];

// A principal usa Dark Tech sem mudar suas chaves de dados; o laboratório
// /dark-tech/ continua separado e nunca substitui arquivos da raiz no build.
const publicos = [...base, 'dark-tech.css', 'fluxo-guiado.js'];
module.exports = [...publicos, ...publicos.map(file => `dark-tech/${file}`)];
