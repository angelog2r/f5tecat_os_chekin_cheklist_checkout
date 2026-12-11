# Auditoria QA/QC — F5Tec 1.18.3

**Data de referência:** 03/12/2026 · **Escopo:** atendimento simulado como cliente e técnico, revisão de estrutura, testes e recomendações.

> **Somente diagnóstico. Nenhuma correção, mudança de versão, commit, push, PR ou publicação foi realizada nesta auditoria.** Foram adicionados apenas este relatório e suas evidências locais. O build foi preparado em `dist/`, sem implantação.

## 1. Parecer executivo

**O fluxo principal de atendimento funcionou nos cenários locais executados, mas a versão não deve ser considerada livre de falhas.** Os testes exploratórios encontraram **quatro ocorrências de defeito, em três grupos**: duas relacionadas à mesma fragilidade de datas/garantia, uma de validação cadastral no editor PDF e uma de divergência entre status visual e persistido.

**Recomendação:** corrigir e retestar os problemas de garantia e validação antes de uma próxima publicação. Corrigir também o retorno visual do seletor de status. Até lá, não tratar uma reimpressão de PDF como operação neutra sobre o cadastro/datas.

| ID | Ocorrência reproduzida | Severidade | Prioridade proposta |
|---|---|---|---|
| F01 | Gerar PDF, mesmo sem editar campos, altera a data usada como encerramento e desloca a garantia | Alta | P1 |
| F02 | Editor PDF grava CPF/telefone inválidos e permite esvaziar nome | Alta: integridade cadastral | P1 |
| F03 | Transição de status recusada deixa o seletor exibindo o status que não foi salvo | Média | P1 |
| F04 | Mudar de Concluído para Entregue recalcula garantia a partir da atualização | Alta | P1 |

F01/F04 compartilham a dependência de `atualizadoEm` como base da garantia; não são duas causas independentes. Não foi identificada falha crítica nos ensaios realizados; isso não equivale a certificação de segurança ou ausência de outros defeitos.

### Resultado dos controles executados

| Controle | Resultado nesta auditoria |
|---|---|
| `npm run check` | **Aprovado: 459/459 testes Node**, sem falhas/pulados; inclui configuração, ESLint, Prettier e sintaxe de 56 scripts/módulos publicados |
| `npm run test:browser` | **Aprovado: 105/105 cenários Chromium**, em 21,6 minutos, sem falhas |
| `npm run build` | **Aprovado**, geração local da allowlist em `dist/`, sem publicação |
| `npm audit --audit-level=high --json` | **Zero vulnerabilidades conhecidas reportadas**; não substitui pentest |
| Jornadas extras de cliente | Smartphone e PC/Notebook concluídos no grafo nativo sem instrumentação de módulos; janela WhatsApp substituída para capturar mensagem sem enviar |
| Jornada técnica extra | Atendimento Smartphone completo em Chromium, com fixture inicial e adaptadores locais para mensagens/fotos |
| Probes adicionais | Seis ensaios de domínio: quatro ocorrências de falha, uma observação de recuperação e uma regra para decisão de produto |
| Benchmark | Executado com 500/1.000/2.000 OS sintéticas; dados e limites na seção 8 |

**Importante:** os testes existentes passaram onde indicado, mas não cobriam todas as combinações reproduzidas aqui. Em especial, testar o bloqueio do encerramento incompleto não garante que o seletor volte ao valor salvo depois do erro.

## 2. Base auditada e método

