# Módulos ES — F5Tec (etapas 3A–3G, versão 1.13.0)

A migração continua incremental, **não converte todo o monólito**. Sessão, guia e repositórios de histórico/contador/rascunhos/fotos já são ES. O contrato dos campos e a coordenação de posse do rascunho também são ES. Restante do estado, restauração de domínio, clonagem/limpeza, eventos do núcleo, mensagens e PDFs ainda estão no núcleo clássico. Não há framework, bundler, backend ou runtime Node no site publicado.

## Ordem de carregamento

```text
index.html (ou HTML gerado do laboratório)
 ├─ boot.js                    abertura/erro, sem simular conclusão
 ├─ config.js [defer]           ambiente explícito e namespaces legados
 ├─ utils.js [defer]            contratos legados de validação/cálculo
 └─ app-entry.mjs [module]
     └─ modules/compatibilidade.mjs
         ├─ rascunho-posse.mjs
         ├─ rascunho-formulario.mjs
         ├─ rascunhos.mjs
         ├─ rascunho-fotos.mjs
         ├─ contador-os.mjs
         ├─ historico.mjs
         ├─ sessao.mjs
         ├─ atendimento-dados.mjs
         ├─ fotos-links.mjs
         └─ fotos-upload.mjs → fotos-links.mjs
     → instala ponte e API legada de fotos (sem abrir banco)
     → carrega script.js (núcleo clássico compartilhado)
     → import dinâmico de modules/fluxo-guiado.mjs (apresentação opcional)
       → inicialização com leitura de estado e adaptadores explícitos
```

LZString continua local e deferido na inicialização. O núcleo mantém o fluxo assíncrono de restauração e só chama `ready()` após seus checkpoints reais. O guia pode chegar depois da avaliação inicial do núcleo, mas nunca antes das definições e dos eventos síncronos dele.

A entrada e os imports são resolvidos por `import.meta.url`, no diretório comum da aplicação, inclusive em `/dark-tech/` e no prefixo de projeto do Pages. Não se usa `<base>`. O servidor entrega `.mjs` como `text/javascript`; a publicação estática inclui os módulos pela allowlist existente. CSP continua `script-src 'self'`, sem eval, CDN ou scripts inline de inicialização.

## Responsabilidades extraídas

| Módulo | Responsabilidade | Dependências e efeitos |
| --- | --- | --- |
| `atendimento-dados.mjs` | Triagem, hardware, IDs de fotos e seletores do calendário | Só definições, sem ler DOM/armazenamento |
| `fotos-links.mjs` | Validar URLs autorizadas e formatar o bloco categorizado de fotos | Funções puras; mantém compatibilidade dos links antigos |
| `fotos-upload.mjs` | OnlyFiles e alternativas anteriores, multipart, timeouts, retry e erros | Recebe `fetch`, `FormData`, `AbortController` e temporizadores explicitamente; não envia nada ao importar |
| `rascunho-posse.mjs` | Identidade, posse, origem e geração do rascunho | Factory por documento com gerador de IDs e getter Locks; preparação recebe repositório/JSON/detector de link |
| `rascunho-formulario.mjs` | Coleta, validação e aplicação de campos do rascunho | Documento/escape CSS e validadores/JSON explícitos; sem storage ou efeitos no import |
| `rascunhos.mjs` | Persistência textual por aba, espelho, geração e remoção seletiva | Factory com storage local/de sessão, JSON e sanitização; sem DOM/posse |
| `rascunho-fotos.mjs` | Transações locais de fotos | Factory com getters IndexedDB/configuração; mesma estrutura/versão; sem upload |
| `contador-os.mjs` | Leitura e preservação de máximos por ano; consulta de próximo número | Factory com storage, chave, JSON, ano e cálculo injetados; sem cache ou acesso no import |
| `historico.mjs` | Repositório, snapshots/cópias, gravação e assinatura de revisão | Factory com storage, chave, JSON, validador e executor de lock injetados; sem acesso no import |
| `sessao.mjs` | Factory da sessão efêmera (modo, acesso, destino pendente e envio) | Nenhum efeito no import; nova instância por instalação da ponte/documento |
| `fluxo-guiado.mjs` | Apresentação progressiva e navegação entre perguntas | Inicialização explícita com janela/DOM, getter de estado, fotos salvas e validação CPF; sem ler bindings lexicais do núcleo |
| `compatibilidade.mjs` | Instalar contratos ES e criar sessão para consumidores clássicos | Um único namespace transitório `window.F5TECModulos`, instalado explicitamente |
| `app-entry.mjs` | Ordenar módulos, núcleo e guia; sinalizar falha | Não lê histórico, não libera acesso, não inicia upload |

