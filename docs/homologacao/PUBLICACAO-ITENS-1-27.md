# F5 Tec — publicação autorizada dos itens locais 1–27

## Autorização e escopo

Em 03/12/2026, após declarar o aceite do candidato (“Pode aceitar”), Angelo respondeu **“Sim”** à pergunta explícita sobre preparar o PR e publicar os itens 1–27. Esta é a autorização de produção que não existia nas rodadas de homologação anteriores.

Escopo: candidato local das fases 0–2, conforme [matriz consolidada](ETAPA-2-REVISAO-FINAL-LOCAL.md). Não inicia itens 28–34, serviços externos, login/nuvem, portal, cobranças bancárias, NFS-e ou mensagens automáticas. Não acessa nem altera bases reais de navegadores. Comportamento de fotos preservado, com somente a exceção de congelamento local anteriormente autorizada.

Este documento descreve a preparação e as travas. **A existência deste arquivo não comprova publicação concluída:** os links e resultados efetivos de PR/Actions devem ser conferidos na entrega da operação.

## Base de produção e recuperação

- Produção anterior: merge `1abac03b673d9285d65b709caa505bf9707f15a7`, publicação Pages `49112006837` com sucesso.
- Os artefatos dessa publicação e da anterior não estão mais disponíveis na API de artefatos do GitHub. O workflow antigo também ainda esperava o run anterior à unificação; não poderia simplesmente republicar código diferente.
- Novo caminho específico em `scripts/publicacao-itens-locais.cjs`, sem relaxar os publicadores históricos. Mantém a versão do candidato aceito **1.26.0**, namespaces e endereço principal; identifica esta entrega como `itens-1-27`, com recuperação própria.
- A primeira reconstrução local tinha somente parte das homologações antigas e foi recusada corretamente pela conferência remota. O manifesto real foi inspecionado pela CI: 106 arquivos atuais, 103 anteriores e **564 preservados**, incluindo homologações 1.20.0 e 1.24.0–1.24.3. Todos os 106 hashes da raiz coincidem com o build do commit de produção `1abac03`, **sem divergências nem arquivos extras**, conforme baseline `scripts/producao-126-raiz.json`. Só após essa comparação foi fixado o SHA-256 remoto de `recuperacao/antes-1.26.0/manifesto.json`: `0fc334b830d9a938e7b6aec18760e5ba49cdf46193548bef49173e2feca915ea` (124346 bytes). Não se aceitou alteração do código público como novo baseline.
- `scripts/obter-producao-itens-locais.cjs` baixa somente os arquivos públicos indicados nesse manifesto, do endereço público fixo da aplicação. Não baixa dados locais de clientes, não executa código baixado e não consulta apps conectados. Redirecionamentos, hash incorreto e caminhos inválidos são recusados.
- Na CI/Actions, o manifesto remoto **precisa** corresponder ao hash esperado; todos os arquivos são verificados e o publicador anterior valida sua cadeia. Se a produção não corresponder, a operação para antes do upload/deploy. Não há fallback para manifesto arbitrário ou sobrescrita sem verificação.
- A nova publicação preserva byte a byte as homologações e recuperações existentes, e guarda os 106 arquivos da raiz anterior como `.snapshot` em `recuperacao/antes-itens-1-27/site/`, com manifesto de integridade.
- O ensaio local inicial usou uma reconstrução parcial: 114 arquivos atuais, 176 reservados e restauração de 106 anteriores. Sua comparação byte a byte passou, mas **não bastou para liberar publicação**, pois não continha todas as homologações remotas. A CI deve baixar e validar a origem completa de 774 arquivos e preservar **668 arquivos reservados** na nova entrega, além dos 106 snapshots novos, antes de comprovar o retorno integral. O resultado efetivo desse ensaio remoto é obrigatório para integrar.

A recuperação é de **arquivos públicos**, não dos dados dos navegadores. Não substitui o backup completo da assistência. Não executar downgrade de dados sem análise e backup separados.

## Portões de publicação

1. PR da branch da sessão para `main`, com regressão geral, suíte Chromium completa, audit, build e smoke do principal.
2. Ensaio na CI: baixar produção com hash fixo, preparar nova entrega, restaurar em diretório separado, comparar todos os arquivos; validar aplicação e homologação histórica 1.24.3.
3. Só integrar após checks aprovados.
4. Disparo manual de `deploy.yml`, com confirmação **PUBLICAR-ITENS-1-27**, somente na branch permitida/main e conferindo que a última publicação bem-sucedida ainda é `49112006837`.
5. O deploy repete os testes e o ensaio antes de enviar o artefato ao Pages. Sem publicação automática por push.
6. Conferir conclusão do Pages e o artefato publicado. Verificações sintéticas usam perfil vazio; nenhum dado real da assistência é aberto.

Não alterar a baseline de hashes para esconder divergência. Se outro deploy ocorrer, revisar a origem explicitamente antes de qualquer novo disparo.

## Limites de validação

Continuam não comprovados pelo agente: uso de senha real, toque/teclado no aparelho físico de Angelo, impressão física, envio/recebimento real de WhatsApp ou banco. Aceite do candidato foi declarado na conversa, sem presumir execução humana dos casos H01–H22. Fotografias permanecem fora do QA.

Como a versão/cache do candidato aceito foi mantida, após publicar recomenda-se recarregar a página sem cache se o navegador ainda mostrar recursos anteriores; não limpar armazenamento/dados do site para atualizar a interface.

## Ajuste dos testes antigos antes da integração

A primeira CI completa do PR #68 (`49353478810`) passou 160/182 cenários de navegador e bloqueou o avanço em 22. Não houve merge ou publicação com esse resultado. A suíte antiga ainda esperava campos retirados da coleta inicial, uma pergunta de triagem por etapa, acesso técnico sem autenticação, sessão recolhida após recarregar e cancelamento terminando Concluído.

Os testes foram alinhados às decisões já implementadas e aceitas, **sem modificar o código de aplicação para satisfazê-los**: respostas por grupo de rádio, campos legados ausentes na coleta nova (a leitura/PDF/backup legados continuam testados), login local sintético via UI, sessão válida restaurada e status Cancelado. Uma regressão antiga de reinício foi ajustada somente para voltar ao modo cliente antes de acionar Novo Atendimento; suas verificações de preservação/limpeza de fotos não foram alteradas.

Os testes preexistentes de nuvem agora se identificam explicitamente como **regressões legadas em harness com rede simulada, fora do escopo local**. Somente a fixture libera a área oculta para exercitar esse código preservado; não se trata de funcionalidade ativada na produção ou de homologação dos itens 28–34. A aplicação publicada mantém nuvem oculta/inativa.

Revalidação local dos casos afetados: 16 aprovados na primeira rodada de ajuste e os 6 restantes aprovados na rodada final (202,9 s), cobrindo os 22 cenários distintos antes falhos. Sem marcação de skip/falha esperada ou exclusão da suíte. Lint/formatação e as 17 guardas de publicação/projeto/fotos aprovadas. Nova CI completa é exigida antes de integrar.

A conferência remota da origem estática foi antecipada para antes da suíte demorada, sem remover nenhum portão: divergência de hash interrompe a operação cedo e o ensaio completo de retorno continua após os testes/build.
