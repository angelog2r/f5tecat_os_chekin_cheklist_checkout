"use strict";
// Só as diferenças do laboratório são mantidas aqui; HTML e assets vêm da raiz.
function replaceOnce(source, from, to) {
  if (source.split(from).length !== 2)
    throw new Error(`Marcador do laboratório ausente ou duplicado: ${from}`);
  return source.replace(from, to);
}
function renderLaboratorio(file, source) {
  if (
    !["dark-tech/index.html", "dark-tech/politica-privacidade.html"].includes(
      file,
    )
  )
    throw new Error("Página experimental desconhecida.");
  // Não usa <base>: links de atendimento/privacidade continuam relativos ao laboratório.
  let html = source.replace(
    /\b(src|href)="\.\/([^"?#]+\.(?:mjs|js|css|png)(?:\?[^"#]*)?)"/g,
    '$1="../$2"',
  );
  html = replaceOnce(
    html,
    '<meta name="color-scheme" content="dark">',
    '<meta name="color-scheme" content="dark">\n  <meta name="robots" content="noindex, nofollow">',
  );
  if (file === "dark-tech/index.html") {
    html = replaceOnce(
      html,
      "<title>F5 Tec | Sistema de Gestão de OS</title>",
      "<title>F5 Tec | Dark Tech — Versão experimental</title>",
    );
    html = replaceOnce(
      html,
      '<html lang="pt-BR">',
      '<html lang="pt-BR" data-ambiente="laboratorio">',
    );
    html = replaceOnce(
      html,
      '<header class="tech-header">',
      `<aside class="experiment-bar" aria-label="Versão experimental">
  <div><span class="experiment-mark" aria-hidden="true">◈</span> DARK TECH <span class="experiment-label">/ VERSÃO EXPERIMENTAL</span></div>
  <a href="../index.html">Versão principal <span aria-hidden="true">↗</span></a>
</aside>
<header class="tech-header">`,
    );
    html = replaceOnce(
      html,
      "GESTÃO DE ATENDIMENTOS</div>",
      "AMBIENTE EXPERIMENTAL</div>",
    );
    html = replaceOnce(
      html,
      '<main class="container" id="main">',
      `<main class="container" id="main">
  <aside class="tech-isolation"><span class="tech-isolation-icon" aria-hidden="true">◇</span><p><strong>Um novo visual. Um espaço separado.</strong> Histórico, rascunhos e fotos locais desta versão não se misturam com os da original. Use dados de teste: envios e uploads continuam reais.</p></aside>`,
    );
    html = replaceOnce(
      html,
      "<h2>1. Triagem e Check-in</h2>",
      '<h2><span class="tech-section-index" aria-hidden="true">01 /</span> Triagem e Check-in</h2>',
    );
  } else {
    html = replaceOnce(
      html,
      '<p class="meta">',
      '<p class="aviso-info">Versão experimental Dark Tech: usa chaves e banco local próprios. Não lê nem remove os dados da versão original. A separação é operacional, não uma barreira de segurança entre páginas da mesma origem.</p>\n    <p class="meta">',
    );
  }
  return html;
}
module.exports = { renderLaboratorio };
