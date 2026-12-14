# F5 Tec — etapa 2: revisão técnica final local

> **Decisão posterior:** Angelo autorizou preparar PR e publicar os itens 1–27 (“Sim”). Ver [publicação autorizada e travas](PUBLICACAO-ITENS-1-27.md). As referências abaixo à ausência de publicação/autorização descrevem o encerramento da rodada técnica, anterior a essa decisão.

## Resultado e escopo

Revisão autorizada por **“Faz a etapa 2 completo!”**, referente ao fechamento técnico/visual local e à preparação do aceite das **fases 0–2, itens 1–27**. Não é autorização para a fase externa 28–34.

**Revisão técnica local concluída; candidato local aceito por declaração de Angelo (“Pode aceitar”), em 03/12/2026. Homologação somente, sem autorização de produção.** Os resultados abaixo não substituem avaliação do usuário no aparelho físico.

Não houve commit, push, merge, publicação, contratação, consulta a dados reais dos apps conectados ou ativação externa. Não foram alterados nesta etapa upload, campos, obrigatoriedade, ordem, hospedagem, links, limpeza ou incorporação de fotos. A exceção anterior de congelar saída ao salvar laudo local permanece restrita ao que já foi autorizado.

### Acesso

[Homologação temporária — porta 5191](https://5191-i4vio8lysup5hyqw8e3e5.e2b.app/)

Use somente dados fictícios e a senha local existente da assistência. A senha sintética dos testes não modifica a senha da prévia. O armazenamento é de outra origem, independente do GitHub Pages; a prévia depende da sessão da Arena. Nenhuma senha real foi validada pelo agente.

## Correções encontradas nesta revisão

1. **Desistência de PC antes do recebimento:** o texto genérico ainda dizia “nem entrega de comodato”. Agora PC informa somente que não houve recebimento, vistoria, diagnóstico ou reparo; smartphone mantém seu texto compatível. Nenhuma regra ou anexo de comodato/fotos foi modificado.
2. **Mensagem de pré-orçamento com preço indefinido:** uma peça sem preço e um serviço de R$ 50,00 mostravam R$ 50,00 como se fosse o total estimado. O total da mensagem agora fica **A definir** enquanto qualquer peça/serviço da estimativa estiver sem preço positivo. Não reprecifica históricos nem transforma vazio em gratuidade. A tela já tinha essa proteção; a correção alcança o modelo textual que faltava.

As duas falhas foram reproduzidas por testes novos antes da correção e passaram depois dela.

## Checklist PC — entrada e saída

Em cada jornada PC, os **19 grupos são conferidos pelo rótulo exato e preenchidos individualmente**, sem usar “Marcar Todos OK”. Entrada e saída são percorridas tanto em 390 × 844 quanto em 1366 × 900, nos cenários aprovado e cancelado.

Itens conferidos: Carcaça; Dobradiças (notebook); Tela / Monitor; Teclado; Touchpad; Bateria (notebook); Carregamento / Fonte; Alto-falantes; Microfone; Webcam; Wi-Fi; Bluetooth; Rede cabeada (Ethernet); Portas USB; Saída de vídeo (HDMI / DisplayPort / VGA); Armazenamento (HD / SSD); Memória RAM; Ventoinha / Aquecimento; Sistema operacional.

**“Uma tela” significa uma única etapa agrupada do guia**, sem avançar uma pergunta por componente. Há rolagem vertical para os 19 itens; não se afirma que todos caibam simultaneamente na altura de um celular. Os testes verificam ausência de transbordamento horizontal. As quatro capturas do elemento completo foram abertas e inspecionadas nesta revisão: rótulos legíveis, três opções por item, seleção OK distinguível e sem corte lateral observado. Capturas de elemento não são fotos de aparelho físico nem prova de teclado/toque real.

- [Entrada mobile](evidencias-etapa-2/pc-entrada-mobile.png)
- [Saída mobile](evidencias-etapa-2/pc-saida-mobile.png)
- [Entrada desktop](evidencias-etapa-2/pc-entrada-desktop.png)
- [Saída desktop](evidencias-etapa-2/pc-saida-desktop.png)

As capturas mostram todos os itens OK para revisar o agrupamento. Amostras textuais adicionais usam defeito na entrada e defeito/não testado na devolução recusada; testes existentes de PC também cobrem a seleção de defeito. Não é certificação de diagnóstico físico de hardware.

## Mensagens e alertas

[Amostras sintéticas geradas pelos módulos reais](ETAPA-2-AMOSTRAS-MENSAGENS.md).

A suíte de domínio/instrumentada confere, para smartphone e PC: pré-check-in técnico, diagnóstico/pré-orçamento, orçamento para aprovação, aprovação registrada, laudo de saída, cancelamento, histórico final, termos separados, resumo de coleta, resposta de entrega e desistência pré-recebimento. Confere ainda avisos de pronto/pagamento e total indefinido. As amostras são prévias isoladas de fixture, não uma conversa real ou prova de que ações foram autorizadas.

- PC sem menção a comodato/aparelho reserva nos modelos novos revisados; termos históricos preservam seu texto original.
- Cancelamento não afirma inclusão integral de itens, reparo bem-sucedido ou garantia de reparo.
- Aprovação não afirma pagamento; aviso de pronto pede combinar entrega e nega confirmação de pagamento/entrega; lembrete cobra saldo, sem registrar quitação.
- Sem `undefined`, `NaN`, `Infinity`, caractere de substituição ou data 1969/1970 nas prévias conferidas; marca sem H; comentário interno sintético não vaza.
- Gerar prévias não muda o histórico. Desbloqueio do aparelho não aparece nas mensagens ao cliente conferidas. **Exceção funcional já existente:** pré-check-in destinado ao uso técnico pode conter o desbloqueio transitório; a amostra publicada o omite. Não confundir essa mensagem técnica com texto de compartilhamento irrestrito.
- Teste nativo novo mostra avisos locais de parada/atraso/pronto, abre as duas prévias pela UI, confere conteúdo/saldo, campo somente leitura e destino/texto do link manual. Preparar não abre popup, não faz requisição HTTPS externa, não quita e não modifica a OS; tentar aviso de pronto fora da etapa é recusado.
- Não foi clicado envio real de WhatsApp. Não há automação de envio, cobrança bancária, rastreamento de recebimento ou confirmação real de leitura.

## Matriz consolidada exata — itens 1–27

**Situação técnica:** implementado e coberto localmente, com limites abaixo. **Aceite do candidato local declarado por Angelo; execução humana individual de cada linha não informada.** As referências de testes incluem a regressão geral atual e as rodadas específicas desta etapa; não significam que cada linha ganhou um teste novo de navegador nesta rodada.

| Nº | Entrega/revisão local | Evidência principal e limite |
| --- | --- | --- |
| 1 | Aba técnica de check-in retirada; formulário inicial e compatibilidade mantidos. | `homologacao-decisoes-locais.test.cjs`, jornadas contínuas. Não apaga registros antigos. |
| 2 | Descrição/estado antigo fora da coleta inicial nova; leitura legada preservada. | `aparelho-entrada.test.cjs`, `homologacao-decisoes-locais.test.cjs`. Não migra ou reescreve evidências. |
| 3 | Acessórios antigos fora da coleta inicial nova, com todos os campos legados preservados para leitura. | `aparelho-entrada.test.cjs`, regressões de compatibilidade. Não apaga histórico. |
| 4 | Triagem do cliente agrupada em uma etapa, sem pergunta isolada por avanço. | `homologacao-decisoes.spec.cjs`, jornadas contínuas; no PC não oferece reserva. Rolagem vertical permitida. |
| 5 | Checklist PC agrupado na entrada/saída; 19 itens exatos marcados individualmente em mobile e desktop. | Seis jornadas e quatro capturas desta etapa; sem transbordamento horizontal. Aceite de toque/aparelho físico pendente. |
| 6 | Ferramentas da assistência ocultas/inertes ao cliente e liberadas pelo acesso técnico local. | Regressões de segurança/acesso e decisões nativas. É barreira local de interface, não autenticação de servidor ou criptografia. |
| 7 | Comodato novo por descrição livre, sem Marca/Modelo/Cor iniciais; conferência de devolução e legados preservados. PC sem oferta/menção genérica nos novos laudos/termos e desistência. | `termos-perfil.test.cjs`, `etapa2-mensagens.test.cjs`, regressões de comodato. Fotos intocadas e fora de QA. |
| 8 | Data válida do encerramento e garantia de +90 dias; texto final sem época Unix. | Jornadas aprovadas, `homologacao-decisoes-locais.test.cjs` e fusos UTC/São Paulo. Não usa abertura como garantia nova. |
| 9 | Salvar OS explicitamente em cada etapa, independente de compartilhar. | Seis jornadas contínuas até encerramento e restauração isolada. Salvar não marca envio nem confirma pagamento. |
| 10 | Financeiro reage à exclusão elegível, separa aprovado/pendente/quitado/repasse, relatórios por período e CSVs identificados. | [Etapa 1](ETAPA-1-PENDENCIAS-LOCAIS.md), regressão geral atual. Caixa/resumo mensais; OS/itens da base inteira. CSV não é backup nem XLSX financeiro. |
| 11 | Cancelamento termina Cancelado, sem parágrafo de aprovação integral, sem reparo/garantia fictícios; avaliação textual legível. | Jornadas recusadas e modelos revisados nesta etapa. Desistência anterior à posse é situação distinta. |
| 12 | Sem erro de senha prematuro; foco/cancelamento e restauração de sessão por aba/caminho. | Testes de decisões/acesso/sessão; senha sintética. Sessão local expira e não é prova da senha real. |
| 13 | Qtd/Valor/Desconto com erro inline em português, proteção de precisão e A definir, inclusive total do modelo de pré-orçamento corrigido agora. | Etapa 1, `etapa2-mensagens.test.cjs`, testes financeiros. Vazio não vira preço grátis; não reprecifica legados. |
| 14 | Termos sem declaração antecipada de teste na entrega; senha mascarada/orientação PC; sugestões deduplicadas sem mesclar linhas antigas. | `termos-perfil.test.cjs`, Etapa 1 e amostras desta etapa. Snapshot antigo não é reescrito. |
| 15 | Agendamento 24h, domingos/feriados nacionais/Sexta-feira Santa, cadastro de fechamentos locais e regras móveis configuráveis. | Etapa 1, regressão de domínio atual. Assistência deve cadastrar datas locais; Carnaval/Corpus só se configurados. |
| 16 | Apresentação pulável; posição do guia retoma sem repetir fluxo desnecessariamente. | `boot.test.cjs`, decisões nativas e jornadas contínuas. Navegar não equivale a salvar respostas. |
| 17 | Data/mês/data-hora visíveis pt-BR e horários 24h, independentes da locale do navegador; persistência ISO. | Etapa 1 com navegador en-US; regressão atual. Controles de arquivo/fotos e sistema operacional excluídos. |
| 18 | Rodapé sem CPF completo/chave Pix pessoal adicionada. | `marca-f5tec.test.cjs`, decisões locais. Não altera dados operacionais/fiscais históricos. |
| 19 | Kanban com sete etapas operacionais, totais/filtros/transições e pausa paralela com motivo/dias. | `fase2-local.spec.cjs`, `operacao-os.test.cjs`. Estados especiais/legados ficam identificados separadamente; não fingem recebimento/aprovação. |
| 20 | Calendário mensal local de coleta/entrega/visita por OS, distinto da agenda/proposta do cliente. | `fase2-local.spec.cjs`, `gestao-local.test.cjs`. Sem serviço externo ou sincronização. |
| 21 | CRUD/ficha/histórico/gasto/saldo/contato de cliente; importação CSV/XLSX com mapeamento/prévia. | Gestão nativa e `clientes-importacao.spec.cjs` repetido nesta etapa nas duas fixtures. Não altera OS antigas. |
| 22 | Aparelho reutilizável ligado ao cliente e vínculo da OS, sem reescrever evidência anterior, sem novo IMEI digitado ou desbloqueio persistente. | Gestão nativa, seis jornadas e backup isolado; congelamento de saída local conforme exceção anterior autorizada. Não amplia regras de fotos. |
| 23 | Comentários internos locais, acesso técnico, concorrência e exclusão de PDF/WhatsApp ao cliente. | `fase2-local.spec.cjs`, `etapa2-mensagens.test.cjs`. Sem comentários sincronizados. |
| 24 | Alertas locais de atraso/parada/pronto e mensagens manuais de pronto/pagamento com guardas de saldo/etapa. | `etapa2-mensagens.spec.cjs` e testes de gestão/modelos. Prévia/link não significa envio; nada automático ao cliente. |
| 25 | Contratos por cliente/aparelho/itens/período e geração idempotente, manual ou ao abrir/desbloquear. | Quatro cenários de `contratos-estoque-local.spec.cjs` nesta etapa cobrem contratos/estoque/recuperação. Não executa com navegador fechado nem cria pagamento/aceite. |
| 26 | Estoque, custo/margem/quantidade/mínimo, associação e baixa única de peça, falha atômica, devolução explícita; serviço sem peça não consome. | `contratos-estoque-local.spec.cjs`, `recursos-locais.test.cjs`. Sem integração com fornecedor ou estoque em nuvem. |
| 27 | Assistência registra nota/comentário de avaliação local, sem depender de link. | `fase2-local.spec.cjs`, `gestao-local.test.cjs`. Não publica avaliação externa nem afirma autoria autenticada. |

Não há item 1–27 transferido para a fase externa. Isso não elimina os limites de segurança local, os testes físicos não executados ou a execução humana individual não informada. Itens **28–34 continuam adiados**, incluindo login/equipe/nuvem, portal, sincronização, cobrança bancária, NFS-e, mensagens automáticas e busca de IMEI.

## Resultados de testes desta etapa

### Navegador — duas rodadas, 28 cenários distintos

1. **17/17**, 146,3 s: `aceite-local-continuo.spec.cjs` (6 jornadas + 1 regressão do congelamento local), `fase2-local.spec.cjs` (4), `homologacao-decisoes.spec.cjs` (6).
2. **11/11**, 212,0 s: `etapa2-mensagens.spec.cjs` (1), `contratos-estoque-local.spec.cjs` (4), `clientes-importacao.spec.cjs` (2), `pc-notebook.spec.cjs` (4).

Zero falhas inesperadas, instáveis ou cenários ignorados nas duas rodadas. Não somar esses números à Etapa 1 como se todos fossem novos: parte das suítes é repetição deliberada. Parte dos testes antigos de compatibilidade usa instrumentação; **somente as seis jornadas contínuas** representam o percurso completo nativo começando sem OS/checklist/flags semeados. O hash técnico é substituído por senha sintética apenas na rota de teste.

As jornadas atravessam aprovação/recusa, quitação integral separada, cartão 18x/repasse, data/garantia, laudo local sem envio, evidências imutáveis, ausência de senha no histórico/backup, PDFs A4/58 mm e backup baixado/restaurado em contexto independente vazio. Nenhum banco, maquininha, envio, impressão ou entrega física foi realizado.

### Domínio, qualidade e build

- `etapa2-mensagens.test.cjs`: **8/8** na rodada direcionada após as correções.
- Modelos + termos + decisões locais + gestão: **33/33 em UTC** e **33/33 em America/Sao_Paulo**.
- `npm run check`: **719/719 aprovados**, 407,2 s; zero falhas, cancelamentos, ignorados ou pendentes. Consistência do projeto, lint, formatação e sintaxe aprovados. Inclui o contrato imutável de fotos como regressão de preservação, não novo QA do seu comportamento.
- `npm run lint`, `npm run format:check`, `npm run build` e `git diff --check` repetidos ao final: **aprovados**. O build ficou apenas em `dist/`; não é publicação.
- Após reforçar a omissão de contatos da assistência nas amostras, os **8/8** testes de mensagens foram repetidos com sucesso. O ajuste é só na geração da evidência de teste, não no texto operacional ou em dados da aplicação.
- Prévia local respondeu HTTP **200**, com `X-Robots-Tag: noindex, nofollow`; a correção textual atual é servida pela porta 5191. Links locais dos dois roteiros/relatórios foram verificados.

### Rastreabilidade local

Logs de execução (cache de trabalho, não artefatos versionados garantidos):

- `.cache/homologacao-local/etapa2-browser.json`
- `.cache/homologacao-local/etapa2-complementar-browser.json`
- `.cache/homologacao-local/etapa2-mensagens.txt`
- `.cache/homologacao-local/etapa2-utc.txt`
- `.cache/homologacao-local/etapa2-sp.txt`
- `.cache/homologacao-local/etapa2-check.txt`

Código de teste, capturas e relatórios ficam no repositório. O arquivo de amostras é regenerado pela suíte de mensagens com dados fictícios e configuração/senha omitidas.

## Aceite e limites restantes

[Roteiro humano completo, com 22 conferências e campos de decisão](ETAPA-2-ACEITE-HUMANO.md).

**Angelo declarou o aceite do candidato local nesta conversa: “Pode aceitar” (03/12/2026).** A execução individual do roteiro não foi informada: não se presume conferência de conforto visual no próprio celular/PC, senha real no ambiente, leitura dos textos/documentos ou execução física do fluxo. Impressão física e eventual envio controlado de WhatsApp não foram realizados. Fotos permanecem expressamente fora da revisão. Nenhum resultado automatizado preenche aprovação humana ou autoriza produção.

Os relatórios anteriores permanecem como registros históricos. Para o estado consolidado atual dos itens 1–27, use esta matriz e os limites da Etapa 1; não trate antigas pendências já resolvidas como bloqueios atuais.