- Versão `1.18.3`, HEAD `223c286f6442ca7c7ce34c04338b448dfcf42c24`.
- Branch mantida: `arena/e5d30b66-f5tecat-os-chekin-cheklist-che`.
- `origin/main` consultada: `ede59d912aea58b0ece091526cc8548566160827`. O diff de conteúdo entre ela e o HEAD estava vazio antes da auditoria. São commits diferentes com a mesma árvore de conteúdo.
- Node `22.22.3`, npm `10.9.8`, Chromium headless `158.0.8127.0`, Playwright `1.65.2`, jsdom `31.0.1` e axe-core `4.14.1`.
- Ensaios em servidor local com prefixo `/f5tec-pages/`, incluindo raiz e variante `/dark-tech/` nas suítes existentes. Nenhuma OS real de produção foi acessada para teste.
- Dados fictícios, imagens mínimas sintéticas e contextos de navegador isolados. WhatsApp capturado/substituído; chamadas HTTPS externas dos ensaios de navegador bloqueadas. A consulta de vulnerabilidades usou o registry npm.
- Parte dos testes usa bindings instrumentados para controlar estado e falhas. Os testes identificados como nativos usam o grafo público intacto. A jornada técnica complementar combina cliques na interface com carga de fixture e preenchimentos programáticos; não é uma alegação de atendimento manual de ponta a ponta por uma pessoa.
- **Relógio:** a sandbox registrou timestamps em `2026-12-11`, divergentes da data de referência da sessão, `2026-12-03`. Mantive os valores brutos para rastreabilidade. As conclusões de garantia dependem da mudança da base temporal, não da exatidão desse relógio. Eles não representam datas de atendimento real.

### Critérios usados

**QA:** revisão das regras, arquitetura, contratos, prevenção de regressões e lacunas da cobertura.

**QC:** execução de testes, jornadas positivas/negativas, inspeção de persistência, recarga, download PDF local e comparação entre resultado esperado e observado.

Severidade alta = alteração de dado relevante/garantia ou cadastro inválido persistido; média = informação operacional enganosa sem corrupção comprovada do status; baixa = conveniência/documentação. Prioridade é sugestão, não autorização de implementação.

## 3. Estrutura e fluxo entendidos

### Arquitetura

```text
HTML / Dark Tech
  → boot.js + app-entry.mjs
  → modules/aplicacao.mjs (composição explícita)
  → módulos de domínio/interface
       ├─ sessão, acesso e navegação
       ├─ atendimento, checklists e diagnóstico
       ├─ registros, orçamento, pagamento e escolhas
       ├─ agenda, comodato e checkout
       ├─ histórico, revisões e numeração
       ├─ rascunhos e fotos locais
       └─ mensagens, PDFs, links e backup
```

- Site estático, módulos ES nativos, sem backend de atendimento ou banco central do sistema. Node é ferramenta de desenvolvimento/teste/build, não requisito do site publicado.
- `localStorage`: histórico, contadores e rascunhos textuais, com validação e cópias defensivas. Fotos de rascunho também usam IndexedDB. A posse de rascunho é separada por aba; recarga tenta recuperar a própria cópia.
- Há revisões e travas nas operações de atendimento/edição, detecção de conflito entre abas e preservação da sequência anual. Não é uma transação distribuída nem sincronização entre aparelhos.
- O guia organiza as perguntas; falhar o guia mantém o formulário completo. Falhar módulo essencial impede inicialização parcial e oferece recuperação.
- PDFs/QR usam bibliotecas locais carregadas sob demanda. Build copia apenas a allowlist pública; não empacota dados locais do operador nem este relatório.
- Upload de fotos ocorre no preparo explícito do laudo/envio: OnlyFiles → Tmpfiles → Litterbox → Catbox, com tentativas e validações locais. A disponibilidade real dos provedores não foi comprovada.

### Fluxo operacional

1. **Cliente — aba 1:** identificação/CPF/telefones → tipo → marca/modelo/cor → modalidade de atendimento → senha em memória → defeito/triagem → comodato quando aplicável → aceite → preparo de mensagem e link.
2. **Técnico — aba 2:** acesso protegido visualmente → proposta/resposta de agenda, quando necessária → recebimento físico → fotos/bancada → checklist/diagnóstico → pré-orçamento. Agenda aceita sozinha não equivale a aparelho recebido.
3. **Orçamento — aba 3:** revisar itens e valores → pagamento/parcelamento → apresentação ao cliente → resposta e aprovação separadas. Alterações relevantes invalidam aprovações; recusa permite voltar a editar, sem apagar o diagnóstico original.
4. **Saída — aba 4:** fotos → serviços realizados → checklist → laudo antecipado → entrega/retirada e agenda → conferência final → pergunta explícita sobre comprovante PDF. Não é exigida confirmação de recebimento de pagamento para encerrar.
5. **Histórico — aba 5:** consulta/filtro/paginação, status, cadastro, PDF e backup. Termos completos têm envio próprio no checkout; após seu preparo/abertura o fluxo vai ao histórico.

