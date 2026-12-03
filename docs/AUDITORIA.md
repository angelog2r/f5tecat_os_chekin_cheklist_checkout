# Auditoria técnica — F5TEC OS

> Registro histórico da revisão 1.3.0. Em alteração posterior, o responsável escolheu restaurar links públicos de fotos iniciados pelo clique em enviar, sem confirmação extra (Catbox/Tmpfiles/0x0.st), conforme solicitação posterior. As afirmações abaixo sobre ausência de uploads públicos descrevem a versão auditada, não o comportamento atual. Consulte `ENCERRAMENTO.md` e a política de privacidade atual.
>
> Atualização de manutenção (03/12/2026): o snapshot `Backup/` citado nesta auditoria foi removido da árvore ativa; os commits antigos permanecem no histórico Git. As referências ao diretório abaixo registram o estado e os riscos avaliados na revisão original.

**Data:** 03/12/2026 · **Versão revisada:** 1.3.0  
**Escopo:** código da aplicação estática na raiz, configuração, dependências, testes, documentação e publicação recomendada. `Backup/` foi identificado como legado e preservado; suas falhas não foram corrigidas. A infraestrutura de produção, dispositivos dos usuários, mensagens já enviadas e processos da empresa não foram auditados.

## 1. Conclusão executiva

Foram corrigidos riscos de desbloqueio automático por link, compartilhamento de fotos em hospedagens públicas, persistência de credenciais do aparelho em novas gravações, duplicação de eventos, validação insuficiente de backups e problemas de navegação/semântica acessível. Foram adicionados testes de integração DOM, segurança, acessibilidade automatizada e servidor, além de CI e build com lista explícita de arquivos públicos.

**A aplicação continua sendo local e sem autenticação real. Não é adequada, na arquitetura atual, a ambientes multiusuário que exijam segregação e confidencialidade entre operadores.** O hash público e o bloqueio visual das abas não representam autorização, proteção do armazenamento ou verificação de identidade.

Esta revisão **não declara conformidade integral, certificação ISO, homologação WCAG ou adequação jurídica**. Não existe uma auditoria de código capaz de comprovar atendimento a “todas as normas e ISOs”. A aplicabilidade depende do serviço, do contexto de uso e dos processos organizacionais. Não foram examinados integralmente os textos normativos de acesso restrito nem produzidas evidências de certificação.

## 2. Referências e limites de aplicação

| Referência | Aspectos considerados | O que ainda não foi comprovado |
| --- | --- | --- |
| HTML e WAI-ARIA/APG | Relações entre abas/painéis, rótulos, grupos, estados, diálogos e foco | Comportamento em todas as combinações navegador/tecnologia assistiva |
| WCAG 2.2, objetivo AA | Estrutura e relações (1.3.1), teclado (2.1.1), foco/ordem (2.4.3/2.4.7), rótulos (3.3.2), nome/papel/valor (4.1.2) | Contraste, reflow, foco não encoberto, tamanho/spacing dos alvos, todos os critérios e fluxos completos |
| ISO/IEC 25010 | Manutenibilidade, confiabilidade, segurança, testabilidade e interação | Avaliação formal de qualidade do produto e métricas completas |
| ISO/IEC 27001 e 27002 | Redução de exposição de dados, dependências controladas, validação de entrada e recuperação | SGSI, análise formal de riscos, declaração de aplicabilidade, gestão de incidentes e auditoria organizacional |
| ISO/IEC 27701 | Minimização, transparência e gestão de cópias | Sistema de gestão de privacidade, registros de tratamento e responsabilidades formalizadas |
| ISO 9241-171 | Princípios gerais de acessibilidade de software | Avaliação ergonômica/usabilidade com usuários e tecnologias assistivas |
| LGPD | Minimização de credenciais, descrição de armazenamento/compartilhamento e exclusão local | Base legal por finalidade, retenção, atendimento de direitos, contratos e parecer jurídico |
| OWASP, como boas práticas | Redução de superfícies XSS, política de conteúdo e entrada não confiável | Pentest, verificação ASVS completa, proteção de backend e controles de produção |

