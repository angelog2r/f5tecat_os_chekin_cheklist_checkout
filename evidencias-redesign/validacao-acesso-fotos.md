# Validação sintética de acesso e fotos

Candidata: `a64e946a5e1544ad0f68fd162c0dcddad9849825`.

## Resultado integrado pelo botão

Aprovado em Chromium local. Foi criada uma OS sintética pelo fluxo guiado, desbloqueada a área técnica usando credencial exclusiva do teste, selecionadas fotos JPEG sintéticas, concluído o diagnóstico, recarregada a página e verificada a recuperação da foto de entrada e sua prévia. Na aba OS, o botão **Enviar diagnóstico e pré-orçamento** foi acionado de fato. O upload foi interceptado com resposta sintética; o destino do WhatsApp foi capturado por uma janela simulada, sem abrir conversa ou transmitir dados reais. Verificados: POST multipart com bytes da foto recuperada após o processamento aplicável, link sintético na mensagem, marcação de envio no histórico, sem erros de página ou outras requisições externas.

A execução usa `tests/fixtures/photo-probe.jpg` e não testa câmera física, disponibilidade real de provedores, entrega de mensagens ou WhatsApp real.

### Como reproduzir

Em ambiente isolado, iniciar o servidor com `node tests/browser/server.cjs` e, depois que estiver escutando na porta 5174, executar na raiz:

```sh
LD_LIBRARY_PATH="$PWD/.cache/chromium-libs/lib" PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium node evidencias-redesign/validacao-botao-foto.cjs
```

O script intercepta requisições HTTPS e simula a janela de compartilhamento; não altera a senha de produção. Os caminhos da biblioteca e do Chromium são específicos deste ambiente.

## Falhas investigadas

1. Uma execução anterior de `.cache/validacao-acesso-fotos.cjs` terminou com exit 1 por timeout em `#voltarMenuAssistencia`: após recarregar, o aplicativo já estava na página do menu e aquele botão não estava visível. O teste foi corrigido para verificar o estado antes de clicar e a segunda execução passou. O log não indica falha de bloqueio; os testes dedicados também passaram.
2. A primeira execução do novo cenário pelo botão terminou com exit 1 na comparação binária do POST. A expectativa comparava a foto normalizada uma única vez, mas o fluxo atual usa a cópia normalizada e a normaliza novamente antes do upload. Depois de calcular a expectativa com a mesma sequência real, sem alterar a aplicação nem remover a comparação de bytes, a execução passou. A primeira tentativa já havia observado POST simulado, mensagem com link e marcação de envio; a comparação adicional é que falhou.

## Outras verificações no mesmo SHA

- `npm run check`: 809/809, inclusive o teste de cartão com a asserção adicionada de `previsto === true`.
- Chromium local: 256/256; cenários dedicados de senha incorreta, desbloqueio e saída/bloqueio passaram em 390 e 1280 px. Não foram realizadas alterações de senha, bloqueio ou fluxo de fotos.