O status descreve o andamento local. Abrir WhatsApp não é prova de mensagem enviada, aprovação autenticada, leitura ou entrega física.

## 4. Jornadas simuladas

### 4.1 Cliente — Smartphone

Percorri o guia nativo em viewport 390×844, usando nome/telefone fictícios, CPF `0`, aparelho Smartphone e senha sintética.

**Observado:** 20 etapas na configuração escolhida; Tipo veio antes de Marca/Modelo/Cor; perguntas de triagem e comodato apareceram; aceite permitiu preparar a mensagem; foi salva uma única OS como `Pré-Check-in Recebido`. Nenhum erro JavaScript foi capturado nessa jornada.

A senha apareceu na mensagem destinada à assistência, mas não no histórico nem no link técnico. Em outro contexto, o link restaurou o cliente, manteve a senha vazia e **não liberou a permissão técnica**. Isso verifica ausência nos locais inspecionados, não segurança de uma conta WhatsApp real.

### 4.2 Cliente — PC/Notebook

Mesma jornada nativa, selecionando `PC / Notebook`.

**Observado:** 19 etapas na configuração escolhida, sem a pergunta de comodato; criação de uma OS, restauração dos dados e restrição de acesso técnico funcionaram. Não confundir essas 19 etapas do guia com os **19 itens de checklist funcional** do produto.

### 4.3 Técnico — atendimento Smartphone completo

A partir de uma OS fictícia de pré-check-in, o ensaio complementar realizou:

| Etapa | Resultado local |
|---|---|
| Confirmar recebimento, fotos de entrada, checklist com bateria em defeito | `Laudo Preliminar Concluído` |
| Precificar bateria e mão de obra: R$ 150,00 cada | Base de R$ 300,00 |
| Preparar diagnóstico/pré-orçamento | `Em Orçamento`; mensagem ofereceu até 18 vezes |
| Escolher cartão em 18x e preparar orçamento final | `Orçamento Final Enviado`; taxa configurada de 28,7%, total formatável em R$ 386,10, 18× R$ 21,45 |
| Registrar aprovação | `Em Manutenção`; checkout liberado |
| Fotos de saída, testes, serviços e laudo antecipado | `Check-out Concluído`, antes de escolher agenda final |
| Retirada na loja, agenda confirmada, conferência Sim, PDF Não | `Concluído`, sem controlar recebimento de pagamento |
| Preparar termos completos separadamente | Histórico aberto; mesma OS preservada |
| Editar telefone pelo editor cadastral e recarregar | Telefone persistiu; status Concluído e quantidade de uma OS preservados |

Foram capturadas seis mensagens, **não enviadas**. Upload retornou endereços `example.invalid` pelo adaptador local; não prova hospedagem. Fotos sintéticas iguais foram deduplicadas nos dados locais, comportamento esperado. O total bruto em ponto flutuante foi `386.09999999999997`; não foi observado erro no valor final de centavos desse caso. Sugestão de robustez financeira na seção 9.

Uma primeira tentativa do ensaio parou corretamente por faltar valor da mão de obra; o preenchimento do harness foi ajustado e a jornada repetida com sucesso. Não foi tratada como defeito da aplicação.

### 4.4 Jornadas alternativas e negativas das suítes

A execução ampla inclui cancelamento/devolução sem reparo com **Não verdadeiro**, orçamento recusado/edição, defeitos adiados por escolha, agenda de coleta/entrega, comodato com avaria/devolução, PC sem reserva, dupla chamada, restauração, conflitos entre abas e falhas de armazenamento. A matriz abaixo distingue a cobertura automatizada desses cenários das três jornadas exploratórias complementares.

