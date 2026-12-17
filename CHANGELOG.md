# Changelog — F5Tec

Versionamento semântico a partir de 1.5.0. Este arquivo não tenta reconstruir releases antigas sem verificação. As versões abaixo não recebem datas retroativas.

## [1.29.0]

### Financeiro automático com vendido/recebido, revenda, gráfico e limpeza do repositório

- **Financeiro zero-manual**: o fechamento do orçamento final grava data/hora da
  venda na OS e espelha os itens autorizados e a forma (Pix/dinheiro/cartão 1–18x)
  no Financeiro sem lançamento manual. Peça, serviço terceirizado e frete entram
  como custo repassado; mão de obra entra como lucro (`naturezaRegistro` nos
  serviços). Cartão conta como vendido na aprovação e como recebido no repasse
  líquido da taxa conhecida; Pix/dinheiro são recebidos no fechamento (registro
  contrário salvo).
- **Visões e gráfico**: período por dia/semana/mês/âncora (`finUnidade` +
  `finAncora`) com visão vendido/recebido e quebra custo/lucro/total; gráfico de
  barras empilhadas em SVG (dia/semana/mês/ano), clicável, com resumo do período
  selecionado. Falta a pagar, ticket médio e ranking de OS preservados. Formulário
  manual reduzido a despesa avulsa efetiva (o sistema já conhece a receita de OS
  e revenda).
- **Revenda separada da OS** (na aba Financeiro): aparelho comprado (nome, valor,
  data), custos de manutenção/peça/terceirizado/frete, preço de mercado e
  pretendido; venda com data e forma. Lucro = venda − (compra + custos); não
  vendida entra como estoque com custo acumulado; vendida entra no mesmo gráfico
  como revenda.
- **Backup completo** inclui as revendas (`_revendas_v1`), compatível com
  backups antigos.
- **Limpeza do repositório**: um único publicador (`scripts/publicacao.cjs`,
  token `PUBLICAR-PRODUCAO`), sem a cadeia de snapshots `recuperacao/` (rollback
  byte a byte aposentado — volta atrás pelo GitHub). Publicadores, baselines e
  evidências antigas de publicação removidos; documentos vivos de `docs/`
  preservados.
- **Nuvem Supabase**: arquivo único de ativação idempotente da fila de envio
  (outbox) para a base real, roteiro com a ordem exata e conferência por
  evidência — nunca se afirma nuvem ativada sem evidência.

## [1.28.0]

### Chave Pix no pré-orçamento, máscara de hora e modo sombra Supabase FREE

- **Chave Pix no pré-orçamento**: a mensagem de sugestão de pagamento passa a
  mostrar `- PIX: *…*` com a mesma chave do orçamento final (`config.mjs`,
  fonte única), exatamente uma vez, mesmo quando a forma sugerida já é Pix.
  Demais textos e regras do pré-orçamento preservados.
- **Campo de hora dos calendários**: nunca mais registra horários inválidos
  (90:00, 24:60); dígitos únicos 7/8/9 viram 07:00/08:00/09:00; só a hora
  completa com :00. Domingos e feriados continuam permitidos com agendamento
  (09:00–17:00); fora da janela o sistema avisa **sem apagar** o valor.
- **Modo sombra Supabase FREE**: a base local continua sendo a verdade (o
  autosave não muda e nada trava com a nuvem fora do ar); uma cópia em segundo
  plano sobe com fila persistente, repetição automática e indicador discreto
  que só aparece com pendência ou falha real. Migrations versionadas completam
  clientes, OS (retrato), eventos, financeiro, configurações, links públicos e
  metadados de fotos com RLS em todas as tabelas (zero leitura sem login;
  link público só por token validado). Login do técnico por Supabase Auth com
  sessão persistente e saída no rodapé; cadastro público removido da interface
  (desligar no projeto — ver roteiro do Angelo). Busca na nuvem com cache
  local, financeiro vinculado à OS, link público por OS gerado/revogado com
  validação server-side (comentários internos nunca vazam), fotos comprimidas
  para bucket privado com URL assinada curta, painel de uso do plano FREE
  (banco/storage/pendências/alertas) e backup manual com restauração testada.
- **QA interativo móvel 390 px** com dados fictícios cobrindo máscara de hora
  (domingo/feriado), ordem do formulário, comodato, autosave, Pix no
  pré-orçamento, auto-avanço de entrega e PDF A4 sem corte de setor
  (`docs/homologacao/qa-mobile-1.28.0.md`).
- **Apresentação (sem código) de cobrança Pix/boleto com baixa automática e
  NFS-e por OS** em `docs/apresentacao-cobranca-pix-boleto-nfse.md`, com
  provedores, custos por operação e cadastros necessários — implementação
  somente após aprovação explícita. Lembretes automáticos e WhatsApp oficial
  continuam desligados.

## [1.27.5]

### Menu da assistência em página própria — correção autorizada

- O menu em grade passa a ser a página própria da área técnica: desbloquear com a senha cai direto nele, sozinho na tela, sem conteúdo de aba acima ou abaixo e sem rolar para achá-lo.
- A grade sai do fim da página das abas: dentro de uma aba, o menu inteiro não repete embaixo do conteúdo.
- Acesso fixo "Menu" no topo de cada aba, alcançável com um toque de qualquer ponto, sem rolar até o fim; tocar volta para a página do menu, com o item da aba atual destacado na grade.
- "Bloquear área técnica" continua no fim da grade, funcionando como antes. Nomes, numeração e ordem dos 18 itens, conteúdo das abas e regras preservados; aba 4 segue navegável para visualizar sem aprovação.

