# Preparação dos itens 28–30 e 33 — evidência local

## Decisão e alvo

Implementação autorizada por Angelo. Alvo de 28–30: projeto Supabase F5 Tec existente `ddkyxrzepniotaqhnqra`. Item 33: WhatsApp oficial da Meta. Itens 31/32/34 continuam temporariamente adiados. Fotos e documentos existentes não foram alterados por esta preparação.

## Entregue na branch, sem publicar

- Recuperação de conta por email, validação de link e atualização de senha, com tokens apenas em memória e retirada do fragmento da URL. Chave do navegador restrita à publicável.
- Área da equipe em opt-in de homologação, dependente do desbloqueio local. Login, empresa, papel, cache separado, sincronização explícita, portal e comentários aproveitam a implementação existente; a autorização continua no servidor.
- Fila de aviso “OS pronta” para WhatsApp oficial, consentimento por OS/telefone, revogação, consulta operacional, deduplicação, leases, isolamento por empresa e adaptador exclusivo do servidor, sem ativação.
- Migração nova somente no repositório, sem aplicar remotamente. Nenhuma alteração no mecanismo de armazenamento/sincronização de fotos ou em mensagens manuais.

## Validações executadas

- `npm run check`: configuração, lint, formatação e sintaxe passaram; **737 testes gerais passaram**, zero falhas. A execução excedeu a janela inicial da ferramenta, continuou no processo e terminou com o resumo completo em `.cache/check-restante.log` (arquivo local não versionado).
- Após reforçar as verificações de permissões/consulta da fila e revogação com troca de telefone: **13 testes focados passaram**, zero falhas (`conta-recuperacao`, `whatsapp-banco`, `whatsapp-worker`).
- Playwright: **9 cenários passaram**, zero falhas, com Chromium local e rede externa simulada. Inclui opt-in/desbloqueio sem requisições externas, recuperação, regressão de credenciais e cenários de nuvem/portal em dois dispositivos simulados e migração em cache separado. Não é prova de Auth/email real ou homologação física. Não constitui nova aceitação funcional do tratamento de fotos.
- `npm run build`, lint, formatação, verificação de sintaxe e `git diff --check`: sucesso. Lista estática não inclui `supabase/`, worker, migrações nem segredos.
- Teste de banco usa PostgreSQL WASM/PGlite, com papéis/RLS e dados fictícios. Adaptador Meta usa respostas simuladas para aceitação, timeout, HTTP 500, 429, 400, resposta sem ID e falha ao confirmar no banco. Sem envio real.

## Bloqueios e limites — não declarar conclusão de produção

1. Último diagnóstico Supabase: Auth, banco e REST `UNHEALTHY`; consulta de migrações falhou por timeout. Não houve tentativa de contornar o bloqueio nem leitura de atendimentos reais.
2. Conferir esquema/RLS/grants no projeto existente quando saudável, antes de aplicar alterações. Comprovar cadastro, confirmação de email, recuperação, isolamento/papéis, sincronização e portal via HTTP real com contas e OS fictícias.
3. Confirmar conta/número Meta, versão Graph, modelo utilitário aprovado (um parâmetro: número da OS), permissões e custos. Guardar credenciais no cofre do servidor, não em chat/Git/site.
4. Implantação, agendamento protegido e ativação separada ainda não executados. Não há webhook de entrega/leitura. “Aceito pela Meta” não significa entregue. Resultado incerto não admite reenvio automático.
5. Item 33 prepara somente aviso de OS pronta; outros tipos de automação não estão definidos/homologados. Autorização não dispara avisos retroativos.

Nenhum push, PR, deploy, contratação ou mensagem real faz parte desta preparação. O site publicado dos itens 1–27 permanece inalterado. Procedimentos em `docs/NUVEM-OPERACAO.md` e `docs/WHATSAPP-OPERACAO.md`.

## Autorização posterior de publicação

Após a preparação acima, Angelo pediu: “Faz merge, publica no git Hube e pages”. Está autorizado integrar e publicar **o site com a preparação**, mantendo o envio Meta desativado e sem aplicar migrações/ativar serviços Supabase. A declaração anterior de ausência de PR/deploy descreve o estado antes desse pedido.

O workflow desta entrega usa a última publicação bem-sucedida `49366289377` (merge `21c46ad`) como origem. Seu artefato `16796999845` é fixado por digest SHA-256 `3f3436198e9d6d81fdb5d119aa96837089966c3736b8cf7095b2f6aca99e7971`. A raiz é comparada ao baseline gerado desse commit; a cadeia de recuperação anterior continua validada pelo publicador histórico inalterado. A nova entrega guarda snapshots em `recuperacao/antes-preparacao-nuvem`, preserva todas as homologações/recuperações e exige ensaio de retorno byte a byte. A confirmação manual é `PUBLICAR-PREPARACAO-NUVEM`, e o deploy para se a última publicação bem-sucedida mudar.

O download local do artefato ficou bloqueado pelo acesso ao host de armazenamento de Actions. Não foi usado fallback não verificado: a CI deve baixar o ZIP autenticado, verificar o digest exato, baseline e cadeia, testar e só então liberar merge/publicação. Os arquivos do usuário no navegador não são lidos nem modificados pelo procedimento.

A primeira CI do PR #69 passou 184/185 cenários e bloqueou a integração porque o teste do grafo principal ainda esperava que o novo módulo de recuperação de conta fosse carregado no aplicativo principal. Esse módulo pertence à página independente `conta.html`, assim como a entrada do portal já era separada. A expectativa foi corrigida para excluí-lo do grafo principal e exigir explicitamente que não seja carregado ali; sem modificar a aplicação, remover teste ou relaxar MIME/contagem/isolamento. Os três testes novos da página/opt-in já haviam passado. Nova CI completa continua obrigatória.
