# Consolidação em execução — código 1.22.0

Este registro **não declara todos os blocos concluídos**. O responsável pediu entrega única, sem autorizações rotineiras; escopo/status em [CONSOLIDACAO-UNICA.md](../../CONSOLIDACAO-UNICA.md). Não houve merge nem publicação desta versão. Produção 1.18.4 e homologação parcial 1.20.0 continuam preservadas.

## Código integrado nesta execução

### Itens, orçamento, mensagens e PDFs

- Campo de desconto monetário no **total da linha** e edição posterior. Limites: zero a bruto, duas casas decimais, sem negativo, infinito ou texto numérico não validado. Reduzir preço/quantidade abaixo do desconto existente é recusado antes de mudar o item.
- Itens manuais e de checklist preservam o desconto no registro/rascunho/backup e nos ajustes de checklist. Edição invalida aprovação pelo fluxo existente; itens desmarcados não entram no orçamento final. Taxas automáticas não oferecem o campo de desconto.
- Cálculo líquido compartilhado em totais de categoria, estimativa, mensagens, PDF A4/térmico e fallback de valor do painel. Mensagem/PDF informam o desconto da linha. Preços antigos sem desconto mantêm o cálculo anterior, sem arredondamento retroativo por unidade.
- PDF respeita total salvo zero em vez de substituí-lo por soma de itens.

### Financeiro local inicial

Aba 5 tem seção própria, sem criar acesso real por papel. Todo o armazenamento local continua sem criptografia/autenticação; apenas dados fictícios nesta etapa.

- Saldo do cliente usa total salvo conhecido, recebimentos/estornos legados e quitação nova; sem dívida negativa. Total ausente não vira orçamento zero.
- Quitação integral do saldo em Pix/dinheiro/cartão 1–18x. Aprovação não paga. Cartão aprovado quita o cliente; não vira 18 recebimentos da assistência. Não cria cobrança automática ou nova trava de entrega.
- Cartão: taxa da operadora informada separadamente do acréscimo do orçamento; previsão do próximo dia seg–sex, sem feriados regionais. Só o repasse efetivo confirmado aumenta o caixa, pelo líquido real; taxa não é subtraída de novo.
- Recebimentos legados são mantidos. Cartão legado não é prova de repasse; a tela informa que não houve conciliação automática.
- Confirmação explícita, trava/revisão do histórico e recusa a quitação duplicada. Repasse repetido igual não duplica lançamento; diferente não sobrescreve. Callback da UI foi ajustado para não abrir confirmação novamente quando o repasse idêntico já consta.
- OS preserva `financeiro` ao salvar pelo formulário. Backup/importação validam a estrutura de quitação/repasse antes da restauração.
- Manuais efetivos de receita/despesa com data, forma, categoria, observação e vínculo textual opcional. Arquivo próprio de exportação/restauração; original solicitado para download antes da substituição, com revisão/validação de formato, tamanho e IDs.
- Período mensal: entradas efetivas, despesas/estornos e saldo; por forma de entrada; média dos saldos nas novas quitações; ranking dos itens atuais de OS quitadas. Essas bases aparecem na tela e não são chamadas de receita contábil/faturamento fiscal. Pendências e repasses usam toda a base, não só o mês de caixa.

**Financeiro completo ainda não aprovado:** faltam os controles descritos no plano de consolidação (ciclo de correção/estorno novo, preservação frente a exclusão/recuperação de OS, backup unificado, filtro financeiro integrado e homologação final). Não publicar este protótipo como financeiro de produção só porque os cenários listados passaram.

### Planilhas

CSV com BOM UTF-8, separador `;` e aspas escapadas: base inteira de OS, itens e caixa do período. Itens incluem desconto e total líquido; OS inclui quitação e repasse. Células iniciadas por fórmulas recebem prefixo textual. Senha/padrão não são campos exportados. CSV não substitui backup e não inclui arquivos binários de fotos.

### Nuvem

Conector habilitado mostrou projeto F5 Tec ativo/saudável, região sa-east-1, e consulta somente de metadados não retornou tabelas no schema público. Nenhum dado de cliente, configuração de auth, chave ou migração foi alterado. **Não há login, RLS, sincronização ou portal funcionando por esta entrega.**

## Validação

| Controle | Resultado |
| --- | --- |
| 11 novos Node/JSDOM de desconto/financeiro/CSV/backup/PDF | Aprovados |
| Node/JSDOM completo, consistência, lint, formato e sintaxe | 552/552 aprovados, nenhum ignorado/falhou/cancelado |
| Build e auditoria | Aprovados; 0 vulnerabilidades reportadas |
| Chromium completo (inclui 4 jornadas novas) | 131/131 aprovados, 4 workers, 10,4 minutos; sem retries/ignorados |

- Mock de PDF nos dois formatos conferiu texto de desconto/total sem alterar a OS; é teste de conteúdo, não impressão física. A regressão Chromium também exercita os PDFs reais legados.
- Domínio: cartão 18x com dívida do cliente zerada antes do repasse, caixa somente no crédito líquido, idempotência, Pix/dinheiro, estorno legado, limites, datas e mudança de período.
- Backup: descontos/quitação preservados, financeiro forjado recusado e garantia preservada. Isso não comprova restauração integral de fotos binárias.
- CSV: fórmula/aspas e ausência de senha em teste sintético.
- Jornadas Chromium novas: quitação/repasse, download CSV e JSON real, recarga, manual/restauração e axe/viewports nos dois ambientes; os quatro cenários passaram e estão incluídos nos 131 aprovados.

A primeira rodada dirigida teve 2 cenários aprovados e 2 interrompidos pelo teste tentar clicar em exportar com uma confirmação de repasse repetido aberta. O callback foi corrigido para reconhecer o repasse já registrado antes de confirmar de novo. A rodada completa posterior, não a tentativa inicial, é a referência do resultado final.

Grafo: entry22 / ES14 / guia15 / componentes6. Fontes e logs finais são identificados pelo manifesto deste registro. A rodada Node completa começou antes do último ajuste pontual no callback de repasse; após esse ajuste, os 11 testes dirigidos de domínio/interface/PDF, lint, formato e build foram repetidos e o Chromium completo foi executado sobre o callback corrigido. Um teste anterior/histórico não é prova da versão atual sem as modificações correspondentes.

## Pendências gerais

Assinatura, congelamento integral das evidências/termos, conferência final da triagem, backup unificado real com fotos, complementos financeiros, login/permissões/RLS/sync/portal e homologação integrada continuam no checklist. Não foi solicitado novo “segue” para essas frentes e nenhuma delas foi marcada como concluída por antecipação.
