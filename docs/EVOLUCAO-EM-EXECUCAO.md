# Evolução consolidada — execução e testes

> **Publicado e conferido:** [Abrir homologação 1.20.0](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.20.0/). Deploy `48979785998` concluído com sucesso. O site principal permanece 1.18.4. As prévias de sandbox descritas abaixo são histórico e não devem ser usadas como acesso principal.



## Forma de trabalho confirmada

O responsável autorizou seguir com todos os blocos já alinhados, sem pedir nova autorização a cada etapa. A execução continua incremental por segurança, com objetivo de homologação integrada e entrega consolidada. Essa autorização não amplia o escopo, não muda as regras acordadas e não libera contratação paga, descarte de dados ou migração destrutiva por suposição.

Não há prazo de calendário confirmado para o conjunto inteiro. O acesso a testes parciais não significa que o sistema completo já esteja pronto.

## O que pode ser testado agora

**TESTAR AGORA — painel e operação 1.20.0**, porta **5185**: snapshot validado com **532 Node/JSDOM e 123 Chromium**, incluindo painel/filtros/contagens/valores e os blocos anteriores. Smoke nativo confirmou versão, painel presente, IMEI oculto e nenhum erro local de carregamento, sem instrumentação. A cópia abaixo foi mantida separadamente.

**TESTAR AGORA — homologação estável 1.19.0**, porta 5184 nesta conversa: cópia congelada do build dos blocos de aparelho/operação, independente do diretório de desenvolvimento. Validada anteriormente com 516 Node/JSDOM e 119 Chromium. Smoke nativo dessa cópia confirmou versão 1.19.0, ausência de erros locais de carregamento e ausência de instrumentação.

- Entrada sem IMEI digitável, estado e acessórios opcionais.
- Etapas normalizadas, parada/motivo/retomada, prazo e atraso.
- Persistência local, backup/importação desses dados.

[Guia de teste e cuidados](homologacao/COMO-TESTAR.md). [Três OS fictícias](homologacao/OS-DEMO-1190.json). Não há base real ou credencial de cliente nesses arquivos.

A prévia tem armazenamento separado pelo endereço. Não importa nem sincroniza o histórico do site público. É temporária e não deve ser a única cópia de dados. WhatsApp/uploads continuam reais se acionados explicitamente: usar apenas dados fictícios e não enviar material real durante experimentos.

## Estado da execução

O pedido posterior é de **entrega única de todos os blocos**, sem novo “segue”. [Status consolidado e pendências reais](CONSOLIDACAO-UNICA.md). Código 1.24.0 em consolidação interna. As evidências anteriores de 1.22.0 (552 Node/JSDOM e 131 Chromium) são históricas, não um substituto para retestar as novas mudanças. Ainda sem conclusão integral. [Validação 1.23.0](auditorias/1.23.0-consolidacao/RESULTADOS.md): 574 Node/JSDOM, 139 Chromium completos e 18 retestes finais aprovados, sem publicação.

| Frente | Estado |
| --- | --- |
| Etapa 0 — retestes QA | Aprovada localmente no snapshot 1.19.0; registros de evidência preservados |
| Entrada do aparelho | Estado/acessórios concluídos localmente; IMEI/série por foto, sem nova digitação |
| Etapas/parada/prazo | Concluídos localmente no snapshot 1.19.0; sem migração na leitura |
| Painel, contagem/valor e filtros | Concluído e validado localmente em 1.20.0, prévia 5185; fora da cópia anterior 1.19.0 |
| Evidências congeladas e mapeamento final da triagem | Snapshots de primeira confirmação local e termos versionados implementados em 1.23.0; [mapeamento das 13 perguntas documentado](MAPEAMENTO-TRIAGEM.md) em 1.24.0, sem reduzir bancada; aceite integrado pendente |
| Catálogo e complementos de itens/quantidade/desconto | Catálogo local validado em 1.21.0 (541 Node/JSDOM, 127 Chromium), ainda não publicado; quantidade/desconto integrados em 1.22.0, com aceite integrado pendente |
| Orçamento/PDF/assinatura e planilha completa | Desconto/CSV integrados; assinatura opcional, evidências e termos versionados em 1.23.0; sem resposta pública persistida antes da nuvem |
| Financeiro completo | Base local com quitação/repasse/caixa/manuais; 1.23.0 adiciona backup completo, correções de erros auditadas, conciliação legada, filtro sem receber e proteção contra exclusão individual. Aceite integrado/concorrência/nuvem pendentes; não publicado |
| Login/nuvem/RLS/sincronização/portal/perfis | Implementação local 1.24.0 com RLS/RPC/roles e frontend; SQL/REST/Auth exercitados com PostgreSQL local e Chromium. Migração Supabase aplicada, 18 tabelas/RLS e aceite SQL transacional remoto aprovado; login HTTP real ainda não comprovado; [pré-requisitos](NUVEM-OPERACAO.md) |
| Agenda/importação/avisos | CSV/XLSX com mapeamento, agenda no backup v2, bases sincronizáveis e avisos internos implementados localmente em 1.24.0; regressão final em execução |
| Homologação integrada final | Pendente; não substituída por testes parciais |
| Merge/deploy consolidado | Não realizado; último deploy anteriormente confirmado: 1.18.4 |

## Critério de liberação de uma nova prévia

1. Exercitar os recursos novos com OS fictícia e registrar cenário/ambiente/evidências/limitações.
2. Passar nos controles de código e regressões aplicáveis; controles completos sobre o snapshot final antes de merge/publicação.
3. Verificar a prévia real, sem instrumentação de teste, sem confundir build com publicação ou mocks com entrega WhatsApp/upload/sincronização.
4. Disponibilizar o snapshot identificado sem substituir silenciosamente uma cópia que o responsável esteja testando.
5. Para produção, confirmar deploy e versão pública antes de declarar publicado e fornecer o link atualizado.

## Decisões que continuam valendo

O [checklist mestre](CHECKLIST-ACEITE-EVOLUCAO.md) é a fonte detalhada de escopo/aceite. Aprovação não é pagamento; quitação na entrega por Pix/dinheiro/cartão; cartão aprovado quita o cliente pelo total e o repasse da operadora é separado. Não introduzir trava técnica de entrega por pagamento sem decisão explícita. Senha do aparelho continua transitória. Comodato próprio conforme autorização e sem estoque/unidade obrigatória; PC sem reserva e com 19 testes.

Os blocos futuros não incluem estoque, cobrança automática, NFS-e ou outras evoluções não autorizadas. Divergências de regra ou decisões externas que afetem custo, privacidade ou perda de dados exigem alinhamento específico, não aprovação rotineira de cada bloco de código.
