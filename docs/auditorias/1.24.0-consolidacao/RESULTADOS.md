# Consolidação técnica 1.24.0 — resultados e limites

## Identidade do código

- Aplicação e SQL: commit `256a87df89032b116d35e51819572d1db00b8e72`.
- Jornada integrada de contratos e ajuste da expectativa do grafo ES: `dd41211`.
- O portal tem entry próprio: não deve ser carregado junto ao sistema técnico. A expectativa antiga contava incorretamente esse módulo como obrigatório na página principal; o reteste exige também que o portal **não** seja carregado ali.
- Teste adicional de migração/retorno: `tests/browser/nuvem-migracao.spec.cjs`; sem alteração dos 101 arquivos públicos em relação a `dd41211`.

## Controles observados

| Controle | Resultado observado |
| --- | --- |
| Node/JSDOM/PostgreSQL local do snapshot da aplicação | 617 testes aprovados; sem falha, cancelamento ou skip |
| Jornada única adicional de dados | 1 teste aprovado; entrada/evidências, etapa/parada/prazo, resposta pública, cartão 18x, crédito líquido sem duplicação, encerramento, CSV, backup/restauração e dois caches no mesmo PostgreSQL |
| Chromium completo local | 142 aprovados; 1 expectativa antiga do grafo falhou; causa e correção acima, sem ocultar a execução com falha |
| Reteste Chromium do grafo + migração/retorno nos dois ambientes | 3 aprovados: grafo corrigido; migração na página principal e Dark Tech |
| Nuvem no Chromium completo | 2 cenários aprovados, incluindo fotos de entrada/saída entre contextos, bases, portal/comentários, revogação e arquivamento com backup |
| Node do publicador/arquivamento | Incluído nos 617: preservação de publicação, namespaces, foto em cache cloud, proteção financeira e recuperação de resposta perdida |
| Build/lint/formatação/sintaxe/check-project | Aprovados |
| Dependências | Auditoria com zero vulnerabilidades |
| SQL real no Supabase | Aprovado: 18 tabelas/RLS, 26 funções iguais ao contrato local e aceite transacional de três papéis/dez recusas; fixtures revertidas |
| CI completo do snapshot `dd41211` | Qualidade e Pages aprovados; 143 Chromium completos aprovados (anotação do Actions), check completo incluindo a jornada adicional aprovado |
| Publicação isolada/gateway HTTP | Aprovados: artefato anterior preservado byte a byte, smoke nativo dos ambientes, Auth público configurado, tabela/RPC autenticada recusadas ao anônimo e token público inválido recusado |

Evidência durável: [Qualidade 49004904178](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/49004904178) e [Pages 49004906658](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/49004906658), ambos SUCCESS no commit `dd41211ed48363dd03a93e6c340ade57dc5b9c80`. O Pages registrou **143 passed (12.2m)**. Os logs locais ficam em `.cache/nuvem/` (não versionados). O download dos logs completos do Actions foi bloqueado pela rede do sandbox; os estados dos jobs/steps e a anotação de testes foram lidos pela API/CLI, sem inventar conteúdo de log.

Conferência pública posterior: [1.24.0 principal](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.24.0/) e [Dark Tech](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.24.0/dark-tech/) exibem 1.24.0; `config.mjs` da homologação usa `f5tec_homologacao_1240_*`. A raiz pública continua com configuração 1.18.4/chaves originais e o teste 1.20.0 continua acessível. A comparação byte a byte foi feita no CI contra a publicação completa anterior, não deduzida só da versão visível. Uma suíte local com falha não é descrita como execução totalmente verde; o reteste corrigido é distinguido.

## Matriz de escopo e evidência