## [1.27.4]

### Home da assistência em grade — homologada e publicação autorizada

- Mesmos 18 itens do menu protegido do rodapé em cartões com ícones locais; duas colunas no celular e três no desktop.
- Entrada/reabertura da área técnica mostra a home; botão fixo para voltar à grade de qualquer aba.
- Numeração, nomes, conteúdo das abas, bloqueio, dados e regras preservados; aba 4 continua navegável para visualizar sem aprovação.
- Ícones gratuitos Noto Emoji em subconjunto WOFF2 de 9,4 KB, com licença SIL OFL preservada.

## [1.27.3]

### Abertura visual — homologada e publicação autorizada

- Logo com transparência real, preservando os detalhes opacos do rosto e as dimensões/posição anteriores.
- Título “Sobre a F5 Tec” sem quadro de foco, mantendo foco de leitura, fonte, cores e espaçamento.
- Textos completos, ordem, temporização, demais telas e regras preservados. PNG original mantido.

## [1.27.2]

### Acesso direto às abas técnicas — publicação autorizada

- Entrar ou reabrir o menu técnico do rodapé seleciona a aba 2 — Vistoria e Diagnóstico.
- Aba 4 — Execução e Check-out disponível para navegação sem exigir aprovação apenas para visualizar.
- Mantém senha local, aprovação e validações das ações, fotos, dados e recuperação integral da versão anterior.

## [1.27.1]

### Menu técnico no local correto — publicação autorizada

- As abas enumeradas ficam somente no menu oculto da área técnica no rodapé, liberadas pela senha, sem navegação no topo.
- Mantém um único conjunto de funções no mesmo nível; novas abas usam o próximo número nesse mesmo menu.
- Menu recolhível após desbloquear, grade sem ocultar opções lateralmente e bloqueio preservado.
- Preserva as nove correções 1.27.0, fotos, PDFs, dados e namespaces locais; publicação com recuperação da produção anterior.

## [1.27.0]

### Correções pontuais de 15/12 — publicação autorizada

- Cliente sem barra técnica; horário com máscara e agendamento em domingos/feriados, limitado a 09:00–17:00.
- Defeito antes da senha; identificação do comodato com campos existentes e proposta antes do recebimento físico.
- Salvamento automático local, sem botão manual ou compartilhamento automático; Pix como sugestão substituível.
- Saída compartilhada com avanço de navegação; recolhimento do comodato antes das conferências condicionais.
- Paginação A4 por setores/blocos, preservando o caminho térmico e as regras de fotos.
- Publicação autorizada pelo usuário após apresentação da homologação; promoção condicionada à suíte integral e ensaio de retorno da produção anterior.

## [1.26.0]

### Candidato local aceito — itens 1–27

- Revisão local de cadastro/triagem, checklist PC, termos, acesso técnico, datas, valores, encerramento, garantia e gravação sem compartilhar; mantém compatibilidade histórica e senhas de desbloqueio transitórias.
- Gestão local com quadro, calendário, clientes/aparelhos, comentários internos, alertas manuais, contratos idempotentes, estoque e avaliação; backup completo restaurável e financeiro distinguindo aprovação, quitação e repasse.
- [Matriz dos itens 1–27 e resultados de homologação](docs/homologacao/ETAPA-2-REVISAO-FINAL-LOCAL.md). Aceite e autorização posterior de publicação declarados por Angelo; não presumem testes físicos.
- Publicação controlada específica com hashes da produção anterior, preservação das homologações e nova recuperação de arquivos públicos; sem serviços externos 28–34 e sem alteração do comportamento de fotos além da exceção anteriormente autorizada de congelamento local.

### Unificação anterior

- Um único sistema local no endereço principal; caminho antigo Dark Tech passa a encaminhar para a principal, sem apagar armazenamento.
- Ferramenta explícita para conferir, exportar e integrar dados salvos da base anterior com backup e bloqueio de conflitos. Não cria conta nem sincronização entre aparelhos.
- Homologações históricas preservadas para auditoria, sem serem apresentadas como alternativas de uso.

## [1.25.0]

- Corrige espaçamento dos rótulos longos no PDF A4 e protege publicação contra CSS/script alterado com URL de cache antiga.

- Entrega local consolidada para o endereço principal, sem cadastro/login, serviço de nuvem ou gateway remoto como pré-requisito de publicação/uso local. Recursos remotos continuam opcionais e não foram homologados para operação real.
- Publicador de produção preserva todas as homologações e cria cópia verificável dos arquivos públicos anteriores, com manifesto SHA-256 e procedimento de restauração testado. Não copia, apaga nem migra automaticamente dados de navegadores.
- Mantém chaves originais de histórico/rascunhos/fotos, ferramentas de equipe/agenda no rodapé e todos os blocos locais da 1.24.3.
- Acrescenta aceite nativo sem serviços externos: leitura de base legada, quitação Pix/dinheiro, PDF A4/58mm com bibliotecas locais e QR real, CSV e backup completo restaurado em contexto separado.
- Impressora, entrega de mensagens e extrato bancário continuam verificações físicas não executadas pelo agente; arquivos gerados e cálculos testados não são comprovantes dessas operações.

- Publicação controlada 1.25.0 concluída no endereço principal: Pages `49027655086` e qualidade `49027655706` SUCCESS, aplicação `a449c00`; 635 Node e 153 Chromium completos aprovados. Homologações e recuperação da raiz anterior verificadas contra o artefato real. [Evidências e limites](docs/auditorias/1.25.0-local/RESULTADOS.md).

## [1.24.3]

