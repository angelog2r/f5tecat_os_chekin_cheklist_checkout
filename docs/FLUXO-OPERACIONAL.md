# Fluxo operacional: check-in, escolhas, cancelamento e saída

## O que mudou

### 1. Senha do aparelho destinada à assistência

O check-in da aba 1 inclui **DESBLOQUEIO PARA USO TÉCNICO**, com a senha ou sequência do padrão informada no formulário, na mensagem destinada ao número oficial definido em `config.js`.

A senha continua obrigatória. Em aparelho sem bloqueio, informar **Sem senha**. Ela NÃO é repetida nos laudos/orçamentos enviados ao cliente, no link técnico, no histórico, nos rascunhos, nos backups ou nos PDFs. Depois de enviada, sua cópia na conversa do WhatsApp deve ser gerida pela assistência e pelo cliente. A política de privacidade foi atualizada para refletir esse tratamento.

### 2. Placeholders

Todos os `input` de texto, telefone, pesquisa, senha e número e todos os `textarea` têm exemplos/dicas, inclusive no editor de PDF, comodato e edição dinâmica das quantidades. Rótulos acessíveis foram mantidos.

`select`, datas/horas nativas, checkboxes, rádios e seletores de arquivo não oferecem placeholder nativo compatível. Mantêm opções iniciais, rótulos, textos de calendário e instruções adequadas; não foram adicionados atributos sem efeito nesses controles.

### 3. Agendamento e nova proposta do cliente

- Existe o estado **Em agendamento (aguardando confirmação)**, com a nova chave `Agendamento Pendente`, sem renomear nenhuma chave legada. São agora 18 opções em cinco grupos.
- Negar um horário revoga a confirmação anterior e marca **Aguardando resposta**. Uma confirmação antiga não pode validar a nova proposta.
- As respostas permanecem **Sim, confirmado**, **Aguardando resposta** e **Adicionar nova data proposta pelo cliente**. A terceira abre o calendário para registrar a sugestão, não para declará-la aceita.
- Salvar outra data invalida a confirmação anterior; o calendário não envia WhatsApp automaticamente. O operador pode conferir a proposta antes de enviá-la.
- A origem da data (assistência ou cliente) é preservada no rascunho e na OS, e o resumo distingue uma sugestão recebida do cliente de uma data já confirmada.
- A mensagem de atualização informa o estado real da coleta mesmo quando havia um agendamento confirmado anteriormente.
- Respostas do WhatsApp não são lidas automaticamente pelo aplicativo estático. A assistência registra a resposta efetivamente recebida.

### 4. Escolhas do cliente sem apagar o diagnóstico

1. Envie o diagnóstico e pré-orçamento normalmente. O primeiro envio preserva a lista original em `preOrcamento.registrosOriginais`.
2. Após a resposta no WhatsApp, na aba 3 desmarque **Incluir no orçamento final** nos itens que ficaram para depois. Eles continuam visíveis, fora da cobrança, sem apagar o checklist técnico.
3. Selecione a forma de pagamento no campo já existente. As marcações **Incluir no orçamento final** já são o registro das escolhas/autorização dos itens pelo cliente, conforme informado à assistência. Não há textarea para repetir a escolha nem checkbox adicional de análise. O resumo de itens selecionados, adiados, pagamento e total é preenchido automaticamente.
4. O orçamento final inclui **Registro das escolhas do cliente**, usando exclusivamente os itens selecionados/adiados e a forma de pagamento. A autorização dos itens para compor o orçamento não equivale à aprovação dos valores finais. Anotações antigas são preservadas nos dados, mas não reaparecem como exigência nem substituem a seleção atual.
5. Envie o orçamento final pelo botão principal. Só depois de o cliente confirmar os valores, selecione **Aprovado** e confirme no botão para liberar a execução.

