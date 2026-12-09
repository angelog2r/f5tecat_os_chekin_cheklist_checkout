import { instalarCompatibilidade } from './modules/compatibilidade.mjs?v=1';

// Entrada ES compartilhada pelos dois ambientes. Não concede acesso nem faz upload.
function carregarScript(relativo) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL(relativo, import.meta.url).href;
    script.onload = resolve;
    script.onerror = () => { script.remove(); reject(new Error('Recurso da aplicação indisponível.')); };
    document.head.appendChild(script);
  });
}

try {
  instalarCompatibilidade(window);
  // A ordem explícita mantém os bindings globais usados pelo guia e pelos eventos.
  await carregarScript('./script.js?v=74');
  try {
    await carregarScript('./fluxo-guiado.js?v=6');
  } catch {
    // O guia é apresentação opcional: mantém o formulário completo funcional.
    console.warn('Guia indisponível; formulário completo mantido.');
  }
} catch {
  window.F5TECBoot?.fail('Não foi possível carregar os módulos do sistema. Recarregue a página.');
}
