# F5 Tec — revisão integrada local 01

> **Estado consolidado posterior:** veja a [revisão técnica final da etapa 2 e matriz dos itens 1–27](ETAPA-2-REVISAO-FINAL-LOCAL.md). Este arquivo preserva o resultado histórico da sua rodada; pendências já resolvidas não descrevem o candidato atual. Aceite humano e autorização de produção continuam separados.

> **Atualização posterior:** Angelo autorizou o ajuste restrito do gatilho. A pendência de congelamento da saída local descrita abaixo foi corrigida e passou a ter regressão normal, sem falha esperada. Consulte [Correção da evidência de saída local](CORRECAO-EVIDENCIA-SAIDA-LOCAL.md). Este relatório preserva os achados e resultados históricos da revisão anterior; suas demais ressalvas continuam válidas.

## Resultado: homologação ainda parcial

Continuação autorizada por Angelo (“Partiu para o próximo!”), restrita às fases 0–2. **Não é aceite final nem autorização para publicar.**

Nesta continuação foram acrescentados testes e este relatório, sem corrigir o código da aplicação. Nenhuma publicação, commit, push, merge, contratação ou integração externa. Não foram consultados dados dos apps conectados. Itens 28–34 continuam adiados.

**Achado impeditivo:** o encerramento sem compartilhamento salva o laudo e o checklist de saída, mas não cria o snapshot imutável de saída. O congelamento atual exige `checkout.laudoSaidaEnviado === true` e não considera `checkout.laudoSaidaSalvoLocal`. Não se deve marcar envio fictício para contornar isso.

Como o snapshot também contém referências às fotos, **nenhuma correção desse gatilho foi aplicada sem esclarecimento**, respeitando a proibição absoluta de alterar comportamento de fotos. Upload, campos, obrigatoriedade, ordem, hospedagem, links, limpeza e incorporação em documentos/mensagens permanecem intocados. Os testes apenas forneceram o arquivo fictício existente nos campos já exigidos, para atravessar a jornada; não constituem QA de fotos.

## Homologação disponível

