# Qualidade e estilos — etapa 4 / 1.15.0

## Escopo e comandos

Node 22.22.3 é ferramenta local/CI, não runtime publicado.

- `npm run lint`: ESLint 10, regras recomendadas + imports mortos, zero avisos.
- `npm run lint:fix`: correções automáticas disponíveis; sempre revisar o diff e rodar check.
- `npm run format`: Prettier nos módulos `.mjs` da raiz/aplicação, arquivos `.cjs` de ferramentas/testes, CSS e JSON da raiz; `format:check` apenas verifica.
- `npm run check`: consistência release/Node, lint, formato, sintaxe e testes Node. Os workflows existentes já executam este comando; Chromium é etapa seguinte, obrigatória, inclusive no deploy.

A configuração separa browser e Node. `require` é permitido na aplicação somente no fallback SHA-256 de `utils.mjs`, protegido por `typeof require`. LZString/QRCode são bibliotecas locais já declaradas no HTML. Os testes instrumentados usam nomes derivados dos exports/estado reais pelo AST, com substituição permitida apenas nesse harness. Produção não recebe esses globals nem instrumentação.

`vendor/`, dependências, `dist/` e caches não são formatados/lintados. Lockfile permanece gerado pelo npm, sem reformatação. HTML e Markdown ficam fora da formatação automática para preservar marcadores literais do gerador, termos e histórico. `boot.js` é lintado e coberto pela sintaxe/testes, mas não entra no comando inicial de formatação. Expandir este escopo deliberadamente e com diff separado; não adicionar ignores/desligar regras para esconder diagnósticos.

Os imports mortos e o import ausente de `coletarPrioridadesChecklist` foram corrigidos antes do commit mecânico. A única supressão de regra recomendada é localizada: não encadear causa bruta em erro público de histórico, pois pode expor dados pessoais. Não há desligamento global para variáveis/imports indefinidos. A formatação tem commit próprio; comparação de AST dos 128 arquivos JS, normalizando posições, aspas/chaves literais e representações equivalentes de propriedades, não encontrou mudança semântica nesse commit.

## Folhas de estilo e cascata

1. Página principal/laboratório: `style.css`, `boot.css`, `dark-tech.css`, depois `componentes.css`.
2. Política principal/laboratório: `style.css`, `privacidade.css` (posição da antiga folha embutida), depois `dark-tech.css`.
3. `scripts/public-files.cjs` é a única allowlist. O laboratório usa as mesmas folhas via URLs relativas reescritas pelo gerador. Não manter uma segunda cópia em `dark-tech/`.

`componentes.css` dá nome por responsabilidade às antigas declarações inline: seções, laudo, resumo de aparelho, históricos, staging QR, erro de inicialização, entre outras. Mantém os valores originais, com prefixo `body` para vencer seletores simples do tema sem `!important` adicional. Não usar estas classes como seletor de negócio, nem renomear IDs/names do formulário. Não adicionar `display` a classes que concorram com `.hidden`.

A âncora WhatsApp e o input de importação usam `.hidden`; o staging QR mantém a classe `.pdf-qr-staging`, com posição fora da tela e `visibility:hidden`. Não trocar por regras que os exponham. A leitura `p.style.display` do guia é intencional e foi preservada junto das verificações de classe/computed style. Templates do laudo mantêm as condições de sucesso/defeito/pendente e os mesmos textos/agrupamentos.

A regra local `estilos/sem-estilo-inline` em `scripts/regras-estilos.cjs` rejeita atribuição a `.style`, métodos de mutação, `setAttribute("style", ...)` e style em strings/templates na aplicação. Leitura não é bloqueada. Não é um sanitizador de segurança nem uma análise completa de fluxo de dados; a revisão e os testes do HTML/dos estados continuam necessários. QRCode vendor continua podendo criar os próprios estilos; código de terceiros não foi reescrito.

## Verificação e limites