## 5. Matriz de cobertura

| Área | Exercitado | Evidência / limite |
|---|---|---|
| Inicialização e guia | Falta de módulos, fallback sem guia, boot/apresentação, grafo público | Node + Chromium; não simula todas as falhas de rede de produção |
| Cadastro | CPF 0/inválidos, telefone, ordem do aparelho, correção de OS encerrada | Passes existentes; editor PDF revelou rota de validação divergente |
| Acesso/link público | Bloqueio de abas, link sem senha/permissão, declaração de aceite | Não equivale a autenticação nem assinatura digital |
| Smartphone/PC | Troca imediata de checklist/fotos, PC sem comodato, restauração | Raiz e Dark Tech nas suítes; não aparelho físico |
| Bancada/agenda | Recebimento explícito, proposta/aceite/recusa, fotos inertes antes do recebimento | Simulação local com eventos de interface |
| Diagnóstico/orçamento | Itens automáticos, custos, reenvio, escolhas, invalidação da aprovação | Cálculos locais; liberação de 18x na maquininha não foi testada |
| Cancelamento | Não explícito aceito; omissão bloqueada; defeitos preservados; não duplicar OS | Não obriga afirmar que o aparelho voltou a funcionar |
| Comodato | Disponibilidade, fotos, reutilização, devolução/avaria e bloqueios | Identificação por descrição/fotos; não há controle de estoque com ID único |
| Saída | Laudo antes da agenda, conferências, fotos, serviços, retirada/tele-entrega | Sem recebimento de pagamento como trava de encerramento |
| PDF/comprovante | Solicitação Sim/Não, A4/58mm, PDF histórico A4/58/80mm, fotos/paginação | Biblioteca e documentos locais reais; não impressão em equipamento físico |
| Histórico | Busca com acentos, paginação, filtros, edição, status e conflitos | Encontrada divergência visual após transição negada |
| Recuperação | Rascunho após refresh, abas duplicadas, foto local, corrupção/quota e backup | Falhas injetadas e armazenamento de navegador; não ensaio de desastre em aparelho real |
| Segurança | CSP, validação/importação, URLs autorizadas, sanitização e senha não persistida | Não pentest completo; nenhuma promessa de autenticação server-side |
| Acessibilidade/layout | axe e ausência de overflow nas cinco abas, larguras de 320 a 1440px conforme teste, raiz/Dark Tech | Não certifica WCAG; leitor de tela e navegação humana integral não testados |
| Fotos/WhatsApp | Normalização, fila, fallback de provedores, erro sem laudo incompleto e trava de envio | Transporte simulado; sem upload, envio ou retenção reais |

Os nomes e resultados individuais das suítes concluídas constam em `evidencias/check.txt` e `evidencias/browser.txt`. Cobertura de cenários não é porcentagem de cobertura de linhas; não foi gerado relatório de instrumentação de cobertura.

## 6. Defeitos reproduzidos e reprodução

### F01 — PDF altera encerramento/garantia sem mudança do usuário

**Severidade alta / P1.** Confirmado em jsdom e corroborado pelo caminho real de interface/download em Chromium.

1. Usar OS encerrada, status Concluído, `atualizadoEm = 2026-11-03T10:00:00Z`.
2. Consultar a garantia calculada: `2027-02-01T10:00:00Z`.
3. Abrir PDF e acionar **Salvar e Gerar**, sem alterar campos.
4. Ler novamente histórico/data de garantia.

**Esperado:** reemitir documento não muda encerramento nem os 90 dias contados do fechamento.

**Obtido no probe sem edições:** `atualizadoEm` mudou para `2026-12-11T18:47:41.267Z`; garantia passou para `2027-03-11T18:47:41.267Z`. Nesse probe a geração PDF foi substituída por função inerte, mas leitura/regra/persistência foram reais. No ensaio Chromium houve download A4 real de **211.289 bytes**, que também mostrou a mudança de datas (nesse segundo ensaio foram alterados CPF/telefone para testar F02).

