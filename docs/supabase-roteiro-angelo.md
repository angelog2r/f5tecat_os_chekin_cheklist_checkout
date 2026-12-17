# Supabase — roteiro do Angelo (só você pode fazer estes passos)

Este roteiro cobre o que depende exclusivamente da conta do dono. Tudo o que
está aqui fora o próprio sistema já faz sozinho. A sequência da seção 2 é o
que **resta** executar, na ordem exata — somente backup, importação e teste no
segundo aparelho; tudo o mais já foi feito e conferido (seção 1).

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
- **Ativação real feita uma única vez (não refazer)**: usuário técnico criado
  (Auto Confirm), chave publicável de produção salva, login realizado, empresa
  **F5 Tec** criada uma única vez (papel administrador confirmado no banco),
  aparelho vinculado ao cache isolado da empresa e cópia em segundo plano ativa
  com pendências em zero. **Não criar a empresa de novo** (nem usuário, nem
  chave, nem vínculo de aparelho).
- **Sessão persistente neste aparelho**: os tokens da conta ficam guardados só
  neste dispositivo (nunca a senha); recarregar mantém o login e o botão
  **Sair** encerra a sessão neste aparelho. A cópia em segundo plano ativa volta
  sozinha após recarregar e após novo login da mesma conta; nunca reativa para
  outra empresa e não volta depois de sair.

## 2. Sequência restante — nesta ordem (somente isto)

### 2.1. Fazer backup completo antes de qualquer importação

**Área técnica → Gestão → Backup completo** — baixa um arquivo `.json` (OS,
fotos em bytes, financeiro, catálogo, clientes, revendas e contadores). Guarde
o arquivo fora do computador do balcão (nuvem pessoal/pen drive). **Nenhuma
importação deve acontecer sem este backup feito.**

### 2.2. Importar catálogo e ordens somente com backup feito

Somente no aparelho que tem os dados reais. Com o backup do passo 2.1 guardado, no bloco Nuvem:

1. **Copiar base local salva para cache vazio (com backup)** (se a base local já
   tem OS/clientes) e/ou **Sincronizar OS e fotos deste cache** para subir as
   ordens.
2. **Sincronizar catálogo, agenda e manuais permitidos pelo papel** para subir
   o catálogo e a agenda (somente administrador envia alterações).

### 2.3. Testar em segundo aparelho

Em outro dispositivo (celular/tablet/PC), com o mesmo site:

1. **Login**: entrar com o usuário técnico (a URL pode já vir preenchida; a
   chave publicável precisa ser colada uma vez). A sessão fica persistente no
   novo aparelho até usar **Sair**.
2. **Cópia da fila**: ativar a cópia em segundo plano deste aparelho e
   confirmar que ela volta **sozinha** após recarregar (o painel mostra que
   está ativa; o aviso discreto no rodapé aparece só com pendência/falha e
   some quando a fila esvazia — 45 s/online, repetição automática).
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

- Login do técnico com sessão persistente neste aparelho: recarregar mantém o
  login; **Sair** limpa a sessão deste aparelho (os tokens guardados; nunca a
  senha).
- Salvamento local primeiro, sempre; cópia em segundo plano para a nuvem com
  fila persistente e repetição automática a cada 45 s/online. A cópia ativa
  volta sozinha após recarregar e após novo login da mesma conta (nunca para
  outra empresa; não volta depois de sair).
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