- Move os painéis “Área da equipe — conta e cache de nuvem” e “Agenda e importação de clientes CSV/XLSX” para dentro da Área técnica recolhível no rodapé, principal e Dark Tech. A triagem abre sem resumos/campos internos no topo, inclusive sem JavaScript.
- Preserva IDs, eventos, campos e funcionalidades dos dois painéis; apenas posição/contêiner e ajuste de largura das ferramentas abertas. Não adiciona autenticação fictícia: recolher a Área técnica é organização visual, não uma barreira de autorização.
- Acrescenta regressões estruturais e Chromium nativo: estado inicial/reload recolhido, abertura por teclado, ferramentas acessíveis após expansão, acessibilidade e ausência de rolagem horizontal em 320/390/1280 px. Atualiza testes de agenda/nuvem para usar a navegação real do rodapé.
- Correção publicada e conferida na homologação isolada `/homologacao/1.24.3/`, Pages 49023150768 e qualidade 49023151786 SUCCESS; 629 Node, 36 regressões direcionadas e 151 Chromium completos aprovados. Incorpora a base consolidada 1.24.2, sem perder PDF de orçamento/entrega; raiz e todos os testes anteriores preservados. Cadastro/login real continua por último. [Resultados e limites](docs/auditorias/1.24.3-layout/RESULTADOS.md).

## [1.24.2]

- Prioriza a operação local conforme decisão do responsável; nenhum login ou cadastro real é necessário para a jornada de teste.
- Disponibiliza PDF do orçamento salvo nos estados “Em Orçamento” e “Orçamento Final Enviado”, A4/58 mm, identificado como proposta sem aprovação, execução ou pagamento comprovados, sem data de garantia antecipada.
- Mantém o acesso ao PDF da OS depois de mudar de Concluído para Entregue, preservando encerramento, garantia, evidências, assinatura e financeiro.
- Acrescenta jornada única Chromium na principal e Dark Tech: evidências, prazo/parada, catálogo, PDF do orçamento, aprovação sem quitação, cartão 18x/repasse líquido sem duplicação, despesa, fechamento/garantia, assinatura/PDF, CSV e restauração em perfil isolado. Uso de fixture e transportes simulados é explícito; não comprova WhatsApp, impressão nem banco real.
- Publicada e conferida em `/homologacao/1.24.2/`, Pages 49020082054 e qualidade 49020082317 SUCCESS; 627 Node, 36 regressões locais e 149 Chromium completos no CI. Raiz e homologações 1.20.0, 1.24.0 e 1.24.1 preservadas byte a byte. Login/email real fica para a retomada final. [Registro e limites](docs/auditorias/1.24.2-local/RESULTADOS.md).

## [1.24.1]

- Corrige a sequência Entrar recusado → Solicitar cadastro: a senha não é mais limpa antes da resposta. Permanece apenas no campo/memória em caso de erro e é apagada após sucesso/logout, sem entrar no armazenamento local.
- Bloqueia senha ausente e cadastro com menos de seis caracteres antes do HTTP, na interface e no cliente REST; preserva exatamente a senha válida digitada. Testes nativos inspecionam o payload sintético no cadastro direto e após login recusado.
- Mensagens de Auth distinguem credenciais, confirmação, cadastro, SMTP, limites e falha interna, com status e código em lista positiva, sem ecoar respostas sensíveis.
- Retifica a atribuição anterior da recusa ao SMTP: o log fornecido mostrou `validation_failed` por senha ausente. Nenhuma confirmação foi desativada e nenhuma conta foi criada manualmente.
- Correção publicada e conferida em `/homologacao/1.24.1/`, Pages 49012810162 e qualidade 49012810656 SUCCESS; 621 Node e 147 Chromium completos aprovados. Raiz e testes anteriores preservados byte a byte. Confirmação de email/login real permanece para reteste do responsável.

## [1.24.0]

- Integração de nuvem em validação interna: cliente REST com tokens somente em memória, seleção de conta/empresa/papel e cache isolado por projeto. Entrar não envia nem substitui a base original; cópia inicial explícita com backup e retorno à base local.
- Esquema PostgreSQL multiempresa com 18 tabelas, RLS, RPCs autorizadas, CAS de revisão, recibos idempotentes, separação do livro financeiro, preservação de evidências e guardas de correção financeira. Migração remota aplicada, RLS e aceite SQL transacional aprovados com fixtures revertidas; gateway HTTP anônimo verificado; login HTTP real continua no aceite operacional.
- Sincronização explícita de OS/fotos/documentos/checklists/pagamentos e bases de catálogo/agenda/manuais, com fila durável, conflito sem mesclagem por número/nome, recuperação por journal e Web Locks. Numeração nova no cache de nuvem depende de reserva autenticada online; edições existentes permanecem locais até sincronizar.
- Portal por token com validade/revogação, valores omitidos no backend quando ocultos, conversa pública, resposta de orçamento por revisão e avaliação de atendimento encerrado. Comentários internos têm endpoint próprio e não são unidos ao documento da OS. Responder ao orçamento não cria quitação nem pula etapas.
- Agenda de clientes com importação local CSV/XLSX, mapeamento, prévia/erros/duplicatas e cópia para novo atendimento, sem reescrever OS antigas. XLSX sem execução de fórmulas/macros, XML externo ou dependência de CDN, com limites de arquivo e descompressão. Administrador escreve na nuvem; demais papéis só consultam catálogo/agenda.
- Backup completo formato 2 inclui agenda, restaura também formato 1 e recupera journals anteriores. Continua sem incluir rascunhos, tokens, bytes remotos do catálogo ou configurações da infraestrutura.
- Avisos internos de atraso/parada e mapeamento documentado das 13 informações de identificação/triagem, preservando os 25 testes móveis e 19 PC, IMEI/série por foto e dados legados.
- Arquivamento administrativo remoto com backup, proteção de histórico financeiro, revogação de links e recuperação de resposta perdida sem repetir a exclusão.
- Conjunto publicado em homologação isolada `/homologacao/1.24.0/` (Pages 49004906658); produção 1.18.4 e homologação 1.20.0 preservadas byte a byte. 143 Chromium completos no CI; login de conta real e aceite operacional/físico continuam abertos, não substituídos por mocks.