As funções globais antigas de links/upload/formatação são pequenas delegações, sem segunda implementação. As dependências de rede/tempo são resolvidas a cada chamada pela ponte: os testes e o código existente podem continuar substituindo os adaptadores da janela.

## Invariantes preservados

- OnlyFiles primeiro, `expire=0` (retenção sem expiração solicitada, best-effort), depois Tmpfiles, Litterbox e Catbox. Política/CSP não foram alteradas nesta etapa.
- Normalização JPEG, cache/deduplicação em memória, fila de uploads e salvamento local continuam no núcleo. O transporte extraído não altera essas decisões.
- Nome genérico, ausência de credenciais/referrer, validação de retorno, timeouts e retry limitado preservados.
- Selecionar fotos não faz upload. Falha não prepara laudo incompleto nem confirma envio real do WhatsApp.
- Boot de 5s e apresentação de 10s mantidos; falha de módulo essencial é erro, não progresso inventado. Falha do guia mantém o formulário completo, como antes.
- Nenhuma migração de histórico/rascunho/IndexedDB, alteração de senha ou concessão de permissão por URL. Produção e laboratório mantêm seus namespaces.

## Testes sem cópia ou transpilação

O helper jsdom importa os módulos ES reais pelo suporte síncrono do Node 22.22.3 a `require(ESM)` sem top-level await, instala a mesma ponte e executa o núcleo clássico. Não mantém implementação alternativa. A entrada do navegador tem top-level await e é validada no Chromium, não emulada por esse helper.

Há também testes com `import()` nativo para contratos puros e adaptadores explícitos, além de cenários Chromium do grafo, MIME, ordem de carregamento, módulo/entrada/núcleo ausente e recuperação. As suítes existentes exercitam os consumidores da ponte, upload, fotos, PDFs, dados legados, duas abas e laboratório.

Testes de upload usam respostas simuladas: não comprovam disponibilidade/CORS nem retenção real dos provedores. Testes de navegador não substituem avaliação em dispositivos físicos, Firefox ou Safari. O site agora exige suporte nativo a ES modules; não há polyfill ou bundle de compatibilidade antiga.

## Continuação da etapa 3 (pendente)

1. Continuar extraindo o estado do atendimento. **Concluído em 3B:** sessão efêmera com getters/ações e guia ES sem acesso lexical a `modoAtual`/`enviando`. Financeiro, registros, revisão concorrente e status da OS ainda permanecem no núcleo.
2. Continuar extraindo coordenação/estado. **Concluído em 3G:** posse/preparação e estado de identidade/origem/geração em coordenador ES. Clonagem, limpeza e restauração de domínio ainda no núcleo. **Concluído em 3F:** contrato de campos do rascunho com coleta/validação/aplicação injetadas; estado e regras de restauração de domínio ainda no núcleo. **Concluído em 3E:** repositório textual e factory ES IndexedDB; posse, clonagem, limpeza global e validação/restauração ainda no núcleo. **Concluído em 3C:** repositório do histórico com storage, JSON, validação e locks injetados. **Concluído em 3D:** contador de OS com storage, chave, JSON, ano e cálculo explícitos. Guardas de conflito e regras do atendimento ainda no núcleo; fixtures antigas e testes entre abas continuam obrigatórios.
3. Separar mensagens/PDFs e eventos DOM, centralizando seletores por área. Manter resolução das bibliotecas locais e contratos de autenticação/fotos.
4. Migrar os consumidores para imports diretos e remover as pontes/bindings globais somente quando os testes correspondentes forem adaptados.
5. Remover o carregamento clássico do núcleo no fim da migração. Não renomear apenas o monólito como `.mjs` nem expor centenas de propriedades globais para aparentar conclusão.

Cada fatia requer changelog, verificação de versão/Node, regressões e CI completo antes do merge. Ao modificar contratos ES, revisar também os sufixos de cache dos imports e da entrada. Para rollback, publicar um commit completo: HTML, entrada, módulos e núcleo precisam ter contratos coerentes.


## Contrato da sessão — etapa 3B

`criarSessao()` retorna ações e `obterEstado()`, que entrega um snapshot congelado de quatro campos primitivos. Cada ação troca o snapshot; referências antigas não mudam. Não existe singleton de sessão no módulo: a ponte cria uma instância por documento, evitando compartilhar permissões/travas entre janelas e ambientes.

O núcleo adquire a trava com `iniciarEnvio()` antes de preparar a interface; uma segunda chamada retorna `false`. O `finally` existente libera com `finalizarEnvio()`, inclusive após falhas e o fechamento do alerta. Não há reimplementação do fluxo de mensagens ou de suas regras de domínio no módulo.

A validação SHA da senha e a decisão de aceitar uma transição seguem no núcleo, na mesma ordem. Mudar o modo pelo contrato não concede acesso por si. As ações de sessão são uma fronteira de código, **não uma barreira de segurança contra scripts no mesmo documento**; o site continua estático, sem autenticação de servidor.

