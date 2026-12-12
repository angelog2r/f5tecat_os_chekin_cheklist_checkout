# Publicação de homologação autorizada — pendente de permissão externa

## Decisão do responsável

O responsável autorizou publicar uma versão de teste sem substituir o site atual e continuar os blocos aprovados, disponibilizando versões de teste periodicamente. Isso não equivale a publicar em produção as funcionalidades em desenvolvimento. A execução acontece durante as sessões do agente; não há trabalhador autônomo garantido entre mensagens nem agendamento de entregas.

## Falha do endereço temporário

O responsável comprovou por captura de tela que o endereço externo da prévia retornava **502 / Sandbox not found**. Resposta HTTP 200 no localhost e processo ativo não provaram acesso externo. Não apresentar esses endereços novamente como homologação acessível confirmada. O código de aplicação não causou a página de erro de infraestrutura.

## Caminho preparado

Endereço pretendido, **ainda não publicado/confirmado**:

`https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.20.0/`

O workflow `deploy.yml`, por disparo manual **nesta branch**, faz os mesmos gates completos e depois:

1. Confirma que a última publicação bem-sucedida de `main` ainda é o run `48865114393` (produção 1.18.4). Se mudar, falha em vez de reverter publicação mais recente.
2. Baixa o artefato efetivamente publicado desse run no runner do GitHub. Não depende de rebuild presumido de produção nem do sandbox.
3. Preserva todos os bytes de produção e acrescenta `/homologacao/1.20.0/`. Registra hashes dos arquivos preservados em `/homologacao/producao-preservada.sha256`.
4. Na cópia de teste, separa chaves de histórico/rascunhos e banco IndexedDB de fotos com prefixo `f5tec_homologacao_`, inclusive allowlist do banco. Links gerados usam o endereço de teste. Não migra dados nem lê o histórico normal como base de homologação.
5. Adiciona aviso de teste, `noindex,nofollow` e três OS fictícias em `OS-DEMO.json`. O caminho Dark Tech também é separado.
6. Exercita o build combinado no Chromium sem instrumentação, inclusive escrita/leitura/exclusão real de um Blob sintético no IndexedDB, sentinela de produção intacta, carregamento e overflow.
7. Publica o artefato combinado pelo mecanismo padrão do Pages, sem merge em `main`.

A separação por chave **não é isolamento de segurança**: os dois caminhos compartilham origem no navegador. Só usar dados fictícios. WhatsApp e uploads são reais se acionados. Não testar exclusão de todos os dados do site nas configurações do navegador: isso remove tanto produção quanto teste.

Cada release posterior deve ter caminho/versionamento próprio e preservar as versões de teste anteriores que ainda estejam em uso, sem sobrescrever silenciosamente um teste existente. Um deploy futuro normal de `main` poderá remover caminhos de homologação: antes disso, integrar a preservação dos testes ao workflow principal ou avisar sobre sua retirada. Esta preparação não promete serviço permanente nem atualizações automáticas por calendário.

## Bloqueio observado

A API do ambiente `github-pages` mostrou política que permite somente a branch `main`. A tentativa de adicionar exclusivamente `arena/e5d30b66-f5tecat-os-chekin-cheklist-che` retornou **HTTP 403 — Resource not accessible by integration**. Não houve alteração dessa política, criação de ambiente alternativo para contorná-la ou publicação por outro meio.

O responsável com acesso administrativo precisa abrir:

`https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/settings/environments`

Em **github-pages → Deployment branches and tags**, manter `main` e adicionar a branch exata:

`arena/e5d30b66-f5tecat-os-chekin-cheklist-che`

Não é necessário compartilhar senha ou token nem liberar todas as branches. O workflow foi disparado nesta branch no run `48976628975` para executar os gates. A liberação da branch continua necessária para o deploy; após o ajuste, reexecutar o run se necessário e verificar a versão no endereço público antes de comunicar o link como funcional.

## Evidência local específica

- 5/5 testes direcionados de composição/manutenção aprovados; lint e formato aprovados após a preparação.
- Smoke nativo do build combinado local: produção 1.18.4 reconstruída **somente para esse smoke**, 70 arquivos preservados, principal/Dark Tech 1.20.0, sentinela de histórico normal intacta, histórico de teste vazio, IndexedDB de teste gravou/leu/excluiu um Blob em cada ambiente, sem erro JavaScript nem overflow em 390px.
- O CI usa o artefato original, não esse rebuild de smoke. O download do artefato pelo sandbox foi bloqueado na conexão ao armazenamento externo; no GitHub Actions a etapa foi preparada, ainda não confirmada por execução.
- Os gates anteriores do aplicativo 1.20.0 (532 Node/JSDOM e 123 Chromium) estão registrados em `../auditorias/1.20.0-painel/`. O teste novo de publicação aumenta a suíte Node; não somar resultados de rodadas distintas como se fossem uma rodada completa.

## Continuação após liberação pelo responsável

A API confirmou a branch exata autorizada em `github-pages`, mantendo `main`. O primeiro run `48976628975` não publicou: o build foi cancelado pelo limite de 30 minutos, conforme anotação do GitHub, ainda nos testes Chromium. Não houve falha de permissão nessa continuação nem comprovação de falha funcional por esse timeout.

O CI foi configurado com quatro workers Chromium (mesma concorrência da rodada local 123/123) e janela máxima de 45 minutos nos workflows de qualidade/build. Nenhum cenário ou gate foi removido. A publicação será repetida sobre esse ajuste; só marcar disponível após deploy e leitura pública confirmados.

O run seguinte `48979543499` detectou uma asserção de configuração ainda esperando um worker no CI. O teste foi atualizado para conferir **quatro no CI e um fora dele**, preservando timeout por cenário, retries, rastros e reporters. Não houve deploy nessa tentativa.
