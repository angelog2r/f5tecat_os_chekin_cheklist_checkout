# F5Tec — laboratório Dark Tech

O laboratório continua em `/dark-tech/`, mas **não mantém mais cópias de código** desde a versão 1.6.0. Esta pasta contém somente documentação; não a publique diretamente.

## Executar e publicar

```sh
nvm use
npm ci
npm run preview:dark-tech  # /dark-tech/ na porta 5181
# ou npm start: / na produção, /dark-tech/ no laboratório
npm run check
npm run test:browser
npm run build             # publicar somente dist/
```

Os servidores escutam em `0.0.0.0`; `PORT` muda a porta. O site publicado é estático e não exige Node.

## Fonte única

- HTML e política: fonte na raiz; `scripts/laboratorio.cjs` acrescenta só diferenças de apresentação (avisos, título e noindex), ajusta referências de assets e marca explicitamente o ambiente.
- `scripts/public-content.cjs`: fornece as páginas geradas ao servidor e ao build. Alterações incompatíveis nos marcadores da fonte fazem a geração falhar, em vez de gerar uma página parcial.
- JS, CSS, configuração, logo e `vendor/`: compartilhados com a raiz. Regras e correções se propagam sem sincronização manual; bibliotecas são locais, sem CDN.
- Build: `dist/dark-tech/` contém apenas `index.html` e `politica-privacidade.html`; seus assets apontam para a raiz do mesmo projeto, inclusive no subdiretório do GitHub Pages.

## Dados continuam separados

| Dado | Produção | Laboratório |
| --- | --- | --- |
| Histórico | `f5tec_os_history_v1` | `f5tec_darktech_os_history_v1` |
| Rascunho | `f5tec_os_rascunho_v1` | `f5tec_darktech_os_rascunho_v1` |
| Banco de fotos | `f5tec_fotos_rascunho_v1` | `f5tec_darktech_fotos_rascunho_v1` |

Chaves derivadas de contador, geração e abas acompanham os respectivos namespaces. Não há importação, migração nem limpeza cruzada. A configuração ausente impede a abertura de qualquer banco de fotos. Links técnicos gerados pelo laboratório permanecem em `/dark-tech/`; a URL não concede acesso técnico.

A separação é operacional, **não uma fronteira de segurança**: as páginas da mesma origem podem acessar os mesmos recursos do navegador. O bloqueio visual por senha não substitui autenticação real.

## Fotos e envios

Use dados sintéticos: os envios e uploads da interface são reais quando o operador os aciona. O pipeline restaurado a pedido do responsável começa no OnlyFiles (`expire=0`, sem expiração solicitada, apenas best-effort), seguido de Tmpfiles, Litterbox e Catbox. Links são públicos, inclusive fotos com IMEI, e não há garantia de exclusão ou permanência. A política gerada descreve o comportamento atual. Testes HTTP simulados não comprovam disponibilidade real dos provedores.

## Validação

Ver `tests/dark-tech.test.cjs`, `tests/laboratorio-compartilhado.test.cjs`, `tests/rascunho-fotos.test.cjs` e cenários Chromium de laboratório/legados. Próximas etapas estão em `docs/PLANO-MANUTENCAO.md`; a primeira fatia ES foi introduzida em 1.7.0 e é compartilhada com a raiz. Estado/persistência/eventos clássicos e lint/format seguem pendentes. Ver `docs/ARQUITETURA-MODULOS.md`.
