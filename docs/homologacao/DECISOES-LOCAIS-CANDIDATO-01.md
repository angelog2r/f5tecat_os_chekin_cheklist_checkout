# F5 Tec — homologação local, candidato parcial 01

> **Estado consolidado posterior:** veja a [revisão técnica final da etapa 2 e matriz dos itens 1–27](ETAPA-2-REVISAO-FINAL-LOCAL.md). Este arquivo preserva o resultado histórico da sua rodada; pendências já resolvidas não descrevem o candidato atual. Aceite humano e autorização de produção continuam separados.

> Registro histórico do candidato 01. O avanço posterior da fase 2 está em [Fase 2 local — bloco 01](FASE-2-LOCAL-BLOCO-01.md); as situações 19–24 e 27 abaixo descrevem o momento anterior, não o estado atual.

## Situação e limite da entrega

**Este candidato NÃO conclui o prompt de 34 itens e NÃO está aprovado para produção.** É o primeiro bloco das fases 0–1. A fase 2 ainda não foi implementada. Não chamar as funcionalidades existentes de novas entregas nem confundir pendências locais com a fase externa que Angelo adiou.

- Base: código da versão 1.26.0 integrada pela PR #67.
- Produção permanece na publicação 49112006837 / merge `1abac03b673d9285d65b709caa505bf9707f15a7`. Não houve merge nem disparo de publicação nesta tarefa.
- Homologação disponível como **prévia isolada do workspace**, porta 5191, com faixa “HOMOLOGAÇÃO PARCIAL”. **Não foi publicada uma nova pasta no GitHub Pages.** O link da prévia depende da sessão da Arena.
- Mesmo nome de chaves locais, mas outra origem de navegador: a prévia não lê a base do domínio GitHub Pages. Não importar dados reais. A versão de base continua 1.26.0; não foi promovida uma nova release.
- Nenhum serviço foi contratado, conta criada ou integração externa ativada. Compartilhamentos manuais preexistentes continuam reais se acionados; use dados fictícios.
- Implementação própria, orientada pelos requisitos funcionais fornecidos. Não foi usado código-fonte, design ou texto do PraticOS.

## Decisão adicional confirmada nesta conversa

Angelo escolheu **preservar a conferência de estado do comodato na devolução**. Somente os campos dedicados iniciais Marca/Modelo/Cor deixam a operação nova; a observação inicial passa a ser descrição livre. Conferência de devolução e regras de reutilização de fotos continuam iguais. Não interpretar isso como autorização para alterar fotos.

## Matriz por número do prompt

“Implementado” abaixo significa código neste candidato; o alcance dos testes está descrito depois. Não significa aceite de toda a fase.

