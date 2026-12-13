# Mapeamento das 13 perguntas de identificação/triagem

O agrupamento abaixo referencia os controles já existentes, sem criar perguntas obrigatórias novas. São **6 informações do aparelho + 7 respostas de triagem**. Dados do cliente, logística, senha transitória e protocolo de bancada são outros conjuntos; não foram removidos para forçar essa contagem.

| Nº | Informação/pergunta | Controle/caminho salvo na OS |
| --- | --- | --- |
| 1 | Tipo (Smartphone padrão) | `#tipo` → `aparelho.tipo` |
| 2 | Marca | `#marca` → `aparelho.marca` |
| 3 | Modelo | `#modelo` → `aparelho.modelo` |
| 4 | Cor | `#cor` → `aparelho.cor` |
| 5 | Estado informado na entrada (opcional) | `#estadoEntrada` → `aparelho.estadoEntrada` |
| 6 | Acessórios informados na entrada (opcional) | `#acessoriosEntrada` → `aparelho.acessoriosEntrada` |
| 7 | Caiu? | radio `caiu` → `triagem.caiu` |
| 8 | Molhou? | radio `molhou` → `triagem.molhou` |
| 9 | Liga? | radio `liga` → `triagem.liga` |
| 10 | Travado? | radio `travado` → `triagem.travado` |
| 11 | Carrega? | radio `carrega` → `triagem.carrega` |
| 12 | Já foi à assistência? | radio `assistencia` → `triagem.assistencia` |
| 13 | Precisa de aparelho reserva? (condicional) | radio `comodato` → `triagem.comodato`; não é oferecido para PC/Notebook |

## Identificação por foto, não digitação

Conforme a decisão do responsável, IMEI/série não é uma 14ª pergunta digitável. A identificação operacional é a imagem anexada no diagnóstico. `#identificacaoAparelho` permanece oculto somente por compatibilidade com registros/links antigos; não há OCR nem promessa de transcrição. Isso não remove a foto de identificação nem os dados legados existentes.

## Preservação e semântica

- `itensTriagem` e `camposEntradaAparelho` em `modules/atendimento-dados.mjs` são as definições compartilhadas; links de check-in, restauração e coleta usam os mesmos contratos.
- Resposta remota não significa recebimento físico, vistoria técnica ou aprovação. A confirmação explícita de recebimento continua separada.
- A primeira confirmação local com checklist/fotos completos congela aparelho, triagem, checklist e fotos em `evidencias.entrada`. A saída tem snapshot próprio após suas guardas. Edições posteriores não reescrevem esses originais. O congelamento não fabrica data passada.
- O protocolo funcional de bancada permanece independente: **25 itens móveis e 19 itens PC/Notebook**, com entrada/saída e alternativas previstas. A contagem de 13 não o substitui nem o reduz.
- No cache de nuvem, os snapshots são documentos vinculados à OS, preservados pelo backend nas edições. A prova local em PostgreSQL/Chromium não equivale a testes físicos nem a aceite remoto de identidade.
