# F5 Tec — etapa 1: fechamento das pendências locais

## O que significa esta etapa

Este bloco corresponde à **etapa 1 da lista apresentada a Angelo**, autorizada por “Completa a etapa 1”: itens **10, 13, 14, 15 e 17**. Não é uma nova fase externa nem declaração de aceite humano integral das fases 0–2.

**Homologação somente.** Sem publicação em produção, commit, push, merge, contratação, consulta a dados reais dos apps conectados ou ativação de serviços externos. Itens 28–34 continuam adiados.

## Matriz de entrega

| Item | Entrega deste bloco | Limites explícitos |
| --- | --- | --- |
| **10 — Financeiro por período** | Conferência do caixa mensal, ticket dos saldos quitados, ranking, pendentes globais, quitação e repasse em meses diferentes, exclusão refletida na mesma tela e exportações CSV. Novo resumo CSV reúne indicadores do mês e seções claramente identificadas de saldos gerais. | CSV abre em Excel/Calc, não é arquivo XLSX financeiro. Aprovação continua não sendo pagamento; cartão quita o cliente, mas caixa só reconhece o crédito efetivo. Não é contabilidade fiscal nem integração bancária. |
| **13 — Valores** | Validação local em português para entradas monetárias, quantidade, taxa e troco; mensagens junto ao campo, sem arredondar silenciosamente entradas inválidas. Totais/parcelas/pré-orçamento sem preço aparecem **A definir**. Limites de precisão impedem aprovar total inseguro. | Preço vazio de item continua sendo o marcador legado “A definir”, não preço grátis. Zero é legítimo em custo/preço de referência do catálogo/estoque e taxa, conforme cada campo; não é quitação fictícia. Dados históricos não são reprecificados. |
| **14 — Sugestões repetidas** | Sugestões de serviços deduplicadas por caixa, acentos, espaços e pontuação final; peça e serviço que produzem o mesmo texto não o repetem. Checklist não cria nova sugestão de peça quando já existe linha equivalente. Adição de descrição/categoria já presente orienta editar a linha existente. | Não mescla nem apaga linhas financeiras já registradas, não altera preços, quantidades, seleções ou evidências antigas. Para itens realmente distintos, use descrição que os identifique. |
| **15 — Feriados** | Calendário civil offline com domingos, feriados nacionais fixos e Sexta-feira Santa; cadastro de fechamentos estaduais/municipais, por data única ou anual; regras anuais de Carnaval (segunda/terça) e Corpus Christi quando cadastradas. Configuração em backup/restauração/unificação local. | A assistência deve cadastrar/conferir as datas locais do **local de atendimento**. Não foi presumida a cidade da assistência pela localização do usuário. Carnaval/Corpus não foram rotulados como feriados nacionais. Não altera agendamentos antigos nem calendário bancário de repasses. |
| **17 — Datas em português** | Campos visíveis de data, mês e data/hora usam **DD/MM/AAAA**, **MM/AAAA** e **DD/MM/AAAA HH:MM**, sem depender do idioma do navegador. Dia impossível, mês inválido e AM/PM são recusados. Digitação numérica de data/mês ganha barras. | Valores internos, FormData e backups continuam ISO. Os calendários guiados existentes continuam em português e 24 horas. Controles de arquivo/fotos e seletores do sistema operacional ficam expressamente fora da alteração. |

## Financeiro: o que foi conferido

Cenário sintético com Pix de R$ 100,00 quitado em novembro, cartão de R$ 200,00 quitado em novembro e crédito líquido de R$ 190,00 em dezembro, mais OS aprovada sem quitação:

- Novembro: entrada efetiva R$ 100,00; ticket dos saldos quitados R$ 150,00; ranking de R$ 300,00 em itens registrados, **não receita de caixa**.
- Dezembro: entrada efetiva R$ 190,00; sem nova quitação no mês; a taxa de R$ 10,00 do cartão não é descontada novamente.
- No teste de domínio, despesa manual de R$ 30,00 em dezembro resulta em saldo R$ 160,00.
- A OS pendente permanece nas duas consultas mensais, porque é saldo da base inteira, não movimento do mês. Excluir essa OS sem movimento atualiza a lista com o financeiro aberto.
- CSV do caixa inclui somente eventos efetivos do mês; o resumo identifica seu período e separa pendências/repasses de toda a base. CSV de OS e de itens continuam sendo de **toda a base**, como seus botões informam.
- Preservadas as proteções de escrituração, correções com auditoria e exclusão de OS com movimento financeiro. O novo somatório do ticket recusa perda de precisão antes de fazer a média.

**Exportações disponíveis:** caixa do período, resumo do mês com saldos gerais, todas as OS e todos os itens. Exportação CSV não substitui backup completo restaurável. Proteção contra fórmulas em células permanece ativa.

## Validação monetária

A camada de apresentação usa `modules/validacao-valores.mjs`, sem substituir os validadores de domínio:

- Quantidade inteira positiva; preço/desconto com até duas casas; não aceita expoente, hexadecimal, Infinity, negativo ou separador de milhares ambíguo em entradas novas.
- Taxa de cartão entre 0 e 100%, com até duas casas; troco com até duas casas, positivo e suficiente para o total.
- Catálogo, financeiro, contratos e estoque continuam usando seus validadores específicos de preço/centavos, referências e limites. A camada comum acrescenta erro junto ao campo e impede a ação correspondente quando há entrada sintaticamente inválida.
- Na OS, valores inválidos não substituem o valor anterior da linha; descontos superiores ao total da linha continuam recusados.
- Total, subtotal afetado, estimativa, parcela e resumo de escolha deixam de apresentar zero/valor parcial como se fosse um orçamento completo quando faltam preços. A aprovação mantém as validações de negócio.
- A soma de categorias e a aprovação verificam precisão segura; um legado grande demais não reaparece como zero aprovado.

Não foi modificada a interpretação monetária de documentos antigos nem removida a compatibilidade de preços legados com mais casas decimais na leitura.

## Como configurar o expediente

1. Abra a área da assistência com a senha local existente.
2. Em **Gestão local → Calendário**, abra **Feriados e fechamentos locais (offline)**.
3. Informe nome e regra. Para **Data informada**, preencha a data e escolha se repete anualmente. Para Carnaval/Corpus, a própria regra é anual e calcula a data de cada ano.
4. Salve. Para deixar de bloquear, remova o fechamento com confirmação.
5. Faça backup completo. A configuração pertence a este navegador/origem e só chega a outro perfil por restauração; não há sincronização.

A mesma regra é consultada no seletor guiado e na confirmação de novos agendamentos; a agenda adicional da assistência também recusa novos horários bloqueados e fora de 09:00–17:00. Prazos internos de conclusão e datas financeiras não são tratados como agendamento de atendimento.

Se a base de gestão estiver ilegível, o agendamento avisa e bloqueia em vez de ignorar os fechamentos. Bases anteriores sem a coleção `feriados` recebem uma lista vazia em memória; `feriados: null`, datas impossíveis e campos desconhecidos são rejeitados. Formato do backup permanece 4, com leitura dos anteriores preservada.

## Datas: apresentação separada dos dados

`modules/datas-ptbr.mjs` cria controles textuais acessíveis para os campos de data/mês/data-hora, inclusive os criados dinamicamente na gestão e no histórico. Mantém os controles de dados originais e seus valores ISO fora da navegação visual. Os rótulos passam a apontar para os campos visíveis.

A interpretação civil não usa conversão UTC para decidir qual dia foi digitado. Ações com data inválida não gravam. A adaptação ignora os campos de arquivo e os campos de data já ocultos dos calendários guiados existentes.

Os testes financeiros novos executam com `locale: en-US` para não confundir o idioma do sistema de testes com a apresentação oferecida pela aplicação.

## Testes executados

### Novos testes direcionados

`tests/etapa1-pendencias.test.cjs`: **13 casos**, incluindo datas móveis em 2026/2027, datas anuais/únicas, legado sem fechamentos, validação da nova coleção, ida e volta BR/ISO, datas impossíveis/AM-PM, limites monetários, deduplicação, totais indefinidos, precisão e caixa em meses distintos.