Referências de consulta: [WCAG 2.2](https://www.w3.org/TR/WCAG22/), [padrão de abas APG](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/), [HTML](https://html.spec.whatwg.org/), [OWASP](https://owasp.org/), [LGPD](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm). Estes links identificam as referências; não representam consulta jurídica ou verificação de todas as exigências durante esta execução. Normas ABNT e obrigações setoriais adicionais devem ser selecionadas por profissional conforme o contexto de uso.

## 3. Achados corrigidos ou mitigados

Severidades são classificações técnicas desta revisão, não pontuações CVSS nem laudo de exploração.

| ID | Severidade original | Evidência e impacto | Tratamento implementado |
| --- | --- | --- | --- |
| SEC-01 | Alta | `carregarDadosDaURL()` marcava abas como desbloqueadas ao processar conteúdo externo | Link passa a solicitar o bloqueio visual normalmente; nenhum parâmetro concede desbloqueio. Teste de regressão |
| SEC-02 | Alta | Fallback enviava fotos a três hospedagens públicas, sem confirmação específica desse destino | Removido upload público e permissões correspondentes da CSP. Fallback é download manual; cancelar não conclui o envio |
| PRI-01 | Alta | Senha e padrão do aparelho eram incluídos em histórico, rascunho e link | Campo opcional; removidos das novas gravações e links; sanitização de registros/rascunhos legados ao ler e exportar. Cópias antigas no disco não são eliminadas automaticamente |
| SEC-03 | Alta | Importação aceitava qualquer objeto com `numero` e podia importar parcialmente listas inválidas | Validação integral, rejeição de duplicações, tipos inválidos, valores não finitos, fotos remotas e chaves perigosas; limites de tamanho/complexidade |
| REL-01 | Alta | Falha em `localStorage.setItem` era absorvida e o fluxo podia prosseguir como salvo | Erro de gravação propagado; número da nova OS só é atribuído à sessão após persistência bem-sucedida; teste de quota |
| REL-02 | Alta | Falha de leitura retornava lista vazia sem aviso, permitindo risco de sobrescrita posterior | Aviso de histórico inválido e bloqueio de gravação normal. Importação explícita permite recuperar, preservando original em download |
| SEC-04 | Média | Execução inline permitida e bibliotecas carregadas de CDNs em cada visita | Eventos inline removidos, `script-src 'self'`, bibliotecas locais, versões exatas, lockfile e licenças; jsPDF atualizado para 4.2.1 |
| PRI-02 | Média | Links continham dados em query, suscetíveis a registros de URL e referência | Novos links usam fragmento, removem senha, a página limpa o payload da barra de endereço e usa `no-referrer`. Não é criptografia |
| REL-03 | Média | Handlers no HTML e no JS coexistiam; diversas ações podiam executar duas vezes | Vinculação única via `addEventListener`, com IDs que faltavam no HTML restaurados; regressão de adicionar item |
| A11Y-01 | Média | Estado inicial das abas sem roving tabindex, mudança de etapa ao pressionar setas e painel de cadastro incompleto | Uma parada inicial, setas/Home/End movem foco e Enter/Espaço ativam; cadastro agrupa dados, triagem e termos no mesmo painel |
| A11Y-02 | Média | `role=grid` no calendário sem estrutura de linhas/células nem interação de grid | Semântica de grupo de botões nativos, nomes de datas completos e foco restaurado no dia após renderização |
| A11Y-03 | Média | Previews de fotos sem alternativa e estados visuais de padrão/filtro sem estado programático | Texto alternativo e `aria-pressed` nos controles de padrão/filtros |
| A11Y-04 | Média | Regra posterior de campos removia outline; fechamento de diálogos não tinha limpeza uniforme | Foco reforçado após regras específicas, limpeza/restauração de foco em `close` e remoção de estado de erro da senha |
| A11Y-05 | Baixa | Rolagem suave programática desconsiderava preferência de movimento reduzido | Chamadas de rolagem respeitam `prefers-reduced-motion` |
| PRI-03 | Média | Limpeza do histórico deixava rascunho e atendimento, que podiam repor dados | “Limpar dados locais” remove histórico e rascunho, limpa formulário/memória e cancela salvamento pendente |
| VAL-01 | Média | Parser numérico aceitava expoentes, hexadecimais e Infinity; parcelas fracionárias/ilimitadas | Gramática decimal explícita, normalização de total inválido e parcelas inteiras entre 1 e 18; numeração ignora sufixos inválidos |
| OPS-01 | Média | Execução com servidor genérico da raiz podia expor `.git`, Backup e dependências | Servidor por lista permitida e build `dist/`; teste de negação de arquivos internos. Publicação existente precisa ser reconfigurada separadamente |
| QUA-01 | Média | Apenas 16 testes de funções/configuração; CI citada no README não existia no checkout | Suíte ampliada, workflow adicionado, documentação corrigida e dependências reproduzíveis |
| DOC-01 | Média | Comentários/política confundiam SHA-256 e escape HTML com conformidade/segurança integral | Declarações corrigidas; limitações de acesso, armazenamento, bases legais e canal de privacidade explicitadas |

## 4. Riscos residuais e plano de ação

### P0 — Resolver antes de uso que dependa de confidencialidade multiusuário

1. **Autenticação e autorização reais.** Criar backend com sessão segura, controle de perfis e verificação server-side em cada operação. Uma senha curta cujo hash está no código público é recuperável e contornável. A configuração legada foi preservada por compatibilidade; trocá-la por outra senha no cliente não resolve o problema.
2. **Termos jurídicos e identidade fiscal.** O número hoje rotulado como CNPJ tem formato de CPF (11 dígitos). Validar a identificação correta sem inventar outro cadastro. Os termos contêm referência a “Art. 1.263, inciso III”, presunção de abandono/venda após 90 dias, imunidades de responsabilidade, invalidação automática de garantia e afirmação de validade legal integral do aceite. Estas cláusulas **não foram homologadas nem reescritas como parecer jurídico**; exigem revisão especializada antes de produção. A declaração de equipamento testado também deve corresponder à etapa real do atendimento, não ser presumida no cadastro.
3. **Publicação do legado.** Publicar apenas `dist/`. Hospedagens ainda apontadas para um checkout histórico que contenha `/Backup/` podem continuar expondo os comportamentos antigos. O build atual publica uma lista permitida, mas nenhuma hospedagem externa foi alterada nesta sessão.

### P1 — Privacidade, operação e acessibilidade

4. **Dados em localStorage e backups são legíveis.** Definir retenção, proteção do dispositivo, acesso operacional, descarte, restauração e armazenamento seguro. Remover credenciais de cópias antigas e mensagens exige procedimento próprio. O download de recuperação de arquivo corrompido preserva o original, inclusive possíveis segredos.
5. **Links ainda contêm dados pessoais.** Quem recebe pode decodificá-los e alterá-los; não possuem assinatura, autorização nem expiração. Migrar para referências opacas com permissão/validade no backend. Links antigos por query podem já ter sido registrados pelo servidor antes da limpeza no navegador.
6. **Comprovação de envio não existe.** Abrir WhatsApp ou concluir compartilhamento nativo é repasse ao aplicativo, não confirmação de entrega/leitura. Os estados não devem ser tratados como evidência de comunicação ou aceite jurídico. Validar manualmente os fluxos e definir confirmação operacional.
7. **Acessibilidade em navegador real.** Executar o roteiro abaixo com usuários/tecnologias assistivas. Os testes axe no jsdom não cobrem todos os estados condicionais nem verificam layout/contraste. Nenhuma declaração de conformidade AA deve ser feita com base apenas nesses testes.
8. **PDF acessível.** Os PDFs existentes não foram convertidos para PDF marcado nem validados em PDF/UA. Verificar ordem de leitura, tabelas, alternativas e extração textual. Oferecer alternativa HTML acessível quando necessário.
9. **Hospedagem segura.** Configurar HTTPS, headers por HTTP (incluindo `frame-ancestors` de acordo com a política de incorporação), HSTS quando apropriado, monitoramento e controle de deploy. CSP em meta não substitui todos os headers. O servidor de desenvolvimento não é uma solução de produção; não bloqueia iframe para manter compatibilidade com preview.
10. **Gestão LGPD.** Confirmar bases legais, responsável/encarregado quando aplicável, retenção por finalidade, operadores, transferências, resposta a incidentes e processo verificável de direitos. O botão local não executa exclusão em outros dispositivos, downloads ou serviços externos.

### P2 — Evolução de qualidade

11. **Modularização.** `script.js` permanece extenso e com estado global. Separar armazenamento, fluxos, calendário, compartilhamento e PDF em módulos em mudanças pequenas, com testes. Evitar uma reescrita ampla sem validar a operação real.
12. **Precisão financeira e limites.** Migrar cálculo de dinheiro para centavos/decimal e definir limites de negócio; revisar arredondamento, soma de parcelas e valores extremos. A validação introduzida não é uma auditoria contábil.
13. **Volumes e concorrência.** localStorage tem quota variável, fotos são volumosas e não há transações multiaba nem prevenção robusta de colisão de números de OS entre dispositivos. Planejar armazenamento estruturado/backend e estratégia de identificação única.
14. **Entradas custosas.** Há limites de comprimento/complexidade para backups e links; limites pós-descompressão não são garantia contra consumo transitório de recursos por payloads comprimidos. Considerar processamento isolado com orçamento de tempo/memória para entradas externas. Validar também tamanho e dimensões de fotos antes de decodificar.
15. **Agenda.** A interface informa segunda a sábado, mas não há validação completa de dias de funcionamento/feriados/capacidade. Unificar as regras de agenda e cobrir casos de domingo, mudança de dia e fuso, sem presumir política comercial não confirmada.
16. **Dependências e cadeia de suprimentos.** Revisar periodicamente avisos, licenças e atualizações. `npm audit` sem avisos não prova ausência de vulnerabilidades, sobretudo em bibliotecas antigas como qrcodejs. CI adicionada precisa executar no GitHub e ser configurada como verificação obrigatória quando adequado.

## 5. Evidências automatizadas

Ambiente desta execução: Node 22.22.3. Não foram feitos uploads de imagens de clientes, envio de mensagens, alterações na hospedagem ou consultas a dados de apps conectados.

| Verificação | Resultado local |
| --- | --- |
| Base anterior | 16 testes de configuração/utilitários passaram |
| `npm run check` na versão revisada | 39 testes aprovados, incluindo sintaxe JS, utilitários, importação, sanitização, falhas de quota, limpeza, links, compartilhamento e servidor |
| axe-core 4.14.1 + jsdom 31.0.1 | Sem violações nas verificações executadas da página inicial, política e painéis de diagnóstico, orçamento, checkout e histórico nos estados de teste |
| Contraste no axe | Desativado explicitamente: jsdom não tem layout/renderização suficientes |
| `npm audit` | 0 vulnerabilidades conhecidas reportadas nesta execução; não equivale a pentest |
| `npm run vendor` | Assets locais reproduzidos das versões instaladas e licenças copiadas |
| `npm run build` | Artefato gerado por lista permitida, sem `.git`, Backup, testes ou node_modules |
| `git diff --check` | Sem erros de whitespace |
| CI remota | Workflow criado, não executado nesta sessão; sem push/PR/deploy |

As simulações DOM substituem APIs ausentes como diálogo nativo e rolagem. Elas verificam lógica e estrutura, **não** contenção nativa de foco, layout, pop-ups, permissões, disponibilidade de criptografia do navegador, decodificação real de todas as imagens ou impressão.

## 6. Roteiro manual obrigatório antes de liberar

Use somente dados fictícios, em Chrome/Firefox e Safari quando disponível, com Android/iOS para compartilhamento.

- [ ] Percorrer cadastro → diagnóstico → orçamento → checkout → histórico, com aprovação, reprovação, cancelamento, acessórios, entrega e comodato.
- [ ] Testar teclado sem mouse: skip link, Tab/Shift+Tab, setas/Home/End nas abas, Enter/Espaço para ativar, controles de padrão e calendário.
- [ ] Nos diálogos, testar Escape, cancelamento, senha errada/correta, foco contido e retorno ao acionador. Conferir anúncio de erros.
- [ ] Usar NVDA/Firefox ou Chrome e VoiceOver/Safari: nomes de campos, obrigatoriedade, grupos, estados, calendário, erros e mensagens de status.
- [ ] Medir contraste de textos e controles em todos os estados; validar modo de alto contraste/forced-colors e preferência de movimento reduzido.
- [ ] Zoom 200%/400%, viewport 320 CSS px, orientação, ampliação de texto e espaçamento de texto. Verificar foco não encoberto e ausência de perda de conteúdo.
- [ ] Conferir nomes/alternativas de fotos, finalidade dos campos e ausência de dependência exclusiva de cor.
- [ ] Testar salvar/restaurar com fotos, quota excedida, armazenamento bloqueado, modo privado, recarga, navegação externa e múltiplas abas.
- [ ] Exportar/importar backup válido, vazio, duplicado, malformado, de versão antiga e no limite de tamanho. Verificar download de preservação antes de substituir.
- [ ] Testar compartilhamento nativo autorizado/cancelado e fallback manual, sem upload para hospedagem pública. Confirmar destinatário, arquivos e mensagem.
- [ ] Gerar PDF A4 e 58mm com/sem fotos, conferir valores, acentos, quebras e impressão; avaliar acessibilidade do documento.
- [ ] Abrir links novos e antigos com dados fictícios; confirmar ausência de senha, solicitação de bloqueio visual e remoção de payload da barra.
- [ ] Após “Limpar dados locais”, recarregar e verificar ausência de dados pessoais no formulário/rascunho; tratar separadamente cópias e mensagens externas.
- [ ] Na hospedagem de homologação, confirmar indisponibilidade de `.git`, `Backup/` e arquivos internos; verificar HTTPS, CSP e headers na resposta real.

## 7. Publicação e preservação

Não houve commit, push, merge ou deploy naquela revisão. Naquele estado, `Backup/` e as regras de preços/contato foram preservados; a versão foi alinhada para 1.3.0. A nota de manutenção acima registra a remoção posterior do snapshot legado da árvore ativa.

Antes de atualizar uma instalação com dados reais: obter backup protegido, testar a migração em ambiente separado com dados fictícios/anonimizados, executar os testes manuais e aprovar a política de retenção e os textos jurídicos. Publique somente o artefato `dist/` após essas validações.
