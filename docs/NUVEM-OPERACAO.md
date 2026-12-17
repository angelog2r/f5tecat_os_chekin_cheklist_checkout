# Nuvem 1.24 — contrato e cuidados de operação

> **Estado da nuvem (conferido em 2026-12-16 com evidência):** projeto "F5 Tec" FREE ativo em São Paulo; 23 tabelas `f5_*` (18 da multiempresa + fila WhatsApp + modo sombra), helpers `f5_papel`/`f5_e_membro`/`f5_exigir`, políticas RLS ativas, bucket `f5-fotos` privado, fila vazia e leitura sem login recusada pelo PostgreSQL (42501). Cadastro público desligado; a conta do técnico foi criada pelo administrador e a ativação real foi feita em 2026-12-16: empresa “F5 Tec” criada uma única vez (administrador confirmado no banco), aparelho vinculado ao cache isolado e cópia em segundo plano ativa, com pendências em zero. Não criar a empresa de novo. Restam somente: backup completo antes de qualquer importação; importar catálogo+ordens só no aparelho com dados reais mantendo o backup; testar no segundo dispositivo (login, cópia da fila e link público de foto). As homologações públicas antigas (`/homologacao/…`) e as evidências/auditorias antigas foram aposentadas na limpeza de 1.29.0.

## Estado

Ativação aplicada e conferida em 2026-12-16 pelo arquivo único
`supabase/migrations/202612160002_nuvem_ativacao.sql` (idempotente; ordem
exata em [supabase-roteiro-angelo](supabase-roteiro-angelo.md)). Nenhum
histórico real foi enviado; a fila de mensagens nasceu vazia e segue sem
envio automático (decisão do Angelo: WhatsApp oficial fora do escopo).

Os testes usam PostgreSQL real em WASM (PGlite), com papéis `anon`/`authenticated` e usuários fictícios; no Chromium, a rede REST/Auth é adaptada para esse banco local. Isso exercita o frontend, as funções SQL e as restrições de banco, mas não comprova entrega de email nem substitui o teste do gateway remoto. O aceite SQL real é adicional; não transforma o teste Chromium adaptado em login HTTP real.

## Conexão (produção)

Na área Nuvem (Área técnica → aba Equipe → Nuvem), informar:

- Projeto: `https://ddkyxrzepniotaqhnqra.supabase.co`
- Chave **publicável**, própria para navegador: a **padrão de produção**
  (`default`, `sb_publishable_w8Ho8…`). No painel existem duas chaves
  publicáveis: a padrão é a de produção e **`f5tec_homologacao_1240` é só de
  homologação — nunca colar no sistema de produção** (a chave de homologação não
  é citada aqui de propósito). Nunca usar `service_role`/`sb_secret_`.

A chave não identifica administrador nem permite ler tabelas anonimamente. Cada pessoa cria sua conta de email/senha, confirma o email e entra; o primeiro administrador cria explicitamente sua empresa e adiciona outros usuários pelo UUID apresentado após login. Nenhuma conta real/senha foi inventada para o operador. Email/telefone não são usados para adivinhar associações. Não compartilhar senha nem substituir a chave por `service_role`/`sb_secret_`.

Auth redireciona apenas aos caminhos 1.24 autorizados. O remetente SMTP próprio ainda não está configurado; as restrições de envio do provedor se aplicam. O fluxo de email/login real permanece no aceite operacional; não foi marcado como comprovado pelo teste SQL.

## Persistência e autenticação

- `modules/nuvem-api.mjs`: REST HTTPS somente em raiz de projeto Supabase, chave `sb_publishable_`, tokens só em memória durante a página (a sessão persistente do aparelho guarda os tokens — nunca a senha — e **Sair** os apaga), erros sem eco de respostas sensíveis, timeout também no corpo, refresh 401 e bloqueio de respostas da conta anterior. Nenhuma chave secreta/service_role é aceita no frontend.
- Entrar não migra a base nem troca o histórico. O usuário precisa selecionar explicitamente um cache isolado e recarregar; a sessão da conta continua guardada neste aparelho.
- `modules/nuvem-ambiente.mjs`: namespace de histórico/rascunhos/IndexedDB por projeto + empresa + usuário + papel, separado também por ambiente visual. O papel persistido serve para cache/apresentação, nunca para autorização do servidor.
- Sair limpa a sessão deste aparelho (tokens guardados são apagados; a configuração da cópia em segundo plano fica guardada e volta sozinha num novo login da mesma conta), mas não apaga fotos/pendências locais. Cache e backups não são criptografados. Use perfil de navegador protegido. Mudança de papel não apaga cópias existentes no dispositivo.
- Nova OS no cache de nuvem exige reserva autenticada de número no backend. Pode haver lacunas após cancelamento/falha de resposta; números reservados não são reaproveitados automaticamente. Edições existentes podem permanecer offline até o envio explícito.