## [1.23.0]

- Trabalho interno da entrega consolidada: evidência opcional de assinatura desenhada em OS encerrada, com nome/data e vínculo SHA-256 ao conteúdo do documento. Imagem não é aplicada a PDF de conteúdo alterado; não é assinatura digital autenticada nem nova exigência para entrega.
- Registro de assinatura preservado sem sobrescrita e validação no backup/importação. Checklists/respostas/fotos de entrada e saída têm snapshots na primeira confirmação local completa, sem fabricar recebimento remoto nem datas históricas. Termos em texto versionado preservados na OS e nos PDFs, sem atribuir autenticação ao aceite.
- Backup completo JSON dos dados salvos: OS/fotos incorporadas/assinatura/evidências/termos, catálogo, lançamentos manuais e contador. Integridade SHA-256, validação de cabeçalho e decodificação real das imagens no navegador antes da operação; restauração com conferência concorrente, journal/recuperação e sequência monotônica. Rascunhos/anexos ainda não salvos e conteúdo remoto de fotos de catálogo não estão incluídos.
- Filtro “sem receber do cliente” integrado à dívida, sem incluir previsão de cartão. Exclusão individual protege OS com histórico financeiro, inclusive eventos legados estornados. Limpeza global informa explicitamente o efeito sobre caixa e os dados que mantém.
- Correção de escrituração incorreta com original/motivo/data preservados, para quitações e manuais; não simula devolução bancária/chargeback. Conciliação explícita do crédito líquido de cartão legado, por recebimento original, sem recriar quitação ou inventar repasse.
- Ainda sem publicação ou entrega final; nuvem/login/RLS/sincronização/perfis/portal, importador de clientes e homologação integrada permanecem pendentes.

## [1.22.0]

- Consolidação em execução: descontos monetários por linha, totais líquidos em orçamento/mensagens/PDF/painel e Financeiro local separado de aprovação. Quitação integral por Pix/dinheiro/cartão até 18x; repasse de cartão previsto e efetivo distintos, sem aumentar caixa por previsão.
- Lançamentos manuais efetivos com backup/restauração próprios e exportações CSV de caixa, OS e itens, com proteção contra fórmulas em planilhas. Ainda não publicado; Financeiro em validação e demais blocos do checklist continuam pendentes.

## [1.21.0]

- Em desenvolvimento local: catálogo de serviços/peças com descrição, preço em centavos, endereço HTTPS de foto e ativação/inativação. Cópia para o formulário de item sem alteração retroativa das OS ou aprovação automática; sem estoque.
- Catálogo com armazenamento próprio derivado do ambiente, proteção contra sobrescrita por outra aba e importação/exportação JSON separada do backup de OS. Não publicado; homologação pública continua 1.20.0 e raiz de produção 1.18.4.

## [1.20.0]

- Homologação pública autorizada: preparação de caminho versionado no Pages, preservação dos bytes da produção anterior e separação de chaves/banco de teste. Publicação ainda depende da permissão de branch no ambiente GitHub.

- Painel local no histórico com contagem e valor registrado por etapa, filtros combinados por etapa/situação, parada ativa, atraso e ausência de prazo. Busca/status definem a base integral das facetas, independentemente da paginação; limpar filtros não altera OS.
- Valores do painel representam os totais registrados/orçados, não caixa, recebimentos ou saldo a pagar. Total explícito zero é respeitado; sem total, apenas itens selecionados entram no fallback. OS sem valor identificado são sinalizadas fora da soma e limites de precisão não geram valores inexatos.
- Preserva paginação, cache de cards, foco/detalhes, busca com acentos, status legados e atualização entre abas. Controles do painel não entram no rascunho do atendimento. Sem filtro financeiro “sem receber” antes do Financeiro completo.
- Prévia de homologação 1.19.0 congelada separadamente para testes do responsável enquanto o código evolui; guia e três OS fictícias fornecidos sem telefone, senha ou fotos reais. Nenhum deploy público por esta preparação.

## [1.19.0]

- Operação local no histórico: etapa normalizada pelos status existentes, prazo opcional, atraso derivado e episódios de parada com motivo/início/retomada, paralelos à etapa. Pré-check-in, aprovação e início do reparo continuam distintos.
- Eventos observados de etapa/status são gravados sem migração na leitura nem reconstrução de datas antigas. Fechamento encerra a parada ativa sem reiniciar garantia; formulário preserva operação e backup/importação a transportam com validação.
- Ações operacionais conferem revisão/trava do histórico, são idempotentes e preservam os dados originais em falha. Motivo permanece interno, sem inclusão automática em link público, mensagem do cliente ou PDF. Sem painel ou alertas automáticos neste bloco.