| Nº | Situação neste candidato | Mudança / pendência precisa |
|---|---|---|
| 1 | Implementado na navegação | Retirada a opção de check-in do seletor de etapas técnicas. Formulário inicial e IDs legados permanecem para atender cliente, rascunhos e leitura antiga; não é uma aba selecionável. |
| 2 | Implementado na tela nova | Estado/descrição de entrada deixa de aparecer na coleta inicial. O controle compatível continua oculto/inativo para ler os dados antigos, sem apagar o histórico. |
| 3 | Implementado na tela nova | Acessórios de entrada também deixam a coleta nova. Campos legados continuam ocultos/inativos e legíveis em registros antigos; não houve migração destrutiva. |
| 4 | Implementado | Os sete grupos da triagem do cliente aparecem juntos como uma unidade do guia. Respostas e IDs não foram renomeados. |
| 5 | Preservado, aceite visual adicional pendente | O checklist técnico de PC já é agrupado pelo guia como uma unidade. Não houve reordenação de fotos nem reescrita do checklist. Ainda falta o aceite visual dedicado do preenchimento de todo o checklist PC. |
| 6 | Implementado como acesso local de interface | Ferramentas da assistência ficam dentro de região inicialmente oculta e inert, inclusive sem JS. Acesso com senha local; nuvem oculta. Bloqueio explícito devolve o cliente ao formulário. **Não é autenticação de servidor, criptografia nem proteção contra alguém com acesso ao perfil/DevTools.** |
| 7 | Parcial, conforme esclarecimento | Marca/Modelo/Cor iniciais ocultos e sem obrigatoriedade; descrição livre obrigatória no lugar do estado inicial. Dados antigos continuam sendo lidos. Conferência de devolução/fotos preservadas. Limpeza completa de menções genéricas a comodato no laudo PC ainda deve ser conferida. |
| 8 | Implementado e testado | `null`/vazio não vira época Unix. Preparação final usa instante explícito, também fornecido à gravação final após o compartilhamento. Mensagem e garantia usam fechamento, não abertura; +90 dias preservado. Testes de aprovada/cancelada e fusos UTC/São Paulo. |
| 9 | Implementado; jornada integral ainda exige aceite | Botão separado “Salvar OS”, sem janela, rede ou upload: cadastro inicial, diagnóstico, orçamento, laudo de saída e encerramento local. Etapas técnicas continuam protegidas. Flags `salvoLocal`/`laudoSaidaSalvoLocal` não fingem WhatsApp enviado, pagamento ou aprovação do cliente. Aprovação deve ser registrada pelo operador; não inferida. Nova ação usa os validadores/captura locais já existentes. Testados cadastro inicial e saída/encerramento dos dois perfis; falta uma única jornada nativa contínua do cadastro até a entrega, inclusive revisão de orçamento. |
| 10 | Parcial | Escrita/exclusão do histórico emite evento local; Financeiro aberto recalcula pendentes imediatamente. Regra aprovação × quitação × repasse explícita na tela. Teste exclui OS sem movimento e confere lista/seletor na mesma aba. Proteção de OS com movimento financeiro preservada. Falta reconferir relatório e planilhas completos por período pela UI nativa. |
| 11 | Implementado | Avaliação usa escala textual estável, sem sequência problemática de emoji. Cancelamento não inclui o parágrafo “Todos os itens...” e grava status Cancelado, não Concluído. |
| 12 | Implementado como conveniência por aba | Erro de senha oculto antes de tentativa; foco retorna ao acesso visível ao cancelar. Sessão local por aba/caminho, expira em oito horas; preserva modo após recarga. Não guarda senha/hash. Bloquear ou iniciar novo atendimento retira desbloqueio. Navegador sem sessionStorage solicita novamente. |
| 13 | Parcial | Rótulos visíveis Qtd/Valor/Desconto; zero digitado e negativo geram erro local, vazio é explicitamente A definir; desconto acima da linha avisa em português; item inválido impede salvar/aprovar. Total geral A definir quando há selecionado sem preço. Ainda falta varrer todos os totais derivados e todos os campos monetários fora do editor de itens. |
| 14 | Parcial | Termos renumerados a partir de 1, sem declaração antecipada de teste na entrega; senha mascarada; PC com exemplo ThinkPad e orientação sem padrão de celular. Falta revisar as sugestões duplicadas de orçamento. Snapshot antigo dos termos não é reescrito. |
| 15 | Parcial | Seletor usa HH:MM em 24h sem relógio AM/PM; domingos e feriados nacionais fixos bloqueados e validação repetida na confirmação. Texto avisa consultar expediente estadual/municipal. Feriados móveis e cadastro regional ainda pendentes. Não há consulta de calendário externo. |
| 16 | Implementado na apresentação; aceite ampliado pendente | Botão de pular visível tanto no carregamento como na apresentação. Guia guarda somente índices de posição na sessionStorage por caminho; não guarda respostas, senha ou fotos. Novo atendimento limpa as posições. Recarga testada no formulário e etapa técnica. |
| 17 | Parcial | Ajustados horário em 24h e quebra de botões de calendário no mobile. **Não há aceite completo pt-BR**: controles nativos de data/mês/arquivo ainda dependem do navegador. Não foram personalizados controles de arquivos de fotos, pela regra absoluta. |
| 18 | Implementado no rodapé | Retirado CPF completo do contato do rodapé; não foi adicionada chave Pix pessoal ali. Não altera chave operacional de pagamento nem dados fiscais em documentos históricos. |
| 19 | Pendente local | Kanban visual movendo OS, com totais/filtros e transições seguras, ainda não implementado. |
| 20 | Pendente local | Calendário mensal unificado de entregas/coletas/visitas ainda não implementado; o seletor pontual não é esse calendário. |
| 21 | Pendente local | CRUD completo e ficha de cliente com histórico/valores/contatos ainda não implementados; importação existente não equivale a CRUD. |
| 22 | Pendente local | Aparelho reutilizável vinculado ao cliente e histórico ainda não implementados; snapshot na OS não equivale a cadastro. Sem novo IMEI digitável e sem persistir senha. |
| 23 | Pendente local | Comentários internos locais, armazenamento/backup e provas de não vazamento ainda não implementados. Nenhuma área local de comentários foi anunciada como pronta. |
| 24 | Pendente local | Novos lembretes e mensagens manuais de OS pronta/cobrança ainda não implementados. Avisos preexistentes de parada/atraso não foram refeitos. |
| 25 | Pendente local | Contratos, periodicidade e geração idempotente de OS ainda não implementados. |
| 26 | Pendente local | Estoque, custo/margem/saldo/mínimo e baixa na OS ainda não implementados. Catálogo continua sem estoque. |
| 27 | Pendente local | Avaliação local salva na OS ainda não implementada. Texto de convite à avaliação não é registro de avaliação local. |
| 28 | Futuro, não implementado | Cadastro/login/papéis/sincronização, inclusive correção do formulário externo, adiados por ordem expressa; código existente preservado, sem ativar serviço. |
| 29 | Futuro, não implementado | Portal/link do cliente depende da fase externa; não gerado nem ativado. |
| 30 | Futuro, não implementado | Comentários sincronizados dependem da fase externa; não ativados. |
| 31 | Futuro, condicionado | Sem provedor, conta ou custo autorizado: não implementar cobrança Pix/boleto nem baixa automática. Apresentar opções/custos antes de qualquer código. |
| 32 | Futuro, condicionado | Sem emissor/dados fiscais/custo autorizado: não implementar NFS-e. |
| 33 | Futuro, condicionado | Nenhum envio automático de lembretes. |
| 34 | Fora até decisão explícita | Sem novo campo ou busca de IMEI. Identificação por foto preservada. |

