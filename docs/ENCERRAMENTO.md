# Diagnóstico, orçamento unificado e encerramento

## Ações por etapa

- **Aba 2:** o atalho laranja “Ajustar valores na aba 3” foi removido. O botão principal sempre abre o topo da aba 3 para preencher ou revisar valores, inclusive quando os preços já estão preenchidos. Não envia mensagens ou fotos.
- **Aba 3:** resposta do cliente em um seletor (Pendente, Aprovado, Reprovado, Cancelado), com **um único botão principal contextual**. O botão visível de diagnóstico envia o laudo, pré-orçamento e fotos; após o primeiro envio passa a oferecer reenvio. É independente do orçamento final e não aprova valores.
- **Aba 4:** primeiro o botão principal prepara o laudo do checklist de saída e pagamento, sem exigir entrega/recolhimento preenchidos. Depois vêm agendamento, situação e fotos do comodato e conferências finais; só então o botão principal finaliza a OS. O primeiro laudo contém fotos do aparelho do cliente; a mensagem final inclui também as fotos do comodato devolvido, quando disponível.

O botão principal da aba 3 executa:

| Estado informado | Ação |
| --- | --- |
| Pendente ou Reprovado | Enviar orçamento final/revisado para o cliente; não aprova nem libera checkout |
| Aprovado | Pedir confirmação explícita de que o cliente aprovou os itens, valores finais e pagamento; persistir aprovação e liberar checkout |
| Cancelado (chave histórica `Cancelamento`) | Confirmar cancelamento/taxas, abrir o comprovante no WhatsApp e liberar checkout para devolução sem reparo |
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

O responsável escolheu restaurar o compartilhamento público após ser informado do risco de acesso por qualquer pessoa com o link e, em pedido posterior, solicitou remover a confirmação adicional. A implementação atual inicia o upload somente no clique em enviar o laudo, sem modal extra. Por solicitação posterior do responsável, os avisos foram retirados da área técnica; esta documentação e a política de privacidade mantêm a informação sobre o caráter público e os provedores.

1. Cada clique em enviar um laudo gera os links sem confirmação adicional. Selecionar fotos, abrir a página ou editar campos não inicia upload. OnlyFiles é tentado primeiro com `expire=0`; Tmpfiles, Litterbox e Catbox são alternativas. O “Forever” da OnlyFiles é best-effort e pode ser removido antecipadamente conforme os termos do serviço. O 0x0.st foi removido das novas requisições porque o diagnóstico real confirmou uploads desativados. Não foi encontrada integração com Telegram/Telegraph no histórico consultado.
2. O operador deve obter autorização do titular. Imagens podem mostrar IMEI e dados pessoais. Links não têm login nem controle de acesso.
3. As imagens são normalizadas em JPEG pelo mesmo pipeline usado no salvamento; o arquivo enviado recebe nome genérico, sem nome original do arquivo/cliente/OS.
4. OnlyFiles, Tmpfiles e Litterbox têm timeout de 45 segundos; Catbox tem 15 segundos, sempre com AbortController. Litterbox admite uma repetição em HTTP 5xx. O OnlyFiles recebe `expire=0`, mas só oferece permanência best-effort. O Tmpfiles retorna IDs alfanuméricos: o validador os aceita e preserva sua página de visualização em vez de inventar uma URL direta sem o token exigido pelo servidor. URLs numéricas legadas continuam compatíveis. Hosts, caminhos, credenciais, query e fragmentos continuam validados. O Tmpfiles informa expiração aproximada de uma hora; Litterbox recebe retenção solicitada de 72h.
5. O WhatsApp só é aberto quando **todas** as fotos tiverem links válidos. Uma falha não omite silenciosamente a foto nem marca o laudo como preparado.
6. O processamento local prepara até três fotos em paralelo; os uploads de rede são serializados (um arquivo por vez), preservando a ordem e aguardando as requisições iniciadas antes de liberar novo envio. Fotos idênticas em andamento compartilham uma requisição. Links de imagens idênticas são reutilizados por até 15 minutos, apenas em memória, para evitar uploads repetidos. O cache não garante que o provedor manterá o arquivo disponível.
7. Não há upload de fotos para o GitHub/repositório. Fotos continuam no histórico local e nos backups como antes. O sistema não garante exclusão, permanência, prazo de retenção ou expiração em serviços externos; cancelar depois de upload parcial ou apagar dados locais não apaga esses arquivos.
8. Não há fallback silencioso para compartilhamento nativo/manual. Falhas dos provedores identificam HTTP, timeout ou rede/CORS e informam que arquivos parciais podem ter sido hospedados. Uma nova tentativa mantém os arquivos selecionados e reaproveita links recentes que tenham sido gerados com sucesso.