- Primeiro bloco da Fase 1: campos opcionais de estado e acessórios declarados na entrada, na mesma aba 1 para cliente e assistência. Declaração não confirma recebimento físico; senha continua fora da persistência/link/backup.
- IMEI/série continua pela foto já existente no diagnóstico, sem campo digitável e sem OCR. Dados textuais de identificação anteriores são preservados apenas por compatibilidade. Estado e acessórios acompanham OS, rascunho, link técnico C2, histórico, WhatsApp e PDFs A4/térmico. PC mantém 19 testes funcionais e não oferece reserva. Nenhuma troca de perfil apaga esses dados.
- Busca textual por IMEI/série só encontra dados textuais anteriores, não lê fotos. Campos legados de acessórios e formatos de link antigos continuam legíveis sem migração destrutiva. Identificação informada não mescla automaticamente aparelhos/OS/clientes.
- Limites dos novos campos validados em histórico, rascunho e link antes de aplicar; renderização textual, PDFs com quebra de linhas e paginação. Sem tabela central de aparelhos, nuvem, painel, catálogo ou Financeiro completo nesta entrega parcial.
- Checklist de aceite reconciliado com quitação na entrega e cartão aprovado pelo total, separado do repasse da operadora; regressões e evidências por etapa, sem aprovação de itens não implementados.

## [1.18.4]

- Corrige os quatro achados confirmados da auditoria QA/QC: reemissão de PDF sem alterar dados não grava a OS; CPF, nome e telefones do editor usam a validação cadastral compartilhada; rejeição de status restaura imediatamente o seletor; entrega posterior não reinicia garantia.
- Data opcional `encerradoEm` preserva o primeiro fechamento separado das atualizações. Registros antigos mantêm a referência existente, fixada somente quando forem alterados, sem migração destrutiva ou reconstrução fictícia de datas. Salvamentos, status, mensagens e PDFs respeitam essa referência.
- Falha de geração PDF mantém editor e revisão recuperáveis, informa que os dados foram preservados e permite repetir sem salvar de novo nem duplicar geração concorrente. Pagamento segue somente consulta; revisão, conflitos, guardas e acesso preservados.
- Regressões Node/Chromium para garantia, PDF A4/58mm real, validação e seletor rejeitado; relatório de auditoria e evidências fora da allowlist pública. Cache do grafo ES atualizado nos dois ambientes.

## [1.18.3]

- Devolução sem reparo aceita resposta explícita Não à conferência de funcionamento, sem converter a resposta em Sim. Reparos aprovados continuam exigindo Sim, e omissão não libera o encerramento. Guardas de fotos, checklist, recebimento, aceite e comodato preservadas.
- Resumo de cancelamento registra a resposta verdadeira sobre funcionamento, sem oferecer garantia de reparo inexistente.
- Editar uma OS encerrada abre correção cadastral com salvamento explícito de nome/CPF/telefones no histórico. Não reabre OS, muda status, refaz financeiro, reenvia WhatsApp nem altera a data usada pela garantia. Mantém PDF no botão próprio.
- Correções conferem revisão sob trava antes de gravar; conflitos, exclusão e falha de armazenamento não são tratados como sucesso. Formulário da mesma OS acompanha o cadastro salvo para não sobrescrevê-lo depois.
- Reset de formulário não muda visualmente os seletores de status do histórico: opções dinâmicas mantêm seu valor padrão coerente com a OS persistida.
- Testes de regressão de encerramento com Não e cadastro após recarregar nos dois ambientes; módulo ES por responsabilidade, allowlist e cache atualizados.

## [1.18.2]

- Aba 1 identifica o tipo de aparelho antes de pedir marca, modelo e cor. Ordem compartilhada pelo guia e formulário completo, inclusive no laboratório; Smartphone padrão, IDs, armazenamento e respostas preservados.

## [1.18.1]

- CPF aceita `0` ou `000.000.000-00` como marcador de não informado, inclusive no formulário guiado. Mantém validação para outros CPFs, campo vazio obrigatório e contratos de armazenamento.
- Mensagem de pré-orçamento oferece parcelamento no cartão de crédito em até 18 vezes, conforme a liberação da maquininha, e pede a quantidade de parcelas desejada. Mantém PIX como padrão e orçamento final sujeito à aprovação, sem prometer ausência de juros ou alterar taxas/cálculos.

## [1.18.0]

- Histórico completo informa ao final que também há PDF A4/58 mm, disponível mediante solicitação; links de fotos continuam ao fim do envio.
- Nova última pergunta da aba 4: cliente solicitou comprovante PDF, Sim/Não sem padrão. Sim revela formato A4/58 mm sem pré-seleção; sem formato não encerra, sem solicitação não prepara nem compartilha PDF.
- Resposta e formato preservados em OS/rascunho, sem alterar preferências legadas do editor. OS antigas não ganham solicitação implícita.
- Após preparar o histórico completo e salvar o fechamento, gera localmente o PDF solicitado com dados/anexos persistidos da própria OS. Falha do PDF não desfaz encerramento nem repete WhatsApp; permite nova tentativa na aba 5, após os termos, mantendo o formato salvo.
- Compartilhamento do arquivo exige clique explícito e confirmação do operador no compartilhamento do aparelho/WhatsApp. Sem suporte, oferece download e conversa do cliente para anexar manualmente; abrir conversa não anexa arquivo. Cancelamento não dispara alternativa automaticamente; não há confirmação fictícia de entrega.
- Arquivo fica só em memória, sem hospedagem pública, upload ou novo backend. Troca/reinício/revogação invalidam o preparo, e revisão da OS é conferida antes de compartilhar/baixar/abrir conversa; resultados atrasados e cliques concorrentes protegidos.
- PDF manual continua disponível sem disparo de compartilhamento. Testes Node/Chromium cobrem PDFs reais A4/58 mm, solicitação, cancelamento/fallback, preservação de histórico e destinatário; cache ES atualizado coerentemente nos dois ambientes.