**Causa localizada:** `modules/aplicacao/pdf-editor.mjs`, `aplicarEdicaoPDF`, atribui `atual.atualizadoEm = new Date().toISOString()` em toda aplicação; `modules/aplicacao/mensagens.mjs`, `calcularDataGarantia` e `secaoHistoricoAtendimento`, interpretam a atualização como base temporal de encerramento.

**Impacto:** prorrogação indevida da garantia e histórico com encerramento aparente incorreto. Não é perda de OS, mas quebra de integridade temporal.

**Proposta, não aplicada:** separar a data de encerramento da data de atualização; não mutar a OS numa simples emissão; definir migração conservadora, sem inventar datas para registros antigos. Teste futuro deve comparar objeto persistido e prazo antes/depois de gerar PDF A4 e térmico, com e sem edições.

Evidências: [probes](evidencias/probes.json), [Chromium](evidencias/browser-exploratorio.json), [PDF local](evidencias/pdf-exploratorio.pdf), [tela após PDF](evidencias/apos-pdf-edicao.png).

### F02 — Editor PDF ignora validações cadastrais usadas em outras telas

**Severidade alta de integridade / P1.** Não é alegação de exploração remota.

1. Abrir PDF de uma OS existente.
2. Informar CPF `11111111111`, telefone `123` e, no probe de domínio, nome vazio.
3. Acionar Salvar e Gerar.
4. Consultar o histórico persistido.

**Esperado:** nome obrigatório e CPF/telefone submetidos às mesmas regras do cadastro, preservando a exceção de CPF `0`.

**Obtido:** o probe gravou os três valores inválidos; os validadores retornaram falso para CPF/telefone. No Chromium, CPF/telefone inválidos também foram persistidos e foi baixado PDF real.

**Causa localizada:** `aplicarEdicaoPDF` lê os campos e persiste sem usar as guardas de cadastro; o validador estrutural do histórico não substitui essas regras de preenchimento. O editor **Editar cadastro**, diferente deste, valida e preserva as datas corretamente nos testes.

**Impacto:** contato inválido para mensagens posteriores, documento inconsistente e divergência de qualidade entre duas formas de editar a mesma OS.

**Proposta, não aplicada:** compartilhar validação de cadastro entre caminhos; bloquear gravação inválida com mensagem acessível; manter alteração de pagamento exclusivamente na aba 3. Testar nome vazio, CPF 0/válido/inválido, telefones e ausência de mutação em caso de erro.

Evidências: [probes](evidencias/probes.json) e [download real/estado persistido](evidencias/browser-exploratorio.json). O PDF guardado é sintético e contém valores intencionalmente inválidos para esta prova, não cadastro real.

### F03 — Seletor mantém status recusado na tela

**Severidade média / P1.** Confirmado em jsdom e Chromium.

1. Abrir no histórico uma OS incompleta em Em Diagnóstico.
2. Selecionar Concluído.
3. Observar o alerta de pendências e consultar o valor salvo.

**Esperado:** bloquear a transição e restaurar o seletor ao status persistido.

**Obtido:** alerta correto de aprovação/laudo/agenda/checklist/fotos pendentes; histórico continuou **Em Diagnóstico**, mas o seletor exibiu **Concluído / OS Encerrada (Concluída)**. O bloqueio de integridade funcionou; o retorno visual não.

**Causa localizada:** `historico-interface.mjs` liga `onchange` a `executarAcao`; o tratamento do erro mostra alerta, sem restaurar seleção/re-renderizar o card após rejeição. A correção anterior de `defaultSelected` para reset do formulário não cobre esta rejeição.

**Impacto:** operador pode achar que encerrou a OS ao olhar o seletor, embora o dado salvo esteja protegido.

**Proposta, não aplicada:** retornar o seletor ao valor persistido após qualquer falha de transição e manter o foco; testar negação por cada guarda e consistência após fechar o alerta/recarregar.

Evidências: [captura](evidencias/status-rejeitado.png), [estado visual versus salvo](evidencias/browser-exploratorio.json). A fixture dessa captura não tinha data de criação; o texto de data inválida visível nela não foi contado como defeito novo de dados válidos.

