# Inicialização visual F5TEC OS — 1.4.0

A tela de abertura é uma camada integrada a `index.html`, não uma nova rota nem um sistema operacional real. Usa o logotipo existente, painel de terminal, fundo em grade, verde de destaque e referência às etapas da assistência. Não acessa hardware nem simula verificações de segurança.

## Comportamento

`boot.js` é carregado logo após a marcação do diálogo, antes dos scripts deferidos da aplicação. Sua falha ou ausência deixa o diálogo fechado por padrão. A interface principal não depende dele: as chamadas em `script.js` são opcionais.

A API `window.F5TECBoot` recebe sinais reais:

1. `checkpoint(1)`: configuração e utilitários carregados.
2. `checkpoint(2)`: preparação de previews, calendário, parcelas e status concluída.
3. `checkpoint(3)`: tentativa de restauração local/link encerrada e preparação do formulário.
4. `ready()`: inicialização síncrona da aplicação concluída.

A apresentação revela as etapas já recebidas a cada 625 ms e aguarda pelo menos 500 ms após a última antes de sair, garantindo no mínimo 3 segundos de exibição desde a abertura. Em carregamento normal, a sequência completa dura aproximadamente 3 segundos. O progresso representa **etapas**, não porcentagem de bytes ou diagnóstico do dispositivo. Se a aplicação demora, a apresentação aguarda o sinal correspondente. Restaurar um formulário vazio também é um resultado válido; mensagens de recuperação de dados continuam a cargo da aplicação.

**Pular animação** e Escape dispensam apenas essa camada, sem cancelar scripts, limpar dados ou liberar abas protegidas. Se outro diálogo da aplicação abrir, a abertura é dispensada sem roubar seu foco. Sem outro diálogo, ao sair o foco segue para o formulário quando estava na abertura.

Com preferência por movimento reduzido não há intervalo decorativo nem rotação; a saída acontece assim que a aplicação informa conclusão. A preferência também é observada se mudar durante a abertura.

Erro de recurso essencial, erro capturado na inicialização ou ausência de confirmação após 12 segundos mostram mensagem e botão de recarga. O usuário também pode dispensar a tela para consultar a página. Timers, observadores e listeners temporários são removidos ao sair. Depois de `ready()`, o timeout de carregamento é cancelado mesmo se a apresentação ainda estiver em andamento.

O componente não grava preferências/estados em localStorage ou cookies, não acrescenta solicitações a serviços externos e não interfere nos dados do atendimento. Continua aparecendo em cada abertura/recarregamento da página.

## Acessibilidade

- Diálogo HTML nativo, título/descrição associados, botão acessível por teclado e suporte a Escape.
- Progresso HTML com rótulo e mensagens de status; erros com anúncio de alerta.
- Sem sons, flashes, fontes externas ou vídeos. Respeita movimento reduzido e alto contraste.
- Layout em duas colunas no desktop e uma coluna no celular. Telas baixas/zoom permitem rolagem vertical dentro do diálogo; não se pretende esconder conteúdo para forçar tudo a caber.
- Não substitui avaliação completa WCAG com leitores de tela e diferentes navegadores.

## Verificação realizada

- Adicionados 10 testes em `tests/boot.test.cjs` para conclusão, checkpoints, pular, Escape, movimento reduzido, falha, timeout, prioridade de diálogo, fallback sem bootstrap e axe-core nos estados de carregamento/erro.
- Os testes anteriores continuam verificando a aplicação; o helper só ativa o boot nos cenários específicos.
- Servidor testado para os novos assets e build atualizado pela lista de arquivos públicos.
- Inspeção em Chromium headless local: abertura e saída automática em 1365×900, visual em 390×844 e ausência de overflow horizontal também em 320×568. Escape e movimento reduzido funcionaram. Simular falta de `script.js` exibiu recuperação. Não houve erros de JavaScript/console no carregamento normal.
- axe-core executado também em Chromium, com contraste habilitado, sem violações reportadas no estado de abertura examinado. Os testes jsdom continuam sem validação de contraste/layout.

As dependências usadas pontualmente para inspeção Chromium não foram adicionadas ao projeto. O workflow existente continua executando os testes Node/jsdom; a inspeção Chromium não é uma nova etapa da CI. Safari, Firefox, leitores de tela e dispositivos físicos não foram testados nesta alteração.

Para visualizar: execute `npm start`, abra a aplicação e recarregue para repetir a abertura. Para publicar, use `npm run build` e publique somente `dist/`.