O rascunho mantém apenas a chave legada `modoAtual`, como antes. Não serializa a sessão inteira, senha, acesso desbloqueado, destino pendente ou trava; recarregar cria sessão nova bloqueada. O guia recebe apenas o getter e adaptadores de fotos/CPF, não ações da sessão. Seus estados de perguntas permanecem locais à inicialização do guia.

Testes adicionais cobrem snapshots, instâncias isoladas, destino consumido/cancelado, trava, rascunhos sem permissões, guia inicializado com sessão injetada diferente do núcleo e falhas/concorrência de envio nos dois ambientes. Os testes antigos que inspecionavam variáveis lexicais passaram a consultar o contrato real; não foram criados aliases globais para preservar dependências antigas.


## Repositório do histórico — etapa 3C

`criarRepositorioHistorico()` recebe armazenamento (`getItem`/`setItem`), chave legada, validador, parse/stringify e executor de lock. Construir/importar não acessa armazenamento. O núcleo injeta adaptadores tardios da janela, preservando erros de acesso, mocks e o comportamento dos navegadores. Cada documento/ambiente cria sua instância; não há cache singleton no módulo.

- `lerSnapshot()` compara o raw do armazenamento em toda chamada e só revalida/reprocessa ao mudar. Retorna wrapper e árvore congelados. `ler()` retorna cópia profunda mutável, sem alterar os originais nem serializar fotos repetidamente.
- `gravar()` valida, serializa, lê o histórico anterior e chama a reserva de sequências injetada **antes** da escrita. Só troca o cache após a escrita bem-sucedida; o contador pode deixar lacunas se a gravação posterior falhar, nunca deve reutilizar número emitido.
- `recuperar` tolera histórico anterior ilegível, mas não ignora validação do novo histórico. Não há remoção automática de dados inválidos.
- `comTrava()` encaminha chave e ação ao executor. O núcleo mantém Web Locks quando disponíveis e o fallback assíncrono anterior; fallback não é transação entre abas. Guardas de revisão/conflito permanecem no núcleo e não foram relaxadas.
- Aviso visual único, bloqueio após erro, atualização da revisão da sessão e regras de domínio continuam no núcleo. O repositório não confirma envio nem renderiza UI. A assinatura de revisão conserva exatamente o algoritmo legado e não é criptográfica.

Limite desta entrega: **não** extrai rascunhos, IndexedDB, sequências numéricas ou todo o estado do atendimento. Não altera formato/chaves nem faz migração/descarte. Além dos testes diretos com armazenamento sintético, continuam as regressões do histórico, contador, conflito, limpeza/importação, PDFs e ambientes isolados.


## Contador de OS — etapa 3D

`criarContadorOS()` recebe armazenamento, chave `${storageKey}:sequencias`, parse/stringify, função de ano e o utilitário legado `proximoNumeroOS`. Não há efeitos no import/construção. `ler()` reconsulta storage a cada chamada, valida exatamente o formato legado e não corrige silenciosamente conteúdo corrompido. Acesso negado mantém o erro original; demais falhas de leitura recebem `CONTADOR_OS_INVALIDO` como antes.

`preservar(...historicos)` conserva os máximos já persistidos e combina os históricos anteriores/novos, inclusive de vários anos. O núcleo continua chamando essa reserva antes da escrita do histórico e antes de limpar dados. Uma falha posterior pode deixar lacuna; não deve liberar o número reservado. Falha no próprio contador bloqueia a gravação do histórico.

`proximo(historico)` obtém o ano em cada chamada e consulta o máximo persistido sem escrever/reservar. Não é uma API de alocação concorrente: `salvarOS()` continua coordenando geração e gravação dentro de `comTravaHistorico()`. Web Locks e guardas do núcleo não foram alterados; o fallback continua sem garantia de transação entre abas.

As chaves e formatos por produção/laboratório são preservados. As funções clássicas restantes são delegações, não uma segunda implementação. O cálculo numérico continua no utilitário legado injetado para preservar seus consumidores. Os testes cobrem virada do ano/limites, erros, reserva sem reutilização após falha/exclusão/reload e criação simultânea nos dois ambientes. Rascunhos e IndexedDB continuam pendentes da migração ES.


## Rascunhos textuais e fotos — etapa 3E

`criarRepositorioRascunhos()` recebe storage local/de sessão, chave, JSON e sanitização. Calcula as mesmas chaves sem acessar armazenamento. A cópia da aba é escrita antes da identidade de sessão e do espelho: falha da cópia bloqueia sucesso; falha apenas dos auxiliares mantém a cópia durável recuperável pela lista.

