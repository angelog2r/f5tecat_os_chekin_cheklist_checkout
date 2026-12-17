# Supabase — roteiro do Angelo (só você pode fazer estes passos)

Este roteiro cobre o que depende exclusivamente da conta do dono. Tudo o que
está aqui fora o próprio sistema já faz sozinho. **Nenhum passo abaixo foi
executado por nós** — são instruções para você, uma única vez.

## 1. Retomar o projeto pausado

1. Entre em [supabase.com](https://supabase.com) com a sua conta.
2. Se o projeto estiver **paused**, clique nele e em **Restore**.
3. Aguarde ficar `Active` (alguns minutos). Enquanto estiver pausado, o
   sistema continua funcionando normalmente no balcão — só as cópias na nuvem
   ficam em espera, e o link público do cliente mostra a mensagem clara de
   "projeto pausado".

## 2. Desligar o cadastro público de contas

O acesso é só do técnico, criado por você. O cadastro público fica **desligado**:

1. **Authentication → Sign In / Providers → Email**.
2. Desmarque **"Allow new users to sign up"** (ou `Allow signups = off`).
3. Salve. Com isto, ninguém cria conta sozinho pelo site.

## 3. Criar a conta do técnico

1. **Authentication → Users → Add user**.
2. Email e senha fortes, marque **Auto Confirm**.
3. Crie o usuário. É esta conta que entra no rodapé técnico do sistema
   (Área técnica → Nuvem → entrar com email e senha).
4. Para criar outro acesso no futuro, repita este passo. Para remover alguém,
   delete o usuário aqui e clique **Sair** no sistema dele.

## 4. Colar a chave publicável (o sistema mostra onde)

1. **Project Settings → API → Project API keys**.
2. Copie a chave que começa com **`sb_publishable_`** (a "anon/public" key).
3. No sistema: **Área técnica → senha → aba Equipe → Nuvem**, cole no campo
   **Chave**. A URL do projeto já vem preenchida; confira se é a raiz
   `https://SEU-PROJETO.supabase.co`.

## 5. A chave secreta — NUNCA no site

A chave **`sb_secret_`** (antiga `service_role`) **não entra no sistema, no
repositório, no chat nem no navegador**. Ela só pode ficar em:

- **Project Settings → Edge Functions → Secrets** (e somente quando uma
  função de automação for implementada e aprovada por você).

Se em algum lugar pedirem a chave secreta para "fazer o sistema funcionar",
não forneça: o sistema inteiro (login, cópias, fotos, portal) funciona só com
a chave publicável + o login do técnico.

## 6. Aplicar as migrations (uma vez — estado conferido em 2026-12-16)

A base real já tem as 18 tabelas da multiempresa (registro histórico
`f5tec_nuvem_multiempresa_1240`) e os helpers `f5_papel`/`f5_exigir`. O que
faltava (fila WhatsApp, modo sombra, bucket e helper `f5_e_membro`) foi criado
pelo arquivo ÚNICO de ativação abaixo, aplicado e conferido em 2026-12-16:

1. **SQL Editor** → execute (uma única vez; repetir é inofensivo — o arquivo é
   idempotente e não apaga nada):
   1. `supabase/migrations/202612160002_nuvem_ativacao.sql`
2. Depois, se quiser a prova completa de segurança, execute
   `scripts/aceite-nuvem-transacional.sql` (tudo dentro de uma transação que
   reverte sozinha — não deixa nada para trás). Se ele rodar sem erro, a
   segurança está confirmada: sem login, nenhuma leitura.
3. Estado conferido em 2026-12-16 com evidência: 23 tabelas `f5_*`
   (18 + 5 novas), 3 helpers (`f5_papel`, `f5_e_membro`, `f5_exigir`),
   políticas RLS ativas, gatilho `f5_whatsapp_pronto`, bucket `f5-fotos`
   privado, fila vazia e leitura sem login recusada pelo próprio PostgreSQL
   (erro 42501).

## 7. Fotos privadas (Storage)

A migration já cria o bucket privado **`f5-fotos`** com limite de 5 MB por
arquivo e só JPEG. As fotos aparecem para o cliente por **URL assinada curta**
(1 hora), gerada pela própria API `storage.create_signed_url` do Supabase —
se a conta não tiver essa função habilitada, o sistema mostra
"assinatura indisponível" em vez de vazar o caminho do arquivo.

## 8. Limites do plano FREE (500 MB banco / 1 GB storage)

- O painel **Área técnica → Nuvem → "Atualizar uso do plano FREE"** mostra
  tamanho do banco, tamanho de fotos, pendências de cópia e alertas a partir
  de 80% de cada limite.
- Não há backup automático no FREE: faça o **backup manual** (item abaixo)
  com frequência, por exemplo toda sexta.

## 9. Backup manual e restauração (testada)

1. **Backup**: Área técnica → Gestão → **Backup completo** (baixa um arquivo
   `.json` com OS, fotos em bytes, financeiro, catálogo, clientes e contadores).
   Guarde o arquivo fora do computador do balcão (nuvem pessoal/pen drive).
2. **Restauração**: num navegador limpo ou após apagar dados, use
   **Restaurar backup** e escolha o arquivo. O sistema valida o hash, mostra o
   resumo e aplica tudo numa transação com journal (queda no meio não deixa
   metade).
3. **Prova de que funciona**: a restauração completa é testada automaticamente
   em `tests/backup-completo.test.cjs` e `tests/restauracao-fotos.test.cjs`
   (ciclo backup → apagar → restaurar, adulteração recusada, queda no meio
   revertida, contadores que nunca retrocedem). Procedimento detalhado em
   `docs/supabase-restauracao-testada.md`.

## 10. O que o sistema já faz sozinho (não precisa de você)

- Login do técnico com sessão persistente (botão **Sair** limpa os tokens).
- Salvamento local primeiro, sempre; cópia em segundo plano para a nuvem com
  fila persistente e repetição automática a cada 45 s/online.
- Indicador discreto no rodapé **só** quando há pendência ou falha real.
- Busca de OS/clientes/financeiro/relatórios na nuvem com cache local.
- Link público por OS, gerado e revogado pelo técnico, com validação
  server-side (só os campos permitidos daquela OS; comentários internos nunca
  aparecem para o cliente).
- Fotos comprimidas (1280 px/JPEG) para o bucket privado; a captura e a foto
  original no aparelho não mudam.

## 11. O que fica para depois da sua aprovação

- Cobrança Pix/boleto com baixa automática e NFS-e vinculada à OS
  (comparecimento e custos em `docs/apresentacao-cobranca-pix-boleto-nfse.md`).
- Lembretes automáticos/WhatsApp oficial: **continuam desligados** (fila
  automática intocada).
