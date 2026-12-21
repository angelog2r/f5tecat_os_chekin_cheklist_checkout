# Decisões técnicas e limites conhecidos

Este registro descreve o comportamento existente e seus compromissos; não substitui homologação, política de privacidade ou decisão do responsável.

## Operação local primeiro

A aplicação usa armazenamento do navegador para dados operacionais e permite cópia para a nuvem em cache isolado. Isso permite trabalhar sem rede, mas não equivale a sincronização automática entre aparelhos nem protege dados contra quem acesse o perfil local. Antes de limpar o navegador ou trocar de aparelho, siga a recuperação em `OPERACAO-LOCAL.md` e teste o backup em perfil separado.

## Concorrência e recuperação

Operações que atualizam vários registros usam journal e, nos fluxos protegidos, Web Locks. Comparar revisões antes de escrever ajuda a detectar alterações, mas não é uma operação atômica entre abas: não serve, sozinho, para substituir uma trava. Na ausência de Web Locks, as operações protegidas falham sem alterar os dados. Qualquer alternativa precisa coordenar todos os escritores, lidar com fechamento de abas e ser testada com concorrência real antes de ser ativada.

## Fotos e serviços externos

O fluxo existente usa serviços externos e links cuja disponibilidade e privacidade não são controladas pela aplicação. As limitações e orientações ao cliente estão na política de privacidade e na operação local. Esta decisão não determina retenção dos provedores nem altera o fluxo existente. O backup completo valida a codificação e tenta decodificar as imagens no navegador antes de exportar/restaurar; não garante recuperação de imagens que não estejam no backup.

## Nuvem e mensagens

A cópia na nuvem exige autenticação e autorização no servidor, mas a operação local continua existindo. A fila de WhatsApp oficial e o agendador são preparados separadamente e permanecem sujeitos aos controles e à homologação descritos em `WHATSAPP-OPERACAO.md`. Resultado incerto não deve ser repetido automaticamente.

## Navegadores verificados

O CI está configurado para executar a suíte de navegador principal em Chromium e testes básicos de carregamento, ausência de trava, exclusão em IndexedDB e concorrência do catálogo e dos lançamentos manuais em Firefox e WebKit. Os cenários que exigem Web Locks são ignorados quando a API não existe; a recusa de gravação sem essa API é testada separadamente. Confira os resultados de cada revisão antes de concluir que passaram. WebKit no Playwright não é uma homologação de todas as versões do Safari ou de aparelhos físicos. Recursos como Web Locks, IndexedDB, câmera e compartilhamento dependem do navegador, de permissões e de contexto seguro; a ausência de uma funcionalidade pode impedir operações específicas. O CI não comprova compatibilidade com todos os celulares, navegadores antigos ou WebViews.

## Valores financeiros

Os dados antigos e os registros já quitados são preservados. Algumas operações recentes são calculadas em centavos, mas isso não significa que todos os valores antigos do sistema tenham sido migrados. A tabela de taxas é configurada localmente; confira a vigência na operadora antes de apresentar condições a um cliente, conforme `OPERACAO-LOCAL.md`.

### Investigação de alternativa a Web Locks

O ensaio isolado `tests/browser/indexeddb-exclusao.spec.cjs` usa um banco sintético e verifica se duas transações `readwrite` sobre o mesmo object store são serializadas, inclusive após o fechamento da aba detentora. O ensaio também verifica que uma escrita sintética no próprio IndexedDB é revertida ao fechar a aba antes da confirmação, e que a aba seguinte lê o valor anterior. Isso não demonstra reversão das gravações atuais em localStorage, que estão fora da transação. É uma investigação de comportamento do navegador, não uma trava de produção; os dados reais não passam por esse banco e o laço de requisições do ensaio não é uma implementação recomendada para produção.

Um protótipo isolado em `tests/browser/indexeddb-catalogo-prototipo.spec.cjs`, sem Web Locks e sem ler dados reais, guarda revisão e lista sintética na mesma transação IndexedDB. Em Chromium, Firefox e WebKit da CI, duas abas disputaram a mesma revisão: uma gravação venceu e a outra foi recusada; após releitura, ambas as alterações foram preservadas. O ensaio também fechou uma aba com gravação incompleta, verificando que a transação seguinte preservou apenas os dados confirmados. O protótipo não integra catálogo, backup, nuvem ou migração, nem cobre suspensão, falta de espaço, atualizações antigas ou todos os cenários de indisponibilidade; não é uma solução pronta para produção.

Para uma alternativa ser segura, não basta introduzir outra trava apenas no backup ou substituir o callback de um repositório. Gravações e restaurações de histórico, clientes, gestão, cache de nuvem, contador e demais bases compartilhadas precisam cooperar no mesmo protocolo, inclusive nos caminhos diretos, recuperação de journal e abas antigas ainda abertas. Um único escritor fora do protocolo pode sobrescrever dados; uma trava expirada enquanto a aba ainda escreve também não garante exclusividade. Serão necessários cutover seguro entre códigos antigos e novos, tratamento de IndexedDB indisponível/abortado, fechamento e suspensão de abas, falhas de espaço, transações interrompidas, preservação de dados e testes reais em múltiplas abas e navegadores. Até existir implementação e validação completas, não ativar essa alternativa nem afirmar compatibilidade sem Web Locks.