[Prévia temporária — porta 5191](https://5191-i4vio8lysup5hyqw8e3e5.e2b.app/)

Use apenas dados fictícios. Acesse **Área técnica — assistência** com a senha local existente. A senha sintética utilizada nos testes não altera a senha dessa prévia e não é prova da senha real de Angelo. A origem da prévia é independente da produção.

## O que foi comprovado nesta rodada

Arquivo novo: `tests/browser/aceite-local-continuo.spec.cjs`.

As quatro jornadas principais começam em contexto vazio e usam o HTML e os módulos ES nativos, com `?sem-instrumentacao=1`. Não há inserção de OS pronta, checklist ou flags no armazenamento. O único código da aplicação substituído por rota de teste é o hash de acesso, para utilizar uma senha sintética. Leituras do armazenamento e geração de texto são usadas para conferir os resultados, não para avançar etapas.

| Jornada | Tela de origem | Percurso | Resultado funcional |
| --- | --- | --- | --- |
| Smartphone aprovado | 390 × 844 | Cadastro, termos, recebimento, diagnóstico, orçamento, cartão 18x, crédito da operadora, saída, retirada, encerramento e backup | Aprovado, ressalvado o snapshot de saída |
| Smartphone recusado/cancelado | 390 × 844 | Mesmo cadastro contínuo, cancelamento explícito, quitação por Pix do total registrado, saída sem reparo, retirada e backup | Aprovado, ressalvado o snapshot de saída |
| PC / Notebook aprovado | 1366 × 900 | Cadastro, checklist PC, diagnóstico, orçamento, cartão 18x, crédito da operadora, saída, retirada, encerramento e backup | Aprovado, ressalvado o snapshot de saída |
| PC / Notebook recusado/cancelado | 1366 × 900 | Cadastro PC contínuo, cancelamento explícito, quitação por Pix do total registrado, saída sem reparo, retirada e backup | Aprovado, ressalvado o snapshot de saída |

Cada jornada comprova:

- Um único número de OS acompanha o atendimento desde o pré-check-in; termos aceitos não fingem recebimento físico.
- Diagnóstico confirma recebimento e congela a evidência de entrada. Essa evidência permanece idêntica até o encerramento.
- Aprovação/aceite de devolução não cria quitação. A quitação integral é registrada separadamente, com confirmação na tela, sem avançar o status da OS.
- Nas aprovações, cartão em 18 parcelas quita o total do cliente; repasse permanece ausente até o registro explícito do crédito líquido, descontando R$ 10,00 de taxa sintética.
- Retirada é combinada no calendário visível, em data futura disponível às 14:30, com proposta do cliente e aceite registrado. Não há preenchimento forçado do campo de data oculto.
- Cancelamento termina como **Cancelado**, não Concluído; não apresenta garantia de reparo nem a afirmação de que todos os itens foram incluídos.
- Encerramento aprovado possui data válida; cálculo de garantia acrescenta 90 dias. Não aparece 1969/1970 nem caractere de substituição no texto conferido.
- Salvar localmente não marca laudo ou resumo como enviados. Não há popup de WhatsApp, pedido HTTPS externo ou erro JavaScript nas jornadas verificadas.
- Senha transitória do aparelho não consta do histórico nem do arquivo exportado.
- Backup é baixado pela interface, restaurado com confirmação em **outro contexto de navegador inicialmente vazio**, recarregado e comparado com o histórico completo de origem. A origem permanece inalterada.

A quitação foi registrada na preparação da entrega, antes de concluir o checklist/encerramento. Trata-se de declaração fictícia feita pelo operador no teste; não houve banco, maquininha, cobrança ou entrega física. Não foi acrescentada trava de entrega por pagamento.

## Falha conhecida: evidência de saída local

Há um quinto teste separado, explicitamente marcado com `test.fail`, chamado **“pendência conhecida: laudo local deve congelar a evidência de saída sem marcar envio”**.

Ele importa o módulo real `modules/evidencias-os.mjs` no navegador e compara dois registros sintéticos equivalentes:

1. Com `laudoSaidaEnviado = true`, o snapshot de saída é criado — controle positivo verificado antes da marcação de falha esperada.
2. Com `laudoSaidaEnviado = false` e `laudoSaidaSalvoLocal = true`, o snapshot não existe, embora o requisito exija congelamento da saída confirmada.

As quatro jornadas contínuas também anexam o diagnóstico dessa ausência. O histórico mantém os dados correntes de saída e o backup os restaura; **isso não equivale ao snapshot imutável exigido**.

O teste está marcado como falha esperada para manter a pendência visível e detectar uma correção futura: se passar sem retirar a marcação, o Playwright acusará passagem inesperada. **Não contar como funcionalidade aprovada.**

Decisão solicitada: autorizar estritamente que o gatilho de congelamento aceite a confirmação local do laudo, sem marcar envio, sem alterar coleta/tratamento/ordem/links/regras das fotos e sem ampliar QA de fotos. Se isso estiver fora da exceção permitida, a pendência permanece bloqueando o aceite integral.

## Matriz atualizada dos itens 1–27

As implementações anteriores e suas ressalvas continuam documentadas em `DECISOES-LOCAIS-CANDIDATO-01.md`, `FASE-2-LOCAL-BLOCO-01.md` e `FASE-2-LOCAL-BLOCO-02.md`. Esta tabela não transforma automaticamente testes anteriores em novo aceite.

| Item | Situação após esta revisão |
| --- | --- |
| 1 | Navegação sem aba de check-in mantida; cadastro inicial continua acessível. |
| 2 | Alteração de descrição/entrada do candidato anterior mantida; sem novo aceite específico nesta rodada. |
| 3 | Acessórios e leitura legada mantidos; sem novo aceite específico nesta rodada. |
| 4 | Triagem agrupada reconferida na suíte nativa anterior e atravessada nas jornadas contínuas. |
| 5 | Checklist PC preenchido pela ação “Marcar Todos OK” dentro da jornada nativa em tela de PC. Não substitui aceite visual humano ou conferência individual de todos os itens. |
| 6 | Bloqueio de ferramentas e saída da assistência reconferidos na suíte nativa; é proteção local de interface, não autenticação de servidor. |
| 7 | Nesta rodada, a revisão textual do laudo PC ainda estava pendente. **Atualização posterior:** a cláusula genérica foi excluída dos termos/documentos novos de PC, preservando snapshots históricos; ver [revisão do laudo PC e termos](REVISAO-LAUDO-PC-TERMOS.md). |
| 8 | Datas reais de encerramento, texto e garantia de 90 dias conferidos nas jornadas aprovadas; regressões de domínio também executadas em dois fusos. |
| 9 | Salvar localmente atravessa toda a jornada sem compartilhamento nem marcação de envio. |
| 10 | Revisão por período e exportações concluída no bloco posterior [Etapa 1](ETAPA-1-PENDENCIAS-LOCAIS.md); aprovação, quitação e repasse continuam separados. |
| 11 | Status Cancelado e ausência de frases contraditórias no texto conferidos nas duas jornadas recusadas. |
| 12 | Senha sintética, bloqueio e recarga reconferidos pela suíte nativa existente; senha real não validada. |
| 13 | Varredura de entradas e totais concluída no bloco posterior [Etapa 1](ETAPA-1-PENDENCIAS-LOCAIS.md), com validação local, precisão e “A definir”; leitura de históricos preservada. |
| 14 | Senhas/termos conforme os blocos anteriores; sugestões repetidas tratadas no bloco posterior [Etapa 1](ETAPA-1-PENDENCIAS-LOCAIS.md), sem mesclar linhas financeiras antigas. |
| 15 | Regras móveis e cadastro de fechamentos locais entregues no bloco posterior [Etapa 1](ETAPA-1-PENDENCIAS-LOCAIS.md). A assistência deve conferir e cadastrar as datas da sua localidade; não foram presumidas automaticamente. |
| 16 | Guia percorrido continuamente; regressões de pular apresentação e recarga reconferidas na suíte nativa. |
| 17 | Controles visíveis de data/mês/data-hora adaptados para pt-BR no bloco posterior [Etapa 1](ETAPA-1-PENDENCIAS-LOCAIS.md), inclusive teste em navegador inglês. Controles de arquivo/fotos continuam excluídos. |
| 18 | Rodapé permanece sem a inclusão de CPF/Pix pessoal; sem mudança nesta rodada. |
| 19 | Quadro local com regras de movimentação reconferido na suíte nativa de gestão. |
| 20 | Agenda operacional local reconferida na suíte nativa de gestão. Distinta de serviço externo de calendário. |
| 21 | CRUD/histórico de clientes reconferidos na suíte nativa de gestão; importação CSV/XLSX não repetida nesta rodada. |
| 22 | Cadastro/vínculos e imutabilidade reconferidos. A pendência histórica da saída local foi resolvida na [correção autorizada](CORRECAO-EVIDENCIA-SAIDA-LOCAL.md). Sem novo campo IMEI/senha persistente. |
| 23 | Comentários locais, concorrência e não vazamento em PDFs reconferidos na suíte nativa de gestão. |
| 24 | Recursos locais de alertas/modelos do bloco 01 mantidos; nenhum envio externo/automático ativado. Sem novo aceite dedicado de todas as mensagens. |
| 25 | Contratos e geração idempotente manual/na abertura, recuperação e backup reconferidos na suíte nativa de recursos. |
| 26 | Estoque/baixa única/recusa atômica/devolução física/serviço sem peça reconferidos na suíte nativa de recursos. |
| 27 | Registro local de avaliação reconferido na suíte nativa de gestão, sem link externo. |

## Testes executados nesta continuação

### Navegador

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

**18 cenários aprovados + 1 falha conhecida reproduzida como esperada; 0 falhas inesperadas; 0 ignorados; 0 instáveis. Duração 86,5 s.**

O resumo do Playwright agrega 19 resultados esperados. Isso **não significa 19 funcionalidades aprovadas**: o JSON distingue `expectedStatus: failed` / `status: failed` no caso pendente.

Log: `.cache/homologacao-local/aceite-browser-final.json`. Passos percorridos e indicação do snapshot são anexos dos testes.

### Domínio e controles

- `homologacao-decisoes-locais`, `gestao-local`, `gestao-local-integridade` e `recursos-locais`: **36/36 aprovados em UTC**, 7,6 s; **36/36 em America/Sao_Paulo**, 7,8 s.
- `npm run check:project`, `npm run lint`, `npm run format:check`, `npm run build` e `git diff --check`: aprovados ao final. Build local não é deploy.
- Logs direcionados: `.cache/homologacao-local/aceite-dominio-{utc,sp}.txt`.
- Última regressão ampla do marco anterior: **691/691**, 360,9 s, descrita no bloco 02. Não foi repetida nesta rodada, que não alterou código da aplicação.
- As quatro provas anteriores de backup/importação CSV/XLSX continuam históricas; esta rodada acrescenta quatro restaurações de jornadas contínuas, não repete aquela suíte inteira.

## Limites e próximo passo

Não houve teste em aparelho físico, impressora, banco, operadora, WhatsApp real ou rede totalmente desligada desde a primeira carga. Os recursos da aplicação foram servidos localmente; os pedidos HTTPS externos foram bloqueados. Não foi executada toda a suíte legada de navegador, nem uma nova prova dedicada de unificação entre bases.

**Próximo passo imediato depende da decisão sobre o gatilho de congelamento de saída.** Mesmo resolvendo esse ponto, as pendências específicas da matriz e o aceite humano continuam necessários antes de considerar fases 0–2 integralmente aprovadas. Produção permanece inalterada.
