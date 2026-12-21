# Como contribuir

Use a versão de Node recomendada em `.nvmrc` e execute `npm ci` antes dos testes. Para iniciar o servidor local, use `npm start`. Antes de propor mudanças, execute `npm run check`; para testes de interface, instale o Chromium do Playwright com `npx playwright install chromium` e execute `npm run test:browser`.

Não use dados reais em testes, capturas ou logs. Mudanças de persistência, backup, publicação ou nuvem precisam preservar dados existentes e incluir testes de falhas e recuperação. A lista de arquivos publicados é mantida em `scripts/public-files.cjs`; consulte `docs/PUBLICACAO.md` antes de alterá-la. Não publique segredos, arquivos de backup ou dependências geradas.

A instalação e os comandos estão detalhados no README; a operação local e os limites de privacidade estão em `docs/OPERACAO-LOCAL.md` e na política de privacidade.

`npm run test:coverage` aplica um limite mínimo aos módulos financeiros puros nos testes indicados pelo comando. É um primeiro recorte, não cobertura do sistema inteiro: fluxos de navegador e código instrumentado de interface precisam dos testes próprios.

Para um retorno inicial rápido, `npm run test:quick` exercita apenas um subconjunto; antes de entregar, mantenha a suíte completa de `npm run check`. O `npm test` informa quando faltarem dependências e orienta executar `npm ci`.