## [1.17.0]

- Diagnóstico do CI: reporter nativo GitHub do Playwright publica cenário e assertion nas anotações dos checks; mantém reporter local, timeouts, tentativas e gates. Isso melhora observabilidade, não identifica por si só a causa de uma execução anterior.

- PC / Notebook como opção única para desktop/notebook, entre Tablet e Outro Eletrônico; Smartphone segue padrão, marca/modelo e editTipo continuam livres.
- Entrada/saída usam os mesmos controles com 19 testes funcionais PC, botões em lote e PC Não Liga. Atualização síncrona ao trocar tipo, inclusive depois de abrir a vistoria.
- Seis fotos de entrada com rótulos PC; Frente/Verso continuam obrigatórias. Identificação de saída usa etiqueta/serial sem trocar IDs ou armazenamento.
- Reserva/comodato não se aplicam ao PC: pergunta, áreas e pendências dispensadas; coleta, Tele-Busca, entrega e retirada continuam no mesmo fluxo.
- Perfil do checklist persistido junto aos índices; restauração de OS, rascunho e links prepara controles antes das respostas. Trocar família limpa respostas/prioridades/ajustes e registros automáticos incompatíveis, revogando aprovação; mantém anexos e registros manuais, com aviso.
- Laudo, orçamento, WhatsApp, histórico, guardas de encerramento e PDFs usam os resultados do perfil correto; PDFs de OS salvas não dependem do formulário atual. Correção da identificação de ENTRADA em caixa alta no A4.
- Escopo limitado a testes funcionais de bancada (V4.6); componentes soldados seguem registro no laudo/avaliação para terceirização, sem reparo nível placa. Garantia, ausência de controle de pagamento e melhorias de comodato 1.16 preservadas.
- Regressões Node e Chromium nos dois ambientes, incluindo grafo ES nativo sem instrumentação; cache do grafo atualizado de forma coerente.

## [1.16.0]

- Seleção da resposta do cliente movida para o fim da aba 3, depois do botão principal, com validação e revogação da aprovação preservadas.
- No recolhimento do comodato em estado OK (sem novas avarias), cada foto registrada na entrega pode ser selecionada explicitamente para reutilização, com prévia e referência persistida por posição.
- Defeito, Não Liga, Não Testado, estado apenas Liga ou ocorrência registrada não autorizam reutilização: seleção revogada e fotos novas exigidas. Foto de entrega ausente, inclusive IMEI opcional antigo, continua exigindo novo registro.
- Rascunho/histórico/restauração, captura por etapa, categorias de envio e guarda de encerramento preservam a origem das fotos; mensagem identifica reutilização sem afirmar captura nova. Nenhum upload ao selecionar; pipeline real só no envio.
- Testes Node/Chromium acrescentados nos dois ambientes; sem duplicação do laboratório, estilos inline ou alteração dos IDs/chaves existentes.

## Manutenção de infraestrutura após 1.15.0

- Actions de checkout/setup-node e upload/deploy Pages atualizadas para versões com runtime interno Node 24, fixadas por SHA oficial revisado; Node do projeto permanece 22.22.3 e app permanece 1.15.0.
- Checkout sem persistência de credenciais; pipeline de validação, publicação exclusiva de `dist/` e permissões mínimas preservados. Regressão dos contratos de CI/deploy acrescentada.
- Nova tentativa autorizada de trocar Pages legado para workflow negada por 403; ajuste externo continua pendente, com procedimento manual e critério de verificação em `docs/PUBLICACAO.md`. Não considerar corrigido apenas porque um deploy passou.

## [1.15.0]

### Etapa 4 — ferramentas e estilos
- ESLint 10 recomendado e Prettier configurados para toda a aplicação própria, scripts e testes, com ambientes navegador/Node explícitos e sem publicar ferramentas.
- Lint e verificação de formato passam a integrar `npm run check`/CI, sem avisos tolerados; vendor, snapshots, arquivos gerados e lockfile ficam fora da formatação.
- Formatação mecânica isolada em commit próprio. HTML preserva marcadores de geração e texto integral dos termos; documentos históricos não recebem reformatação em massa.
- Estilos inline estáticos e dinâmicos extraídos por componente para `componentes.css`; folha da política extraída para `privacidade.css`, preservando cascata, valores, condições e classes de ocultação.
- Corrigido import ausente de prioridades em um ramo de mensagem de encerramento, identificado pelo lint; benchmark adaptado aos imports ES. Erros públicos continuam sem causas brutas que possam conter dados pessoais.
- Acrescentadas regressões para estilos, lint e ramo de prioridades; contratos de dados, senha, WhatsApp, fotos e isolamento preservados.
- Configuração externa/permissão do Pages permanece para continuidade separada, conforme solicitado.

## [1.14.0]

