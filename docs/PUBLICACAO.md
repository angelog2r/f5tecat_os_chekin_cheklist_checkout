# Publicação e manutenção das actions

O site é estático e deve publicar **somente `dist/`**, gerado pela allowlist em `scripts/public-files.cjs`. Não publicar a raiz do checkout nem ferramentas/testes/dependências.

No build, `scripts/cache-bust.cjs` calcula uma impressão SHA-256 da árvore pública e a acrescenta a todas as referências locais HTML/CSS/JS/MJS. Assim, uma atualização renova o URL de todo o grafo de módulos para visitantes retornantes; a versão antiga em query fica apenas para compatibilidade. A impressão não altera chaves, conteúdo nem dados locais. Após o deploy, o job `qa-live` abre e recarrega a página pública com um atendimento sintético isolado, conferindo inicialização, preservação do registro, hash uniforme dos recursos, termos, ajuda e Teczinho.

## Regra de entrega — PR só mergeia com CI verde

Mesmo com merge e publicação autorizados pelo responsável, **um PR só é
mergeado depois de todos os checks do GitHub Actions estarem verdes**
(workflow "Qualidade e segurança": `npm run check`, suíte Chromium, auditoria,
build e conferência do publicador). Se qualquer check falhar, a correção
acontece **na mesma entrega**, antes do merge — nada de PR seguinte corrigindo
o anterior. Esta regra vale para todas as rodadas futuras sem repetição da
ordem. Publicação (workflow "Publicar sistema no GitHub Pages") só depois do
merge, com o disparo manual autorizado (`confirmacao=PUBLICAR-PRODUCAO`) e
conferência da produção viva ao final.

A hospedagem é exclusivamente o **GitHub Pages** via GitHub Actions. A Vercel
não faz parte do projeto: nenhuma configuração, arquivo ou referência dela
existe no repositório (se os status "Vercel" aparecerem nos commits, eles vêm
da integração instalada na conta do GitHub — desconectar é ajuste fora do
repositório, ver relatório da entrega 1.29.1).

## Âncora de produção e verificação automática da origem

O arquivo `scripts/producao-base.json` concentra a **âncora verificada** da
produção (`commit`, `run`, `deployment`, `artefato` e `digest` SHA-256). Não é
mais necessário renovar pins manualmente a cada publicação: `scripts/conferir-deployment.cjs`
valida o deployment vivo do ambiente `github-pages` exigindo:

1. Exatamente 1 deployment em `github-pages`, com `ref: main`, `task: deploy` e `id >= ancora.deployment`.
2. Status mais recente `success`, URL exata do GitHub Pages e `log_url` oficial apontando para `<run>/<deployJob>` deste repositório.
3. Run concluído de `.github/workflows/deploy.yml`, disparado via `workflow_dispatch` na branch `main`, com `repository`/`head_repository` iguais ao repositório oficial, `run.id >= ancora.run`, `build` e `deploy` com `success` e `qa-live` consistente com a conclusão geral do run.
4. Linhagem Git estrita: o SHA do deployment vivo precisa ser igual ou descendente direto (`behind_by: 0`) da âncora **e** ancestral ou igual à `main` atual.
5. Artefato `github-pages` único naquele run, não expirado, da branch `main` e do mesmo repositório, com digest SHA-256 conferido sobre os bytes baixados (e pin exato de `id`/`digest` quando o run for o próprio run da âncora).

No `deploy.yml`, o passo **Preparar produção** chama `node scripts/conferir-deployment.cjs .cache/producao-base.json` logo antes de `publicacao.cjs preparar`, impedindo publicação caso outro deployment entre durante a execução dos testes.

Quando houver mudança de origem, rollback manual anterior à âncora, branch divergente ou falha fora do `qa-live`, o workflow continua travando com `"Produção atual divergente"`. Só é preciso editar `scripts/producao-base.json` se houver decisão deliberada de rotacionar a âncora.

## Configuração externa do Pages — regularizada e verificada

O responsável alterou a origem para **GitHub Actions**. A consulta autenticada da API confirmou **`build_type: workflow`**, com `status: built`. As tentativas anteriores da integração retornaram 403; isso é histórico, não uma pendência atual. Não houve contorno de permissão nem nova escrita após a confirmação.

A API ainda pode retornar o objeto `source` com `main`/`/` herdado. Esse metadado isolado **não significa que o modo legado está ativo**: o discriminante da configuração é `build_type`. Não retornar a “Deploy from a branch”.

Verificação de leitura pela CLI já autenticada:

```sh
gh api repos/angelog2r/f5tecat_os_chekin_cheklist_checkout/pages --jq '{build_type,source,status,html_url}'
```