| Bloco autorizado | Implementação/evidência técnica |
| --- | --- |
| Entrada, aparelho, acessórios e triagem | Código consolidado; suites `aparelho-entrada`, `pc-notebook`, `dark-tech-guiado`, `agendamento-comodato-acessorios`, `evidencias`; [mapa das 13 informações](../../MAPEAMENTO-TRIAGEM.md). IMEI/série por foto, sem novo campo digitável ou OCR |
| Evidências/termos/assinatura | Snapshots preservados, senha/padrão excluídos, assinatura opcional vinculada ao conteúdo; suites `evidencias`, `assinatura`, `qaqc-garantia-pdf` e backup completo. Desenho/nome não é identidade autenticada |
| Etapa/parada/prazo/painel | Suites `operacao-os`, `painel-os` e jornada integrada; pré-check-in não confirma recebimento e mudança de etapa não ignora guardas do fluxo normal |
| Catálogo/itens/desconto | CRUD/cópia/importação local, sincronizador de bases; suites `catalogo`, `consolidacao-financeira`, `financeiro` e jornada integrada. Sem estoque; foto de catálogo é URL HTTPS |
| Orçamento/PDF | PDFs reais nos formatos exercitados pela regressão, itens/descontos/termos/evidências e assinatura; aprovação não cria quitação |
| Financeiro | Quitação integral Pix/dinheiro/cartão até 18x; repasse previsto separado de crédito efetivo; correções com original, manuais/CSV, dívida sem cartão já quitado. Suites `financeiro`, `financeiro-preservacao`, `nuvem-financeiro` e jornada integrada |
| Exportação/backup | CSV de dados, backup completo v2 com agenda e compatibilidade v1, imagens e restauração em contexto isolado. Suites `backup-completo` Node/Chromium; bytes de fotos conferidos, journal/CAS e contador monotônico |
| Nuvem/migração/sincronização | Cache isolado por projeto/empresa/usuário/papel, backup antes da cópia, origem intacta e retorno, OS/fotos/documentos e bases com revisões independentes, fila/journal/recibos. Dois contextos Chromium e PostgreSQL local; aceite SQL adicional remoto |
| Perfis/RLS | Administrador; técnico sem Financeiro/configurações; atendente recebe, sem excluir/configurações. Recusas observadas no PostgreSQL remoto, não só botões ocultos |
| Portal/comentários | Token com hash/validade/revogação, projeção positiva, valores ausentes quando ocultos, resposta por revisão, conversa e avaliação; comentários internos em contrato separado, fora do portal/documento da OS |
| Agenda/importação/avisos | CSV/XLSX com limites, mapeamento/prévia/erros, deduplicação e cópia somente em atendimento novo; agenda no backup. Avisos internos derivados de prazo/parada, sem notificação externa prometida |
| Regressões permanentes | Comodato sem estoque/unidade exclusiva, garantia +90 dias, CPF zero/telefones/contador, fechamento como histórico, PC sem reserva, senha só em memória, marca F5 Tec e distinção aprovação/quitação/repasse |

## O que estes resultados não comprovam

1. Cadastro/confirmação por email e login GoTrue de uma conta real controlada pelo responsável. Não se inventou senha/conta operacional nem se desativou confirmação para aprovar teste.
2. Sincronização em dois aparelhos **físicos**, retenção de navegador em uso prolongado, entrega/recebimento de WhatsApp, impressão em impressora física ou crédito bancário real. Dois contextos Chromium são contextos independentes, não aparelhos reais.
3. Mesclagem automática de conflitos, sincronização global transacional de todas as bases, armazenamento criptografado do cache, assinatura digital autenticada, estoque, feriados bancários inferidos, cobrança ou emissão fiscal.

O backup abrange dados salvos; rascunhos/anexos não salvos, tokens e bytes remotos das fotos do catálogo ficam fora. A migração é cópia explícita, não descarte da origem. A aprovação pública permanece evento conferível pela equipe, sem criar dinheiro ou pular etapas.

A conclusão técnica e a publicação de homologação não autorizam marcar como aprovado um aceite operacional ainda não observado. O checklist mestre continua sendo a autoridade de aceite; os itens que exigem a conta/dispositivo/operação do responsável devem ser testados sem compartilhar senhas no chat.
