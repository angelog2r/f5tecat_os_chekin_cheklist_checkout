# Entrega única consolidada — execução autorizada

O responsável pediu para fazer **todos os blocos de uma só vez**, sem pedidos de “segue” nem tratar cada complemento como nova contratação/autorização. A autorização para todo o checklist permanece válida. A execução técnica continua ordenada pelas dependências e por testes; não é autorização para declarar pronto o que falta, mudar as regras acordadas, sobrescrever dados ou contratar recursos pagos.

A conclusão é a jornada integrada do checklist mestre, não apenas uma versão com mais telas. Não há data final de calendário confirmada nem trabalhador autônomo garantido entre execuções da conversa.

## Estado real

| Frente | Estado |
| --- | --- |
| Entrada, identificação por foto e operação | Implementados localmente; homologação parcial pública 1.20.0 |
| Painel operacional | Implementado e testado; “sem receber” ainda precisa integração financeira final |
| Catálogo | Implementado/testado localmente em 1.21.0; sem estoque, foto por URL |
| Quantidade, preço e desconto por linha | Integrados no código 1.22.0; com regressões locais aprovadas; aceite integrado pendente |
| Totais/mensagens/PDF/planilhas | Desconto/CSV integrados; assinatura desenhada opcional e termos versionados nos PDFs em 1.23.0; aceite integrado pendente |
| Quitação, cartão/repasse e caixa local | Base 1.22.0 acrescida de correções auditáveis de erros de registro e conciliação explícita do cartão legado em 1.23.0; filtro “sem receber” integrado e exclusão individual protegida; ainda sem aceite integrado |
| Backup | Backup completo 1.23.0 agrega dados salvos e bytes das fotos de OS/evidências, assinatura/termos, catálogo, manuais e contador; restauração isolada/recuperação exercitadas no Chromium. Não inclui rascunhos nem bytes remotos do catálogo |
| Evidências congeladas/triagem | Snapshots imutáveis de primeira confirmação local completa em 1.23.0; não fabrica datas passadas nem recebimento remoto. Mapeamento explícito das 13 perguntas ainda pendente de fechamento |
| Nuvem/login/RLS/sincronização/perfis/portal | Ainda não implementados; pré-verificação de infraestrutura repetida, sem migração remota |
| Homologação integrada final | Pendente |
| Publicação do conjunto | Não realizada |

[Validação local 1.23.0](auditorias/1.23.0-consolidacao/RESULTADOS.md): **574 Node/JSDOM**, **139 Chromium completos + 18 retestes finais** aprovados; build, lint, formatação e auditoria de dependências aprovados. Esses resultados não implementam nem comprovam nuvem/sincronização ou publicação.

## Regras aplicadas nos cálculos novos

- Desconto monetário em reais **uma única vez no total da linha**, não percentual nem multiplicado pela quantidade. Não pode ser negativo, exceder o bruto ou ter mais de duas casas. Campos dizem explicitamente essa semântica.
- Itens antigos sem desconto mantêm o cálculo anterior; taxas e acréscimos do cartão continuam usando as regras existentes. O controle de desconto das taxas automáticas não é oferecido.
- Editar item invalida aprovação anterior pelo fluxo existente. Apenas copiar um catálogo não aprova nem paga. Itens não selecionados ficam fora dos totais finais.
- Orçamento aprovado não é quitação. Quitação nova é integral do saldo conhecido, inclusive eventual saldo restante após recebimentos legados, sem criar um fluxo novo de entradas/parciais.
- Cartão aprovado quita o cliente pelo saldo total; parcelas (1–18) são informação da operadora, não cobranças mensais da assistência. O repasse entra líquido no caixa somente após confirmação explícita do crédito real.
- Previsão usa o próximo dia de segunda a sexta; feriados regionais/bancários não são inferidos. Essa limitação aparece na tela.
- Recebimentos e estornos legados são preservados. Cartão legado não comprova repasse: não entra automaticamente no caixa. Não há cobrança automática nem nova trava de entrega por pagamento.
- Manuais representam entradas/despesas **efetivas**. Receita manual no cartão significa líquido já creditado; a tela avisa para não duplicar uma quitação/repasse de OS.
- Ticket é a média dos saldos nas novas quitações do período, não o valor médio de todos os orçamentos. Ranking usa itens atualmente registrados nas OS quitadas no período, não reconstrói documentos antigos nem representa caixa. As bases são informadas na tela.
- CSV não é backup; protege células contra execução de fórmula e não inclui senha/padrão do aparelho. Exportações de OS e itens abrangem a base completa, não só os cards montados.

