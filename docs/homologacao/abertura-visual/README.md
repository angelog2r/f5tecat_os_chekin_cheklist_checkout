# Homologação — ajustes visuais da abertura

**Status: homologação aprovada pelo Angelo (resposta “Ok”); integração e publicação autorizadas, em preparação.**

Base de trabalho: versão 1.27.2, já publicada anteriormente. As capturas registram essa base de homologação; a publicação autorizada usa a versão 1.27.3, sem alterar os fluxos do sistema.

## Alterações restritas

- PNG `logo-f5tec-transparente.png` derivado do arquivo original, sem geração/redesenho. O original `logo-f5tec.png` foi preservado.
- Mesma tela de 1524 × 704 pixels, sem corte, reenquadramento ou mudança das regras de tamanho/posição. Transparência real no fundo; sem `mix-blend-mode`.
- Máscara de silhueta opaca no rosto: mantém os pixels escuros de barba, óculos e contornos. Bordas suavizadas; fundo preto removido fora do desenho.
- Título mantém o foco de leitura e a geometria; apenas seu contorno de foco foi suprimido. Os indicadores dos controles interativos não foram alterados.
- Textos completos, ordem, cores, fontes, espaçamentos e temporização da abertura preservados. Nenhuma regra de atendimento, dado, PDF, foto de OS ou outra tela modificada.

## Conferência

- `abertura-390.png`: captura da aplicação em celular, 390 × 844.
- `abertura-1280.png`: captura da aplicação em computador, 1280 × 900.
- Capturas inspecionadas: fundo contínuo atrás da imagem, barba/óculos preservados e título sem quadro.
- Comparação automatizada com HTML/CSS do HEAD anterior em 390 e 1280 pixels: caixas de todos os elementos da apresentação, fontes, cores e margens idênticas.
- 18 testes Node de abertura/servidor aprovados.
- 3 testes de navegador aprovados: transparência nos pontos de fundo, igualdade dos pixels opacos do rosto com a origem, dimensões originais, texto completo, foco de leitura sem quadro, encerramento normal e acessibilidade/layout em celular e computador.
- Lint, formatação, build e diff sem erros.

O servidor local de homologação usa os arquivos públicos reais, sem criar um segundo aplicativo ou modificar o comportamento da produção.