- Regressões Node garantem páginas geradas sem style embutido, folhas corretas, comportamento da regra e mensagem de encerramento com prioridade.
- Chromium confere CSS servido sem erro nos dois ambientes, layout 390/1280px, cores de defeito/pendente/OK, medidas, elementos ocultos e ausência de style inline no laudo renderizado; políticas mantêm tipografia e tema.
- Na extração foi feita comparação antes/depois de **228 conjuntos de propriedades computadas** nas páginas principal/laboratório/políticas, em 390/1280px, sem diferenças nos casos medidos. Isso complementa, não substitui, regressões de fluxo e estados dinâmicos.
- Build não publica ferramentas/configurações de lint/testes; continua estático, sem bundle ou framework novo. Os recursos alterados receberam revisão de cache coerente para o grafo ES inteiro e harness, evitando instâncias duplicadas por queries divergentes.
- CSP, formatos de armazenamento, senha/bloqueio visual, WhatsApp e destinos de fotos não foram relaxados. Mocks de upload não comprovam disponibilidade, retenção ou CORS reais. Chromium/jsdom não comprovam todos os dispositivos físicos, Firefox/Safari ou acessibilidade integral.

Reverter sempre a entrega coerente (HTML, módulos, folhas, versão e allowlist), não remover só uma folha já referenciada pelo HTML. Permissões/configuração externa do Pages seguem como continuidade separada.

## Diagnóstico Chromium no GitHub Actions

O Playwright mantém `list` localmente e usa `list` + reporter nativo `github` quando `GITHUB_ACTIONS=true`. Falhas de teste passam a incluir cenário, caminho e assertion nas anotações da execução, consultáveis pela API de Checks; não dependem apenas do download ZIP dos logs. O reporter não muda os cenários, workers, timeouts, tentativas ou código de saída e não concede permissões adicionais ao workflow. Os testes de configuração protegem esse contrato. Uma repetição verde sem evidência da causa não deve ser descrita como correção de falha intermitente.

## Orçamento de arquivos

O teste `tests/orcamento-desempenho.test.cjs` limita o tamanho do HTML principal e das três imagens publicadas do mascote, para detectar regressões de peso no CI. É um limite de bytes, não uma medição de LCP, fluidez ou Lighthouse. Mudanças visuais legítimas que precisem superar o orçamento devem ser justificadas e medidas em navegador, especialmente em celular, antes de revisar o limite.

O smoke de navegador também atrasa em 600 ms a entrega de três recursos locais, verifica a inicialização e a recuperação de rascunho sintético após recarregar. Esse ensaio cobre ordem e latência controlada, não simula taxa de transferência, CPU lenta ou rede móvel real; não mede LCP nem define meta de velocidade. Chromium roda na suíte principal, e Firefox/WebKit no CI de compatibilidade.

### Amostra sintética de carregamento

Em 21/12/2026, comparou-se a base anterior à alteração com o candidato no servidor de testes local, servindo o HTML sem instrumentação. Foram três carregamentos frios de cada, no Chromium, janela de 390 × 844 CSS px, escala 1, movimento reduzido, CPU simulada 4 vezes mais lenta e rede simulada com 100 ms de latência, 1,5 Mbit/s de download e 0,75 Mbit/s de upload. Conexões externas foram bloqueadas. Os valores variam com a máquina e não representam acesso real ao Pages ou a um celular físico:

| Medida, em segundos | Base anterior | Candidato |
| --- | --- | --- |
| Primeira pintura com conteúdo | 1,19; 1,22; 1,16 | 1,21; 1,18; 1,20 |
| Último LCP observado até o formulário ficar visível | 1,46; 1,45; 1,50 | 1,46; 1,44; 1,45 |
| Evento de carregamento completo | 7,80; 7,75; 7,84 | 7,79; 7,82; 7,80 |
| Formulário visível, observado pelo teste | 20,77; 20,73; 20,94 | 20,76; 20,86; 20,83 |

O LCP observado nessas amostras foi uma imagem da apresentação inicial; **não caracteriza o LCP final da jornada nem mede a prontidão do formulário**. A espera até o formulário inclui o comportamento existente da apresentação e não foi alterada. Não há melhora demonstrada de tempo nessa amostra. Cada PNG do mascote passou de 1.073.945 para 453.349 bytes (redução de aproximadamente 58% por arquivo); o limite de bytes ajuda a manter a redução, mas não prova melhora de tempo ou qualidade visual em todos os aparelhos.
