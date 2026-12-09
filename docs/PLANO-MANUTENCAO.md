# Manutenção incremental — F5Tec

## Etapa 1 — Node e release concluídos; política de fotos revertida a pedido

Node 22.22.3 continua fixado em `.nvmrc`, engines e lockfile; ambos workflows usam a mesma fonte. Versões e changelog permanecem verificados automaticamente. A fixação exige atualização deliberada para receber correções de segurança.

A restrição temporária da versão 1.5.0 foi revertida explicitamente pelo responsável antes da etapa 2: o pipeline atual usa **OnlyFiles primeiro** (`expire=0`, retenção sem expiração solicitada, best-effort), depois Tmpfiles, Litterbox (72h solicitadas) e Catbox. Política, CSP e testes refletem os destinos reais. Não prometer exclusão, privacidade ou permanência.

Os testes HTTP são interceptados: verificam contrato e fluxo, não disponibilidade/CORS ou exclusão reais. O sandbox não acessa esses hosts de upload; validar disponibilidade em ambiente autorizado com imagem sintética e sem dados pessoais. Upload parcial pode deixar cópias externas. Histórico, rascunhos, backups e arquivos externos têm retenção separada.

## Etapa 2 — eliminar duplicação do laboratório (concluída em 1.6.0)

- Páginas do laboratório derivadas do HTML principal por `scripts/laboratorio.cjs`, com marcadores verificados: falha explícita se o contrato mudar. Nenhum `<base>` que altere links de atendimento.
- Scripts, CSS, logo, bibliotecas e configuração compartilhados por URLs relativas. Só documentação permanece em `dark-tech/`; build gera as duas páginas estáticas na pasta `dist/dark-tech/`.
- `scripts/public-content.cjs` é a única resolução de conteúdo público para servidor/build. A allowlist continua restrita, sem publicar ferramentas, testes ou documentação.
- Ambiente determinado explicitamente no script de configuração do HTML gerado; não concede permissão técnica. Namespaces legados de histórico/rascunho/contadores/IndexedDB preservados; falta de configuração bloqueia a abertura do banco, sem fallback para produção.
- Testes Node cobrem geração e build sem cópias; Chromium cobre dois ambientes com histórico, contador, rascunho e IndexedDB legados, limpeza cruzada, carregamento de PDF/QRCode e acessibilidade. Nenhuma migração/apagamento de dados.
- A recuperação de versões anteriores deve ser feita por commit completo e build; não restaurar apenas um script compartilhado sem revisar a configuração de armazenamento.

## Etapa 3 — módulos ES (em andamento; entregas 3A em 1.7.0, 3B em 1.8.0, 3C em 1.9.0, 3D em 1.10.0, 3E em 1.11.0, 3F em 1.12.0 e 3G em 1.13.0)

**Concluído na etapa 3A:** entrada `type="module"`, módulos ES de dados fixos/links/upload, adaptadores de rede/tempo explícitos e ponte única de compatibilidade. Servidor, build, caminhos do laboratório e recuperação de falha de módulos testados. Ver `docs/ARQUITETURA-MODULOS.md`.

**Concluído na etapa 3B:** sessão efêmera por documento (modo/acesso/destino pendente/trava), snapshots imutáveis e ações explícitas; guia ES com leitura de estado e dependências injetadas, sem bindings lexicais do núcleo.

**Concluído na etapa 3C:** repositório ES do histórico com storage/JSON/validação/locks injetados, cache por instância e falhas/recuperação explícitas. Regras de domínio e guardas da sessão mantidas no núcleo.

**Concluído na etapa 3D:** contador durável de OS em ES com storage, chave, JSON, ano e cálculo explícitos; máximos/erros/coordenação do núcleo preservados, sem reset dos contadores.

**Concluído na etapa 3E:** repositório textual com storage local/de sessão explícitos e factory de fotos IndexedDB em ES. Chaves, bancos, estruturas, geração e cópias inválidas preservados.

**Concluído na etapa 3F:** coleta, validação e aplicação dos campos do rascunho em ES, com documento/escape/validadores explícitos. Dados validados antes de resetar o formulário; senha/arquivo e permissões não restaurados.

**Concluído na etapa 3G:** coordenador ES de posse/preparação, identidade/origem/geração por documento com snapshots e adaptadores; locks/fallback/recuperação preservados.

**Ainda pendente:** restante do estado, orquestração de limpeza/clonagem e restauração de domínio dos rascunhos, eventos DOM do núcleo, mensagens/PDFs e remoção do núcleo/ponte clássicos. A sequência abaixo continua sendo a direção da migração, não uma lista toda concluída nesta release.

1. Mapear dependências e efeitos globais; começar por funções puras e contratos de fotos/validação, não converter o arquivo todo mecanicamente.
2. Definir uma camada de estado explícita e dependências injetadas para DOM, persistência e rede. Centralizar seletores progressivamente.
3. Migrar inicialização para `type=module`, preservando checkpoints reais, recuperação de erro, ordenação do boot, senha e restauração do rascunho. Revisar CSP, caminhos e MIME no Pages/servidor.
4. Migrar testes que hoje executam scripts em contexto jsdom e substituem funções globais. Remover pontes globais só quando os consumidores e os testes tiverem sido atualizados.
5. Validar mensagens, PDFs, concorrência de abas, upload e falhas com fixtures antigas; usar commits pequenos com rollback possível.

## Etapa 4 — ferramentas e estilos (pendente)

- Introduzir ESLint e Prettier com escopo inicial controlado; separar formatação mecânica das mudanças funcionais para manter o diff revisável.
- Extrair estilos inline por componente, incluindo conteúdo dinâmico, sem relaxar CSP nem mudar estados condicionais.
- Expandir lint/format gradualmente; não silenciar regras em massa para aparentar conformidade.

## Critérios de aceite por entrega

`npm run check`, Chromium completo, audit, vendor sem diff, build e allowlist aprovados; evidências do laboratório isolado quando afetado; changelog/versões consistentes. Merge somente com checks aprovados; publicação só anunciada após deploy confirmado.
