# Inicialização visual — F5Tec OS

A abertura é um diálogo de `index.html`, não uma rota nem um sistema operacional real. Sequência normal: **boot de 5 segundos → Sobre com logo por 10 segundos → formulário**. Não há verificações simuladas, sons ou botão de pular. O logo aparece somente na apresentação.

## Contrato técnico

`boot.js` é executado após a marcação do diálogo e antes das dependências. O diálogo permanece fechado sem JavaScript. Falha/ausência do componente não impede o núcleo de funcionar: chamadas a `F5TECBoot` são opcionais.

Configuração, utilitários e módulo clássico de IndexedDB são deferidos. Desde 1.7.0, `app-entry.mjs` é a entrada ES: importa contratos de dados/links/upload, instala a ponte de compatibilidade e cria a sessão por documento e carrega o núcleo clássico antes do import/inicialização do guia ES opcional. A arquitetura e os limites da migração estão em `ARQUITETURA-MODULOS.md`.

A API `window.F5TECBoot` recebe sinais reais:

1. `checkpoint(1)`: dependências e contratos necessários ao núcleo carregados.
2. `checkpoint(2)`: preparação de previews, calendário, parcelas e status concluída.
3. `checkpoint(3)`: leitura/restauração de atendimento local ou link e preparação do formulário encerradas.
4. `ready()`: inicialização da aplicação confirmada após essas operações.

Os quatro checkpoints avançam em intervalos visuais de 1.125 ms; há pelo menos 500 ms na conclusão e 5s no boot normal. Depois, o mesmo diálogo mostra o Sobre por 10s, sem navegar nem perder dados. Carregamento realmente demorado pode ultrapassar os 5s; não se inventa conclusão para cumprir cronômetro. Os tempos permanecem no modo de movimento reduzido, mas sem animações decorativas.

Outro diálogo da aplicação tem prioridade e dispensa a abertura sem roubar foco. Escape dispensa somente a camada, sem cancelar scripts, limpar dados ou liberar abas. Fora dessas situações, o foco retorna ao formulário se estava na abertura.

## Falhas e recuperação

Erro de recurso essencial clássico ou ES, falha capturada na inicialização ou ausência de confirmação após 12s mostram erro e opções de recarregar/consultar a página. Falha de import ES impede o núcleo de iniciar sem seus contratos; falha do guia mantém o formulário completo funcional. `ready()` cancela o watchdog; a apresentação de 10s é independente dele.

Erros não aparecem como progresso de 100%. Timers, observadores e listeners temporários são limpos ao sair. O boot não grava estado em localStorage/cookies, não acessa hardware nem inicia uploads; repete-se ao recarregar.

## Acessibilidade e regressão

- Diálogo nativo com título/descrição atualizados entre boot e Sobre, foco sem teclado virtual não solicitado, progresso rotulado e erro anunciado.
- Sem sons, flashes, fontes ou vídeos externos; suporte a movimento reduzido, alto contraste e rolagem em telas baixas/zoom.
- `tests/boot.test.cjs` cobre sinais, duração, Escape, falhas, timeout e prioridade de outro diálogo.
- Chromium cobre apresentação/layout/axe, ordem ES, módulo/entrada/núcleo ausentes e fallback sem guia.
- jsdom não comprova layout/contraste. Verificações automatizadas não substituem avaliação WCAG integral, leitores de tela, dispositivos físicos, Firefox ou Safari.

Para validar: `npm start` e recarregar. Para publicar: `npm run build`, somente `dist/`. Boot, entrada e módulos estão na allowlist; Node é usado só no desenvolvimento/CI. Produção e laboratório compartilham a implementação, sem compartilhar os namespaces de dados.