### F04 — Concluído → Entregue desloca o início da garantia

**Severidade alta / P1.** Reproduzido em domínio/jsdom; não repetido por clique em Chromium nesta auditoria.

1. Usar OS Concluído com todas as pendências atendidas e fechamento em 03/11/2026.
2. Alterar status para Entregue em data posterior.
3. Comparar a garantia calculada.

**Obtido:** status Entregue persistiu e a garantia mudou de `2027-02-01` para `2027-03-11`, usando a atualização do status.

**Esperado conforme a regra vigente:** 90 dias a partir do fechamento, sem reiniciar por atualização administrativa. Se o produto decidir contar da entrega, a regra precisa ser explícita e uniforme; não fazer isso implicitamente por `atualizadoEm`.

**Causa localizada:** `historico-acoes.mjs`, `alterarStatusOS`, atualiza o timestamp; `calcularDataGarantia` usa esse campo para Concluído/Cancelado/Entregue. Mesma fragilidade de F01.

**Proposta, não aplicada:** incluir transições pós-fechamento na correção da base temporal; testar Concluído → Entregue, edição cadastral, PDF e mudanças sem efeito operacional. Evidência: [probes](evidencias/probes.json).

## 7. Observações e riscos — não confundir com falhas confirmadas

| Item | Evidência e avaliação | Recomendação |
|---|---|---|
| PDF falha depois de salvar | Falha de geração injetada: telefone já tinha sido salvo e editor estava fechado quando ocorreu o erro. O botão diz Salvar e Gerar; não classifiquei como corrupção/transação inválida | Distinguir “dados salvos” de “PDF não gerado” e oferecer repetir a geração sem repetir alterações/datas |
| Reparo parcial e pergunta final | Com Aprovado e defeitos adiados, responder Não à pergunta de pleno funcionamento bloqueia saída; cancelamento permite Não. Comportamento atual é testado | Validar redação/escopo para reparo parcial. Não exigir que técnico declare funcionamento pleno se o combinado preserva defeitos; qualquer mudança de regra precisa de aprovação |
| Bloqueio técnico no frontend | Senha/hash e configuração públicos; acesso visual não é autenticação. Isso já está declarado na política | Usar aparelho/perfil protegido. Autenticação real exigiria projeto próprio de backend/identidade, não simples ajuste visual |
| Armazenamento e backup | Histórico/backups não criptografados; sem sincronização central. Limpar dados do navegador, perda do aparelho ou quota afetam disponibilidade | Rotina de backup, acesso restrito e teste periódico de restauração; avaliar criptografia com gestão real de chaves, se desejado |
| Importação substitutiva/concorrência | Import valida e pede confirmação, baixa cópia anterior e substitui histórico; no módulo não há uma trava explícita envolvendo toda a interação de confirmação. Não reproduzi perda por corrida nessa operação | Ensaio específico importação × edição/exclusão simultâneas, inclusive retomada após confirmação; não presumir que locks de salvarOS cobrem toda ação |
| Backup pré-importação | Código dispara download antes de substituir, mas não atesta que o operador guardou/abriu o arquivo | Instrução operacional e ensaio de restauração do arquivo baixado; não prometer recuperação só porque a âncora de download foi acionada |
| Fotos públicas e retenção externa | Política declara links públicos, possíveis dados IMEI, fallback e retenção best-effort; limpar local não apaga cópia externa | Minimização de dados, autorização do titular e processo de tratamento de links/exclusão; revisar periodicamente fornecedores. Não reintroduzir confirmação extra no fluxo sem aprovação |
| WhatsApp e aceite | `wa.me` prepara/abre mensagem. Retorno local não confirma envio, leitura, autoria ou aceite autenticado | Rótulos e registros devem distinguir “preparado/aberto” de “recebido/aceito”; validação operacional humana quando necessário |
| Comodato sem ID de ativo | Descrição/fotos permitem registrar aparelhos semelhantes em abas diferentes; existe teste que documenta a regra | Caso queira controle de estoque/reserva exclusiva, propor projeto separado com identificação única; não é defeito novo contra a regra atual |
| Datas dependem do relógio local | A própria sandbox demonstrou divergência de relógio; sistema estático não oferece carimbo confiável de servidor | Testar fuso, virada de ano, data inválida e relógio alterado; não tratar timestamps locais como prova temporal autenticada |
| Cálculo com Number | Apareceu resíduo binário no total bruto do caso 18x; centavos finais desse caso foram corretos | Considerar centavos inteiros/aritmética decimal e casos-limite de arredondamento antes de refatorar. Não alterar taxas atuais sem requisito |

