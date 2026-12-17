# Supabase — roteiro do Angelo (só você pode fazer estes passos)

Este roteiro cobre o que depende exclusivamente da conta do dono. Tudo o que
está aqui fora o próprio sistema já faz sozinho. A sequência da seção 2 é o
que **resta** executar, na ordem exata; os passos anteriores já foram feitos e
conferidos (seção 1).

## 1. Estado já conferido (não refazer)

Conferido em 2026-12-16/17 com evidência no painel e no banco real:

- **Projeto retomado e saudável**: `F5 Tec`, status `ACTIVE_HEALTHY`, região
  sa-east-1, **plano FREE** (500 MB banco / 1 GB storage).
- **Cadastro público de contas desligado**: `Allow new users to sign up` off
  (`disable_signup: true` conferido na configuração de Auth). Ninguém cria
  conta sozinho pelo site.
- **Migration de ativação aplicada e conferida no banco real**
  (`supabase/migrations/202612160002_nuvem_ativacao.sql`, registro
  `f5tec_nuvem_ativacao_1290`): 23 tabelas `f5_*` (18 da multiempresa + 5
  novas), 3 helpers (`f5_papel`, `f5_e_membro`, `f5_exigir`), 17 policies ativas
  (leitura sem login recusada pelo PostgreSQL — erro 42501), gatilho
  `f5_whatsapp_pronto`, bucket `f5-fotos` privado (5 MB, JPEG) e fila de envio
  vazia e idempotente. Repetir o arquivo é inofensivo (idempotente, não apaga
  nada); a prova completa de segurança é `scripts/aceite-nuvem-transacional.sql`
  (transação que reverte sozinha).

## 2. Sequência restante — nesta ordem

### 2.1. Criar o primeiro usuário técnico (painel do Supabase)

1. **Authentication → Users → Add user**.
2. Email e senha fortes — **a senha é definida por você**; o agente nunca pede
   nem recebe senha.
3. Marque **Auto Confirm** e crie o usuário. É esta conta que entra no sistema
   (Área técnica → Nuvem). Para criar outro acesso no futuro, repita este
   passo; para remover alguém, delete o usuário aqui e clique **Sair** no
   sistema dele.

### 2.2. No sistema, colar a chave publicável de PRODUÇÃO

1. No painel: **Project Settings → API → Project API keys**.
2. Copie a chave **padrão** (ver seção 3 — existem duas; produção é a padrão).
3. No sistema: **Área técnica (senha local) → aba Equipe → Nuvem**, campo
   **Chave publicável do projeto (sb_publishable_)**. A URL do projeto já vem
   preenchida (`https://SEU-PROJETO.supabase.co`); confira se é a raiz.

### 2.3. Entrar com o usuário técnico

No mesmo bloco Nuvem: informe email e senha da conta do passo 2.1 e clique
**Entrar na conta**. Login e tokens ficam só na memória (recarregar exige nova
entrada).

### 2.4. Criar a empresa uma única vez

1. Campo **Nome para criar uma empresa** (já vem "F5 Tec") → clique
   **Criar empresa da conta autenticada**.
2. **Faça isto uma única vez.** Criar outra empresa gera uma base separada; se
   isto acontecer por engano, não migue dados — peça orientação.

### 2.5. Confirmar o papel de administrador do membro

1. Abra **Administração de membros (somente administrador no backend)** →
   **Consultar membros desta empresa**.
2. Confirme que a sua conta aparece com papel **administrador**. Se necessário,
   informe o UUID da conta (aparece após o login em "Conta autenticada"),
   escolha **Administrador** em Papel e clique **Aplicar papel/atividade**.

### 2.6. Vincular o aparelho (este dispositivo) à empresa

1. Em **Empresa e papel confirmados pelo banco**, selecione a empresa e clique
   **Usar cache isolado desta empresa** — este aparelho (o dispositivo do
   balcão) passa a operar vinculado à empresa.
2. No bloco **Cópia em segundo plano (modo sombra)**, clique **Ativar cópia em
   segundo plano desta empresa** — a fila de cópias deste aparelho fica ativa
   (a base local continua sendo a verdade; nada trava com a nuvem fora do ar).

### 2.7. Fazer backup completo antes de qualquer importação

