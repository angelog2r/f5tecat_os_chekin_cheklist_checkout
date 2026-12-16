# Homologação — menu da assistência em página própria

**Correção autorizada pelo Angelo em 16/12/2026: alterações, merge e publicação autorizados sem novo OK, desde que os testes passem.**

Base das capturas: 1.27.4; publicação autorizada: 1.27.5. Referência visual: imagem “Referência do menu em grade.png” enviada pelo Angelo (grade de 2 colunas, 18 itens em 9 linhas, “Bloquear área técnica” no fim).

## O que mudou em relação a 1.27.4

- O menu em grade é a **página própria** da área técnica: desbloquear com a senha cai direto nele, sozinho na tela — sem conteúdo de aba acima ou abaixo e sem rolar para achá-lo.
- A grade **sai do fim da página das abas**: dentro de uma aba, o menu inteiro não repete embaixo do conteúdo.
- Acesso fixo **“Menu”** no topo de cada aba, alcançável com um toque de qualquer ponto, sem rolar até o fim. Tocar volta para a página do menu, com o item da aba atual destacado na grade.

## Preservado

- Área técnica oculta do cliente, recolhida no rodapé e abrindo só com a senha local; sem senha não há grade, nem acesso rápido.
- Nomes, numeração e ordem dos 18 itens, conteúdo das abas, regras, dados e bloqueio como já homologados; aba 4 segue navegável para visualizar sem aprovação.
- “Bloquear área técnica” continua no fim da grade, funcionando como antes; bloquear fecha a página do menu e volta ao cliente.
- Duas colunas em 320/390 px e três em tela larga.

## Evidências e testes

- `menu-pagina-390.png`, `menu-pagina-1280.png`: página do menu sozinha após a senha.
- `aba-sem-menu-390.png`, `aba-sem-menu-1280.png`: aba aberta ao fim da rolagem, sem a grade embaixo do conteúdo e com o acesso fixo “Menu” no topo.
- Fluxo conferido em largura de celular: desbloquear cai só na página do menu, abrir uma aba qualquer, voltar pelo acesso rápido sem rolar até o fim, nenhuma aba tem a grade embaixo do conteúdo e “Bloquear área técnica” funciona.
- Regressão integral: 778 testes Node e os 200 cenários de navegador aprovados; lint, formatação, build e ensaio de publicação/retorno aprovados no CI.

Não houve alteração de textos do atendimento, conteúdos das abas, fotos, PDFs, regras financeiras ou dados reais.