A seleção é salva em `registros[].selecionado`; escolhas e resposta ficam em `preOrcamento.escolhasCliente`. Históricos antigos sem esse atributo continuam incluindo seus itens, preservando o comportamento legado. Mensagens de cobrança, totais, cartões do histórico e PDFs desconsideram os itens adiados. O diagnóstico original permanece separado para consulta. O botão dedicado do diagnóstico/pré-orçamento fica na aba 2 e permite reenviar após o primeiro sucesso, inclusive ao recuperar a OS ou o rascunho. Fica bloqueado somente durante um envio em andamento, para evitar cliques duplicados. O botão principal continua levando à aba 3, responsável pelos valores, orçamento final e aprovação financeira; reenviar não aprova valores nem libera o checkout. Falhas de preparação/envio permitem uma nova tentativa.

Não foi acrescentada integração de leitura de conversas, banco externo, servidor ou dependência de execução. Seleção e pagamento recebidos no WhatsApp precisam ser registrados pela assistência; não se promete uma sincronização inexistente.

Ao entrar no checkout, defeitos constatados na entrada cujas peças foram desmarcadas pelo cliente são pré-preenchidos como **Defeito**, somente se a resposta de saída estiver vazia. Um aviso identifica os itens **não reparados por escolha do cliente**. Respostas individuais já registradas são preservadas; o técnico pode corrigir qualquer item após os testes reais. **Marcar Todos OK** preserva o resultado dos itens não reparados, em vez de ocultar o defeito conhecido. Se uma peça voltar ao orçamento, só sua resposta automática pode ser limpa; testes manuais não são apagados. A origem do preenchimento é preservada no histórico/rascunho e limpa no novo atendimento.

O laudo WhatsApp e os PDFs A4/58mm/80mm identificam os defeitos que permaneceram por escolha do cliente, usando os resultados finais de saída. Serviços avulsos adiados, sem defeito de hardware correspondente constatado na entrada, não criam falhas fictícias no checklist. No cancelamento sem reparo, os defeitos constatados também são preservados dessa forma.

### 5. Cancelamento sem reparo

Selecionar **Cancelado — devolver sem reparo** retira peças, serviços e mão de obra do orçamento ativo, preservando as respostas do checklist. Apenas as taxas oficiais de diagnóstico e deslocamento permanecem na cobrança.

- Diagnóstico: R$ 50,00, conforme configuração existente.
- Deslocamento: aplicar quando cabível e informar a distância de **ida**. O cálculo considera ida e volta: `km de ida × 2 × valorKm`.
- Exemplo: 12 km de ida → 24 km × R$ 1,00 = R$ 24,00; com diagnóstico, R$ 74,00.
- A distância é informada pelo operador. Não há consulta automática a mapas ou cálculo da rota residencial.
- Campo de distância inválido não libera envio de uma cobrança parcial.
- O checkbox redundante de regra por cidade foi retirado; o campo passa a informar explicitamente a regra por quilômetro de ida e volta.
- A taxa não é ligada automaticamente só porque houve solicitação de telebusca: isso não comprova que um deslocamento ocorreu.

Uma cópia dos itens retirados fica em `preOrcamento.registrosCancelados` e no rascunho, separada do orçamento ativo e do diagnóstico original. Se a opção Cancelado for desfeita, os itens voltam, inclusive suas seleções anteriores. Nova sincronização de checklist não recria peças/MO durante o cancelamento. Novo atendimento limpa essa cópia temporária.

A ação de envio do cancelamento é explícita no botão e não abre uma confirmação extra. Aprovação financeira para devolução e checklist final continuam exigidos.

### 6. Relatório de reparo e testes, sem confundir com encerramento da OS

O documento de manutenção/checklist funcional passou a se chamar **Relatório de Reparo e Testes**. Em cancelamento, usa **Relatório de Saída sem Reparo**, sem declarar que houve conserto.

A mensagem do relatório técnico informa **Serviço concluído — aguardando retirada / entrega**, em vez de Em Manutenção. Isso significa que a etapa técnica terminou, não que o cliente já recebeu o aparelho. A OS só é encerrada depois das conferências de entrega, pagamento e eventual devolução do comodato.