As pendências 19–27 **não** foram transferidas para a fase externa. Continuam autorizadas e locais, a executar depois de estabilizar/aceitar 0–1. Não foi criada dependência de serviço para nenhuma delas.

## Evidências e testes

### Novos testes direcionados

- `tests/homologacao-decisoes-locais.test.cjs`: datas, status, cancelamento, sessão/foco/bloqueio, atualização de pendentes após exclusão, validação monetária, campos ocultos, senha/PC/rodapé, calendário, salvar inicial, salvar laudo/encerrar aprovado e cancelado, backup/restauração dos sinais locais.
- `tests/fotos-contrato-imutavel.test.cjs`: SHA-256 dos cinco arquivos especializados de fotos e dos contratos de captura/reutilização existentes, comparados com a base `e41ce7c` da 1.26.0. Fixture `tests/fixtures/fotos-preservadas-126.json`.
- Rodada direcionada UTC: **19 aprovados**, 0 falhas, 8,8 s. São Paulo: **19 aprovados**, 0 falhas, 7,7 s, incluindo o caso de backup.
- `tests/browser/homologacao-decisoes.spec.cjs`: **6 aprovados**, 12,9 s na repetição final, Chromium nativo/ES sem instrumentação. Um teste usa o formulário inicial real. Quatro partem de OS sintética já na execução para testar a nova saída/encerramento local de smartphone e PC aprovado/cancelado, verificando bytes de fotos, status e ausência de janelas/requisições HTTPS.
- Nos cenários de senha, somente a resposta de `config.mjs` da fixture substitui o hash por senha sintética conhecida. Exercita o SHA-256 e a comparação reais da UI, **não comprova a senha pessoal do Angelo** nem login externo.
- Interface/acessibilidade + contratos imutáveis de fotos: **28 aprovados**, 12,3 s, após corrigir retorno de foco para o acesso visível em vez de menu bloqueado.

