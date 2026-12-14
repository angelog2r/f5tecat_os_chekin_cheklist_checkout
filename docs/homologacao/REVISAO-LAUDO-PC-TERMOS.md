# F5 Tec — laudo de PC/notebook e termos por perfil

## Escopo deste avanço

Continuação das pendências locais das fases 0–2, após o “Próximo” de Angelo. Este bloco trata a menção genérica a comodato no documento de PC/notebook, apontada no item 7 da matriz.

**Homologação somente. Sem publicação em produção, commit, push, merge, ativação externa ou consulta a dados reais dos apps conectados. Itens 28–34 permanecem adiados.**

## Origem e correção

A triagem e a oferta de comodato já eram excluídas do fluxo PC. A menção genérica restante vinha da cláusula **1.9 Aparelho Reserva (Comodato)** dos termos gerais, que era capturada no texto da OS e reproduzida no PDF independentemente do perfil.

Correção aplicada:

- A cláusula 1.9 passa a ter marcação explícita de aplicabilidade ao perfil móvel, sem alterar seu texto.
- Ao selecionar PC/notebook, essa cláusula fica oculta na apresentação e é excluída da cópia textual dos termos novos. As outras cláusulas permanecem integrais, inclusive quando a caixa inteira de termos está oculta na área técnica.
- Ao voltar para smartphone/tablet, a cláusula reaparece, com o texto original. Não há remoção permanente do HTML nem alteração das demais cláusulas ou renumeração do documento.
- A geração da mensagem separada de termos passa a priorizar **o texto já registrado na OS**, quando existente. O texto atual por perfil serve de alternativa para registros sem snapshot. Preparar a mensagem não altera o histórico nem declara novo aceite.
- Snapshots antigos não são filtrados, substituídos ou “corrigidos” retroativamente. Um documento histórico pode continuar mencionando comodato porque isso fazia parte dos termos efetivamente registrados. Essa preservação é intencional, não uma oferta nova a PC.

Não houve reescrita jurídica geral dos termos nem mudança das regras de garantia, orçamento, pagamento, devolução ou assinatura.

## Arquivos da aplicação alterados neste bloco

- `index.html`: marcação da cláusula específica, sem alterar seu texto.
- `modules/aplicacao/checklists.mjs`: visibilidade da cláusula conforme o perfil.
- `modules/aplicacao/contexto.mjs`: extração textual exclui somente a cláusula móvel quando o perfil atual é PC.
- `modules/aplicacao/envio-mensagens.mjs`: reenvio de termos usa primeiro o snapshot registrado.

**Fotos não foram alteradas:** nenhuma rotina, campo, rótulo de foto, obrigatoriedade, ordem, hospedagem, upload, link, limpeza ou incorporação foi modificada. Os seletores de conteúdo/fotos do menu de PDF também permanecem como estavam. O gerador de PDF não foi modificado; o novo texto correto chega a ele pelo snapshot dos termos.

## Provas adicionadas

### Domínio

Novo `tests/termos-perfil.test.cjs`, quatro casos executados nas fixtures principal e de compatibilidade antiga:

1. PC exclui somente a cláusula de comodato; as demais palavras permanecem. A caixa oculta nas abas técnicas não faz o restante do termo desaparecer. Voltar para smartphone/tablet recupera o texto original.
2. OS de PC com termos legados continua exibindo o perfil PC, mas mantém o snapshot antigo intacto ao preparar reenvio e ao salvar novamente. Preparar a mensagem não modifica a base. O texto registrado prevalece mesmo se o formulário depois estiver em outro perfil.

Com `termos-whatsapp` e `pc-notebook`: **20/20 aprovados em UTC e 20/20 em America/Sao_Paulo**, em 24,1 s e 24,6 s. Também passaram os 20 casos na primeira execução direcionada final, em 20,0 s.

A fixture histórica usa uma versão de termos válida para o esquema existente; não foi relaxada nenhuma validação de backup/histórico.

### Navegador nativo

`tests/browser/aceite-local-continuo.spec.cjs` foi reforçado nas quatro jornadas que começam com base vazia e percorrem o cadastro real:

| Jornada | Texto novo registrado | PDF A4 e 58 mm | Backup isolado |
| --- | --- | --- | --- |
| Smartphone aprovado | Mantém cláusula 1.9 | Mantém a referência contratual a comodato | Restaura o histórico e os termos iguais à origem |
| Smartphone cancelado | Mantém cláusula 1.9 | Mantém a referência contratual a comodato | Restaura o histórico e os termos iguais à origem |
| PC/notebook aprovado | Sem cláusula genérica de comodato | Sem comodato/aparelho reserva no texto dos dois PDFs | Restaura o histórico e os termos iguais à origem |
| PC/notebook cancelado | Sem cláusula genérica de comodato | Sem comodato/aparelho reserva no texto dos dois PDFs | Restaura o histórico e os termos iguais à origem |

Também confere que os termos do primeiro salvamento permanecem idênticos no encerramento e na mensagem separada de termos. O texto final de atendimento PC não menciona comodato/aparelho reserva.

Os PDFs foram gerados pelo módulo ES e jsPDF reais no navegador; a conferência utiliza os comandos textuais internos das páginas dos documentos, **não inspeção visual ou QA de fotos/impressão**. Nenhuma mensagem foi enviada de fato.

Com as suítes nativas de decisões, gestão, contratos e estoque: **19/19 aprovados, 132,2 s**, sem falhas esperadas, inesperadas, instáveis ou testes ignorados.

Comando:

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

### Regressão e logs

**Regressão geral `npm run check`: 698/698 aprovados**, 419,8 s; sem falhas, ignorados ou pendentes. Inclui consistência do projeto, lint, formatação, sintaxe e a suíte geral de testes. `npm run lint`, `npm run format:check`, `npm run build` e `git diff --check` foram repetidos ao final e aprovados. Build local não é deploy.

A prévia foi conferida com HTTP 200, marcação da cláusula por perfil atualizada e `noindex, nofollow`. Não foi necessário publicar ou reiniciar o servidor.

Logs locais:

- `.cache/homologacao-local/pc-termos-direcionados.txt`
- `.cache/homologacao-local/pc-termos-utc.txt`
- `.cache/homologacao-local/pc-termos-sp.txt`
- `.cache/homologacao-local/pc-termos-browser-final.json`
- `.cache/homologacao-local/pc-termos-check-final.txt`

## Homologação e matriz de pendências

[Prévia temporária — porta 5191](https://5191-i4vio8lysup5hyqw8e3e5.e2b.app/). Recarregue antes de iniciar um atendimento fictício. Na etapa de termos de um PC/notebook novo, a cláusula 1.9 não deve aparecer. Em smartphone, permanece. A área da assistência continua usando a senha local existente; a senha sintética dos testes não altera a prévia.

Este bloco resolve a pendência textual específica do item 7 **para novos documentos de PC**, preservando os termos históricos. O restante do item 7 continua conforme as decisões anteriores: comodato com descrição livre, compatibilidade dos dados antigos e conferência de devolução existente.

Não significa aceite humano integral das fases 0–2. Permanecem as demais ressalvas da matriz em `REVISAO-INTEGRADA-LOCAL-01.md`, com a correção de evidência de saída já descrita em `CORRECAO-EVIDENCIA-SAIDA-LOCAL.md`.

Próximo bloco sugerido: revisão dedicada de relatórios e planilhas financeiros por período, item 10. Ainda pendentes, entre outros, a varredura monetária do item 13, sugestões duplicadas do item 14, feriados móveis/regionais do item 15 e localização completa dos controles do item 17. Nada disso foi anunciado como concluído nesta entrega.