- Ações técnicas avançam o andamento com base em fotos e checklist efetivamente registrados; abrir uma aba não equivale a concluir uma etapa.
- Mensagens, validações e erros de envio na aba 4 são apresentados inline, sem modal de sucesso/erro ou confirmação extra do laudo.
- A aba da OS não é mais substituída por uma URL do WhatsApp. Na saída, não se reserva uma janela em branco para aguardar o processamento.
- A abertura efetiva do WhatsApp usa outra aba/aplicativo. Há link da mensagem preparada para recuperação caso o navegador bloqueie a abertura após processamento assíncrono. Isso não exige confirmação adicional para hospedar fotos.
- Abrir o WhatsApp não comprova que o usuário efetivamente enviou a mensagem. Os indicadores significam preparação/abertura, não confirmação de recebimento.

### 7. Comodato e avaliação

No agendamento de entrega, quando houve empréstimo, a mensagem explica que o aparelho reserva já está com o cliente e deve ser devolvido no recebimento do aparelho dele. Não repete a informação de disponibilidade. Sem empréstimo confirmado, não há lembrete de devolução.

A avaliação usa cinco estrelas Unicode padrão `U+2B50` (`⭐⭐⭐⭐⭐`) preservadas em UTF-8 no texto do WhatsApp, com alternativa textual **Avalie de 1 a 5 estrelas**. A exibição gráfica final depende do WhatsApp, fonte e sistema do destinatário; não é possível garantir aparência idêntica em todos os aparelhos.

### 8. Fotos nos PDFs

O A4 tinha um avanço incorreto de coluna e verificação insuficiente de altura, que podiam cortar imagens no fim da página. Agora reserva a altura integral e organiza duas fotos por linha. Nos formatos térmicos, a quebra também considera a altura inteira da foto. Imagens inválidas não são ignoradas silenciosamente para salvar um PDF incompleto.

Todas as fotos anexadas ao atendimento são incluídas automaticamente nos PDFs A4, 58 mm e 80 mm, sem opção de desmarcar: entrada, saída, comodato e devolução. Ao gerar o PDF da OS ativa, arquivos recém-selecionados também são capturados e salvos no histórico, sem precisar enviar mensagem antes e sem alterar o status. PDFs de outra OS usam apenas suas próprias fotos salvas. Não há limite de uma foto por etapa; a paginação continua para incluir todas. Históricos antigos que só possuem uma foto não ganham uma segunda foto inventada: é necessário anexá-la ao atendimento. Falhas de leitura interrompem a geração para evitar um PDF parcial.

## Arquivos e âncoras de manutenção

- `index.html`: `id="senha"`, `id="campoConfirmacaoCliente"`, `id="escolhasCliente"`, `id="inputDistancia"`, `id="retornoEnvioCheckout"`.
- `script.js`: `gerarMensagemCheckin`, `statusAtualDaColeta`, `atualizarConfirmacaoCliente`, `coletarEscolhasCliente`, `registrosSelecionados`, `atualizarStatusReparo`, `atualizarTaxaDeslocamento`, `gerarMensagemLaudoSaida`, `abrirWhatsApp`, `adicionarFotosPDF`, `gerarPDFTermico`.
- `config.js`: nova opção de agendamento pendente; valores antigos preservados.
- `utils.js`: validação dos campos opcionais de seleção, resposta, recuperação do cancelamento e origem da nova data.
- `style.css`: identificação dos itens adiados e link de recuperação de WhatsApp.
- `politica-privacidade.html`: transmissão da senha ao WhatsApp oficial, sem persistência local.

## Evidências de validação

