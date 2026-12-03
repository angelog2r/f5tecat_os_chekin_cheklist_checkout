# Pré-OS, agendamentos e encerramento

## Organização

- Aba 2: checklist e laudo de diagnóstico com pré-orçamento.
- Aba 3: envio/reenvio do laudo e pré-orçamento → confirmação do cliente (Aprovado, Reprovado, Cancelamento, Pendente) → envio do orçamento final → aprovação financeira para liberar checkout.
- Aba 4: serviços realizados, checklist/fotos de saída, laudo de encerramento, agendamento de saída e conferência final.

Os controles de resposta foram movidos, mantendo os nomes e valores internos para compatibilidade com histórico/rascunho. O botão de orçamento final na aba 3 usa a mesma validação e rotina do botão WhatsApp principal.

## Correções de fotos e envio

Problemas identificados no código e cobertos por regressão:

1. A seleção para compartilhar devolvia somente as fotos salvas se existisse qualquer foto no histórico, ignorando anexos novos. Agora combina os campos individualmente e prioriza a substituição atual.
2. O salvamento de checkout relia arquivos temporários da entrada mesmo quando as imagens já estavam persistidas. Agora preserva as fotos de entrada nessa etapa e reutiliza o processamento dos objetos File já lidos, evitando releituras no salvamento/compartilhamento seguinte.
3. O envio final exigia uma marca de envio antecipado do laudo. Agora o próprio botão final gera o laudo completo com fotos; continuam obrigatórios os serviços realizados, fotos, checklist, aprovação financeira e conferências finais.
4. O envio final sobrescrevia o status de agendamento com “Em Manutenção” antes do compartilhamento. Agora mantém o status anterior se o compartilhamento for cancelado. Só marca Concluído após retorno positivo da rotina de compartilhamento.
5. Históricos sem mapa de fotos continuam aceitos; ao substituir uma foto, as posições legadas recebem índices antes da atualização. Campos sem índice em um mapa existente não herdam fotos de outros campos.

Não foi possível determinar o formato/dispositivo do arquivo que originou o erro relatado pelo usuário. Falhas de leitura/decodificação agora identificam o campo e orientam a selecionar novamente em JPEG, PNG ou WebP. HEIC/HEIF depende do suporte de decodificação do navegador; não há conversor adicional embutido.

## WhatsApp e privacidade

O aplicativo não consegue comprovar que o cliente recebeu uma mensagem. O retorno positivo representa conclusão do compartilhamento nativo ou abertura da conversa pelo usuário, não confirmação de entrega. Nenhuma foto é publicada em hospedagem pública.

Quando o navegador não permite compartilhar arquivos diretamente, abre-se o diálogo local para baixar fotos e anexá-las manualmente no WhatsApp. O laudo também fica disponível como arquivo de texto completo, útil se o WhatsApp limitar/truncar mensagens longas. Baixe os anexos antes de abrir a conversa. Cancelar o diálogo/compartilhamento não conclui a OS.

## Agendamentos

As chaves históricas “Agendamento” e “Agendamento de Entrega” foram preservadas. Seus rótulos no andamento, histórico/filtros e mensagens distinguem:

- **Agendamento de entrada — coleta/busca**.
- **Agendamento de saída — entrega/devolução**.

## Validação desta alteração

- Testes Node/jsdom de localização/ordem dos controles, substituição/combinação de fotos, mapas legados, cache por File, erro de leitura com nova tentativa, envio final com fotos e serviços, cancelamento, campos obrigatórios, rótulos dos agendamentos e download privado do laudo.
- Inspeção Chromium headless, viewport 390×844: abertura sem botão de pular, loading animado, sem overflow horizontal; controles na ordem solicitada; checkout com três PNGs reais convertidos para JPEG, geração do laudo e persistência de Concluído sem erro JavaScript. Envio externo interceptado nessa inspeção: não houve mensagem real para terceiros.
- Compartilhamento real em WhatsApp, Safari/iOS e arquivos do dispositivo do usuário ainda requerem conferência no aparelho. Os testes automatizados não substituem essa validação.
