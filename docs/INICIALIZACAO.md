# Inicialização visual F5TEC OS

A abertura é um diálogo integrado a `index.html`, não uma rota nem um sistema operacional real. Usa fundo preto, marca em texto **F5 Tec / Assistência Técnica**, mensagem **Bem-vindo**, subtítulo e indicador circular de atividade. Não exibe “Atualização Tecnológica”, terminal ou verificações simuladas. O logo do cabeçalho principal (`logo-f5tec.png`) permanece independente.

## Contrato técnico

`boot.js` carrega após a marcação do diálogo e antes dos scripts deferidos. Falha/ausência do componente deixa o diálogo fechado por padrão; a aplicação usa chamadas opcionais e não depende dele para funcionar.

A API `window.F5TECBoot` recebe sinais reais:

1. `checkpoint(1)`: configuração e utilitários carregados.
2. `checkpoint(2)`: preparação de previews, calendário, parcelas e status concluída.
3. `checkpoint(3)`: tentativa de restauração local/link encerrada e preparação do formulário.
4. `ready()`: inicialização síncrona concluída.

O progresso interno conserva quatro etapas; o indicador visual é circular, não uma porcentagem de download. As etapas já recebidas avançam a cada 2.375 ms e a última permanece pelo menos 500 ms, garantindo no mínimo 10 segundos de abertura no modo normal. Sem um sinal real, a apresentação não declara conclusão. Restaurar formulário vazio também é resultado válido; alertas de recuperação continuam a cargo da aplicação.

Não há botão de pular. Escape dispensa somente a camada, sem cancelar scripts, limpar dados ou liberar abas. Outro diálogo aberto pela aplicação dispensa o boot sem perder o foco. Fora desse caso, o foco retorna ao formulário se estava na abertura.

Com movimento reduzido não há espera decorativa/efeito de entrada; a saída ocorre assim que a inicialização é confirmada. A preferência também é observada se mudar durante a abertura.

Erro de recurso essencial, erro capturado na inicialização ou ausência de confirmação após 12 segundos mostram erro e opções de recarregar/consultar a página. Os controles de duração mínima e timeout são independentes: `ready()` cancela o timeout mesmo se a apresentação ainda estiver em andamento. Timers, observador e listeners temporários são removidos ao sair.

Não há preferências/estado de boot em localStorage/cookies, acesso a hardware ou serviços externos adicionais. A abertura se repete a cada recarregamento e não interfere nos dados do atendimento.

## Acessibilidade e regressão

- Diálogo nativo com título/descrição, teclado e Escape; progresso com rótulo e erro anunciado.
- Sem sons, flashes, fontes externas ou vídeos; suporte a movimento reduzido/alto contraste e rolagem em telas baixas/zoom.
- Testes em `tests/boot.test.cjs` e na suíte Chromium verificam sinais, duração, Escape, erro/timeout, prioridade de outro diálogo, fallback, marca textual e ausência do botão pular. A suíte inclui análise automatizada axe-core.
- jsdom não comprova contraste/layout; verificações Chromium não substituem avaliação WCAG integral, leitores de tela, dispositivos físicos, Firefox ou Safari.

Para conferir, execute `npm start` e recarregue a página. Para publicar, gere `dist/` com `npm run build`; os arquivos `boot.js` e `boot.css` fazem parte da allowlist pública. Não existe mais imagem separada de abertura na árvore ativa.
