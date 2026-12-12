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
| Totais/mensagens/PDF/planilhas | Desconto integrado e CSV de OS/itens/caixa; assinatura e complementos documentais pendentes |
| Quitação, cartão/repasse e caixa local | Implementação inicial 1.22.0 testada localmente (552 Node/JSDOM, 131 Chromium na consolidação); não declarar Financeiro completo ainda |
| Backup | OS preserva quitação/repasse; catálogo e manuais têm arquivos próprios. Backup completo unificado com arquivos/fotos reais ainda pendente |
| Evidências congeladas/triagem | Complementos pendentes conforme checklist |
| Nuvem/login/RLS/sincronização/perfis/portal | Ainda não implementados; pré-verificação de infraestrutura efetuada, sem migração remota |
| Homologação integrada final | Pendente |
| Publicação do conjunto | Não realizada |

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

## Pendências antes de chamar o Financeiro de completo

Além dos gates e do aceite integrado: revisar ciclo de correção/estorno das quitações novas, preservação dos lançamentos em exclusão/recuperação de OS, backup unificado, integração do filtro “sem receber”, conciliação/migração dos cartões legados e cobertura concorrente completa. Não migrar recebimentos antigos nem inventar crédito bancário para preencher lacunas.

## Infraestrutura de nuvem verificada

Pelo conector habilitado, a listagem mostrou um projeto **F5 Tec** ativo/saudável na região `sa-east-1`. Consulta somente de metadados (`information_schema.tables`, schema `public`) não retornou tabelas públicas. Não foram lidos dados de clientes, criadas chaves, alteradas configurações de autenticação ou aplicadas migrações. Isso comprova disponibilidade para preparar a integração, **não login/sincronização/RLS funcionais**.

A futura integração precisa de modelo multiempresa, RLS e testes de isolamento por papel antes de colocar dados reais. Não basta esconder Financeiro em botões; payloads/documentos/comentários e API pública devem ter projeções próprias que não vazem valores ou notas internas.

## Publicações preservadas

- Produção: raiz 1.18.4 preservada.
- Homologação pública parcial: `/homologacao/1.20.0/`, sem catálogo/Financeiro novos.
- Código atual: 1.22.0 em consolidação, com os cenários implementados validados localmente. Não foi publicado ou mesclado em `main` nesta execução.
- O publicador antigo recusa versões diferentes de 1.20.0. Preparar caminho novo e preservação das homologações anteriores antes de liberar outra versão; não substituir silenciosamente o teste em uso.
