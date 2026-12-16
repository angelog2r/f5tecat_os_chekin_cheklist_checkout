# QA interativo móvel — versão 1.28.0 (item 4 da entrega)

Largura móvel **390×844 px** (touch), dados 100% fictícios, ponta a ponta em
Chromium real (`tests/browser/qa-mobile-1-28.spec.cjs`). Evidências em
`docs/homologacao/qa-mobile-1.28.0/`.

| # | Cenário | Resultado | Evidência |
| --- | --- | --- | --- |
| 1 | Máscara de hora com domingo/feriado (Natal 2027 permitido com agendamento; "9"→09:00, "8"→08:00, "2460"→23:59; fora do expediente avisa **sem apagar** o valor; nunca 90:00) | Conforme | `01-calendario-hora.png` |
| 2 | Ordem do formulário: **defeito após marca/modelo e antes da senha** | Conforme | `02-formulario-comodato.png` |
| 3 | Comodato: **marca/modelo/cor (obrigatórios) antes das fotos** Frente/Verso/IMEI | Conforme | `02-formulario-comodato.png` |
| 4 | **Autosave sobrevive ao reload** (cliente, marca e defeito preservados) | Conforme | `03-autosave-reload.png` |
| 5 | Ordem do checkout (etapa 2): laudo → **pergunta de hora (agendamento) antes da confirmação de recebimento**; recolhimento do **comodato pergunta Sim/Não primeiro** (detalhes/fotos depois) | Conforme | `03-autosave-reload.png` |
| 6 | **Pix pré-selecionado** no pré-orçamento com a chave `- PIX: *+55 51 99737 1944*` **exatamente uma vez**, sem sobrescrever o formulário de pagamento de OS restaurada (Dinheiro permanece Dinheiro) | Conforme | `04-pre-orcamento-pix.png` |
| 7 | **Auto-avanço para agendamento de entrega** após envio do laudo de saída, com **recolhimento de comodato condicional** (sem empréstimo → sem exigência de fotos) | Conforme | `05-auto-avanco-entrega.png` |
| 8 | **PDF A4 não corta setor no meio da página**: setores curtos cabem juntos; setor sem espaço muda inteiro; longo repete título sem dividir blocos (invariante estrutural + PDF real gerado no mobile) | Conforme | `06-os-ficticia-A4.pdf`, `06-invariante-paginacao.txt` |

## Como reproduzir

```bash
export PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium LD_LIBRARY_PATH=/tmp/al2023/lib/lib
npx playwright test tests/browser/qa-mobile-1-28.spec.cjs
```

Correções de falha durante o QA (todas em código de teste, nenhuma regressão
no produto): ordem dos eventos de rádio do comodato, preenchimento de campos
guiados revelados e assinatura do paginador A4.

## Escopo relacionado (regressão)

A suíte completa de navegador (200+ testes) e a suíte Node (789 testes) rodam
antes da publicação; qualquer falha trava a publicação.
