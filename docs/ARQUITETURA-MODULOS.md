# Módulos ES — F5Tec (etapa 3A, versão 1.7.0)

Esta entrega inicia a migração, **não converte todo o monólito**. Estado, persistência, eventos, mensagens completas e PDFs ainda estão no núcleo clássico. Não há framework, bundler, backend ou runtime Node no site publicado.

## Ordem de carregamento

```text
index.html (ou HTML gerado do laboratório)
 ├─ boot.js                    abertura/erro, sem simular conclusão
 ├─ config.js [defer]           ambiente explícito e namespaces legados
 ├─ utils.js [defer]            contratos legados de validação/cálculo
 ├─ rascunho-fotos.js [defer]   banco local configurado, sem rede
 └─ app-entry.mjs [module]
     └─ modules/compatibilidade.mjs
         ├─ atendimento-dados.mjs
         ├─ fotos-links.mjs
         └─ fotos-upload.mjs → fotos-links.mjs
     → instala ponte de contratos
     → carrega script.js (núcleo clássico compartilhado)
     → carrega fluxo-guiado.js (apresentação opcional)
```

LZString continua local e deferido na inicialização. O núcleo mantém o fluxo assíncrono de restauração e só chama `ready()` após seus checkpoints reais. O guia pode chegar depois da avaliação inicial do núcleo, mas nunca antes das definições e dos eventos síncronos dele.

A entrada e os imports são resolvidos por `import.meta.url`, no diretório comum da aplicação, inclusive em `/dark-tech/` e no prefixo de projeto do Pages. Não se usa `<base>`. O servidor entrega `.mjs` como `text/javascript`; a publicação estática inclui os módulos pela allowlist existente. CSP continua `script-src 'self'`, sem eval, CDN ou scripts inline de inicialização.

## Responsabilidades extraídas

| Módulo | Responsabilidade | Dependências e efeitos |
| --- | --- | --- |
| `atendimento-dados.mjs` | Triagem, hardware, IDs de fotos e seletores do calendário | Só definições, sem ler DOM/armazenamento |
| `fotos-links.mjs` | Validar URLs autorizadas e formatar o bloco categorizado de fotos | Funções puras; mantém compatibilidade dos links antigos |
| `fotos-upload.mjs` | OnlyFiles e alternativas anteriores, multipart, timeouts, retry e erros | Recebe `fetch`, `FormData`, `AbortController` e temporizadores explicitamente; não envia nada ao importar |
| `compatibilidade.mjs` | Instalar os contratos ES para consumidores clássicos | Um único namespace transitório `window.F5TECModulos`, instalado explicitamente |
| `app-entry.mjs` | Ordenar módulos, núcleo e guia; sinalizar falha | Não lê histórico, não libera acesso, não inicia upload |

As funções globais antigas de links/upload/formatação são pequenas delegações, sem segunda implementação. As dependências de rede/tempo são resolvidas a cada chamada pela ponte: os testes e o código existente podem continuar substituindo os adaptadores da janela.

## Invariantes preservados

- OnlyFiles primeiro, `expire=0` (retenção sem expiração solicitada, best-effort), depois Tmpfiles, Litterbox e Catbox. Política/CSP não foram alteradas nesta etapa.
- Normalização JPEG, cache/deduplicação em memória, fila de uploads e salvamento local continuam no núcleo. O transporte extraído não altera essas decisões.
- Nome genérico, ausência de credenciais/referrer, validação de retorno, timeouts e retry limitado preservados.
- Selecionar fotos não faz upload. Falha não prepara laudo incompleto nem confirma envio real do WhatsApp.
- Boot de 5s e apresentação de 10s mantidos; falha de módulo essencial é erro, não progresso inventado. Falha do guia mantém o formulário completo, como antes.
- Nenhuma migração de histórico/rascunho/IndexedDB, alteração de senha ou concessão de permissão por URL. Produção e laboratório mantêm seus namespaces.

## Testes sem cópia ou transpilação

O helper jsdom importa os módulos ES reais pelo suporte síncrono do Node 22.22.3 a `require(ESM)` sem top-level await, instala a mesma ponte e executa o núcleo clássico. Não mantém implementação alternativa. A entrada do navegador tem top-level await e é validada no Chromium, não emulada por esse helper.

Há também testes com `import()` nativo para contratos puros e adaptadores explícitos, além de cenários Chromium do grafo, MIME, ordem de carregamento, módulo/entrada/núcleo ausente e recuperação. As suítes existentes exercitam os consumidores da ponte, upload, fotos, PDFs, dados legados, duas abas e laboratório.

Testes de upload usam respostas simuladas: não comprovam disponibilidade/CORS nem retenção real dos provedores. Testes de navegador não substituem avaliação em dispositivos físicos, Firefox ou Safari. O site agora exige suporte nativo a ES modules; não há polyfill ou bundle de compatibilidade antiga.

## Continuação da etapa 3 (pendente)

1. Extrair estado de atendimento/sessão com getters/ações explícitas; substituir acesso lexical do guia a `modoAtual`/`enviando` sem alterar validações de domínio.
2. Extrair persistência/histórico/rascunhos com dependências de storage e contratos de concorrência; continuar usando fixtures antigas e testes de conflito entre abas.
3. Separar mensagens/PDFs e eventos DOM, centralizando seletores por área. Manter resolução das bibliotecas locais e contratos de autenticação/fotos.
4. Migrar os consumidores para imports diretos e remover as pontes/bindings globais somente quando os testes correspondentes forem adaptados.
5. Remover o carregamento clássico do núcleo no fim da migração. Não renomear apenas o monólito como `.mjs` nem expor centenas de propriedades globais para aparentar conclusão.

Cada fatia requer changelog, verificação de versão/Node, regressões e CI completo antes do merge. Ao modificar contratos ES, revisar também os sufixos de cache dos imports e da entrada. Para rollback, publicar um commit completo: HTML, entrada, módulos e núcleo precisam ter contratos coerentes.
