# F5 Tec — escopo restante atualizado

## Decisão de Angelo

Angelo determinou nesta conversa: **“Nao vamos fazer o 34, 32, 31.”**

**Esclarecimento posterior de Angelo:** “Não faremos ao menos por enquanto esses que falei...” Portanto, os itens abaixo ficam **adiados por enquanto, fora da execução atual**, e não excluídos definitivamente. Só serão retomados com nova decisão explícita:

- **31 — Cobranças bancárias Pix/boleto:** não integrar emissão de cobranças nem confirmação bancária automática.
- **32 — NFS-e:** não integrar emissão de nota fiscal de serviço.
- **34 — Consulta de IMEI:** não integrar consulta/busca de IMEI nem criar campo digitável para essa finalidade. Identificação por foto e leitura legada permanecem preservadas.

Este esclarecimento corrige a interpretação anterior de exclusão definitiva. Os três itens permanecem possibilidades futuras, sem autorização de execução atual. Não autoriza apagar funcionalidades, dados, documentos históricos ou controles financeiros existentes. Pix/dinheiro/cartão registrados manualmente, quitação e repasse locais continuam disponíveis; isso não é emissão de cobrança bancária.

## Trabalho que permanece previsto

- **28:** conta/login, empresas, equipe, permissões, armazenamento remoto e sincronização.
- **29:** portal/link seguro de acompanhamento pelo cliente.
- **30:** comentários internos sincronizados entre usuários autorizados.
- **33:** mensagens automáticas pelo WhatsApp oficial da Meta, com consentimento, fila, controle de falhas e duplicação.

**Autorização posterior:** Angelo disse “Pode fazer o restante então!”, autorizando a implementação dos itens **28, 29, 30 e 33**. Escolheu o **projeto Supabase F5 Tec existente** (`ddkyxrzepniotaqhnqra`) para 28–30 e o **WhatsApp oficial da Meta** para 33. Esta decisão substitui a recomendação anterior de apenas planejar, mas não autoriza contratações pagas, envio real irrestrito ou publicação automática.

A preparação e os testes isolados estão autorizados. Antes de alterações remotas, conferir esquema e segurança no projeto escolhido. Não importar automaticamente a base local nem consultar atendimentos reais. O último diagnóstico disponível apontou **Auth, banco e REST UNHEALTHY**; a consulta de migrações falhou por timeout. Não houve alterações remotas, leitura de credenciais ou mensagens reais. O bloqueio precisa ser resolvido antes da homologação remota.

O envio real depende de conta/número Meta, segredos configurados em ambiente seguro, modelo aprovado e confirmação de custos. Não pedir nem colocar credenciais em chat. A implementação inicial prepara somente aviso de **OS pronta**, sem alterar mensagens manuais, fotos ou documentos existentes. Demais automações de mensagem e confirmação de entrega/leitura não estão homologadas.

## Base preservada

Itens 1–27 entregues, aceitos e publicados pelo PR #68, merge `21c46ad486edb55b09fd9540e5a77f91dfab2dd4`, Pages `49366289377` com sucesso. O escopo restante não exige nem autoriza mudanças no comportamento das fotos. Relatórios anteriores são registros históricos; para os itens previstos ou adiados, prevalece esta atualização.

Nesta etapa há mudanças de aplicação e testes na branch de trabalho, ainda sem publicação. Recuperação de conta e fila Meta estão preparadas localmente. A existência de código e testes simulados/SQL não comprova email real, login entre dispositivos, portal no projeto remoto ou envio pela Meta. Consulte `docs/WHATSAPP-OPERACAO.md` para os limites e requisitos de ativação.