Geração é conferida antes de salvar; mudança provoca erro tipado que o núcleo transforma no mesmo aviso/bloqueio. Fallback só usa espelho se a cópia estiver ausente, não inválida. Remoção de uma aba preserva espelhos de outra aba e conteúdo inválido. Listagem fica no prefixo do ambiente; rótulos são fornecidos pelo núcleo.

`criarRepositorioFotos()` recebe getters IndexedDB/banco. A entrada instala o retorno em `F5TECFotosRascunho` antes do núcleo, mantendo consumidores/adaptadores. Script clássico removido. Importar/construir não consulta getters nem abre banco.

Nomes permitidos, versão 1, store `fotos` e chave composta `[chave,id]` permanecem iguais. A guarda de geração/identidade é executada **dentro** da transação após abertura assíncrona. Sem migração, upload ou fallback para banco de produção quando falta configuração. Falha de abertura permite nova tentativa; `versionchange` fecha a conexão.

**Limite:** posse por Web Locks, coleta/validação/restauração, evidências legadas, clonagem ao duplicar aba e limpeza global coordenada continuam no núcleo. Foi separado o mecanismo de armazenamento, não toda a orquestração. O helper jsdom usa a ponte real sem abrir IndexedDB automaticamente; testes diretos e Chromium usam a factory de fotos real.


## Contrato dos campos do rascunho — etapa 3F

`rascunho-formulario.mjs` não importa janela, storage nem estado da aplicação. `coletarCamposRascunho(document)` lê apenas controles do formulário, separando textos/selects, radios marcados e checks booleanos como antes. Senha, arquivos e controles textuais sem ID não entram no grupo textual.

`validarConteudoRascunho(dados, adaptadores)` conserva verificações dos grupos/tipos, limite de 20.000 caracteres por texto, validação de registros atuais/cancelados pelo contrato de histórico e validação de recebimentos JSON. Retorna os registros validados, sem aplicar dados ou tocar DOM. Não corrige silenciosamente conteúdo inválido.

`restaurarCamposRascunho(document, dados, escapeCSS)` aplica os campos **já validados**, respeitando o formulário e tipos dos controles. Mantém escape dos seletores de radio e compatibilidade `Negada` → `Reprovado`. Não aplica senha/arquivo nem muda acesso técnico. O núcleo chama a validação antes de qualquer reset/remoção de preview e só depois aplica os campos; sanitização e tratamento de falhas continuam na mesma ordem.

O módulo não restaura sozinho uma sessão completa: inferência legada de recebimento, registros/serviços, status, assinatura/conflito, financeiro e projeções continuam coordenados pelo núcleo. Também continuam pendentes posse/clonagem/limpeza e restante da migração. Testes diretos usam documento sintético e adaptadores reais/injetados; Chromium valida ambos ambientes, sem restaurar senha/permissões e preservando formulário/previews diante de conteúdo inválido.


## Posse e identidade do rascunho — etapa 3G

`criarCoordenadorRascunho()` recebe prefixo legado, gerador de IDs e getter de Web Locks. A construção gera apenas a identidade inicial por dependência explícita, sem consultar locks/storage; importar não cria instância. `obterEstado()` fornece snapshot congelado dos quatro campos primitivos: identidade da aba, marca de posse, origem de recuperação e geração. Cada mudança troca o snapshot.

`preparar()` lê identidade/geração/cópia pelos adaptadores, mantém validação legada do ID e da marca `posseRascunho` e considera a presença de link novo antes de escolher a candidata. As mesmas falhas de leitura/parse evitam retomada. `adquirir()` mantém nomes `${prefixo}posse:${id}`, `ifAvailable`, até três candidatos e callback pendente até destruir o documento.

Sem Web Locks a candidata fica sem marca de posse, com retorno síncrono como antes. Erro síncrono/rejeição ou candidatos ocupados geram identidade independente sem alegar exclusividade. O fallback não substitui uma transação/lock real; o mecanismo tampouco autentica usuários ou libera abas técnicas.

`definirGeracao()` permite ao fluxo de limpeza atualizar a geração na mesma ordem anterior. `restaurarPosse()` recebe snapshot anterior do núcleo ao falhar uma recuperação: volta apenas identidade/posse, preservando origem/geração atuais. Como antes, locks adquiridos ficam retidos durante a vida do documento, inclusive ao trocar de cópia; não foi introduzida liberação antecipada.

Não há migração, renomeação de chaves, importação cruzada ou reset de dados. Serialização mantém os campos legados explícitos, nunca o coordenador inteiro. O núcleo ainda decide quando preparar/recuperar/limpar e controla clonagem das fotos, validação de domínio e UI. Testes diretos cobrem snapshots, retenção e falhas; Chromium verifica duplicação/reload em ambos ambientes e fallback após rejeição.
