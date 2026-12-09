# Manutenção incremental — F5Tec

## Etapa 1 — Node e release concluídos; política de fotos revertida a pedido

Node 22.22.3 continua fixado em `.nvmrc`, engines e lockfile; ambos workflows usam a mesma fonte. Versões e changelog permanecem verificados automaticamente. A fixação exige atualização deliberada para receber correções de segurança.

A restrição temporária da versão 1.5.0 foi revertida explicitamente pelo responsável antes da etapa 2: o pipeline atual usa **OnlyFiles primeiro** (`expire=0`, retenção sem expiração solicitada, best-effort), depois Tmpfiles, Litterbox (72h solicitadas) e Catbox. Política, CSP e testes refletem os destinos reais. Não prometer exclusão, privacidade ou permanência.

Os testes HTTP são interceptados: verificam contrato e fluxo, não disponibilidade/CORS ou exclusão reais. O sandbox não acessa esses hosts de upload; validar disponibilidade em ambiente autorizado com imagem sintética e sem dados pessoais. Upload parcial pode deixar cópias externas. Histórico, rascunhos, backups e arquivos externos têm retenção separada.

## Etapa 2 — eliminar duplicação do laboratório (concluída em 1.6.0)

- Páginas do laboratório derivadas do HTML principal por `scripts/laboratorio.cjs`, com marcadores verificados: falha explícita se o contrato mudar. Nenhum `<base>` que altere links de atendimento.
- Scripts, CSS, logo, bibliotecas e configuração compartilhados por URLs relativas. Só documentação permanece em `dark-tech/`; build gera as duas páginas estáticas na pasta `dist/dark-tech/`.
- `scripts/public-content.cjs` é a única resolução de conteúdo público para servidor/build. A allowlist continua restrita, sem publicar ferramentas, testes ou documentação.
- Ambiente determinado explicitamente no HTML gerado (desde 1.14.0, atributo `data-ambiente` no elemento `html`); não concede permissão técnica. Namespaces legados de histórico/rascunho/contadores/IndexedDB preservados; falta de configuração bloqueia a abertura do banco, sem fallback para produção.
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

## Etapa 4 — ferramentas e estilos (concluída em 1.15.0)

- ESLint 10 recomendado e imports não utilizados em todos os módulos próprios, boot, ferramentas e testes; ambientes browser/Node separados. Zero avisos no CI. Globals do harness derivados do AST só nos testes, nunca para mascarar imports indefinidos na aplicação.
- Prettier nos módulos, scripts, testes, CSS e JSON de configuração. Formatação mecânica em commit próprio, separada das correções e extração; AST normalizada de 128 arquivos JS equivalente antes/depois desse commit.
- Extraídos todos os estilos inline do HTML e dos geradores dinâmicos, sem relaxar CSP. `componentes.css` após o tema e `privacidade.css` na posição original da folha embutida; duas folhas compartilhadas com o laboratório e incluídas na allowlist/build.
- Classes específicas substituem atributos/propriedades style, inclusive laudo, resumo, erro de inicialização e QR staging. Ocultação por `display:none` usa `.hidden`; o staging QR mantém posição fora da tela e `visibility:hidden`. A única leitura `style.display` do guia foi preservada, sem escrita inline.
- Regra local de lint impede reintrodução de escrita de style/atributo/template nas fontes da aplicação; regressões verificam folhas externas, cores/medidas e estados nos dois ambientes. Comparação de 228 conjuntos de propriedades computadas (390/1280px, principal/laboratório/políticas) sem diferenças.
- Sem supressão em massa: exceção localizada de causa de erro preserva a política de não propagar dados brutos em erro público. HTML, documentos e vendor não são reformatados automaticamente; a expansão futura deve manter os marcadores do gerador e texto dos termos.

Ver escopo, comandos e manutenção em `QUALIDADE-ESTILOS.md`.

## Infraestrutura complementar — concluída; documentação revisada

As actions de CI/deploy foram atualizadas para runtime interno Node 24, com SHA fixado e Node do projeto 22.22.3 preservado (PR #57). CI do PR/push/main e build/upload/deploy confirmados; jobs finais sem annotations de runtime antigo. Ver `PUBLICACAO.md`.

A configuração externa do Pages foi regularizada pelo responsável e verificada pela API como **`build_type: workflow`**, `status: built`. O objeto `source` legado pode continuar na resposta sem estar ativo. As tentativas 403 anteriores permanecem históricas; não há mais ajuste manual de origem pendente. Deploy anterior à mudança: workflow 48373172968/deployment 8419680796, `success`, commit a04496d1f206866f5ae9b4f074c31fd1d48c0e09. A revisão deve verificar uma publicação posterior à mudança e registrar o resultado no PR correspondente.

Não existe etapa 5 definida neste plano. As etapas 1–4 e a configuração complementar estão concluídas; isso não elimina manutenção contínua nem os limites de validação abaixo.

## Limites da revisão e da publicação

- CI/Chromium/jsdom não substituem todos os dispositivos reais, Firefox/Safari ou avaliação integral de acessibilidade.
- Uploads interceptados não comprovam disponibilidade/CORS/retenção reais dos provedores. OnlyFiles primeiro foi mantido por solicitação explícita, sem prometer permanência ou exclusão.
- O bloqueio técnico é visual, não autenticação de servidor; a aplicação continua estática e com dados locais não criptografados.
- API do Pages, status de deployment e artefato permitem rastrear a entrega. A leitura HTTP direta do domínio público e comparação do CDN dependem de acesso de rede a esse host; não afirmar que foram feitas se o ambiente não permite.
- Falhas intermitentes anteriores de Chromium no deploy permanecem no histórico; reexecuções aprovadas não demonstram a causa. Investigar os logs completos quando houver acesso, sem silenciar testes.

## Critérios de aceite por entrega

`npm run check`, Chromium completo, audit, vendor sem diff, build e allowlist aprovados; evidências do laboratório isolado quando afetado; changelog/versões consistentes. Merge somente com checks aprovados; publicação só anunciada após deploy confirmado.
