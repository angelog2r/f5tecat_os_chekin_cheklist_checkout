# F5 Tec — correção autorizada da evidência de saída local

## Escopo e resultado

Angelo autorizou expressamente o ajuste restrito proposto na revisão integrada: **congelar a evidência de saída quando o laudo é salvo localmente, sem marcar envio e sem alterar regras ou tratamento das fotos**.

A única mudança no código da aplicação está em `modules/evidencias-os.mjs`, na condição de `congelarEvidenciasOS`:

```js
(os.checkout?.laudoSaidaEnviado === true ||
  os.checkout?.laudoSaidaSalvoLocal === true)
```

Antes, somente `laudoSaidaEnviado === true` permitia congelar a saída. Agora a confirmação local também permite. Permanecem obrigatórios o recebimento físico confirmado e a completude preexistente da etapa. Não há congelamento apenas por abrir o formulário ou aceitar o orçamento.

- Não marca laudo, resumo, WhatsApp ou arquivo como enviado.
- Não substitui evidência já congelada; usa a data real da primeira gravação elegível, sem retroagir registros legados.
- Não altera estrutura, conteúdo, cópia ou validação do snapshot, formato do backup ou geração dos documentos.
- Não altera upload, campos, obrigatoriedade, ordem, hospedagem, links, limpeza ou rotinas de incorporação das fotos. A única exceção autorizada é o próprio gatilho de congelamento, que passa a incluir o caso local.
- Não cria quitação, repasse, entrega, assinatura ou compartilhamento automaticamente.

**Homologação somente. Sem publicação em produção, commit, push, merge ou ativação de serviços externos.** Nenhum dado real dos apps conectados foi consultado. Itens 28–34 continuam adiados.

## Verificação pelo fluxo real

As quatro jornadas contínuas de `tests/browser/aceite-local-continuo.spec.cjs` foram reforçadas para exigir:

1. Snapshot de saída já presente no **primeiro salvamento do laudo local**, antes do encerramento.
2. Checklist congelado idêntico ao checklist confirmado nessa gravação.
3. `laudoSaidaSalvoLocal === true` e `laudoSaidaEnviado === false`.
4. Snapshot de saída exatamente igual após concluir ou cancelar a OS.
5. Restauração do histórico completo, incluindo os snapshots, em contexto de navegador isolado e inicialmente vazio.

Abrange smartphone em tela móvel e PC/notebook em tela desktop, com aprovação e cancelamento explícito. As jornadas continuam conferindo aprovação separada de quitação, cartão 18x e repasse separado, retirada combinada, data/garantia, ausência de senha transitória no histórico/backup e ausência de compartilhamento externo.

O quinto teste, que antes reproduzia a falha conhecida, agora é uma regressão normal: **a marcação `test.fail` foi retirada**. Mantém o controle positivo do caso enviado e exige sucesso também no caso somente local.

## Testes e controles

- **Navegador: 19/19 aprovados**, 138,0 s. Nenhuma falha esperada, inesperada, instabilidade ou teste ignorado. Inclui as quatro jornadas contínuas e as suítes nativas de decisões, gestão, contratos e estoque.
- **Evidências direcionadas: 9/9 aprovados**; três testes novos cobrem confirmação local sem envio e imutabilidade/validação, pré-condições e confirmação estritamente booleana, legado sem retroação e data inválida.
- **Evidências + decisões locais: 20/20 em UTC e 20/20 em America/Sao_Paulo**, 21,4 s e 20,0 s.
- **Regressão geral `npm run check`: 694/694 aprovados**, 409,8 s, sem falhas, ignorados ou pendentes. Inclui consistência do projeto, lint, formatação, sintaxe e testes de domínio/regressão existentes.
- `npm run lint`, `npm run format:check`, `npm run build` e `git diff --check` repetidos ao final: aprovados. A prévia responde HTTP 200 com o gatilho atualizado e `noindex, nofollow`; não foi necessário publicar ou reiniciar o servidor.

Comando de navegador:

```bash
LD_LIBRARY_PATH=/tmp/al2023/lib \
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium \
npx playwright test \
  tests/browser/aceite-local-continuo.spec.cjs \
  tests/browser/contratos-estoque-local.spec.cjs \
  tests/browser/fase2-local.spec.cjs \
  tests/browser/homologacao-decisoes.spec.cjs \
  --reporter=json
```

Logs locais:

- `.cache/homologacao-local/gatilho-browser-final.json`
- `.cache/homologacao-local/gatilho-evidencias-direcionado.txt`
- `.cache/homologacao-local/gatilho-utc.txt`
- `.cache/homologacao-local/gatilho-sp.txt`
- `.cache/homologacao-local/gatilho-check-final.txt`

## Onde conferir e o que ainda falta

[Prévia de homologação — porta 5191](https://5191-i4vio8lysup5hyqw8e3e5.e2b.app/). Recarregue a página antes de iniciar novo atendimento fictício. Use a área da assistência e a senha local existente. A senha sintética dos testes não altera a prévia.

Esta correção resolve **a pendência específica do snapshot de saída local** apontada em `REVISAO-INTEGRADA-LOCAL-01.md`. A matriz desse relatório continua sendo a referência para os demais itens e ressalvas: revisão dedicada de comodato no laudo PC, relatórios/planilhas completos, varredura monetária, sugestões duplicadas, feriados móveis/regionais e localização integral dos controles, entre outros limites já informados.

Não representa aceite humano nem aprovação integral automática das fases 0–2. Não houve novo QA de fotos, aparelho físico, impressão, banco, maquininha ou WhatsApp real.