### Conclusão da etapa 3 — módulos ES
- Removidos o núcleo clássico `script.js` e a ponte de compatibilidade. Entrada passa a compor módulos com imports diretos, sem publicar estado/funções operacionais na janela.
- Separados estado efêmero, orçamento, registros/pagamento, agenda/comodato, diagnósticos/checklists, rascunho/restauração, fotos, histórico, mensagens/envios, PDFs/editor, backup e eventos de formulário.
- Configuração e utilitários passam a ES puros; ambiente do laboratório é declarado no HTML gerado, sem conceder acesso ou mudar chaves/dados. Guia retorna API à composição em vez de instalar global.
- Preservados locks/geração, cópias e clonagem de fotos por aba, ordem da limpeza, sequência de OS e revisão concorrente, links legados, senha fora da persistência e pipeline OnlyFiles → alternativas.
- Boot e vendor locais mantidos; erros de módulos essenciais mostram recuperação. Bibliotecas de PDF continuam resolvidas no diretório comum, inclusive sob prefixo Pages/laboratório.
- Testes existentes adaptados ao grafo novo. Instrumentação e substituições de dependências ficam exclusivamente nos testes; jsdom usa bundle em memória, navegador usa ES nativo. Acorn/esbuild são ferramentas de teste, não fazem parte do site/build publicado.
- Incluídas verificações de import sem DOM/efeitos, ausência de pontes/instrumentação na publicação e fluxos de navegador sem instrumentação nos dois ambientes.
- Validação local: 412 testes Node/jsdom e 81 Chromium aprovados, vendor sem diff, audit sem vulnerabilidades e build estático válido.
- Etapa 4 (ESLint, Prettier e organização dos estilos) permanece separada.

## [1.13.0]

### Refatoração incremental — etapa 3G
- Posse/preparação do rascunho extraídas para coordenador ES por documento, com snapshots imutáveis e dependências explícitas de IDs, Web Locks, repositório, JSON e detecção de link novo.
- Identidade, origem, geração e marca de posse deixam de ser variáveis lexicais soltas; núcleo consulta/atualiza o contrato, sem aliases antigos.
- Preservados nomes de locks, tentativa não bloqueante, até três candidatos, retenção até destruir o documento e cópia independente em falha/ausência de Locks. Sem prometer exclusividade no fallback.
- Identidade herdada só é retomada com marca legada e aquisição exclusiva; recuperação inválida restaura identidade/posse anteriores como antes. Chaves/dados, clonagem e guardas de geração preservados.
- Testes diretos cobrem estado isolado, falhas, tentativas e retenção; Chromium cobre abas duplicadas/reload nos dois ambientes e executor rejeitado. Boot/cache/allowlist/documentação atualizados.
- Clonagem de fotos, limpeza global, restauração de domínio, restante do estado, mensagens/PDFs e eventos continuam pendentes; etapa 3 ainda parcial.

## [1.12.0]

### Refatoração incremental — etapa 3F
- Coleta, validação e restauração dos campos de rascunho extraídas para módulo ES com documento, escape CSS e validadores/JSON explícitos; sem efeitos no import ou acesso a storage.
- Preservados grupos fields/radios/checks, limite de texto, validação dos registros atuais/cancelados e recebimentos, exclusão de senha/arquivos e compatibilidade do status Negada.
- Núcleo valida conteúdo antes de resetar o formulário/remover previews. Conteúdo inválido mantém o aviso/bloqueio e preserva o original; nenhum acesso técnico é concedido pelo rascunho.
- Testes diretos e Chromium cobrem round-trip, seletores escapados, controles externos, tipos/limites, validadores injetados e falha antes da alteração nos dois ambientes.
- Entrada/cache, boot, allowlist e plano atualizados. Estado do atendimento, posse/clonagem/limpeza, restauração de domínio, mensagens/PDFs e eventos continuam pendentes; etapa 3 ainda parcial.

## [1.11.0]

### Refatoração incremental — etapa 3E
- Repositório ES dos rascunhos textuais: chaves, leitura/fallback, listagem, cópia durável por aba, espelho opcional, geração e remoção seletiva com storage/JSON/sanitização explícitos.
- Fotos locais convertidas de script clássico para factory ES com IndexedDB/configuração injetados, mantendo bancos, versão, store, keyPath e API legados; sem abrir banco no import/construção.
- Entrada instala API de fotos antes do núcleo, sem duplicação clássica; allowlist/cache/boot e testes atualizados.
- Mantidos isolamento por aba/ambiente, guarda de geração dentro da transação, cópias inválidas e senha fora do rascunho; restauração sem upload.
- Testes diretos ampliados para cópia/espelho/sessão, quota, permissão, conteúdo inválido, geração alterada e repetição após erro de abertura.
- Coleta/validação/restauração, posse por Web Locks, clonagem de fotos, limpeza global e estado restante continuam no núcleo; etapa 3 ainda parcial.

## [1.10.0]

### Refatoração incremental — etapa 3D
- Contador durável de OS extraído para módulo ES com storage, chave legada, JSON, ano e cálculo do próximo número recebidos explicitamente. Sem leitura/escrita no import ou construção.
- Preservados máximos por ano e ambiente, leitura sem cache, reserva antes da gravação do histórico e bloqueio do contador corrompido; nenhum reset/migração das sequências.
- Gerar o próximo número continua sendo consulta, não reserva. Criação/gravação continuam sob Web Locks e verificação de revisão do núcleo, sem prometer atomicidade no fallback.
- Testes diretos cobrem virada do ano, isolamento, conteúdo inválido, limites e erros de acesso/gravação. Chromium cobre falha após reserva, concorrência, exclusão e reload nos dois ambientes.
- Boot, cache, allowlist/build e documentação incluem o módulo. Rascunhos, IndexedDB e estado restante permanecem para próximas entregas; etapa 3 ainda não concluída.

## [1.9.0]

