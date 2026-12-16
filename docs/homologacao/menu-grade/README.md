# Homologação — home da assistência em grade

**Homologação aprovada pelo Angelo com “Ok”; integração e publicação autorizadas, em preparação.**

Base das capturas: 1.27.3; publicação autorizada: 1.27.4. Referência visual: imagem “Referência do menu em grade.png” enviada pelo Angelo.

## Entrega

- Entrada pela senha no menu técnico já existente no rodapé. Após desbloquear, mostra a home, não o conteúdo de uma aba.
- Mesmos 18 itens públicos, com numeração, nomes e ordem preservados. Duas colunas em 320/390 px; três em tela larga.
- Cartões verdes, ícone acima do nome, quebra de linha sem corte, indicação da última aba selecionada.
- Botão fixo “Voltar ao menu” nas abas, acessível sem rolar até o rodapé nem recolher/reabrir a assistência.
- Botão “Bloquear área técnica” no fim da grade. Ao bloquear, grade e retorno desaparecem e o cliente não ganha acesso técnico.
- Reabertura/recarregamento da sessão válida volta à home, com destaque da última aba. Apenas apresentação de navegação: o modo/rascunho e as regras da OS são preservados.
- A aba 4 continua navegável sem aprovação apenas para visualizar; não aprova nem envia o atendimento. Itens desabilitados permanecem na grade com indicação visual.
- O item 19 condicional preexistente de homologação de nuvem mantém sua visibilidade original; não foi ativado na produção nem nesta entrega.

## Ícones gratuitos e locais

Subconjunto **F5TecMenuEmoji**, derivado de Noto Emoji, Google, SIL OFL 1.1. Fonte de origem: https://github.com/googlefonts/noto-emoji/tree/main/2D/fonts (`Noto-COLRv1.ttf`). Apenas os símbolos deste menu, 9,4 KB em WOFF2; sem CDN, biblioteca paga ou imagens pesadas. Licença/copyright preservados em `vendor/menu-emoji.LICENSE` e nos metadados da fonte. Nome da derivação alterado para não reutilizar o nome reservado da família original.

## Evidências e testes

- `grade-320.png`, `grade-390.png`, `grade-1280.png`: capturas da aplicação real, com dados fictícios.
- 116 testes Node de acesso, navegação, dados e validações aprovados.
- Oito cenários de navegador aprovados: quatro novos da grade, dois de menu no rodapé e dois de layout/acessibilidade da área técnica.
- Validados: 18 destinos e retorno de todos eles; senha incorreta/correta; teclado com setas/Enter; botão de retorno no viewport após rolar; duas colunas no celular; nomes inteiros; aba 4 sem aprovação automática; estado indisponível visível; sessão após recarga; preservação do cliente fictício; bloqueio e nova exigência de senha.
- Dois cenários antigos de layout foram ajustados para esperar a home após recarregar, selecionando Financeiro explicitamente antes de conferir seu conteúdo.
- Lint, formatação, build e diff aprovados.

Não houve alteração dos conteúdos das abas, textos do atendimento, fotos, PDFs, regras financeiras ou dados reais. A fonte e seu MIME foram adicionados somente à lista/servidor de arquivos públicos para permitir o mesmo desenho dos ícones em celular e computador.
