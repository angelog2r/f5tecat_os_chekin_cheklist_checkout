# Ajuste 1.19.0 — IMEI/série pela foto do diagnóstico

## Decisão e implementação

Por orientação do responsável, retirado o campo digitável de IMEI/número de série da aba 1. A identificação continua pela foto já existente no diagnóstico, sem nova pergunta, OCR, transcrição obrigatória ou mudança das exigências de fotos.

Estado e acessórios continuam opcionais. Depois da cor, o guia avança diretamente para estado e acessórios. A mesma alteração é gerada para o Dark Tech, sem uma segunda cópia do HTML.

O ID técnico `identificacaoAparelho` permanece somente como controle oculto de compatibilidade, sem rótulo ou pergunta. Isso permite reabrir e salvar OS, rascunhos e links com informação textual anterior sem apagá-la. Dados textuais anteriores ainda podem aparecer nos detalhes, mensagens/PDFs e busca; uma foto **não** se torna pesquisável por texto. O novo check-in não preenche nem imprime uma identificação textual vazia. Senha continua fora da persistência e do link.

## Código e ambiente

- Versão do código: 1.19.0, ainda sem merge/deploy.
- Base: `726954c32b3297d9d3c6312f976497b2dcfbb403`; alterações locais na branch `arena/e5d30b66-f5tecat-os-chekin-cheklist-che`.
- O manifesto `FONTES-SHA256.txt` nesta pasta identifica o código retestado **depois** do ajuste; o manifesto da pasta superior pertence ao snapshot anterior.
- Ambiente local: Linux, Node 22.22.3, JSDOM e Chromium headless, raiz e Dark Tech em subdiretório. Dados sintéticos, incluindo fixture OS `2026-0001` e `2026-0002`; check-in guiado gera sua própria OS.

## Retestes posteriores ao ajuste

| Controle | Resultado | Evidência |
| --- | --- | --- |
| `npm run check` — projeto, lint, formato, sintaxe e Node/JSDOM | 494/494 testes aprovados; nenhum ignorado | `check.txt` |
| Chromium direcionado, 2 workers | 14/14 aprovados, sem retries; 2,9 min | `browser.txt` |
| Build | Aprovado, somente artefato local | `build-audit.txt` |
| Auditoria npm | 0 vulnerabilidades reportadas | `build-audit.txt` |

Comando Chromium:

```sh
LD_LIBRARY_PATH=/tmp/al2023/lib PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium npx playwright test tests/browser/aparelho-entrada.spec.cjs tests/browser/ordem-aparelho.spec.cjs tests/browser/pc-notebook.spec.cjs --workers=2
```

### Resultado observado

- [x] Guia nativo nos dois ambientes: após a cor, somente estado e acessórios; identificação textual oculta e sem pergunta.
- [x] Check-in guiado completo: salva OS de pré-check-in com estado/acessórios e sem identificação textual digitada; mensagem preparada não inclui linha vazia de IMEI/série. Link reaberto conserva os dados e não leva senha nem concede recebimento físico/acesso técnico.
- [x] Rascunho nativo: estado/acessórios recuperados após reload, troca PC/Smartphone sem pedir IMEI/série.
- [x] Foto de identificação mantida como controle de arquivo; PC continua com foto de etiqueta/serial, 19 testes funcionais e sem reserva. Cenários PC de bancada, coleta, saída e histórico aprovados nos dois ambientes.
- [x] Dados textuais anteriores preservados em coleta/restauração/links e nos testes de PDF A4/58 mm e backup importado em contexto Chromium limpo.

## Limitações

Esta rodada repetiu a suíte Node completa e **14 cenários direcionados** de navegador; os 115 cenários Chromium da pasta superior pertencem à rodada anterior, não foram todos repetidos após esta correção. Antes de merge/publicação, permanece necessário executar os controles completos sobre o snapshot final.

WhatsApp é interceptado nos testes; uploads/retenção de terceiros, envio real, OCR e impressão física não foram comprovados. O teste de backup confere registros sintéticos, não recuperação integral de mídia real. Não houve mudança financeira, de backend ou de Supabase. Preview local e build não representam publicação; último deploy confirmado antes deste bloco continua 1.18.4.
