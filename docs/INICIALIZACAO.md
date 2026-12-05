# Inicialização visual F5TEC OS — 1.4.0

A tela de abertura é uma camada integrada a `index.html`, não uma nova rota nem um sistema operacional real. Usa o logotipo existente em destaque, fundo preto liso, tons neutros, uma mensagem de boas-vindas e uma barra discreta de progresso. O terminal, o fundo em grade, os destaques verdes e as listas decorativas foram removidos para uma apresentação clean. Não acessa hardware nem simula verificações de segurança.

## Comportamento

`boot.js` é carregado logo após a marcação do diálogo, antes dos scripts deferidos da aplicação. Sua falha ou ausência deixa o diálogo fechado por padrão. A interface principal não depende dele: as chamadas em `script.js` são opcionais.

A API `window.F5TECBoot` recebe sinais reais:

1. `checkpoint(1)`: configuração e utilitários carregados.
2. `checkpoint(2)`: preparação de previews, calendário, parcelas e status concluída.
3. `checkpoint(3)`: tentativa de restauração local/link encerrada e preparação do formulário.
4. `ready()`: inicialização síncrona da aplicação concluída.

A apresentação avança os quatro sinais já recebidos a cada 2375 ms e aguarda pelo menos 500 ms após o último antes de sair, garantindo no mínimo 10 segundos de exibição desde a abertura. Em carregamento normal, a sequência completa dura aproximadamente 10 segundos. Os detalhes técnicos das etapas não são listados visualmente: somente a barra e a mensagem de status são atualizadas. O progresso representa **etapas**, não porcentagem de bytes ou diagnóstico do dispositivo. Se a aplicação demora, a apresentação aguarda o sinal correspondente. Restaurar um formulário vazio também é um resultado válido; mensagens de recuperação de dados continuam a cargo da aplicação.

Não há botão de pular a animação. Escape dispensa apenas essa camada, sem cancelar scripts, limpar dados ou liberar abas protegidas. Se outro diálogo da aplicação abrir, a abertura é dispensada sem roubar seu foco. Sem outro diálogo, ao sair o foco segue para o formulário quando estava na abertura.

Com preferência por movimento reduzido não há intervalo decorativo nem efeito de entrada; a saída acontece assim que a aplicação informa conclusão. A preferência também é observada se mudar durante a abertura.

Erro de recurso essencial, erro capturado na inicialização ou ausência de confirmação após 12 segundos mostram mensagem e botão de recarga. O usuário também pode dispensar a tela para consultar a página. Timers, observadores e listeners temporários são removidos ao sair. Depois de `ready()`, o timeout de carregamento é cancelado mesmo se a apresentação ainda estiver em andamento.

O componente não grava preferências/estados em localStorage ou cookies, não acrescenta solicitações a serviços externos e não interfere nos dados do atendimento. Continua aparecendo em cada abertura/recarregamento da página.

## Acessibilidade

- Diálogo HTML nativo, título/descrição associados, botão acessível por teclado e suporte a Escape.
- Progresso HTML com rótulo e mensagens de status; erros com anúncio de alerta.
- Sem sons, flashes, fontes externas ou vídeos. Respeita movimento reduzido e alto contraste.
- Layout centralizado em uma coluna no desktop e no celular. Telas baixas/zoom permitem rolagem vertical dentro do diálogo; não se pretende esconder conteúdo para forçar tudo a caber.
- Não substitui avaliação completa WCAG com leitores de tela e diferentes navegadores.

## Logotipo

`logo-f5tec-abertura.jpg` usa a imagem de logotipo fornecida para a tela de abertura, com a frase “Atualização Tecnológica” removida a pedido. O “F5 Tec”, as dimensões de 768 × 768 e os demais elementos da abertura foram preservados. A URL da imagem possui versão para renovar o cache. O logotipo do cabeçalho principal (`logo-f5tec.png`) permanece inalterado.

## Verificações

- Testes de conclusão, sinais reais, indicador de loading, ausência do botão pular, Escape, movimento reduzido, falha, timeout, prioridade de diálogo, fallback sem bootstrap e axe-core nos estados de carregamento/erro.
- Relógio simulado verifica permanência aos 9999 ms e saída aos 10000 ms; ultrapassar 10 segundos sem sinal de conclusão não exibe sucesso. A duração de boas-vindas e o timeout de falha de carregamento (12 segundos) são controles independentes.
- Regressão verifica o logotipo e a ausência de terminal/listas decorativas.
- Servidor e build incluem o logo recortado e os assets locais; não há novas dependências de produção.
- Inspeção desta versão clean em Chromium headless: exibição normal medida em aproximadamente 10077 ms; telas 1365×900, 390×844 e 320×568. As duas telas móveis não apresentaram rolagem horizontal ou vertical; Escape e movimento reduzido funcionaram e o logotipo carregou corretamente.
- axe-core executado na abertura também em Chromium com contraste habilitado, sem violações reportadas no estado examinado; nenhum erro de JavaScript/console no fluxo normal.
- Os testes jsdom não verificam contraste/layout, e a inspeção pontual em navegador não substitui avaliação integral WCAG, testes com leitores de tela ou dispositivos físicos.

As dependências de inspeção Chromium e de recorte da imagem foram usadas apenas durante o desenvolvimento, sem adicioná-las às dependências do projeto. A CI continua usando Node/jsdom; Safari, Firefox, leitores de tela e dispositivos físicos não foram testados nesta alteração.

Para visualizar: execute `npm start`, abra a aplicação e recarregue para repetir a abertura. Para publicar, use `npm run build` e publique somente `dist/`.

A abertura exibe somente “Bem-vindo”, mantém o subtítulo e usa um indicador circular de atividade. Em falha, os botões de recarregar e consultar a página aparecem para recuperação.
