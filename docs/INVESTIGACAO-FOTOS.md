# Investigação de envio das fotos — 03/12/2026

**Atualização:** o diagnóstico externo posterior confirmou o upload e encontrou IDs alfanuméricos do Tmpfiles rejeitados pelo código. Veja a seção final; os limites registrados abaixo descrevem a primeira rodada, não o resultado atual.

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

## Atualização: investigação externa e causa confirmada

Foi criado um workflow opcional no GitHub Actions, usando apenas JPEG sintético de 96×96 pixels com “TEST ONLY”. Nenhuma foto de cliente foi enviada para diagnóstico. As anotações da [execução 47106924500](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/47106924500) registraram:

- Tmpfiles: HTTP 200, `Access-Control-Allow-Origin: *`, JSON `status: success`, URL `https://tmpfiles.org/wxAn9fnHfgkk/foto.jpg`. O regex antigo exigia `\d+` na posição do ID e rejeitava esse sucesso.
- Catbox e Litterbox: HTTP 412, “Invalid uploader”, no runner. Isso descreve o teste no runner, não prova a mesma resposta no telefone.
- 0x0.st: HTTP 503 e resposta informando uploads desativados. Removido das novas tentativas.

A inspeção adicional da página do Tmpfiles mostrou que o link de download direto atual contém um token de servidor antes do ID; portanto não basta inventar `/dl/ID/foto.jpg`. Para IDs alfanuméricos, preserva-se a página oficial de visualização retornada pela API. Ela contém a imagem, e o cliente pode abri-la pelo link. Links numéricos legados continuam sendo normalizados como antes. O serviço informa aproximadamente uma hora de retenção, não permanência.

A [execução 47108481815](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/47108481815) concluiu também o teste **real em Chrome**, usando o código do checkout servido sob a origem `https://angelog2r.github.io`: upload, leitura da resposta pela política CORS do navegador, leitura do link do provedor, HTTP 200 `image/jpeg` (1183 bytes) e imagem visível no Chrome. O teste não envia mensagens de WhatsApp. Há cobertura unitária adicional para as listas de fotos de entrada/saída do aparelho e do comodato e para o primeiro laudo de saída separado do recolhimento posterior.

## Avaliação da OnlyFiles

A documentação oficial permite `expire=0` (“Forever”), e os Termos esclarecem que retenção indefinida é **best-effort**, não garantia: arquivos podem ser removidos antes por capacidade ou violação dos termos. Os termos também exigem autorização para automação comercial e consentimento para dados pessoais de terceiros. O responsável confirmou autorização comercial para integrar o serviço.

Em 03/12/2026, um `OPTIONS` ao endpoint de upload respondeu HTTP 204, `Access-Control-Allow-Origin: *` e método `POST`. Como o envio usa `FormData` sem headers customizados, a API é tecnicamente compatível com o fluxo do navegador. A integração usa `file`, `expire=0`, lê `data.file.url.full`, valida domínio/caminho HTTPS e mantém Tmpfiles, Litterbox e Catbox como alternativas. Não foi enviado arquivo real ou foto de cliente durante essa avaliação.