A CSP permite conexões somente à própria origem e aos três provedores de upload ativos. A política de privacidade descreve esse comportamento. A adequação jurídica do uso desses serviços precisa ser avaliada pelo responsável.

## Correções de fotos preservadas

- Fotos novas substituem apenas seu campo e são combinadas com fotos salvas.
- Arquivos temporários de entrada já persistidos não são relidos no checkout.
- Cache por objeto File evita processamento repetido; falhas de leitura permitem nova tentativa com orientação ao operador.
- Mapas de fotos legados recebem índices antes de substituições, preservando as demais imagens.
- HEIC/HEIF depende da capacidade de decodificação do navegador. Quando necessário, exporte para JPEG/PNG/WebP e selecione novamente.
- Cancelar envio não conclui a OS. O status anterior do agendamento final é preservado até o preparo completo da mensagem.

## Comodato e agendamentos

Sem solicitação com disponibilidade confirmada, não há lembrete de devolver aparelho reserva, seção de devolução, fotos de comodato ou exigência de recolhimento. Uma informação inicial de indisponibilidade ainda pode ser enviada no diagnóstico; não é um lembrete de devolução.

As chaves históricas dos agendamentos foram preservadas, com os rótulos **Agendamento de coleta** e **Agendamento de entrega**.

## Verificações e limites

- Testes Node/jsdom cobrem ação única, confirmação e cancelamento de aprovação, persistência/migração/invalidação, envio e reenvio de diagnóstico, comodato, ausência de confirmação extra, upload somente por ação explícita, URLs, alternativa de provedor, timeout/aborto, uploads parciais e cache.
- Chromium headless em 390×844: diagnóstico com fotos sintéticas → links sem confirmação extra → aba 3 simplificada → envio de orçamento sem aprovação automática → confirmação de aprovação → checkout com três fotos/links → Concluído. Sem overflow horizontal ou erro JavaScript. A restauração de 0x0.st é validada simulando falha dos dois primeiros provedores. As requisições externas foram **interceptadas e simuladas**; nenhuma foto ou mensagem real foi enviada.
- Rede deste ambiente de desenvolvimento não permite validar diretamente Catbox/Tmpfiles/0x0.st. Disponibilidade, CORS e funcionamento real dos serviços externos precisam ser conferidos no navegador de operação; não há garantia de funcionamento permanente nem de entrega/leitura no WhatsApp.
- Safari/iOS, aparelhos físicos, leitores de tela e homologação jurídica não foram validados nesta alteração. Os testes não equivalem a certificação de acessibilidade, segurança ou conformidade.

### Limite importante da restauração

Restaurar os provedores do código antigo não comprova que continuam aceitando uploads reais hoje. Nenhum dos testes simulados substitui a verificação na rede/navegador do operador. CORS é uma política imposta pelo serviço externo; uma página estática do GitHub Pages não consegue removê-la. Não foram adicionados proxies públicos, tokens de bots Telegram ou segredos no frontend. O erro real do usuário não pôde ser reproduzido com acesso direto aos provedores neste ambiente restrito.

“Novo Atendimento” foi movido para o início do painel da aba 1, com visibilidade/guarda exclusiva dessa aba. A confirmação de apagar o formulário atual continua ativa para evitar perda acidental; os históricos salvos não são apagados por essa ação.

## Acesso à edição do pré-orçamento

A aba 3 permite editar preços antes do envio do pré-orçamento, mantendo a proteção visual de acesso técnico. O botão “Preencher ou revisar valores do pré-orçamento” da aba 2 apenas navega para o topo da aba 3, sem upload ou abertura do WhatsApp. O botão “Enviar diagnóstico e pré-orçamento” fica na aba 3, acima do botão de orçamento final. As validações para envio e a aprovação financeira explícita para liberar o checkout continuam obrigatórias. Endereços são normalizados para evitar espaços ou asteriscos aninhados que prejudiquem o negrito no WhatsApp; o aceite usa rótulo normal e resposta em negrito.

## Padronização dos botões e falhas relatadas em captura

Todos os cinco controles de envio usam `.btn-whatsapp`: verde, fonte de 16px/700, altura mínima 64px, padding 14px/20px e ícone WhatsApp completo de 24×24px. O reenvio deixa de usar `.btn-quick`, eliminando o ícone gigante. A licença MIT do Bootstrap Icons acompanha o build. O rótulo indica a função; navegar, enviar diagnóstico, orçamento final e aprovar continuam ações distintas.