- **178 testes**, incluindo 20 regressões operacionais e 4 de escolhas automáticas; validação sintática, build e auditoria de produção.
- Chromium móvel: placeholders, seleção não destrutiva, totais, cancelamento sem modal, agendamento pendente, nova data do cliente e saída sem substituir a aba da OS.
- Check-in completo em navegador: senha obrigatória, texto/padrão/Sem senha aceitos; mensagem destinada ao número oficial contém o desbloqueio; histórico/rascunho/link não contêm a senha.
- Layout verificado a 360, 390, 768 e 1440 px, sem overflow horizontal.
- Geração real com jsPDF no navegador e inspeção dos três PDFs: quatro imagens posicionadas em cada arquivo e item adiado fora da cobrança. O teste automatizado também verifica as coordenadas das imagens para evitar corte.
- WhatsApp e envio de fotos foram simulados nesses testes. Nenhuma mensagem ou dado real de cliente foi enviado. O protocolo de upload externo não foi alterado nesta entrega.

### Formatação das mensagens

As respostas de **Defeito** e **Obs.** do aparelho são normalizadas antes de aplicar o negrito do WhatsApp, evitando espaços junto aos asteriscos. A grafia visível é **Tele-Busca**; o valor interno legado da modalidade permanece compatível com as OS e os rascunhos existentes.

### Prioridade diretamente no checklist

Na aba 2, a opção **Prioridade no reparo** aparece junto a cada resposta **Defeito**. Marque somente os itens prioritários; não é necessário repetir os nomes em texto. O laudo monta a linha **PRIORIDADE** automaticamente. A marcação não seleciona/desmarca itens do orçamento nem aprova valores. Ao mudar o resultado para OK ou Não Testado, a prioridade desse item é removida. As prioridades ficam em `preOrcamento.prioridades` na OS e nas marcações do rascunho; novo atendimento limpa as opções. O campo `preOrcamentoObs` continua disponível, mas apenas para observações opcionais e dados legados.

### Serviços realizados e PDF no encerramento

Ao entrar na aba 4, **Serviços realizados pela assistência** recebe uma sugestão a partir das peças e serviços autorizados: por exemplo, **Troca de Bateria**. Itens adiados e taxas não viram manutenção realizada; MO genérica não duplica os reparos quando há peças. No cancelamento a sugestão informa que não houve serviço. A assistência deve conferir o que realmente executou: pode editar livremente o texto, e edições manuais/legadas não são sobrescritas. **Usar itens autorizados** restaura o preenchimento automático. A origem automática é preservada na OS/rascunho. Mudanças automáticas no conteúdo invalidam um laudo de saída anterior, exigindo sua atualização. O PDF usa os serviços registrados, salvo uma edição específica no editor de PDF.

No final da aba 4, pergunte ao cliente se deseja PDF e registre **A4**, **Térmica 58 mm**, **Não solicitado** ou deixe **Ainda não informado**. A preferência não impede o encerramento nem equivale a um envio de arquivo. Se ainda não foi informada, o resumo WhatsApp pergunta ao cliente se prefere PDF A4 ou térmica 58 mm; quando já escolhida, o resumo registra o formato solicitado. Não solicitado omite a oferta. A resposta recebida depois continua sendo registrada manualmente pela assistência. Só após preparar com sucesso o resumo final no WhatsApp e salvar a OS como Concluído, o sistema abre automaticamente a aba 5, com um painel inline da OS encerrada. Falha/cancelamento mantém a aba 4 e o atendimento pendente. Não há pop-up ou download automático. O botão do painel abre o editor de PDF com o formato solicitado pré-selecionado; o arquivo só é gerado mediante ação do operador. O pedido de avaliação usa cinco estrelas com apresentação emoji (`U+2B50 U+FE0F`) na mesma linha do título, preservadas na codificação da URL do WhatsApp, e mantém a alternativa textual de nota de 1 a 5.

### Link técnico mais compacto sem serviço externo

A triagem passa a comparar as codificações C1 e C2 e enviar a menor. C2 elimina posições reservadas/vazias e representa cada resposta de triagem pelo índice da opção, preservando os campos do cliente e mantendo a senha fora do link. Links C1 e JSON legados continuam legíveis, e o fallback sem LZString permanece disponível. Os dados continuam no fragmento do endereço; não é usado um encurtador externo nem criado um servidor/banco de links.