## Modelo e autorização

`supabase/migrations/202612030001_nuvem_multiempresa.sql` cria 18 tabelas com RLS. Todas as escritas de API passam por funções com `auth.uid()`, associação ativa e papel atual. Funções auxiliares não são concedidas à API e usam `search_path` vazio.

- Administrador: gestão de membros, bases e arquivamento sem histórico financeiro, além de OS.
- Técnico: OS/orçamento/checklists/fotos, catálogo/agenda para consulta; sem movimentos do Financeiro, configurações, gestão de membros ou geração de links.
- Atendente: OS, recebimento e geração/revogação de link; sem arquivamento, gestão de membros ou alteração de bases de configuração.
- Comentários internos têm tabela/endpoint próprios; não são acrescentados ao JSON do documento da OS, PDF ou payload público.
- Clientes/aparelhos da OS são snapshots vinculados por FK composta de empresa, não atualizações em massa por nome/CPF. A agenda importada é uma base separada e copiar um cadastro para um novo atendimento não reescreve OS antigas.
- Recibos de mutação garantem repetição do mesmo pedido após perda de resposta, sem nova revisão/OS/lançamento. Reutilizar UUID de operação com outro conteúdo é recusado.
- O banco preserva evidências/termos/assinatura anteriores, pagamentos omitidos e históricos de correções/conciliações. Troca/remoção de quitação/repasse exige correção com original e motivo. Manuais anteriores não podem ser substituídos/apagados pelo sincronizador; correções preservam o lançamento.

## Sincronização e conflitos

São ações explícitas: (1) OS e conteúdos vinculados; (2) catálogo/agenda/manuais permitidos pelo papel. Cada documento/base tem revisão independente; **não existe transação distribuída que torne todas as bases e OS simultaneamente atômicas**. Se uma ação falha após envios anteriores, os recibos/filas permitem conferir/repetir sem duplicar. A interface não declara sincronização global automática.

O algoritmo conserva revisão-base e hash canônico, usa CAS no servidor, fila durável, journal local e a mesma Web Lock do histórico. Dado remoto não substitui edição local feita durante a rede. Alteração nos dois dispositivos, colisão de número sem vínculo, exclusão local ou revisão inconsistente são conflitos, não convites à mesclagem por número/nome.

Em conflito: exporte os dois conjuntos completos, preserve os caches e reabra a OS/base atual antes de reconciliar. Não edite metadados da fila e não apague storage para “resolver”. Não há botão de resolver automaticamente todos os conflitos. Backup dos dados salvos não substitui a fila de sincronização nem inclui rascunhos/tokens/configuração do projeto.

A cópia inicial exige administrador, cache vazio, backup válido/decodificação de imagens e confirmação. A origem permanece intacta e o retorno à base local não a restaura por cima do cache. Se houver colisão com OS já existente no servidor, não há fusão automática.

## Arquivamento administrativo

O botão separado de arquivamento remoto exige administrador, Web Locks, fila sem pendências, revisão atual e backup completo confirmado/baixado antes da chamada. Não é a exclusão local inferida pelo sincronizador. O backend impede arquivar OS com qualquer histórico financeiro; links são revogados na mesma transação. Se a resposta se perde após o COMMIT, nova tentativa reconhece o estado já arquivado sem repetir a operação. Outros caches conservam a cópia e avisam o conflito, em vez de apagar silenciosamente. O atendimento da mesma OS deve estar fechado antes de arquivar.

## Portal

`portal.html` recebe projeto/chave publicável/token no fragmento, com política sem referrer e sem analytics. O backend guarda somente hash do token, com validade de 1–90 dias e revogação por OS.

A projeção pública contém apenas número/revisão/status, identificação reduzida do aparelho, itens liberados, snapshot de termos em lista positiva, conversa pública, resposta e avaliação. Sem cliente privado, fotos, senha/padrão, comentários internos ou livro financeiro. Ao ocultar valores, eles não são enviados como campos numéricos escondidos no navegador.

Responder requer link com valores, estado de orçamento e revisão atual. A mesma resposta é idempotente; mudar a resposta exige revisão pela assistência. Trata-se de declaração pelo possuidor do link, não identidade verificada nem assinatura digital. A resposta **não** cria pagamento/repasse nem ignora guardas de etapa; a equipe consulta o evento e o confere no fluxo da OS. Comentários não têm retry automático após falha de rede: atualize a conversa antes de reenviar. Avaliação está disponível somente após encerramento.