A captura enviada pelo responsável registra Litterbox HTTP 500, Catbox rede/CORS, Tmpfiles sem link válido e 0x0.st timeout. Foram adicionados envio serial, repetição limitada de 5xx do Litterbox, aceitação segura de nomes escapados/acentos/espaços e parâmetro de download do Tmpfiles, além de preservar mensagens de recusa retornadas por sua API. A captura não contém o JSON do Tmpfiles: não se afirma que nomes escapados eram a causa específica, nem que essas mudanças resolvem indisponibilidade externa.

Validação desta rodada: 117 testes; Chromium móvel com clique real na aba 2 já com preços e nas ações da aba 3; estilos calculados iguais para os cinco botões, ícone 24px, sem overflow ou erro JavaScript. Uma simulação HTTP500 → repetição → Catbox indisponível → Tmpfiles com link escapado prepara o laudo e as fotos sem liberar checkout. As respostas externas são simuladas, não uploads reais.

## Checkout: Cancelado, ordem e comodato

- O seletor mostra “Cancelado — devolver sem reparo”; a chave `Cancelamento` é preservada para compatibilidade com OS e rascunhos.
- O primeiro clique principal do checkout prepara o laudo de saída e não conclui a OS. Após sucesso, o botão muda para a conferência/finalização. Falha de upload não marca o laudo como preparado. Alterar fotos, serviços ou checklist invalida o laudo preparado; apenas agendar entrega não invalida.
- A situação do comodato sempre aparece depois do agendamento. Sem empréstimo, exibe somente o estado informativo, sem campos obrigatórios nem lembretes de devolução. Com empréstimo, exibe estado, observação, recolhimento e fotos Frente/Verso/IMEI.
- A restauração respeita `disponibilidade` explícita em vez de sobrescrevê-la com um booleano legado conflitante; registros antigos que só possuem `disponivel: true` recuperam a informação de empréstimo. Histórico sem data de criação pode ser salvo sem falhar.
- 126 testes unitários/regressão e Chromium móvel: sequência completa com e sem comodato; primeiro laudo sem entrega informada; mensagem final com 3/6 links; sem overflow ou erro JavaScript. Nesse fluxo completo os uploads são simulados.
- Upload externo real foi adicionalmente comprovado pelo teste opcional em GitHub Actions: [execução 47108481815](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/47108481815), Chrome sob a origem do Pages, resposta CORS lida e imagem JPEG aberta com HTTP 200. Somente imagens sintéticas, nenhum dado de cliente ou mensagem real de WhatsApp.

## Validação do diagnóstico e orçamento sem apagar o checklist

- Retirar uma peça sugerida do orçamento não desmarca mais o resultado do teste na aba 2. A exclusão fica registrada como ajuste do orçamento e não é desfeita por uma sincronização comum. Ao testar novamente o componente (alterar seu resultado e depois voltar a Defeito), a sugestão pode ser refeita.
- Histórico e rascunho reconstruídos mantêm peças excluídas sem zerar as respostas do diagnóstico. Rascunhos da versão antiga com resposta apagada podem recuperar Defeito somente quando existe um ajuste numérico salvo daquela peça automática; respostas já informadas nunca são sobrescritas, e campos sem evidência válida continuam pendentes.
- `obterPendenciasDiagnostico` é a fonte única de validação de coleta, disponibilidade/dados/fotos do comodato, fotos do aparelho, respostas do checklist e preços. Fotos salvas no histórico contam como preenchidas, mesmo sem novo anexo no input.
- O envio apresenta a lista exata de pendências e, após fechar o diálogo, abre a aba correspondente e foca o primeiro campo. Não é mais usado o aviso genérico “Conclua o checklist, as fotos e os preços”. Não há upload nem liberação de checkout enquanto existir pendência real.
- A captura do responsável não contém os dados do formulário: não comprova qual condição bloqueou aquele atendimento. A remoção de peça que apagava a resposta foi reproduzida como defeito do código, sem presumir que seja a única causa possível da captura.
- Regressões adicionais cobrem diagnóstico completo, remoção de peça e reabertura, recuperação legada com/sem evidência, fotos salvas, pendências precisas e foco. Chromium móvel confirma envio após remover peça e navegação ao anexo de verso quando ele realmente falta; nesse teste os uploads são simulados. O protocolo de upload externo não foi alterado nesta rodada.


## Fluxo operacional: senha, escolhas e saída

