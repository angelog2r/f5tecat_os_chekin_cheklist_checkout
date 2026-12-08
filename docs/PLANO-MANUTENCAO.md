# Manutenção incremental — F5Tec

## Etapa 1 — uploads, Node e release

Escopo desta entrega: uploads exclusivamente temporários, política/CSP/testes correspondentes, Node exato compartilhado no CI, versões alinhadas e changelog. Não exige backend nem Node no site publicado.

- Litterbox é o principal, com `time=72h`; uma repetição em HTTP 5xx. Tmpfiles é a única alternativa, com prazo informado pelo serviço de aproximadamente uma hora.
- Não há fallback para serviços sem expiração. Falha bloqueia a mensagem incompleta e permite nova tentativa, sem descartar fotos locais. Upload parcial pode deixar cópias externas.
- Links são públicos; prazos dependem de terceiros e não comprovam exclusão. Remover um provedor não apaga uploads anteriores. Histórico, rascunho, IndexedDB e arquivos de backup têm retenção separada.
- Os validadores dos links antigos permanecem por compatibilidade, não como permissão de upload. CSP de conexões não inclui OnlyFiles nem Catbox.
- Testes interceptados verificam o contrato HTTP e o fluxo, **não** demonstram disponibilidade, CORS ou remoção real nos provedores. O ambiente de desenvolvimento desta entrega não tem acesso de rede a esses hosts; validar a disponibilidade real em ambiente autorizado antes do uso operacional, com foto sintética e sem dados pessoais.
- A versão de Node permanece fixada até atualização deliberada com audit e testes. Node 22.22.3 é a versão usada na validação local desta etapa. A fixação não garante atualizações automáticas de segurança.

## Etapa 2 — eliminar duplicação do laboratório (pendente)

1. Inventariar as diferenças de HTML, configuração e IndexedDB; registrar os namespaces de produção e laboratório em testes.
2. Compartilhar assets idênticos por caminhos relativos compatíveis com GitHub Pages, mantendo os arquivos específicos de apresentação/configuração por ambiente.
3. Parametrizar o nome do banco de fotos e o destino dos links de maneira explícita; nunca inferir permissão técnica da URL nem misturar dados.
4. Adaptar allowlist de publicação, servidor, CSP e testes de laboratório. Validar produção e laboratório com armazenamento legado preenchido antes do merge.

## Etapa 3 — módulos ES (pendente)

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