## Importação e backup

Agenda: CSV UTF-8 ou primeira planilha XLSX, seleção explícita de colunas, prévia, erros por linha e sem atualização de cadastros anteriores por nome. Limites de arquivo, linhas, células e ZIP antes da descompressão; fórmulas não são avaliadas/importadas. Bibliotecas locais fixadas no lockfile, sem CDN. A cópia anterior da agenda é solicitada antes da escrita; o operador deve conferir o download.

Backup completo formato 2 acrescenta a agenda e aceita formato 1. Journals antigos de quatro chaves continuam recuperáveis sem mexer em agenda fora do journal. Novos journals abrangem cinco chaves. Restauração é substituição explícita do conjunto salvo, não upload automático ao servidor. Rascunhos/tokens, bytes remotos do catálogo e infraestrutura do serviço não pertencem ao arquivo.

## Pré-requisitos para ativação remota

1. Concluir os controles do snapshot e revisar o SQL/isolamento por papel.
2. Conferir a migração já aplicada; em novo projeto, aplicar a migração pelo mecanismo de migrações, sem importar dados reais por SQL de teste; conferir tabelas/RLS/privilégios e papéis no PostgreSQL remoto.
3. Configurar uma chave **publicável**, email/URLs de retorno corretos e o fluxo real de confirmação do Auth. Não desativar confirmação ou elevar plano só para “passar” um teste.
4. Testar login com uma conta controlada pelo responsável e OS fictícias, dois dispositivos, queda de rede, permissões reais, link visível/oculto/revogado e ausência de duplicação financeira. Não pedir senha por chat.
5. Publicar em caminho novo, preservando byte a byte produção e homologação anterior; conferir site e versão publicados. O publicador 1.20.0 atual continua deliberadamente congelado.
6. Fazer o aceite integrado do checklist mestre. Testes fictícios não comprovam aparelho físico, envio/recebimento WhatsApp ou crédito bancário real.

Se houver problema após ativação, interromper novos envios e manter caches/backups/tabelas para recuperação. Voltar ao modo local não apaga o servidor; não executar limpeza destrutiva de schema como rollback.

## Recuperação de conta e uso real da área da equipe

O projeto **F5 Tec** (`ddkyxrzepniotaqhnqra`) está ativo e saudável (Auth, banco e REST operacionais; conferido em 2026-12-16). A ativação real já foi feita — ver o estado registrado em `supabase-roteiro-angelo.md` (seção 1) — e o que resta é somente: backup completo antes de qualquer importação; importar catálogo+ordens só no aparelho com dados reais mantendo o backup; testar no segundo dispositivo. Não criar a empresa de novo.

A área da equipe aparece com o desbloqueio local da assistência no endereço normal, sem parâmetro de URL. Isso é organização de interface, não autorização de servidor: JWT, vínculo ativo, empresa e papel continuam obrigatórios no banco. Sem desbloqueio, o cliente não vê a aba Equipe.

`conta.html` prepara recuperação por email no projeto F5 Tec escolhido. Solicita somente email e chave publicável (jamais secret/service_role). O retorno HTTPS precisa ser cadastrado de forma **exata** na allowlist de redirects do Auth para o endereço final `/conta.html`, sem wildcard amplo. Conferir SMTP, limites, confirmação e política de senha sem enfraquecê-los.

O fluxo preparado usa retorno **implícito** `#type=recovery&access_token=…&refresh_token=…`. PKCE por `?code=…` não é implementado. Captura o fragmento só em memória, retira-o da barra de endereço, exige clique para conferir no Auth (GET `/user`) e então permite nova senha (PUT `/user`, mínimo oito caracteres, preservando os caracteres exatos). Tokens/senha não são salvos em storage, backup ou logs; a sessão em memória é descartada após sucesso. Recarregar perde o link em memória. Erros não ecoam mensagem arbitrária do servidor. A página usa `no-referrer`, CSP e não carrega recursos de terceiros.

Teste com email fictício/controlado quando Auth estiver saudável. A mensagem de solicitação não confirma existência de conta nem entrega de email. O fluxo não lê/importa OS, não muda senha local da assistência, não modifica base local e não autentica automaticamente o sistema principal. Voltar e entrar explicitamente após recuperar. Não apresentar testes simulados como email realmente recebido.

Para a preparação do item 33, veja `WHATSAPP-OPERACAO.md`. Nenhum envio real ou ativação remota acompanha o código.
