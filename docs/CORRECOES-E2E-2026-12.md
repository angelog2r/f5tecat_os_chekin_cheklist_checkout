# Correções da auditoria E2E — dezembro/2026

## Escopo autorizado

Tratamento dos nove achados da simulação E2E: QC-01 a QC-06 e QA-01 a QA-03. Aplicação permanece estática, sem backend, autenticação real ou consulta bancária. IDs, valores legados de status e chaves existentes de armazenamento foram preservados.

## Alterações para teste operacional

1. **Histórico/encerramento:** o seletor não permite pular aprovação nem concluir uma OS sem os requisitos de saída. O salvamento de status terminal também valida as mesmas invariantes. Uma reabertura para orçamento permite corrigir a OS, sem apagar os pagamentos.
2. **Taxa de diagnóstico:** a decisão de cobrar ou isentar é persistida em `workflow.decisaoTaxaDiagnostico`. Renderizar, trocar de aba, recarregar ou reabrir não pode recolocar uma taxa isenta. Alterações financeiras continuam exigindo nova aprovação.
3. **Termos:** o check-in registra referência, versão e data da declaração de aceite. O link transporta essa referência como declaração não autenticada e não marca o checkbox da assistência em nome do cliente. Mensagens e PDFs não anunciam aceite inexistente. Nenhuma senha é incluída nessa referência, link, histórico ou rascunho.
4. **Desistência anterior ao recebimento:** na aba 3, marcar a opção própria e selecionar Cancelado permite preparar comprovante administrativo e encerrar sem fotos/checklist de um aparelho não recebido. Não inventa diagnóstico nem taxa de diagnóstico. Deslocamento efetivamente realizado pode ser registrado. Evidências de recebimento, checklist, fotos do aparelho ou entrega física do reserva impedem usar essa rota. Reserva apenas agendada é liberada ao encerrar a desistência.
5. **Deslocamento:** ao cobrar, selecionar explicitamente Arroio do Sal (R$ 30 fixos) ou outra cidade (km de ida × 2 × tarifa). Na modalidade fixa, km é desabilitado e pode estar vazio. Não há geocodificação por endereço. Taxas já salvas não são recalculadas ao simplesmente abrir um histórico antigo.
6. **Pagamentos:** na aba 4, informar cada recebimento, sua forma e clicar em Registrar. Os valores são somados em centavos e persistidos na OS/rascunho; saldo pendente impede encerrar. Estornar mantém o original e cria lançamento inverso, uma única vez. Não é possível registrar valor negativo, fração de centavo ou recebimento acima do saldo. Para lançar/estornar em OS encerrada, reabrir primeiro. O checkbox de conferência não substitui os lançamentos. Registros antigos sem detalhamento permanecem legíveis; não se presume que um antigo “recebido ou combinado” prove dinheiro recebido.
7. **Comodato/ocorrências:** identificar patrimônio/IMEI do reserva e kit na aba 2; distinguir agendamento de entrega física. Na saída, avaria, aparelho não testado/não ligando ou kit incompleto exigem resolução documentada antes de encerrar/liberar unidade. Eventual cobrança é serviço adicional na aba 3, com nova aprovação; não é criada automaticamente por uma observação.
8. **Reserva local:** o mesmo identificador não pode ficar vinculado a duas OS abertas. A gravação verifica conflitos sob Web Locks quando disponível; fallback mantém revisão otimista. Recolhimento com ocorrência pendente não libera unidade. Não é permitido apagar a OS ou desassociar sua unidade enquanto o empréstimo está ativo. A lista de unidades é derivada do histórico local; limpar todo o histórico apaga também esse controle. Backups incluem o estado das unidades via suas OS.
9. **Resumo:** usa apenas o agendamento consolidado da coleta, sem repetir proposta ainda “aguardando aceite” depois de já confirmada. Recebido/saldo e ocorrência do comodato aparecem conforme o registro real.

## Persistência e compatibilidade

Novos campos opcionais ficam em `os.workflow`, validados por `utils.js`. Recebimentos têm ID, valor inteiro em centavos, forma, data e vínculo de estorno quando aplicável. Alterações de pagamento usam a trava do histórico quando o navegador oferece Web Locks. Recebimento com falha de gravação não deve aparecer como registrado apenas na tela.

Rascunho continua em `f5tec_os_rascunho_v1`; histórico em `f5tec_os_history_v1`; fotos em IndexedDB `f5tec_fotos_rascunho_v1`. Reiniciar limpa explicitamente os campos ocultos de decisão/referência/recebimentos, evitando herança entre clientes. C1 e JSON de links antigos continuam legíveis; C2 preserva os índices existentes e acrescenta a referência de aceite no final.

O controle de unidades é **somente deste navegador/origem**. Não resolve estoque concorrente entre celulares/computadores diferentes e não promete sincronização. Empréstimos legados sem identificador precisam ser identificados para entrar no controle por unidade; não se deduz IMEI a partir de fotos. A proteção de abas continua visual.

## Regressões automatizadas

- `tests/workflow-integridade.test.cjs`: encerramento, isenção, declaração de aceite, desistência administrativa, deslocamento, recebimentos, estorno, persistência, cobrança extra, avaria, reserva local e schema de importação.
- `tests/browser/workflow-integridade.spec.cjs`: cinco cenários Chromium com histórico real, desistência completa, saldo/avaria em OS aberta, conflito de reserva entre abas e transporte da declaração por link.
- Suíte anterior mantida; fixtures que dependiam de pular validação ou encerrar sem lançar pagamento foram atualizadas para a regra nova.

WhatsApp e fronteira de upload permanecem interceptados nos testes de fluxo. Passar nesses testes não comprova envio/entrega de mensagens ou upload de produção. PDFs reais continuam cobertos pela suíte Chromium existente.

## Resultado da validação local

- `npm run check`: 262 testes aprovados, zero falhas.
- `npm run test:browser`: 13 cenários Chromium aprovados, inclusive PDF real A4/58/80 mm.
- Simulação adicional cliente/assistência em contextos separados: 20 mensagens capturadas; atendimento normal R$ 500 concluído e mantido após F5; recusa/devolução local R$ 80 concluída; desistência anterior à coleta R$ 0 encerrada como Cancelado. Zero erros JavaScript não tratados e nenhuma chamada HTTPS externa registrada nesse ensaio.
- `npm run build`: aprovado; `npm audit --audit-level=high`: zero vulnerabilidades; `git diff --check`: aprovado.

Os valores são de personas fictícias. Mensagens e uploads foram interceptados, sem envio real ou comprovação de recebimento bancário.