Não foi detectado vazamento real para terceiros nesta auditoria; nenhum upload foi realizado. A avaliação de privacidade acima é técnica e operacional, não parecer jurídico de conformidade LGPD.

## 8. Desempenho observado

Benchmark do grafo nativo com 500/1.000/2.000 OS pequenas, sem fotos grandes, viewport 390×844, rede externa bloqueada, sem throttling de CPU. Uma amostra por tamanho; houve suíte Chromium concorrente, portanto **não é baseline isolado nem comparação de versões**.

| OS | JSON aproximado | Leitura fria | 100 leituras com cópia | Primeira renderização | Busca p95 do pequeno conjunto |
|---:|---:|---:|---:|---:|---:|
| 500 | 282 kB | 25,1 ms | 60,1 ms | 14,7 ms | 5,8 ms |
| 1.000 | 563 kB | 33,0 ms | 117,9 ms | 13,0 ms | 0,7 ms |
| 2.000 | 1.128 kB | 37,5 ms | 229,4 ms | 21,9 ms | 5,1 ms |

jsPDF não estava carregado no boot e não houve recurso PDF solicitado nesse ponto. FCP observado: 108 ms, que **não** é tempo para terminar a apresentação visual nem SLA.

A busca mede trabalho síncrono depois do debounce, excluindo os 150 ms intencionais. O p95 é o máximo de somente 16 termos nessa coleta. Render repetido estável aproveita cards/cache; não representa criar milhares de cards. `cardsMontados` no JSON é contado após o último termo de busca, não o total de registros nem o tamanho da página inicial.

Primeira tentativa do benchmark na URL instrumentada falhou porque o import nativo acessou configuração não inicializada desse outro grafo; foi repetido com `?sem-instrumentacao=1`, com sucesso. Isso foi limitação de execução do harness, não defeito do site público. Resultado: [benchmark.json](evidencias/benchmark.json).

## 9. Melhorias sugeridas e ordem de trabalho — dependem de autorização

### P1 — Integridade e retorno operacional

1. **Desacoplar encerramento, atualização e garantia**, cobrindo F01/F04 e dados antigos de forma conservadora.
2. **Unificar validação cadastral** nos editores sem transformar geração PDF em alteração financeira ou apagar snapshots originais.
3. **Restaurar status visual após rejeição**, sem enfraquecer nenhuma guarda de encerramento.
4. Adicionar regressões para os quatro casos, incluindo observação do estado salvo depois do erro, não apenas a presença do alerta.

### P2 — Recuperação e cobertura

5. Melhorar retorno de falha parcial do PDF, com tentativa novamente e preservação clara do que foi salvo.
6. Definir a pergunta de funcionamento pleno para reparo parcial/defeitos adiados, mantendo resposta verdadeira e a separação do cancelamento.
7. Testar backup exportado → arquivo → importação em contexto novo, com fotos, quota, dados corrompidos e concorrência; formalizar rotina operacional.
8. Ampliar jornadas nativas longas de cliente → técnico → saída, reduzindo dependência de bindings instrumentados nas asserções finais.
9. Executar Safari/iPhone, Android real e Firefox; teclado/leitor de tela; câmera/fotos reais autorizadas; Web Share/download e impressão térmica.
10. Avaliar cálculos financeiros com centavos inteiros e matriz de 1–18 parcelas, limites, desconto e arredondamento — sem introduzir controle de recebimento de pagamento.

### P3 — Operação e manutenção

