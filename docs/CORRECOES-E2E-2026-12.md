# Correções da auditoria E2E — dezembro/2026

## Escopo autorizado

Tratamento dos nove achados da simulação E2E: QC-01 a QC-06 e QA-01 a QA-03. Aplicação permanece estática, sem backend, autenticação real ou consulta bancária. IDs, valores legados de status e chaves existentes de armazenamento foram preservados.

## Alterações para teste operacional

1. **Histórico/encerramento:** o seletor não permite pular aprovação nem concluir uma OS sem os requisitos de saída. O salvamento de status terminal também valida as mesmas invariantes. Uma reabertura para orçamento permite corrigir a OS, sem apagar os pagamentos.
2. **Taxa de diagnóstico:** a decisão de cobrar ou isentar é persistida em `workflow.decisaoTaxaDiagnostico`. Renderizar, trocar de aba, recarregar ou reabrir não pode recolocar uma taxa isenta. Alterações financeiras continuam exigindo nova aprovação.
3. **Termos:** o check-in registra referência, versão e data da declaração de aceite. O link transporta essa referência como declaração não autenticada e não marca o checkbox da assistência em nome do cliente. Mensagens e PDFs não anunciam aceite inexistente. Nenhuma senha é incluída nessa referência, link, histórico ou rascunho.
4. **Desistência anterior ao recebimento (removida em 2026-12):** a opção e a rota administrativa foram removidas; selecionar Cancelado agora usa o fluxo normal de cancelamento, com checklist de saída, laudo e devolução. A taxa de diagnóstico não é mais isenta automaticamente. `mensagemDesistencia()` e `pendenciaDesistencia()` permanecem apenas para leitura de OS antigas que já usavam essa rota.
5. **Deslocamento:** ao cobrar, selecionar explicitamente Arroio do Sal (R$ 30 fixos) ou outra cidade (km de ida × 2 × tarifa). Na modalidade fixa, km é desabilitado e pode estar vazio. Não há geocodificação por endereço. Taxas já salvas não são recalculadas ao simplesmente abrir um histórico antigo.
6. **Pagamentos (revisado por solicitação operacional):** não há lançamento/conferência de recebimentos na interface nem bloqueio por saldo para encerrar. Parcelamento/recebimentos são geridos externamente na maquininha, banco ou caixa. Valores, forma de pagamento e aprovação do orçamento permanecem. Registros anteriores de recebimentos/estornos são preservados em histórico, rascunho e backup, sem afirmar quitação ou saldo nas mensagens/PDFs.
7. **Comodato/ocorrências:** o reserva é controlado pela descrição e fotos, sem identificador único (patrimônio/IMEI), kit ou checkbox de entrega física na aba 2. Na saída, avaria, aparelho não testado/não ligando exigem resolução documentada antes de encerrar/liberar unidade. Eventual cobrança é serviço adicional na aba 3, com nova aprovação; não é criada automaticamente por uma observação.
8. **Reserva local (removido em 2026-12):** não há mais controle de unicidade por identificador — duas OS podem ter comodato disponível sem conflito, e o controle passa a ser pela descrição e fotos. `validarReservaLocal()` e `unidadeComodato()` foram removidos. A exclusão de OS com comodato não devolvido continua bloqueada (`comodatoLiberado()`). OS antigas com identificador/kit/entrega salvos continuam legíveis e importáveis.
9. **Histórico de atendimento:** a mensagem final não é mais um resumo e sim o histórico completo do atendimento, com nº da OS e datas de abertura/encerramento no cabeçalho, resposta ao orçamento e aprovação financeira explícitas, itens adiados, taxas discriminadas, prioridades e observações, garantia contada a partir do encerramento (+90 dias), confirmação de aparelho testado (a evidência do aceite e o texto dos termos agora são enviados em mensagem exclusiva pelo novo botão). Usa apenas o agendamento consolidado da coleta, sem repetir proposta ainda “aguardando aceite” depois de já confirmada. A ocorrência do comodato aparece conforme o registro real. O histórico com avaliação Google inclui links de todas as fotos do atendimento por categoria (entrada/saída do cliente, entrega/devolução do comodato). Fotos legadas adicionais sem identificação são incluídas como tal, sem atribuição inventada. Não há seção de valores recebidos/saldo, pois pagamentos ainda não são registrados no sistema.

## Persistência e compatibilidade

Novos campos opcionais ficam em `os.workflow`, validados por `utils.js`. Recebimentos têm ID, valor inteiro em centavos, forma, data e vínculo de estorno quando aplicável. Alterações de pagamento usam a trava do histórico quando o navegador oferece Web Locks. Recebimento com falha de gravação não deve aparecer como registrado apenas na tela.