- Senha/padrão no check-in para a assistência, não no histórico/rascunho/link/PDF ou laudos do cliente; política atualizada.
- Placeholders em campos compatíveis; nova data do cliente registrada sem confirmação indevida; estado de agendamento pendente mantém as chaves legadas.
- Seleção não destrutiva de peças/serviços e registro de escolhas/pagamento no orçamento final, separado da aprovação dos valores.
- Cancelamento mantém somente taxas aplicáveis, km de ida × 2 e diagnóstico; cópia de recuperação preserva itens e seleção ao desfazer.
- Relatório de Reparo e Testes (ou saída sem reparo), serviço técnico concluído separado da entrega/encerramento; aba 4 usa avisos inline e não substitui a página pelo WhatsApp.
- Lembrete correto de devolução do comodato; estrelas Unicode com fallback textual.
- A4 e térmicos corrigidos para não cortar fotos; PDFs reais inspecionados com duas fotos de cada etapa.
- 174 testes, build e auditoria de produção; testes de WhatsApp/upload simulados nesta rodada, sem dados reais. Detalhes e limites em `docs/FLUXO-OPERACIONAL.md`.


## Envio antes da escolha de recebimento

O botão dedicado da aba 4 permanece ativo (exceto enquanto há envio em andamento), inclusive depois de preparar a primeira mensagem, quando passa a oferecer **Reenviar checklist de saída e combinar entrega**. Envio e reenvio não exigem modalidade, endereço, data/horário, aceite da entrega ou recolhimento do comodato. Depois da resposta na conversa, o operador escolhe retirada/tele-entrega e usa a confirmação do agendamento. O primeiro envio não encerra a OS, não define modalidade e não comprova a resposta do cliente.

A aprovação do orçamento, o telefone válido, os serviços, as fotos obrigatórias e os testes continuam sendo validados. Se faltar uma foto (como IMEI), o botão informa a pendência junto à ação e direciona ao campo correspondente, sem pedir para preencher a etapa da entrega. Um reenvio preserva agendamento já registrado e não libera cliques concorrentes. Upload e WhatsApp são simulados nos testes de fluxo; não comprovam entrega real.

Validação desta revisão: `npm run check` **281/281**; Chromium **16/16**, incluindo envio/reenvio com modalidade/data vazias, pendência de IMEI e confirmação posterior de retirada e tele-entrega; build e `git diff --check` aprovados; `npm audit --audit-level=high` sem vulnerabilidades.


## Termos completos em mensagem exclusiva

- Diagnóstico/pré-orçamento e orçamento final não anexam mais o resumo dos termos. O histórico final de atendimento não inclui o texto dos termos completos nem a seção de aceite que o acompanhava. Dados operacionais (garantia calculada, itens, valores, checklist, avaliação e fotos categorizadas) permanecem.
- **Enviar termos completos pelo WhatsApp** fica logo abaixo do botão principal, na aba 4, e permanece disponível na aba 5 para a OS selecionada após concluir o atendimento. A indicação de OS/cliente junto ao botão identifica o destinatário. Para outra OS, abra-a pelo histórico primeiro.
- O botão prepara somente o texto integral exibido no check-in, com identificação da OS e evidência do aceite armazenada nela. Não modifica as cláusulas, não exige novo aceite, não cria declaração de aceite inexistente, não grava nem altera status/OS e não envia fotos ou outros laudos. Checkbox, referência, versão e data de aceite existentes são preservados.
- A extração preserva as quebras de parágrafo mesmo com a caixa dos termos oculta nas abas técnicas. Nenhuma cláusula é resumida, recortada ou limitada pelo código. O texto atual gera uma mensagem de aproximadamente 4,6 mil caracteres, separada do histórico e dos links de fotos. Isso reduz o tamanho de cada envio; não é garantia sobre limites, disponibilidade ou entrega no WhatsApp externo.
- Envio independente e reenviável, protegido pela trava comum contra cliques simultâneos. Sem OS selecionada, telefone válido ou texto dos termos, não abre mensagem incompleta. Falhas permitem tentar novamente. Enviar o histórico não dispara os termos automaticamente, e enviar os termos não dispara o histórico.
- No histórico o telefone e a evidência são lidos da OS selecionada, não de dados de outro formulário. O sistema preserva metadados de aceite; não mantém um arquivo imutável de cada redação antiga dos termos. Nesta revisão o texto jurídico do check-in não foi alterado. PDFs e aceite inicial não foram removidos.

Testes específicos: `tests/termos-whatsapp.test.cjs` compara todas as palavras do texto original com a mensagem codificada para WhatsApp, verifica ausência nas mensagens de atendimento, destinatário/evidência corretos, persistência inalterada, falhas e posição do botão. Chromium verifica envio pelo botão na aba 4 e após encerramento na aba 5, sem upload. Todos os envios nesses testes são simulados.

Validação da separação de termos: `npm run check` **287/287**; Chromium **17/17**, incluindo acessibilidade/layout e envio dedicado antes/depois do encerramento; build e diff check aprovados; `npm audit --audit-level=high` zero vulnerabilidades. WhatsApp e upload interceptados nos testes, sem envio externo real.