11. Revisar documentação arquitetural: o título ainda cita a etapa/versão 1.14.0, embora a aplicação seja 1.18.3; deixar claro o que é referência histórica.
12. Manter mapa de transições/invariantes e rastrear testes por regra, especialmente após edições por caminhos alternativos (cadastro, PDF, status, importação).
13. Registrar política operacional de backup, acesso ao aparelho, mensagens e fotos já publicadas; monitorar alterações dos provedores sem prometer retenção.

Não proponho redesenhar as cinco abas, mudar IDs/names/storage, trocar o default Smartphone, alterar os 19 testes funcionais, remover OnlyFiles ou exigir confirmação/pagamento extra. Qualquer evolução deve preservar os padrões já aprovados.

## 10. Limitações e itens não homologados

- Esta é uma auditoria ampla por cenários, **não “testar todas as combinações possíveis”**. Não houve fuzzing prolongado, pentest externo, teste de carga multiusuário, cobertura de linhas completa ou avaliação jurídica.
- Não foram enviados WhatsApps, fotos, e-mails, arquivos públicos ou dados de clientes reais. Não se comprovou CORS, disponibilidade, duração/remoção de links ou políticas reais de upload dos provedores.
- Não foi homologada entrega/recebimento de mensagem ou PDF pelo WhatsApp; `wa.me` não anexa arquivo por si só. Web Share e diferenças de navegador exigem validação real.
- Não houve Safari/Firefox, leitor de tela humano, telefone/câmera física, impressora térmica ou maquininha. Viewport mobile não é um Android/iPhone real.
- Corrupção/quota/concorrência foram testadas nos cenários automatizados existentes, não em todas as ordens possíveis de eventos, panes do sistema ou falha de disco.
- PDFs reais foram gerados em navegador local; impressão/legibilidade física de todas as páginas não foi homologada.
- O benchmark usa registros leves, não valida limite prático com milhares de fotos nem estabelece SLA.
- A auditoria funcional foi local sobre conteúdo equivalente à produção consultada no Git. Não houve teste destrutivo nem escrita no site publicado.

## 11. Evidências e reprodução

Diretório: [`evidencias/`](evidencias/).

- `ambiente.json`: versão, commits, ferramenta e ressalva de relógio.
- `check.txt`, `browser.txt`, `build.txt`, `npm-audit.json`: controles completos desta execução.
- `probes.json`: seis ensaios de domínio e resultados literais.
- `browser-exploratorio.json`: jornadas nativas Smartphone/PC, status visual e PDF real.
- `tecnico.json`: etapas, valores e OS sintética ao fim do atendimento; inclui imagens mínimas em base64, sem foto real.
- `benchmark.json`: medidas brutas.
- `*.png`: capturas locais de cliente, histórico, checkout e falhas.
- `pdf-exploratorio.pdf`: documento real de teste, **não usar como comprovante de cliente**.
- `*.cjs.txt`: scripts exploratórios arquivados como texto, fora do código publicado. Dependem das ferramentas deste ambiente; não são testes integrados ao projeto. Para repetir, copiar para `.cache/qa-auditoria-1.18.3/` com extensão `.cjs` e executar na raiz, com o servidor exclusivo de teste na porta 5174. Chromium/caminho de bibliotecas devem ser adaptados ao ambiente. Não iniciar um segundo servidor nessa porta se a suíte já estiver usando-a.

Comandos de verificação usados:

```sh
npm run check
LD_LIBRARY_PATH=/tmp/al2023/lib PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium npm run test:browser
npm run build
npm audit --audit-level=high --json
LD_LIBRARY_PATH=/tmp/al2023/lib PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium BENCH_URL='http://127.0.0.1:5174/f5tec-pages/?sem-instrumentacao=1' node scripts/benchmark-historico.cjs resultado.json
```

**Decisão pendente do responsável:** aprovar quais correções investigar/implementar e em qual ordem. Este relatório não autoriza alteração nem publicação. Para uma próxima entrega, exigir regressões dos achados, gates completos novamente e aprovação explícita da publicação.