## Limites financeiros e pendências de aceite

Em 1.23.0: exclusão individual de OS com qualquer histórico financeiro é impedida; eventos não somem silenciosamente do caixa. Limpeza global continua uma operação destrutiva explícita: a confirmação diz que remove quitações/repasses das OS e mantém manuais/catálogo. Backup completo e cópias anteriores à restauração preservam os eventos; a restauração também confere revisão da base inteira e mantém máximos do contador.

A correção nova serve **somente para erro de escrituração**: retira o registro errado dos relatórios, preservando original/motivo/data em auditoria e backup, e permite registrar corretamente. Não significa devolução real de dinheiro, disputa de cartão ou estorno bancário. Reembolso/chargeback real não tem jornada dedicada nova; deve ser reconciliado pelos movimentos efetivos, sem usar a correção de erro para inventar saída de caixa. Conciliação legada exige seleção do recebimento antigo e confirmação de crédito líquido real; o original continua intacto e não é criada segunda quitação.

Não chamar Financeiro de completo antes do aceite integrado, revisão de concorrência entre os domínios e políticas de acesso da nuvem. Os indicadores continuam usando suas bases declaradas (ticket de saldos quitados e ranking dos itens atuais). Não há feriados bancários inferidos nem comprovação de extrato real por testes fictícios.

## Evidências e backup 1.23.0

A entrada é congelada somente com recebimento físico explicitamente confirmado, checklist completo e fotos salvas. Saída exige também laudo de saída confirmado no app. Se um legado for confirmado agora, a data é a dessa gravação, não uma data antiga reconstruída. Edições posteriores preservam os snapshots, que podem ser baixados e entram nos PDFs/backup. Fotos/checklists congelados alimentam as seções correspondentes do PDF. Termos são texto disponível no momento do registro, com versão e data próprias; não são prova de que uma pessoa identificada os leu/assinou.

O backup é dos dados **salvos**. Rascunhos e anexos ainda não salvos não entram; fotos do catálogo continuam como URL, não arquivo remoto preservado. A contagem considera ocorrências de fotos nas OS e snapshots, que podem repetir os mesmos bytes. O exportador/restaurador do navegador confere a decodificação das imagens, além do cabeçalho e da integridade do conjunto. Restauração exige Web Locks e espaço para journal: em caso de interrupção, o boot real recupera o conjunto anterior antes de abrir a aplicação. O botão de recarregar é a única ação liberada na aba que acabou de restaurar.

## Infraestrutura de nuvem verificada

Pelo conector habilitado, a listagem mostrou um projeto **F5 Tec** ativo/saudável na região `sa-east-1`. Consulta somente de metadados (`information_schema.tables`, schema `public`) não retornou tabelas públicas. Não foram lidos dados de clientes, criadas chaves, alteradas configurações de autenticação ou aplicadas migrações. Isso comprova disponibilidade para preparar a integração, **não login/sincronização/RLS funcionais**.

A futura integração precisa de modelo multiempresa, RLS e testes de isolamento por papel antes de colocar dados reais. Não basta esconder Financeiro em botões; payloads/documentos/comentários e API pública devem ter projeções próprias que não vazem valores ou notas internas.

## Publicações preservadas

- Produção: raiz 1.18.4 preservada.
- Homologação pública parcial: `/homologacao/1.20.0/`, sem catálogo/Financeiro novos.
- Código atual: 1.23.0 em consolidação interna. Não foi publicado ou mesclado em `main` nesta execução. A entrega integral permanece aberta.
- O publicador antigo recusa versões diferentes de 1.20.0. Preparar caminho novo e preservação das homologações anteriores antes de liberar outra versão; não substituir silenciosamente o teste em uso.