**Área técnica → Gestão → Backup completo** — baixa um arquivo `.json` (OS,
fotos em bytes, financeiro, catálogo, clientes, revendas e contadores). Guarde
o arquivo fora do computador do balcão (nuvem pessoal/pen drive). **Nenhuma
importação deve acontecer sem este backup feito.**

### 2.8. Importar catálogo e ordens somente com backup feito

Com o backup do passo 2.7 guardado, no bloco Nuvem:

1. **Copiar base local salva para cache vazio (com backup)** (se a base local já
   tem OS/clientes) e/ou **Sincronizar OS e fotos deste cache** para subir as
   ordens.
2. **Sincronizar catálogo, agenda e manuais permitidos pelo papel** para subir
   o catálogo e a agenda (somente administrador envia alterações).

### 2.9. Testar em segundo aparelho

Em outro dispositivo (celular/tablet/PC), com o mesmo site:

1. **Login**: entrar com o usuário técnico (repetir 2.2–2.3 se o aparelho for
   novo; a URL pode já vir preenchida, a chave precisa ser colada).
2. **Cópia da fila**: confirmar que a cópia em segundo plano deste aparelho
   funciona — o indicador discreto no rodapé aparece com pendência/falha e
   some quando a fila esvazia (45 s/online, repetição automática).
3. **Link público de fotos**: abrir uma OS sincronizada → **Conversa e link de
   acompanhamento da OS sincronizada** → **Gerar novo link privado** → abrir o
   link gerado no navegador e conferir que as fotos aparecem (URL assinada
   curta) e que comentários internos **não** aparecem.

## 3. Qual chave publicável usar (existem duas)

Em **Project Settings → API → Project API keys** há duas chaves publicáveis:

| Chave no painel | Uso |
| --- | --- |
| **`default`** (padrão, `sb_publishable_w8Ho8…`) | **PRODUÇÃO — é esta que entra no sistema e no site real.** |
| **`f5tec_homologacao_1240`** (`sb_publishable_Qx0B…`) | Somente homologação/front de teste. **Nunca colar no sistema de produção.** |

Na dúvida: produção é a chave **sem nome de ambiente** (a padrão). A chave
publicável não é senha: ela identifica o projeto, não concede acesso (toda
leitura continua bloqueada por Auth/RLS).

## 4. A chave secreta — NUNCA no site

A chave **`sb_secret_`** (antiga `service_role`) **não entra no sistema, no
repositório, no chat nem no navegador**. Ela só pode ficar em
**Project Settings → Edge Functions → Secrets** (e somente quando uma função de
automação for implementada e aprovada por você). Se em algum lugar pedirem a
chave secreta para "fazer o sistema funcionar", não forneça: o sistema inteiro
(login, cópias, fotos, portal) funciona só com a chave publicável + o login do
técnico.

## 5. Limites do plano FREE (500 MB banco / 1 GB storage)

- O botão **Atualizar uso do plano FREE** (bloco Nuvem) mostra tamanho do
  banco, tamanho de fotos, pendências de cópia e alertas a partir de 80% de
  cada limite.
- Não há backup automático no FREE: faça o **backup manual** (seção 6) com
  frequência, por exemplo toda sexta. Nada de plano pago — o projeto é e
  permanece FREE.

## 6. Backup manual e restauração (testada)

1. **Backup**: Área técnica → Gestão → **Backup completo**. Guarde o arquivo
   fora do computador do balcão.
2. **Restauração**: num navegador limpo ou após apagar dados, use
   **Restaurar backup** e escolha o arquivo. O sistema valida o hash, mostra o
   resumo e aplica tudo numa transação com journal (queda no meio não deixa
   metade).
3. **Prova**: restauração completa testada automaticamente em
   `tests/backup-completo.test.cjs` e `tests/restauracao-fotos.test.cjs`
   (backup → apagar → restaurar, adulteração recusada, queda no meio
   revertida, contadores que nunca retrocedem). Detalhe em
   `docs/supabase-restauracao-testada.md`.

## 7. O que o sistema já faz sozinho (não precisa de você)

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

## 8. O que fica para depois da sua aprovação

- Cobrança Pix/boleto com baixa automática e NFS-e vinculada à OS
  (`docs/apresentacao-cobranca-pix-boleto-nfse.md`).
- Lembretes automáticos/WhatsApp oficial: **continuam desligados** (fila
  automática intocada; registrar autorização não dispara mensagem).
