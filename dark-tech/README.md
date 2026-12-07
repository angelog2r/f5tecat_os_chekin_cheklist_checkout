# F5TEC — Dark Tech / 01

Cópia experimental independente da versão original, tomada do commit `d67f6fb1d7f2271ad46458be85f6bab2ebf87785` (PR #31). A raiz continua sendo o sistema original; não há redirecionamento, importação nem migração automática dele para a cópia.

## Ver e comparar

```sh
npm ci
npm run preview:dark-tech
# Abre /dark-tech/ na porta 5181; /index.html mostra a original.
# PORT permite escolher outra porta. Servidor vinculado a 0.0.0.0.
```

`npm start` também serve `/dark-tech/`, preservando a raiz original. Após eventual publicação, o caminho será `https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/dark-tech/`. Criar a cópia não publica esse endereço: depende de integração/deploy posterior.

## Organização

- Snapshot dos HTML, scripts, CSS-base, logo e bibliotecas locais em `dark-tech/`. Sem CDN, fontes remotas ou dependências novas.
- `dark-tech.css` sobrepõe somente o visual da cópia: grafite, verde menta, ciano, grade sutil, cabeçalho editorial e formulários responsivos. Inclui abas, checklists, orçamento, histórico, diálogos, calendário, boot e política. PDFs continuam claros e adequados para impressão.
- `index.html` tem cabeçalho experimental, aviso de separação, link explícito para a original e folha do tema. IDs/names e fluxo das cinco abas permanecem intactos.
- `config.js` mantém regras de negócio, contato e bloqueio visual; somente edição/versão, namespaces locais e endereço base dos links técnicos diferem. Links gerados ficam na cópia, incluindo prévias em subdiretórios.
- `rascunho-fotos.js` usa um banco IndexedDB próprio. Nenhum registro da original é copiado automaticamente.
- `script.js`, `utils.js`, `boot.js` e as bibliotecas são snapshots funcionais; alterações futuras da raiz **não atualizam a cópia automaticamente**. Reaplicar correções de segurança nas duas versões e reexecutar testes. O comando vendor padrão atualiza apenas a raiz; ao atualizar dependências, sincronizar também o vendor desta cópia e suas licenças.

## Isolamento operacional (não de segurança)

| Dado | Original | Dark Tech |
| --- | --- | --- |
| Histórico e contador anual | `f5tec_os_history_v1` e derivados | `f5tec_darktech_os_history_v1` e derivados |
| Rascunhos, posse, sessão e geração | `f5tec_os_rascunho_v1` e derivados | `f5tec_darktech_os_rascunho_v1` e derivados |
| Fotos temporárias IndexedDB | `f5tec_fotos_rascunho_v1` | `f5tec_darktech_fotos_rascunho_v1` |

Limpar dados dentro de uma versão não limpa a outra. **Apagar todos os dados do site no navegador remove ambas**, pois compartilham a origem. Isso não é sandbox de segurança: JavaScript da mesma origem pode tecnicamente acessar os dois namespaces. Para isolamento de confiança seria necessário outro domínio/origem.

A cópia não é um simulador: WhatsApp, uploads públicos, exportação/importação e geração de PDF continuam funcionais. Use dados sintéticos para avaliar o visual. Um backup pode ser importado manualmente, mas isso não mantém sincronização com a original. Números podem coincidir entre versões: não operar ambas como produção ao mesmo tempo sem um plano de identificação e migração. O teste não dispara uploads nem mensagens reais.

## Validação

- Node: namespaces distintos, contato/regras preservados, sintaxe dos scripts e IDs/names preservados; allowlist e servidor com caminhos em subdiretório.
- Playwright: cinco abas de 320 a 1440 px, axe, foco e modal; salvar/limpar original e cópia sem cruzar históricos/rascunhos/fotos; JPEG local, PDFs A4/58mm com jsPDF real, links técnicos no caminho da cópia e política temática.

```sh
npm run check
npm run test:browser
npm run build
```

A allowlist inclui explicitamente os arquivos públicos da cópia; este README, testes e arquivos internos continuam fora da publicação. O build não substitui arquivos raiz pelos da experiência.

Validação desta implementação: **331/331 testes Node** e **31/31 testes Chromium** aprovados, incluindo as regressões da versão original. Build aprovado; comparação confirmou que HTML/CSS/JS/configuração, política, logo e bibliotecas da raiz não foram alterados. A prévia não implica publicação nem merge.
