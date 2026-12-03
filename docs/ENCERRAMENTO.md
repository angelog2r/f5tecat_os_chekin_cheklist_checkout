# Diagnóstico, orçamento unificado e encerramento

## Ações por etapa

- **Aba 2:** o atalho laranja “Ajustar valores na aba 3” foi removido. O botão WhatsApp principal valida e prepara diagnóstico, pré-orçamento e links das fotos. Somente após retorno positivo dessa preparação libera e avança para a aba 3.
- **Aba 3:** resposta do cliente em um seletor (Pendente, Aprovado, Reprovado, Cancelamento), com **um único botão principal contextual**. O reenvio do diagnóstico original fica recolhido em uma opção secundária; não aprova valores.
- **Aba 4:** checklist/fotos de saída, serviços efetivamente realizados, agendamento e conferências finais. O botão final gera o laudo de encerramento completo; o laudo antecipado continua opcional, pois serve para combinar a entrega antes do encerramento.

O botão principal da aba 3 executa:

| Estado informado | Ação |
| --- | --- |
| Pendente ou Reprovado | Enviar orçamento final/revisado para o cliente; não aprova nem libera checkout |
| Aprovado | Pedir confirmação explícita de que o cliente aprovou os itens, valores finais e pagamento; persistir aprovação e liberar checkout |
| Cancelamento | Confirmar cancelamento/taxas, abrir o comprovante no WhatsApp e liberar checkout para devolução sem reparo |
| Aprovação já registrada | Continuar para o checkout sem reenviar documentos |

Envio de orçamento não comprova aceite. A aprovação é uma declaração do operador com confirmação, não uma resposta obtida automaticamente do WhatsApp. Alterações no orçamento, pagamento ou resposta invalidam a liberação, inclusive no histórico. Rascunhos antigos com radios e OS sem a nova flag de aprovação permanecem compatíveis.

## Duplicações removidas e responsabilidades preservadas

- Removidos botões locais redundantes de orçamento final, aprovação financeira e comprovante de cancelamento; o fluxo é contextualizado no botão principal.
- Uma rotina concentra a decisão de orçamento/aprovação/cancelamento.
- Primeiro envio e reenvio de diagnóstico usam a mesma preparação, inclusive fotos de entrada e validação.
- Uma rotina de envio controla janela do WhatsApp, trava contra cliques simultâneos, estado ocupado e tratamento de erro; formulário e navegação ficam temporariamente inertes durante o envio.
- Um pipeline normaliza/processa imagens para salvamento e upload. Foram removidos o compressor redundante e o antigo canal de compartilhamento nativo/download manual de fotos.
- Checklist de saída e regra de comodato disponível são reutilizados na validação, nas fotos e nos lembretes.
- PDF A4, PDF térmico, diagnóstico, orçamento, laudo antecipado e encerramento não são considerados duplicados: têm finalidades/conteúdos diferentes.

## Fotos por links públicos — escolha explícita do responsável

O responsável escolheu restaurar o compartilhamento público após ser informado do risco de acesso por qualquer pessoa com o link. A implementação atual substitui o compartilhamento nativo/manual descrito na revisão anterior.

1. Cada mensagem com fotos pede confirmação antes de qualquer upload e identifica Catbox (principal) e Tmpfiles (alternativa).
2. O operador deve obter autorização do titular. Imagens podem mostrar IMEI e dados pessoais. Links não têm login nem controle de acesso.
3. As imagens são normalizadas em JPEG pelo mesmo pipeline usado no salvamento; o arquivo enviado recebe nome genérico, sem nome original do arquivo/cliente/OS.
4. Cada requisição tem timeout de 15 segundos com AbortController. Se Catbox falhar (rede/CORS/resposta inválida), tenta somente Tmpfiles. Respostas precisam ser HTTPS, sem credenciais/query/fragmento, em hosts e caminhos conhecidos.
5. O WhatsApp só é aberto quando **todas** as fotos tiverem links válidos. Uma falha não omite silenciosamente a foto nem marca o laudo como preparado.
6. Links de imagens idênticas são reutilizados por até 15 minutos, apenas em memória, para evitar uploads repetidos. O cache não garante que o provedor manterá o arquivo disponível.
7. Não há upload de fotos para o GitHub/repositório. Fotos continuam no histórico local e nos backups como antes. O sistema não garante exclusão, permanência, prazo de retenção ou expiração em serviços externos; cancelar depois de upload parcial ou apagar dados locais não apaga esses arquivos.
8. Não há fallback silencioso para compartilhamento nativo/manual. Falhas dos provedores devem ser informadas, e o operador pode tentar novamente.

A CSP permite conexões somente à própria origem e aos dois provedores de upload. Política de privacidade e avisos na interface descrevem esse comportamento. A adequação jurídica do uso desses serviços precisa ser avaliada pelo responsável.

## Correções de fotos preservadas

- Fotos novas substituem apenas seu campo e são combinadas com fotos salvas.
- Arquivos temporários de entrada já persistidos não são relidos no checkout.
- Cache por objeto File evita processamento repetido; falhas de leitura permitem nova tentativa com orientação ao operador.
- Mapas de fotos legados recebem índices antes de substituições, preservando as demais imagens.
- HEIC/HEIF depende da capacidade de decodificação do navegador. Quando necessário, exporte para JPEG/PNG/WebP e selecione novamente.
- Cancelar envio não conclui a OS. O status anterior do agendamento final é preservado até o preparo completo da mensagem.

## Comodato e agendamentos

Sem solicitação com disponibilidade confirmada, não há lembrete de devolver aparelho reserva, seção de devolução, fotos de comodato ou exigência de recolhimento. Uma informação inicial de indisponibilidade ainda pode ser enviada no diagnóstico; não é um lembrete de devolução.

As chaves históricas dos agendamentos foram preservadas, com rótulos claros de **entrada — coleta/busca** e **saída — entrega/devolução**.

## Verificações e limites

- Testes Node/jsdom cobrem ação única, confirmação e cancelamento de aprovação, persistência/migração/invalidação, envio e reenvio de diagnóstico, comodato, consentimento, URLs, alternativa de provedor, timeout/aborto, uploads parciais e cache.
- Chromium headless em 390×844: diagnóstico com fotos sintéticas → autorização pública → aba 3 simplificada → envio de orçamento sem aprovação automática → confirmação de aprovação → checkout com três fotos/links → Concluído. Sem overflow horizontal ou erro JavaScript. As requisições externas foram **interceptadas e simuladas**; nenhuma foto ou mensagem real foi enviada.
- Rede deste ambiente de desenvolvimento não permite validar diretamente Catbox/Tmpfiles. Disponibilidade, CORS e funcionamento real dos serviços externos precisam ser conferidos no navegador de operação; não há garantia de funcionamento permanente nem de entrega/leitura no WhatsApp.
- Safari/iOS, aparelhos físicos, leitores de tela e homologação jurídica não foram validados nesta alteração. Os testes não equivalem a certificação de acessibilidade, segurança ou conformidade.