Rascunho continua em `f5tec_os_rascunho_v1`; histórico em `f5tec_os_history_v1`; fotos em IndexedDB `f5tec_fotos_rascunho_v1`. Reiniciar limpa explicitamente os campos ocultos de decisão/referência/recebimentos, evitando herança entre clientes. C1 e JSON de links antigos continuam legíveis; C2 preserva os índices existentes e acrescenta a referência de aceite no final.

O controle de unidades por identificador foi removido em 2026-12 (ver item 8); o controle atual é pela descrição e fotos, sem sincronização entre dispositivos. Não se deduz IMEI a partir de fotos. A proteção de abas continua visual.

## Regressões automatizadas

- `tests/workflow-integridade.test.cjs`: encerramento, isenção, declaração de aceite, remoção da desistência administrativa (com compatibilidade legada), deslocamento, recebimentos, estorno, persistência, cobrança extra, avaria, remoção da unicidade local do reserva e schema de importação.
- `tests/browser/workflow-integridade.spec.cjs`: histórico real, remoção da desistência, encerramento sem confirmação financeira com avaria documentada e 11 links por categoria, registro de comodato sem identificador único, declaração por link, gate de recebimento e dropdown de status.
- `tests/ajustes-recebimento-fotos-filtro.test.cjs`: recebimento após agenda, bloqueio no balcão, persistência do recebimento explícito, fotos categorizadas/legadas/substituídas e filtro select.
- Suíte anterior mantida; fixtures de aparelho já recebido agora confirmam esse recebimento explicitamente.

WhatsApp e fronteira de upload permanecem interceptados nos testes de fluxo. Passar nesses testes não comprova envio/entrega de mensagens ou upload de produção. PDFs reais continuam cobertos pela suíte Chromium existente.

## Resultado da validação anterior (PR21)

- `npm run check`: 262 testes aprovados, zero falhas.
- `npm run test:browser`: 13 cenários Chromium aprovados, inclusive PDF real A4/58/80 mm.
- Simulação adicional cliente/assistência em contextos separados: 20 mensagens capturadas; atendimento normal R$ 500 concluído e mantido após F5; recusa/devolução local R$ 80 concluída; desistência anterior à coleta R$ 0 encerrada como Cancelado. Zero erros JavaScript não tratados e nenhuma chamada HTTPS externa registrada nesse ensaio.
- `npm run build`: aprovado; `npm audit --audit-level=high`: zero vulnerabilidades; `git diff --check`: aprovado.

Os valores são de personas fictícias. Mensagens e uploads foram interceptados, sem envio real ou comprovação de recebimento bancário.

## Ajustes operacionais posteriores à PR21

- Confirmação “Aparelho do cliente recebido fisicamente na bancada” após a agenda de coleta, antes das fotos/checklist. Agenda aceita sozinha não libera a bancada. No balcão, a marcação também é obrigatória. Desmarcar volta a bloquear. O status de agendamento continua independente dessa confirmação.
- O campo opcional `workflow.confirmacaoRecebimentoExplicita` distingue a regra nova. OS antigas com evidência física já registrada (fotos de entrada/checklist) continuam operáveis; não se presume recebimento de uma OS apenas agendada. Uma confirmação explicitamente desmarcada na regra nova não é inferida de fotos antigas. Chaves de armazenamento e IDs preservados.
- Recebimentos e confirmação de pagamento saem do fluxo visível e dos requisitos de encerramento; dados antigos não são apagados. A aprovação de valores do orçamento continua independente.
- Apenas o envio final passa a incluir todas as categorias de fotos. Envios separados de diagnóstico, laudo de saída e comodato conservam suas respectivas fotos. O pipeline de links públicos, cache e tratamento de falhas continua o existente. Preparação local não faz upload; falha em qualquer link impede declarar o resumo completo.
- Aba 5 usa um único select “Filtrar por status”, com Todos e os status existentes; preserva seleção, teclado e foco. O seletor de alteração de status de cada OS não foi removido.

### Validação desta revisão operacional

- `npm run check`: **279/279** aprovados (inclui 14 testes novos do histórico de encerramento).
- Chromium via `npm run test:browser`: **14/14** aprovados, incluindo acessibilidade/layout, gate de recebimento e histórico final com avaliação Google + **11 links nas quatro categorias**, sem recebimentos financeiros lançados.
- `npm run build`: aprovado; `npm audit --audit-level=high`: **zero vulnerabilidades**; `git diff --check`: aprovado.
- Links/upload e WhatsApp simulados nessa validação, sem envio/upload externo real. A simulação adicional de 20 mensagens acima pertence à PR21, não foi repetida nesta revisão.