### Refatoração incremental — etapa 3C
- Repositório ES do histórico com armazenamento, chave, validação, JSON e coordenação de locks injetados explicitamente; sem efeitos de DOM, rede ou storage no import.
- Cache por instância, comparação do conteúdo bruto, snapshots congelados e cópias profundas mutáveis preservados; nenhuma migração das chaves ou dos registros existentes.
- Validação, reserva prévia dos números e gravação mantêm a ordem anterior. Falhas de quota/permissão/contador não atualizam cache nem confirmam sucesso; recuperação continua explícita.
- Assinatura de revisão extraída sem alterar o algoritmo. Núcleo mantém conflitos da sessão, aviso único de falha, revisão otimista, contador e regras de domínio; Web Locks/fallback continuam com a mesma chave e sem prometer transação no fallback.
- Testes diretos cobrem isolamento, invalidação externa, cópias/snapshots, falhas, recuperação e locks. Entrada, cache, boot e publicação incluem o novo módulo.
- Extração parcial da persistência: rascunhos, IndexedDB, contador e estado restante do atendimento permanecem no núcleo para próximas entregas.

## [1.8.0]

### Refatoração incremental — etapa 3B
- Sessão ES por documento com snapshots imutáveis e ações explícitas para modo atual, acesso técnico, destino pendente e trava de envio; sem DOM, rede ou persistência no módulo.
- Fluxo guiado convertido para ES, inicializado explicitamente com leitura de estado e adaptadores de fotos/CPF. Removida a dependência dos bindings lexicais `modoAtual` e `enviando` do núcleo.
- Trava de envio adquirida de forma síncrona e liberada no `finally` existente. Validação da senha, regras de negócio, cancelamento do diálogo e ordem das transições preservados no núcleo.
- Rascunhos mantêm a chave legada de modo, sem serializar permissões, pendência ou trava. Sessões novas começam bloqueadas e independentes entre documentos.
- Guia continua opcional: falha no import mantém formulário completo; sessão ausente aciona erro essencial do boot. Build, cache e allowlist atualizados, sem duplicar o guia clássico.
- Estado do atendimento, persistência, mensagens/PDFs e eventos do núcleo seguem para próximas fatias; migração ES ainda parcial.

## [1.7.0]

### Refatoração incremental — etapa 3A
- Entrada ES nativa (`app-entry.mjs`) carrega os módulos antes do núcleo e, depois, o guia opcional.
- Definições fixas de triagem, hardware, fotos e calendários extraídas para `atendimento-dados.mjs`.
- Validação/formatação de links e transporte de fotos extraídos para módulos ES sem DOM; rede, multipart, temporizadores e cancelamento recebidos por dependências explícitas.
- Ponte transitória preserva consumidores, estados e testes do núcleo clássico, sem duplicar a implementação dos módulos.
- OnlyFiles e alternativas anteriores, prazos, cache, filas, mensagens, dados e isolamento mantidos. Servidor/allowlist/build suportam `.mjs`; falha no carregamento ES mantém recuperação de erro no boot.
- A migração integral de estado, persistência, eventos e PDFs ainda está pendente; esta é a primeira entrega da etapa 3, não a conversão completa do monólito.

## [1.6.0]

### Manutenção — etapa 2
- Laboratório gerado a partir do HTML e da política principais; removidas as cópias de scripts, estilos, logo, bibliotecas e configuração.
- Um único conjunto de assets compartilhados por caminhos relativos compatíveis com GitHub Pages; bibliotecas de PDF resolvidas pela localização do script.
- Histórico, rascunhos, contadores e bancos IndexedDB legados permanecem separados por ambiente. Falta de configuração de fotos impede abrir qualquer banco, em vez de assumir produção.
- Build e servidor usam o mesmo renderizador; testes cobrem geração, integridade dos assets, dados antigos e isolamento. Nenhum backend ou runtime Node necessário no site publicado.
- Mantido o pipeline OnlyFiles restaurado no commit anterior. Módulos ES e ferramentas de estilo/lint continuam para etapas futuras.

## [1.5.1]

Commit de restauração, incluído na publicação 1.6.0; não houve deploy separado desta versão.

### Alterado
- Por solicitação do responsável, restaurado o pipeline anterior: OnlyFiles primeiro (`expire=0`, retenção sem expiração solicitada, best-effort), seguido de Tmpfiles, Litterbox (72h solicitadas) e Catbox.
- CSP, política e testes restaurados para refletir os provedores reais. Não há garantia de permanência, privacidade dos links nem exclusão automática.
- Mantidos Node fixado, versionamento e verificações da etapa 1.

## [1.5.0]

### Segurança e privacidade
- Novos uploads somente para Litterbox (72 horas solicitadas) e Tmpfiles (alternativa temporária de aproximadamente uma hora, conforme o serviço).
- Removidos novos envios ao OnlyFiles e Catbox; nenhuma solicitação de retenção sem expiração. Falha dos serviços temporários interrompe o envio sem marcar o laudo como enviado.
- CSP restringe conexões aos dois destinos de upload; links legados continuam reconhecidos sem migração ou revogação de arquivos externos.
- Política de privacidade revisada, sem garantia de exclusão externa. Fotos permanecem locais até o envio explícito; normalização, nome genérico, timeout e ausência de credenciais preservados.

### Manutenção
- Node 22.22.3 fixado em `.nvmrc`, engines e lockfile; ambos os workflows usam `node-version-file`.
- Versões do pacote, lockfile, aplicação e laboratório alinhadas. Verificação automática bloqueia divergências de release, changelog e configuração do Node.
- Plano de refatoração incremental documentado; módulos ES, eliminação da duplicação, seletores, estilos e lint/format ainda não foram implementados nesta etapa.

## [1.4.12]

### Alterado
- Grafia da assistência padronizada como F5Tec na interface, mensagens e PDFs.
- Última publicação anterior ao alinhamento de versões; o pacote ainda declarava 1.4.0. Nenhuma reescrita de registros históricos.
