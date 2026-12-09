# Publicação e manutenção das actions

O site é estático e deve publicar **somente `dist/`**, gerado pela allowlist em `scripts/public-files.cjs`. Não publicar a raiz do checkout nem ferramentas/testes/dependências.

## Configuração externa do Pages — pendente de permissão

A configuração consultada permanece `build_type: legacy`, origem `main`/`/`. A atualização pela integração para `build_type: workflow` foi novamente negada por **403 Resource not accessible by integration**. Não foi alterada a configuração nem contornada a permissão. Um deploy validado pode ter sucesso mesmo assim, mas isso não elimina a origem legada nem a publicação paralela pela raiz.

Para o responsável com permissão administrativa:

1. Abrir o repositório → **Settings → Pages**.
2. Em **Build and deployment → Source**, selecionar **GitHub Actions** (não “Deploy from a branch”).
3. Confirmar que a opção permaneceu selecionada; informar a conclusão para verificação pela integração. Não compartilhar credenciais.
4. Depois da mudança, executar o workflow **Publicar sistema no GitHub Pages** na `main` e aguardar build/deploy aprovados. Não usar a branch de trabalho para publicar produção.

Verificação de leitura pela CLI já autenticada:

```sh
gh api repos/angelog2r/f5tecat_os_chekin_cheklist_checkout/pages --jq '{build_type,source,status,html_url}'
```

O critério é `build_type: workflow`; a ausência de uma nova publicação dinâmica legada nos pushes seguintes complementa a verificação. Apenas um deploy success não prova que a configuração externa foi corrigida. Não repetir a escrita após 403 sem mudança de permissão/configuração.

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

Os dois workflows preservam npm ci → vendor sem diff → check (release/lint/formato/sintaxe/Node) → Chromium → audit → build. O deploy só recebe permissões de Pages/OIDC depois do build aprovado e publica o artefato `dist/`. Continua restrito à `main`, inclusive execução manual, e usa grupo de concorrência sem cancelar deploy em curso.

A regressão em `tests/manutencao-projeto.test.cjs` confere referências revisadas, ordem de validação e limites de permissão. Não consulta rede nem afirma provar runtime remoto: mudanças futuras de versão exigem conferir release, tag/SHA e `action.yml`, atualizar referências/documentação/teste juntos e validar no CI. Não ampliar permissões nem usar tags móveis para resolver falhas de atualização.

Esta é manutenção de infraestrutura, sem nova release do aplicativo: versão 1.15.0, fluxos, recursos públicos e dados permanecem inalterados. O êxito do PR só valida checkout/setup-node/CI; a confirmação de upload/deploy depende da execução posterior na `main`. Registrar resultados reais no PR, distinguindo aplicação integrada, deploy e configuração externa.