A redução é limitada: o endereço ainda precisa carregar a triagem inteira para funcionar em outro dispositivo, sem depender do armazenamento local do cliente. Na amostra do teste móvel, passou de 160 para 152 caracteres (o ganho varia com os dados). Um endereço de poucos caracteres exigiria um serviço de redirecionamento/armazenamento e uma decisão separada sobre hospedagem, privacidade, disponibilidade e retenção. Não foi prometido um link curto desse tipo sem essa infraestrutura.

### Revisão de agenda, comodato e acessórios

- **Coleta:** o horário inicial é identificado como proposta do cliente, com aceite/recusa pela assistência. Para uma nova data, o campo **Quem propôs a nova data?** identifica Cliente ou Assistência; a pergunta e as opções de resposta passam a nomear a outra parte. Há respostas explícitas Aceito, Recusado e Aguardando. A tela, a mensagem da agenda e o resumo da OS usam a mesma descrição, sem rotular uma proposta do cliente como proposta da assistência. Mudar data ou autoria revoga o aceite anterior. Salvar no calendário apenas registra a proposta, não confirma o agendamento.
- **Entrega/retirada:** são registrados separadamente autor e resposta à proposta. Enviar uma proposta pendente não anuncia confirmação. Somente Aceito permite concluir o atendimento; uma alteração no horário/modalidade/autor exige novo aceite. Recusar ou alterar uma tele-entrega antes confirmada retira o status de tele-entrega agendada. As respostas do WhatsApp continuam sendo registradas manualmente pela assistência.
- **Comodato separado do laudo:** o botão da aba 2 envia **agendamento e comodato**, com frente, verso e IMEI do reserva quando anexado. Funciona também sem coleta, se o cliente solicitou comodato. Quando disponível, marca/modelo/cor/estado e fotos obrigatórias de frente e verso são conferidos nesse envio. A disponibilidade negativa não reutiliza fotos antigas. Fotos selecionadas não são enviadas antes de clicar no botão. O pipeline existente de links é mantido; não há omissão silenciosa de foto que falhou.
- **Diagnóstico do cliente:** sua mensagem e seus anexos deixam de incluir o aparelho reserva. Pendências de fotos/dados do comodato são tratadas no envio específico, não bloqueiam o laudo do aparelho do cliente. As fotos continuam guardadas na OS, com seus respectivos identificadores, inclusive após reabrir o atendimento.
- **Acessórios:** na aba 1 são registrados quais acessórios, onde ficaram e a observação de recolhimento/entrega. Esses dados passam pelo link técnico e ficam no histórico/rascunho. Na aba 4 é preciso conferir a situação de entrega antes de encerrar, sem presumir que acessórios na assistência foram devolvidos. Entrega parcial exige observação. Mensagens de encerramento e PDFs A4/térmicos distinguem custódia de entrada e devolução. Marcar que não há acessórios limpa somente esses dados do atendimento atual.
- **Orçamento final:** os valores ainda podem ser editados na aba 3 antes do diagnóstico. O envio/liberação da manutenção fica bloqueado enquanto o aceite da coleta ou a disponibilidade do comodato solicitado estiver pendente. A situação do orçamento começa sem resposta selecionada; o operador precisa escolher Pendente/Aprovado/Reprovado/Cancelado. Aprovação de itens não vira aprovação financeira automaticamente. Após confirmar a aprovação, a aba 4 abre no topo da página, com foco reposicionado depois de retirar a trava temporária do envio.

**Pendência de infraestrutura — link realmente curto:** a comparação C1/C2 não é um encurtador de URLs e não foi apresentada como correção completa dessa solicitação. Um código curto que reabra a triagem em outro dispositivo exige armazenar seu destino em um serviço acessível. O GitHub Pages atual não oferece esse armazenamento dinâmico; nenhum serviço externo recebeu os dados da triagem e nenhum encurtador foi integrado sem definição prévia de serviço, privacidade e retenção.


### Revisão mais recente — retirada de acessórios e botão do checklist de saída