### Regressão ampla

Primeira rodada completa: 618/663 aprovados, 45 falhas. Encontrou a ausência dos dois novos sinais no objeto de estado selado, além de testes antigos incompatíveis com decisões novas (CPF exposto, sem pular splash, marca obrigatória no comodato, cinco opções no menu e emoji de avaliação). Não foi tratada como aprovação.

Após correções: 664/665 aprovados; a falha remanescente foi foco retornando ao menu agora oculto. Código corrigido e reteste de interface 28/28 aprovado. Rodada completa seguinte: **666/666 aprovados**, 0 falhas, 343,7 s (`check-definitivo.txt`). Depois dessa rodada, foi restaurada a grafia exigida “F5 Tec” na interface e nas mensagens novas (links, identificadores e nomes de arquivo preservados), com ajuste do renderizador do laboratório e dos testes textuais antigos. Reteste relacionado à marca/boot/etapas/comprovantes: **44/44 aprovados** (`marca-final.txt`); navegador nativo repetido **6/6 aprovado** (`nativo-marca-final.txt`). A suíte completa de 666 não foi repetida depois desse ajuste textual. PDFs, política legada e outros textos históricos ainda precisam de revisão de grafia; não se declara uniformização completa da marca.

Lint, controles do projeto, formatação e build passaram novamente após o ajuste da marca. Auditoria npm: 0 vulnerabilidades na rodada executada. A suíte completa de navegador anterior (157 cenários) ainda não foi repetida para estas novas decisões; os 6 casos nativos acima não a substituem. Não foi alegado aceite integral das fases 0–1 ou 2.

### Arquivos de evidência no workspace

- `.cache/homologacao-local/`: logs completos das rodadas, inclusive falhas e retestes (fora do Git).
- [Cliente bloqueado no mobile](evidencias-candidato-01/cliente-bloqueado-mobile.png): cliente sem ferramentas técnicas.
- [OS inicial salva localmente](evidencias-candidato-01/os-inicial-salva-local.png): formulário depois de salvar sem WhatsApp.

## Fotos e dados históricos

Nenhum provedor, upload, URL, campo de foto, obrigatoriedade, ordem, rotina de limpeza ou inclusão de fotos em PDF/WhatsApp foi alterado. Os novos testes de hash protegem os contratos especializados; os testes nativos confirmam que salvar/encerrar localmente preserva fotos existentes. Essa evidência não autoriza mudar fotos futuramente.

As duas flags novas entram no contrato validado da OS e no backup completo já existente. Nenhuma base nova foi criada para aparelhos, contratos, estoque, comentários ou avaliações: portanto não se afirma cobertura de backup de funcionalidades que ainda não existem.

## Próximos marcos, sem produção

1. Concluir os pontos parciais de 0–1 e a regressão nativa integral, com uma jornada contínua por perfil e decisão de orçamento.
2. Implementar 19–27 com contratos de dados/restauração e testes próprios, sem serviço externo.
3. Gerar candidato completo isolado e publicar homologação durável, preservando produção byte a byte e sem compartilhar seu armazenamento.
4. Somente após aceite explícito de Angelo, preparar promoção separada para produção. Este relatório e esta prévia **não** são autorização de produção.
