import { instalarCompatibilidade } from './modules/compatibilidade.mjs?v=3';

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
  // O núcleo prepara eventos e adaptadores antes da inicialização explícita do guia.
  await carregarScript('./script.js?v=76');
  try {
    const { iniciarFluxoGuiado } = await import('./modules/fluxo-guiado.mjs?v=1');
    iniciarFluxoGuiado({
      root: window,
      obterEstado: window.F5TECModulos.sessao.obterEstado,
      obterFotoSalva: (...args) => window.obterFotoSalva(...args),
      validarCPF: (...args) => window.F5TECUtils.validarCPF(...args)
    });
  } catch {
    // O guia é apresentação opcional: mantém o formulário completo funcional.
    console.warn('Guia indisponível; formulário completo mantido.');
  }
} catch {
  window.F5TECBoot?.fail('Não foi possível carregar os módulos do sistema. Recarregue a página.');
}
