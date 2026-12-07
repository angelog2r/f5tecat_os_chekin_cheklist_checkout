// Lista única para desenvolvimento e publicação; não expõe o snapshot legado.
const originais = [
  'index.html', 'politica-privacidade.html', 'boot.js', 'boot.css', 'style.css', 'script.js', 'utils.js',
  'rascunho-fotos.js', 'config.js', 'logo-f5tec.png', 'vendor/jspdf.umd.min.js',
  'vendor/lz-string.min.js', 'vendor/qrcode.min.js',
  'vendor/bootstrap-icons.LICENSE', 'vendor/jspdf.LICENSE', 'vendor/lz-string.LICENSE', 'vendor/qrcodejs.LICENSE'
];

// Cópia independente: a raiz continua sendo a versão original.
module.exports = [...originais, ...originais.map(file => `dark-tech/${file}`), 'dark-tech/dark-tech.css', 'dark-tech/fluxo-guiado.js'];
