# Decisões técnicas e limites conhecidos

Este registro descreve o comportamento existente e seus compromissos; não substitui homologação, política de privacidade ou decisão do responsável.

## Operação local primeiro

A aplicação usa armazenamento do navegador para dados operacionais e permite cópia para a nuvem em cache isolado. Isso permite trabalhar sem rede, mas não equivale a sincronização automática entre aparelhos nem protege dados contra quem acesse o perfil local. Antes de limpar o navegador ou trocar de aparelho, siga a recuperação em `OPERACAO-LOCAL.md` e teste o backup em perfil separado.

## Concorrência e recuperação

Algumas operações que atualizam vários registros usam journal e Web Locks. Ensaios separados reproduziram leituras antigas e risco de sobrescrita entre abas no Firefox e no WebKit, mesmo com Web Locks. Esse problema não foi corrigido nesta entrega; usar uma única aba reduz a exposição, mas não é garantia. Comparar revisões em localStorage não é uma operação atômica. Na ausência de Web Locks, algumas operações são bloqueadas, mas outras ainda podem gravar sem exclusão. A investigação e os testes de concorrência foram preservados no comentário do PR para trabalho posterior.

## Fotos e serviços externos

O fluxo existente usa serviços externos e links cuja disponibilidade e privacidade não são controladas pela aplicação. As limitações e orientações ao cliente estão na política de privacidade e na operação local. Esta decisão não determina retenção dos provedores nem altera o fluxo existente. O backup completo valida a codificação e tenta decodificar as imagens no navegador antes de exportar/restaurar; não garante recuperação de imagens que não estejam no backup.

## Nuvem e mensagens

A cópia na nuvem exige autenticação e autorização no servidor, mas a operação local continua existindo. A fila de WhatsApp oficial e o agendador são preparados separadamente e permanecem sujeitos aos controles e à homologação descritos em `WHATSAPP-OPERACAO.md`. Resultado incerto não deve ser repetido automaticamente.

## Navegadores verificados

O CI executa a suíte de navegador principal em Chromium e um teste básico de carregamento em Firefox e WebKit. WebKit no Playwright não é uma homologação de todas as versões do Safari ou de aparelhos físicos. Recursos como Web Locks, IndexedDB, câmera e compartilhamento dependem do navegador, de permissões e de contexto seguro; a ausência de uma funcionalidade pode impedir operações específicas. O CI não comprova compatibilidade com todos os celulares, navegadores antigos ou WebViews.

## Valores financeiros

Os dados antigos e os registros já quitados são preservados. Algumas operações recentes são calculadas em centavos, mas isso não significa que todos os valores antigos do sistema tenham sido migrados. A tabela de taxas é configurada localmente; confira a vigência na operadora antes de apresentar condições a um cliente, conforme `OPERACAO-LOCAL.md`.

## Identificadores operacionais

Novos IDs de recebimentos, referências de aceite e OS usam `randomUUID` ou, quando indisponível, bytes fornecidos pelo gerador aleatório do navegador. Sem nenhuma dessas APIs, a criação falha em vez de usar o relógio ou `Math.random`. IDs antigos permanecem válidos e não são regravados. As chaves de rascunho e fotos continuam no fluxo anterior; esta alteração não muda a captura, o armazenamento ou o upload de fotos.
