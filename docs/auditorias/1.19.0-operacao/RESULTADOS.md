# Validação local — operação da OS — código 1.19.0

## Alcance e identificação

Bloco incremental da Fase 1: etapas normalizadas, parada paralela com motivo/início/retomada e prazo com atraso derivado. Mantidos o IMEI/série por foto (sem campo digitável), os status legados, as guardas existentes e a distinção entre aprovação e pagamento.

- Código local sobre `726954c32b3297d9d3c6312f976497b2dcfbb403`, branch `arena/e5d30b66-f5tecat-os-chekin-cheklist-che`.
- Manifesto `FONTES-SHA256.txt`: snapshot efetivamente testado. O commit-base sozinho não contém estas alterações. Registros anteriores em `../1.19.0-aparelho/` identificam snapshots anteriores, não o código atual.
- Ambiente: sandbox Linux, Node 22.22.3, JSDOM, Chromium headless, página principal e Dark Tech em subdiretório local, viewport móvel. Fixture OS `2026-0001` e segundo registro sintético `2026-0002`.
- **Sem merge/deploy nesta etapa.** Último deploy confirmado antes destes blocos: 1.18.4. Preview/build não comprovam publicação.

## Funcionamento

No histórico, cada card mostra **Etapa**, prazo e, quando aplicável, parada/atraso. Abra **Prazo, parada e eventos** para salvar prazo, registrar motivo ou retomar. Sem confirmações adicionais no fluxo válido.

A etapa é uma projeção do status existente, não uma segunda fonte de estado ou um atalho que pula o protocolo. A mudança continua pelo seletor de status da OS, preservando suas guardas:

| Status técnico existente | Etapa exibida |
| --- | --- |
| Recebido na Bancada | Recebido |
| Em Diagnóstico / Laudo Preliminar Concluído | Em análise |
| Em Orçamento / Orçamento Final Enviado | Aguardando aprovação |
| Aguardando Peça | Aguardando peça |
| Em Manutenção | Em reparo |
| Check-out Concluído / Agendamento de Entrega / Concluído | Pronto |
| Entregue | Entregue |

Pré-check-in, agendamento, recusa, cancelamento e sem reparo mantêm indicações próprias. **Aprovado** aparece como **Aprovado — aguardando execução**, para não afirmar que autorizar o serviço já iniciou o reparo. Recebimento explicitamente não confirmado não vira Recebido por simples seleção de um status. Não foi inventada confirmação física para registros antigos.

### Regras deste bloco

- Parar exige motivo de até 500 caracteres e registra o início. Retomar fecha o episódio sem apagar o motivo. Repetir a mesma ação não duplica a parada.
- Parada não troca o status/etapa, não suspende o prazo e não altera pagamentos, aprovação, checklists ou fotos.
- Prazo é opcional, por data de calendário local, para **conclusão/encerramento da OS**; não substitui o agendamento de coleta/entrega. Vence ao fim do dia informado: no próprio dia o atraso é zero. Remover o prazo deixa de calcular atraso.
- Dias de parada e atraso são derivados do calendário local, não de um contador persistido. Início hoje = zero dias. São recalculados ao abrir/renderizar o histórico; cards com cache de dia anterior são refeitos. Não há alerta automático nem timer de notificação.
- Encerrar a OS fecha eventual parada ativa com motivo **Encerramento da OS**. OS encerrada não acumula atraso e os controles operacionais ficam desabilitados. Para alterar operação, reabra pelo fluxo existente; esta etapa não cria nova trava financeira.
- Eventos de status/etapa são registrados somente em transições observadas nas gravações do formulário, automações existentes e seletor do histórico. Mesmo status sem mudança de etapa não duplica eventos.
- Ler ou importar registro legado não migra nem reconstrói datas históricas. Os eventos têm início a partir das transições observadas por este código.
- Operação persiste na própria OS, é preservada ao salvar novamente o formulário e acompanha backup/importação. Motivos e eventos são **internos**: não foram adicionados ao link público, WhatsApp do cliente ou PDFs por antecipação.
- Gravação operacional usa a trava/revisão do repositório. Card obsoleto ou falha de armazenamento não deve substituir o original.

## Resultados automatizados

