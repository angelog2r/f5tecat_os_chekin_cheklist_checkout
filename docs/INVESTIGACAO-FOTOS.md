# Investigação de envio das fotos — 03/12/2026

## Dez primeiros salvamentos do Git

Consultados em ordem cronológica com `git log --reverse` e `git show`/`git grep`, sem substituir a aplicação atual por uma versão antiga:

| Commit | Resultado da inspeção |
| --- | --- |
| `921513e` | Commit inicial, sem integração de hospedagem de fotos. |
| `ac9d2d7` | Formulário e envio de texto por WhatsApp; não contém a cadeia de upload público. |
| `96eecb8` | Não contém a cadeia de upload público. |
| `7719e97` | Não contém a cadeia de upload público. |
| `01f014c` | Não contém a cadeia de upload público. |
| `97b78a7` | Primeiro desses commits com upload Catbox → Tmpfiles → 0x0.st. |
| `6b78ae8` | Mesma cadeia de provedores. |
| `3c737e0` | Mesma cadeia de provedores. |
| `f09e843` | Mesma cadeia de provedores. |
| `41bbc82` | Mesma cadeia de provedores. |

O primeiro upload encontrado comprimia as imagens, tentava compartilhamento nativo e só depois tentava gerar links. Usava `Promise.race` de 15 segundos por foto e filtrava resultados vazios. Podia abrir o WhatsApp com apenas parte das fotos; se nenhuma tivesse link, oferecia download manual. Portanto, abrir o WhatsApp não comprovava que todos os anexos tinham sido hospedados. O Git registra código, não respostas passadas dos provedores: não é possível provar por ele a disponibilidade antiga ou atual dos serviços.

## Alterações desta rodada

- Não foi repetida apenas a restauração dos mesmos três provedores, já feita anteriormente.
- Acrescentada primeira tentativa em `https://litterbox.catbox.moe/resources/internals/api.php`, uma API distinta do Catbox permanente. Envia `reqtype=fileupload`, `time=72h` e `fileToUpload`, por POST multipart sem headers customizados ou credenciais. A ausência de headers customizados evita preflight desnecessário. Não usa `no-cors`, proxy público ou chave secreta no frontend.
- Timeout de 45s nessa primeira tentativa; os três provedores históricos continuam como alternativas com 15s cada. A API retorna um link em outro domínio, `litter.catbox.moe`, explicitamente permitido na validação. A CSP foi atualizada para permitir a nova API, sem liberar destinos arbitrários.
- Retenção solicitada ao Litterbox: **72 horas**. Não é arquivo permanente. Essa informação consta na política, sem novo aviso/modal na interface ou no WhatsApp.
- Mensagem inclui o laudo e a lista `Foto 1: https://...`, sem aviso extra no final.
- Selecionar arquivos continua sem iniciar upload. Falha total preserva os arquivos e não abre mensagem incompleta. A rotina continua exigindo link para todas as fotos, em ordem.

## Pesquisa técnica

A implementação independente de um cliente web em [vjt/grappa-irc, uploadHost.ts](https://github.com/vjt/grappa-irc/blob/a19c8881804c9f713c2ed0c5d804b35992147108/cicchetto/src/lib/uploadHost.ts) documenta o endpoint Litterbox, os campos multipart, o domínio de resposta `litter.catbox.moe`, as opções de retenção e a necessidade de evitar preflight OPTIONS. Foi consultada como referência do protocolo, sem copiar sua implementação.

Outras alternativas foram examinadas e não adicionadas indiscriminadamente: a [documentação do Pixeldrain](https://github.com/Fornaxian/pixeldrain_web/blob/master/res/include/md/api_file.md) exige chave para uploads; a [configuração de exemplo do Uguu](https://github.com/nokonoko/Uguu/blob/master/src/static/nginxExamples/uguu.se.conf) não demonstra autorização CORS. Isso não permite presumir compatibilidade apenas porque aceitam uploads via curl.

## Validação e limites

- `npm run check`: **109/109 testes**, incluindo seis novos cenários da nova alternativa, fallback, domínio de resposta, timeout, composição da mensagem e nova tentativa após falha total.
- Chromium móvel 390×844: PNG real selecionado nos inputs, conversão real por canvas em JPEG e multipart do navegador; seleção sem rede; deduplicação; dois links em ordem; fallback; preservação dos arquivos após falha; ausência de confirmação e avisos; zero erros JavaScript.
- As respostas de hospedagem no teste em navegador foram **simuladas**. Os testes não demonstram que o servidor externo está disponível ou autorizando CORS neste momento.
- O ambiente de execução só permite acesso de rede a GitHub e registros de pacotes. Não foi feito upload real para Litterbox, Catbox, Tmpfiles ou 0x0.st, nem verificação de abertura de imagem no aparelho do cliente ou envio real pelo WhatsApp.
- Sem o erro da sessão do usuário ou teste real do provedor, a causa específica da falha relatada permanece não confirmada. A mudança adiciona um caminho de upload diferente e mais tolerante a conexões móveis, em vez de afirmar que restaurar o código antigo resolve disponibilidade/CORS externos.