O último deploy validado verificado na revisão inicial pertence ao commit `a04496d1f206866f5ae9b4f074c31fd1d48c0e09` (app **1.15.0**): workflow [48373172968](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/48373172968), deployment **8419680796**, ambos `success`. Build e deploy com as novas actions concluídos, sem annotations de runtime antigo nos respectivos jobs. O artefato `github-pages` desse workflow está associado ao mesmo SHA. A mudança de configuração ocorreu depois desse deploy; a revisão deve confirmar também uma execução posterior, sem novo workflow dinâmico legado para o mesmo commit. Resultados posteriores devem ser registrados no PR da revisão, sem reescrever estas evidências históricas.

Atualização verificada após o merge do PR #95: o Pages servia o commit `a001cd926a88bf64cf85474717ba447cc95b4c61`; workflow `50360206710`, artefato Pages `17256353537` (digest `sha256:d263bad2f3e7571220c3bd33567d4dc253076b3f8cb27632b7af73faf4234b7f`) e deployment `8671824233` estavam concluídos com sucesso para o mesmo SHA. O PR #97 alinhou o baseline a essa publicação e validou os hashes contra o artefato original no runner GitHub.

Publicação desta entrega: após os merges #96 e #97, o workflow `50423809805` publicou com sucesso o commit `c29e22e7a087f397ee3dbd6d06ba21763d1cc68a`; artefato Pages `17284141643` (digest `sha256:7330738a981d90e685ac99de6873b3fa439ab09921a29381800be73b981f217c`) e deployment `8679256031` confirmam o mesmo SHA e status `success`. O baseline/pins aqui atualizados foram regenerados do build da publicação e serão verificados no CI.

A tentativa de publicação do commit `cdb6344fc38d41d2c0a87edb5bd65a860cdcaf04` criou e concluiu com sucesso o deployment `8697488527` e os jobs `build` e `deploy`, mas o job posterior `qa-live` falhou. O Pages já servia esse commit; a falha posterior não desfaz a publicação. Por isso, o baseline e o pin do artefato precisam acompanhar exatamente esse deployment real, enquanto a trava verifica os jobs individuais `build`/`deploy` em vez de exigir que o workflow inteiro esteja verde. A próxima publicação só prossegue após corrigir o QA e manter os hashes do artefato real; dados locais dos visitantes não são parte desse processo nem são apagados.

Na publicação corretiva do commit `ea14496fca617c37c0cabc35843048bc7c440bea`, `build` e `deploy` também foram sucesso; o QA detalhado reportou sobreposição do Teczinho com `entrarAssistencia`. A evidência identificou uma falsa sobreposição: o cálculo de geometria incluía o botão descendente de `details` fechado no rodapé técnico, portanto invisível ao visitante. O próximo ajuste exclui os descendentes recolhidos do cálculo, sem abrir o menu nem modificar o layout visível. Novo baseline/pins acompanham o deployment efetivo `8698707362` e artefato `17347175804`.

A publicação final após o PR #106 foi concluída no run `50581220729` para o commit `0717aaa500bb415c3d9b73fdbfe3ca36f24b9c20`; `build`, `deploy` e `qa-live` terminaram `success`. O deployment `8699139597` e o artefato `github-pages` `17347379600` (digest `sha256:90d070268383d73e2e7bb25ee47822d7e0509cab894d6d914ef0d4998994da7b`) correspondem ao mesmo SHA. O baseline/pins deste repositório foram alinhados a essa produção final para que a próxima publicação valide a origem atual.

A publicação do Teczinho arrastável foi concluída após o PR #108 no run `50631076741` para o commit `7c5de391025d6b44edd07a660f47e55a0e2de88d`; `build`, `deploy` e `qa-live` terminaram `success`. O deployment `8705398987` e o artefato `github-pages` `17369225369` (digest `sha256:5940ab7bb6d378ec02d58bf6eaaafefd878c8b37de4021a9a66d173da7e08aad`) correspondem ao mesmo SHA. O baseline e os pins foram renovados a partir da árvore `dist/` publicada.

A correção do Teczinho foi mergeada no PR #110 (merge commit `a7d1b088b3547df595b8f5acc015a08a31ad35c2`) e publicada no run `50638647102`; `build`, `deploy` e `qa-live` terminaram `success`. O deployment `8706489479` e o artefato `github-pages` `17371209882` (digest `sha256:28a81ed0189a5d96baa902304b5569c575788e868de3cca3d29a8865ba3c94b6`) correspondem ao mesmo SHA. O QA público verificou o perfil salvo após recargas, os quatro cantos com eventos de toque e o tratamento de posição inválida. Baseline e pins foram alinhados novamente à produção aprovada.

