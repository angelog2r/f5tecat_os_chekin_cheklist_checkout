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

## Etapa 3 — módulos ES (concluída em 1.14.0)

As entregas 3A–3G (1.7.0–1.13.0) extraíram contratos, sessão, guia e repositórios. A entrega final 1.14.0 migrou o restante em conjunto, sem novas publicações parciais:

- Estado efêmero explícito por documento e módulos de domínio/interface, com imports diretos.
- Rascunho/restauração, clonagem de fotos e limpeza coordenada; geração, posse e guardas preservadas.
- Orçamento/pagamento/registros, agenda/comodato/checklists, histórico/revisão, mensagens/envios, PDF/editor e backup separados.
- Eventos e inicialização explícitos; configuração/utilitários ES. Removidos núcleo clássico e ponte, sem namespace global equivalente.
- Testes migrados para o mesmo grafo, com instrumentação confinada ao harness. Chromium cobre também o caminho publicado sem instrumentação e falhas essenciais.
- Build/allowlist, MIME, prefixo Pages/laboratório, boot/erro e bibliotecas locais preservados.

Ver contratos, decisões e limites em `ARQUITETURA-MODULOS.md`. Não houve redesenho dos fluxos, mudança dos formatos/chaves ou promessa de autenticação real/retenção de fotos. O histórico das releases parciais permanece no changelog.

## Etapa 4 — ferramentas e estilos (pendente)

- Introduzir ESLint e Prettier com escopo inicial controlado; separar formatação mecânica das mudanças funcionais para manter o diff revisável.
- Extrair estilos inline por componente, incluindo conteúdo dinâmico, sem relaxar CSP nem mudar estados condicionais.
- Expandir lint/format gradualmente; não silenciar regras em massa para aparentar conformidade.

## Critérios de aceite por entrega

`npm run check`, Chromium completo, audit, vendor sem diff, build e allowlist aprovados; evidências do laboratório isolado quando afetado; changelog/versões consistentes. Merge somente com checks aprovados; publicação só anunciada após deploy confirmado.