Esta revisão substitui as instruções anteriores de custódia/devolução de acessórios: **a seção inteira foi retirada do atendimento**, nas abas 1 e 4. Não há pergunta, observação ou confirmação obrigatória de acessórios. Novos links técnicos, mensagens de WhatsApp e PDFs A4/térmicos não incluem esses campos. Controles antigos ficam ocultos, desabilitados e sem validação apenas para manter a leitura/reabertura de dados existentes; nenhum histórico é apagado por essa mudança.

O botão **Enviar checklist de saída, pagamento e combinar entrega** aparece logo após o checklist da aba 4 e **não desaparece** por falta de uma foto ou por ainda não ter sido escolhida a entrega. Pendências (incluindo frente, verso e IMEI) aparecem em texto junto ao botão; uma tentativa incompleta informa o que falta inline, sem pop-up ou abertura do WhatsApp. A validação das fotos e dos testes foi mantida.

Com os dados prontos, esse envio prepara no WhatsApp o relatório de reparo/testes (ou saída sem reparo), os itens/valores e a forma de pagamento, e pergunta se o cliente prefere **tele-entrega** ou **retirada na bancada**. Não exige modalidade, data ou aceite da entrega antes de fazer essa pergunta. Só depois a assistência registra a resposta e segue para agendamento/conferência/encerramento. Preparar o checklist não encerra a OS nem muda de aba. Após sucesso, o botão continua visível, desabilitado e identificado como já preparado no WhatsApp; alterar os testes, fotos ou serviços reabre a preparação. Falha no compartilhamento mantém a tentativa disponível.

### Validação do reenvio e fotos automáticas

- 223 testes automatizados aprovados; build concluído e auditoria npm sem vulnerabilidades.
- Chromium: dois reenvios pela aba 2 após envio anterior, sem aprovar o financeiro.
- jsPDF real: A4, 58 mm e 80 mm com 20 imagens em cada documento, paginadas dentro dos limites. Inclui seleção de arquivo, leitura e compressão reais de foto nova do comodato.
- Sem erros JavaScript ou overflow entre 360 e 1440 px. WhatsApp simulado; nenhum envio ou upload externo realizado nesta validação.

## Revisão QA/QC — integridade e recuperação

- Reenvio do diagnóstico/pré-orçamento: envia os preços revisados na aba 3. `preOrcamento.registrosOriginais` conserva a primeira versão; observação e prioridades usam a revisão atual.
- Checklist de entrada: mudanças que alterem os itens do orçamento revogam aprovação e laudo anterior. Sincronizações sem mudanças não revogam aprovação.
- Checklist de saída: ações em lote seguem a mesma invalidação do laudo das alterações individuais. Defeitos adiados por escolha do cliente continuam preservados.
- Rascunho de fotos: seleção grava localmente no IndexedDB; refresh recupera os arquivos sem disparar upload ou invalidar o laudo. Aguarde a confirmação local. Em falha de armazenamento, mantenha a página aberta e salve a OS ou resolva a permissão/espaço. “Novo Atendimento”, carregamento de outra OS e importação descartam o rascunho anterior; “Limpar dados locais” limpa também o IndexedDB.
- Conflitos: edição concorrente da mesma OS é bloqueada com aviso persistente, inclusive ao recuperar um rascunho antigo. Alterações pendentes não são aplicadas automaticamente por cima de outra revisão; reabra a OS pelo histórico. OS distintas adicionadas durante captura de fotos são preservadas.
- Importação: substitui o histórico somente após confirmação e cópia de recuperação; limpa formulário/sessão anteriores para não sobrescrever a OS importada no próximo envio.
- Validação: CPF/telefones são recalculados após carregamento/reset. Troco exige número positivo igual ou maior que o total; texto e valores inferiores não liberam orçamento.
- CI: regressões jsdom/IndexedDB e Chromium fazem parte dos workflows de qualidade e publicação. O navegador testa subdiretório Pages, 320–1440 px, fotos após refresh, duas abas e PDFs jsPDF reais A4/58mm/80mm. WhatsApp e hospedagens externas não são acionados nessa suíte.