Com consolidação financeira, preservação financeira e integridade de gestão: **33/33 em UTC**, 9,9 s, e **33/33 em America/Sao_Paulo**, 9,7 s.

### Navegador

Novos casos em `tests/browser/etapa1-pendencias.spec.cjs`:

1. Caixa/ticket/ranking de novembro e dezembro; quatro CSVs baixados e conferidos; exclusão ao vivo.
2. Valor inválido junto ao campo sem gravação nem confirmação; dia impossível recusado e data BR convertida para ISO, em navegador inglês.
3. Cadastro de fechamento anual e regra móvel; recusa de agenda em data bloqueada; backup exportado e restaurado em contexto isolado, preservando a configuração inteira.

Com jornadas contínuas de smartphone/PC aprovados/cancelados e suítes de gestão, contratos, estoque e decisões: **22/22 aprovados**, 133,9 s, sem falhas esperadas, inesperadas, instáveis ou ignoradas.

As quatro jornadas contínuas preservam as provas de quitação/repasse separados, evidência de saída local, termos por perfil, PDFs A4/58 mm e restauração isolada.

**Regressão financeira/operacional adicional: 19/19 aprovados**, 620,5 s, sem falhas esperadas, inesperadas, instáveis ou ignoradas. Inclui os três casos novos repetidos na versão final e as suítes de financeiro, preservação/correção auditável, segurança operacional nativa, backup completo e operação, nas fixtures principal e compatibilidade antiga. Parte dessas suítes legadas usa instrumentação; não deve ser apresentada como 19 novas jornadas nativas contínuas. Há **38 cenários distintos de navegador** entre as duas rodadas (22 + 19, com três repetidos).

**Regressão geral `npm run check`: 711/711 aprovados**, 445,7 s, sem falhas, testes ignorados ou pendentes. Consistência do projeto, lint, formatação e sintaxe aprovados. `npm run lint`, `npm run format:check`, `npm run build` e `git diff --check` repetidos ao final: aprovados. Build local não é publicação.

As automações antigas que preenchiam controles nativos de data foram adaptadas para os campos visíveis pt-BR; não foi usado preenchimento forçado de campo oculto para contornar a mudança.

### Logs

- `.cache/homologacao-local/etapa1-direcionado.txt`
- `.cache/homologacao-local/etapa1-foco-final.txt`
- `.cache/homologacao-local/etapa1-utc.txt`
- `.cache/homologacao-local/etapa1-sp.txt`
- `.cache/homologacao-local/etapa1-browser-final.json`
- `.cache/homologacao-local/etapa1-financeiro-browser.json`
- `.cache/homologacao-local/etapa1-check-final.txt`

## Homologação e limites preservados

[Prévia temporária — porta 5191](https://5191-i4vio8lysup5hyqw8e3e5.e2b.app/), agora chamada **Homologação F5 Tec — pendências locais concluídas**. Servidor reiniciado apenas para carregar a lista de novos módulos permitidos; os três módulos novos respondem HTTP 200 e `noindex, nofollow`. Recarregue a página antes de conferir. Use apenas dados fictícios.

**Nenhuma alteração em fotos:** campos, rótulos, ordem, obrigatoriedade, upload, hospedagem, links, limpeza e rotinas de incorporação em documentos/mensagens permanecem intactos. Não houve novo QA de fotos nem teste em dispositivo físico, banco, maquininha, WhatsApp ou impressora. As fixtures novas de financeiro/feriados não precisam de fotografias.

Este bloco encerra tecnicamente os cinco pontos da etapa 1 **dentro do escopo local e das exclusões acima**. O cadastro das datas locais reais pertence à assistência; os testes usam nomes/datas fictícios e não certificam legislação municipal.

**Ainda resta a etapa 2 da lista:** conferência visual/humana do checklist PC e modelos de mensagens, consolidação da matriz final e aceite de Angelo. Publicação em produção continua condicionada a autorização explícita. Nenhum resultado aqui equivale a esse aceite.