Atualização recente (PRs #132–#137): a publicação viva atual pertence ao commit `ffb94ad3fe52ed28f8c3e9de2f824112729aaf4f` (PR #136, app **1.31.0**), workflow `51146690792` (`build`, `deploy` e `qa-live` com `success`), deployment `8769652503` e artefato `github-pages` `17586057793` (digest `sha256:29436aa8c4f3e9a9747f34842696be66957570402a91a6734240882e000e30ac`). Após o merge do PR #137 (`6e72ab062edcd8d7086700f3bfdaf1d044155f79`), o disparo de publicação `51193547822` travou porque os pins estáticos ainda apontavam para `284d3324b1d8519b89f93697c7fc90dfe4d3a048` (run `51061336531`, deployment `8758928917`). A âncora em `scripts/producao-base.json` foi atualizada para `ffb94ad` e a conferência passou a validar dinamicamente o deployment vivo e sua linhagem Git até a `main`.

Para conferir uma entrega futura:

1. Verificar que o SHA da `main`, o `headSha` do workflow e o SHA do deployment correspondem à mesma entrega.
2. Confirmar `success` do CI e do workflow **Publicar sistema no GitHub Pages**, incluindo build, upload e deploy. Uma falha anterior não deve ser ocultada; não afrouxar testes para publicar.
3. Conferir `success` do status do deployment no ambiente `github-pages` e metadados do artefato `github-pages`, sem expiração na hora da verificação.
4. Confirmar `build_type: workflow`; nos pushes seguintes não deve surgir uma nova execução dinâmica `pages-build-deployment` para o mesmo SHA. Execuções antigas permanecem no histórico.
5. Conferir o site principal, `/dark-tech/`, políticas e recursos críticos por HTTP/navegador quando houver acesso ao host público. Consulta de API/deploy não equivale a comparação byte a byte do conteúdo servido pelo CDN.

Se necessário, executar manualmente o workflow de publicação na **main**, nunca na branch de trabalho. A integração não deve mudar permissões nem trocar a origem de volta para contornar falhas.

## Actions revisadas e fixadas

As referências abaixo foram resolvidas pelas tags oficiais em `actions/*`; `action.yml` foi conferido no mesmo SHA. São compatíveis com runners hospedados `ubuntu-latest`; não é prometida compatibilidade com runners próprios antigos ou GHES.

| Action | Versão | SHA | Runtime interno |
| --- | --- | --- | --- |
| checkout | v7.0.1 | `3d3c42e5aac5ba805825da76410c181273ba90b1` | Node 24 |
| setup-node | v7.2.0 | `8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` | Node 24 |
| upload-pages-artifact | v5.0.0 | `fc324d3547104276b827a68afc52ff2a11cc49c9` | Composite; upload-artifact v7.0.0/Node 24 |
| deploy-pages | v5.0.1 | `368f82528645a54fb793d4d04e342629a3f51346` | Node 24 |

A action de upload referencia internamente `actions/upload-artifact@bbbca2ddaa5d8feaa63e36b76fdaad77386f024f`; o runtime Node 24 dessa dependência também foi conferido.

O runtime interno das actions **não troca o Node do projeto**: instalação/testes/build continuam em **22.22.3**, via `.nvmrc`/engines. Checkout não persiste credenciais; nenhum passo precisa escrever no repositório. Cache npm explícito e permissões mínimas preservados. Sem flags para forçar runtime antigo ou silenciar avisos.

## Validação e atualização futura

Os dois workflows preservam npm ci → vendor sem diff → check (release/lint/formato/sintaxe/Node) → Chromium → audit → build, com permissões somente leitura (`contents: read`, `actions: read` e `deployments: read` nos jobs que conferem a produção viva). O deploy só recebe permissões de Pages/OIDC depois do build aprovado e publica o artefato `dist/`. Continua restrito à `main`, disparado manualmente via `workflow_dispatch`, e usa grupo de concorrência sem cancelar deploy em curso.

A regressão em `tests/manutencao-projeto.test.cjs` confere referências revisadas, ordem de validação e limites de permissão. Não consulta rede nem afirma provar runtime remoto: mudanças futuras de versão exigem conferir release, tag/SHA e `action.yml`, atualizar referências/documentação/teste juntos e validar no CI. Não ampliar permissões nem usar tags móveis para resolver falhas de atualização.

O repositório usa Dependabot **somente para alertas e atualizações de segurança** (sem `.github/dependabot.yml` de atualizações automáticas de versão). A nota histórica desta revisão foi feita originalmente na release 1.15.0; o aplicativo atual está na **1.31.0**. O êxito do PR só valida checkout/setup-node/CI; a confirmação de upload/deploy depende da execução posterior na `main`. Registrar resultados reais no PR, distinguindo aplicação integrada, deploy e configuração externa.

## Limitações de cabeçalhos no Pages

As políticas CSP presentes no HTML são entregues por meta tag. Essa forma não substitui todos os cabeçalhos HTTP: por exemplo, `frame-ancestors` e `Permissions-Policy` não são configuráveis nessa meta, e HSTS depende da hospedagem. O servidor de desenvolvimento não reproduz necessariamente os cabeçalhos enviados pelo GitHub Pages; confira a resposta HTTP da publicação ao validar uma mudança de hospedagem. A CSP da página principal não autoriza estilos inline em atributos ou folhas embutidas; alterações que dependam deles exigem revisão e testes no navegador, inclusive o gerador de QR.