No modo sombra, ensaios sintéticos mostraram uma disputa dentro de uma aba: ao enfileirar outra OS enquanto a confirmação da primeira está em trânsito, o registro da confirmação sobrescrevia a fila mais recente. A conferência do estado agora interrompe a gravação quando a fila mudou. Para a mesma OS, a operação enviada é marcada antes da rede e preservada junto da edição seguinte; testes com resposta perdida, recriação da fila e banco sintético verificam repetição do identificador original e envio posterior da edição. Um teste adicional confirma que uma edição remota concorrente é recusada sem apagar a alteração local pendente. As alterações dos metadados da fila de OS e a aplicação local da resposta usam a trava do histórico quando há Web Locks, sem mantê-la durante a rede; isso não altera nem comprova a coordenação da fila de fotos. **Essa trava ainda não demonstrou segurança:** em ensaio repetido com duas abas no WebKit, ambas terminaram com uma das entradas sintéticas ausente, apesar da trava; Firefox também apresentou falha intermitente. Um diagnóstico independente, sem carregar a aplicação, reproduziu em WebKit a perda de uma das gravações concorrentes em localStorage mesmo usando a mesma Web Lock; ambas as abas observaram o resultado incompleto. O ensaio aponta que não é seguro presumir que essa combinação resolva a exclusão de ponta a ponta naquele ambiente, inclusive para outros caminhos que a utilizam. Outro ensaio manteve a primeira aba com a trava, confirmou a segunda na fila de espera, gravou o novo valor e liberou a trava na mesma tarefa: no WebKit da CI, a segunda aba adquiriu a trava e leu o valor anterior em duas tentativas. Isso demonstra visibilidade desatualizada nesse ambiente após a liberação e explica uma possível sobrescrita; não exclui outras causas. Um ensaio instrumentado com transações IndexedDB entre aquisição, leitura e liberação passou em Chromium e no WebKit da CI, mas a instrumentação introduz esperas e altera o timing; não prova que o primeiro problema esteja corrigido nem autoriza usá-la como barreira de produção. A causa interna ainda precisa ser apurada; o resultado não demonstra o comportamento de todos os navegadores ou configurações. Sem Web Locks, a conferência também não é atômica, e abas com código antigo podem desconhecer a marcação ou a trava. Ainda é necessário coordenar todos os escritores e recuperar interrupções; não considerar a cópia em segundo plano validada até resolver essas situações.

Uma falha detectada durante a inclusão na fila sombra deixa um alerta na instância atual, mesmo que uma sincronização posterior tenha sucesso; esse sucesso não comprova que a inclusão falhada foi recuperada. O alerta não é persistente e desaparece ao recarregar ou encerrar a instância: não substitui uma pendência durável nem corrige a disputa entre abas. Preserve a base e procure suporte antes de recarregar quando ele aparecer.

### Pontos para revisão da visibilidade entre abas

O resultado isolado não comprova perda em cada fluxo abaixo, mas impede considerar a trava, sozinha, como prova de segurança para leituras e gravações em localStorage. Revisar e testar cada caminho com concorrência real antes de liberar:

- Histórico e atendimento: `historico-repositorio.mjs`, `historico-atendimento.mjs`, ações de atendimento e gestão; existem caminhos que também continuam sem exclusão quando a API não está disponível.
- Restauração e recuperação: `backup-completo-interface.mjs`, `nuvem-persistencia.mjs`, `unificacao-interface.mjs` e respectivos journals; uma recuperação com leitura antiga também precisa ser considerada.
- Catálogo, lançamentos manuais, revenda e clientes: suas interfaces compartilham a chave de trava do histórico, mas continuam lendo e escrevendo bases locais separadas; testes anteriores de bloqueio não demonstram visibilidade atualizada após liberação. O teste `catalogo-visibilidade.spec.cjs`, com dados e chave fictícios mas usando o repositório real do catálogo, reproduziu em Firefox e WebKit a confirmação de um segundo snapshot antigo que substituiu o primeiro após liberação da trava. O ensaio não utiliza a interface completa nem demonstra perda nos demais módulos.
- Nuvem: interface de sincronização, fila sombra e aplicação local; a rede não deve permanecer sob uma trava que bloqueie o trabalho local. Abas com código anterior não podem ser presumidas cooperativas.

A coordenação de posse de rascunho usa Web Locks para posse efêmera por documento, o que é distinto do padrão de leitura e escrita de localStorage investigado; ela não deve ser declarada vulnerável nem segura por extrapolação sem ensaio específico. A fila de fotos permanece fora desta alteração e sua segurança entre abas não foi validada.

## Identificadores operacionais

Novos IDs de recebimentos, referências de aceite e OS usam `randomUUID` ou, quando indisponível, bytes fornecidos pelo gerador aleatório do navegador. Sem nenhuma dessas APIs, a criação falha em vez de usar o relógio ou `Math.random`. IDs antigos permanecem válidos e não são regravados. As chaves de rascunho e fotos continuam no fluxo anterior; esta alteração não muda a captura, o armazenamento ou o upload de fotos.