| Controle | Resultado | Evidência |
| --- | --- | --- |
| Testes específicos do domínio/operação | 22/22 aprovados | Incluídos na suíte Node final |
| Cenários dirigidos Chromium (rodada inicial) | 4/4 aprovados | `browser-direcionado.txt` |
| Projeto, lint, formato, sintaxe, Node/JSDOM completos | Aprovados; 516/516 testes, nenhum ignorado | `check.txt` |
| Chromium completo, snapshot final | 119/119 aprovados, sem retries/ignorados; 4 workers, 8,9 min | `browser.txt` |
| Build/auditoria final | Aprovados; 0 vulnerabilidades reportadas | `build-audit.txt` |

Comandos da rodada final:

```sh
npm run check
LD_LIBRARY_PATH=/tmp/al2023/lib PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium npm run test:browser -- --workers=4
npm run build
npm audit --audit-level=high
```

A primeira execução completa foi interrompida durante a revisão para isolar os controles do card da coleta genérica de rascunho. A execução de referência foi reiniciada com o snapshot final e terminou com **516 Node/JSDOM + 119 Chromium aprovados**. Os 119 incluem os quatro cenários de operação, os cenários corrigidos sem IMEI digitável e todas as regressões anteriores. Não se trata de aprovação inferida de uma rodada interrompida.

Smoke da prévia local de produção, sem instrumentação: versão 1.19.0 visível, sem erros de página/404 de módulos locais; IMEI digitável continua oculto; `window.salvarOperacaoLocal` é `undefined` (nenhuma ponte global de teste). O servidor de prévia foi reiniciado para carregar a allowlist atualizada. Isso não é deploy público.

### Cenários dirigidos observados com OS de teste

- [x] Nos dois ambientes: abrir OS Em Diagnóstico, definir prazo vencido e observar atraso; motivo vazio é recusado; motivo preenchido registra parada sem trocar o status; reload mantém os dados; retomar conserva o episódio; alterar para Aguardando Peça registra a etapa.
- [x] Exportar arquivo JSON real pelo botão Backup; importar pelo controle de arquivo em **contexto Chromium novo**, confirmar e comparar a árvore completa de registros. Etapa, prazo e episódio retomado restaurados; sem overflow horizontal na viewport testada.
- [x] Pré-check-in continua sem recebimento físico após registrar parada. Avanço para manutenção sem aprovação continua negado e o seletor volta ao valor anterior.
- [x] Encerrar uma OS com requisitos da fixture fecha a parada; controles ficam desabilitados; passar para Entregue não reinicia garantia.

Captura de revisão visual: [interface em 390px](interface-390px.png), com OS sintética, motivo, prazo e parada. Sem overflow horizontal na viewport observada. Os números dependem do relógio local do instante da captura.

### Domínio/JSDOM

Os testes adicionais conferem os sete nomes de etapa e exceções; leitura sem migração; idempotência; preservação de outra OS e dos dados de negócio; formulário não apagando operação; rejeição de revisão obsoleta e erro de quota; texto sem interpretação de HTML; prazo/dias em viradas de mês/ano e ano bissexto; rejeição de datas impossíveis, listas inválidas, episódios sobrepostos ou fora de ordem; ausência de motivo interno no link; rejeição de backup encerrado com parada ainda ativa; controles operacionais fora do rascunho genérico e reset do formulário mantendo o prazo já salvo.

## Limitações e próximos blocos

- É operação **local**. Sem autenticação de servidor, RLS, sincronização ou portal persistente. Supabase não foi alterado.
- As guardas financeiras legadas são preservadas; este bloco não implementa quitação, saldo de caixa ou repasse de cartão.
- Painel por etapa com contagem/valor/filtros, catálogo, planilha, assinatura e congelamento integral de evidências permanecem pendentes. A normalização das etapas aqui prepara o painel, não o entrega.
- Mapeamento final das 13 perguntas não foi alterado; 19 testes PC e 25 móveis não foram reduzidos.
- O teste de backup usa registros e foto sintética da fixture. Não comprova recuperação de arquivos reais de terceiros, retenção de fotos ou sincronização física.
- WhatsApp/uploads são interceptados ou mockados nas regressões. Nenhuma afirmação de entrega real, impressão física ou funcionamento em todos os navegadores/dispositivos.
- Datas usam o relógio/fuso do navegador, sem fonte de tempo autenticada. Os testes não certificam conformidade ou trilha inviolável de auditoria.
- O checklist mestre não é integralmente aprovado por esta entrega parcial. Homologação do responsável e confirmação de deploy permanecem separadas.
