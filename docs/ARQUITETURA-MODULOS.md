# Módulos ES — F5Tec (etapa 3 concluída, versão 1.14.0)

A aplicação usa ES modules nativos, separados por responsabilidade. `script.js`, `modules/compatibilidade.mjs`, `config.js` e `utils.js` foram removidos. Não existe registro global substituto de ações/estado, nem carregamento dinâmico de outro monólito clássico. Framework, backend e runtime Node não são necessários no site.

## Entrada e ciclo de vida

```text
index.html ou HTML gerado do laboratório
 ├─ boot.js                         abertura antecipada, independente
 ├─ vendor/lz-string.min.js [defer] biblioteca local para links legados
 └─ app-entry.mjs [module]
     ├─ modules/aplicacao.mjs        composição explícita e ordenada
     │   ├─ modules/ambiente.mjs     configuração, sessão e repositório de fotos
     │   └─ modules/aplicacao/*.mjs  imports diretos entre áreas
     └─ import opcional de fluxo-guiado.mjs → API devolvida à composição
```

Importar o grafo não consulta DOM/storage/rede. Definições puras são exports normais; as preparações que dependem de configuração/DOM são explícitas. A composição preserva a ordem das inicializações anteriores: contexto, checklists, eventos, acesso, links, fotos e repositórios; só então inicia a restauração assíncrona. Funções chamadas por eventos usam os imports vivos, não uma cópia antecipada de dependências ainda não preparadas.

A API da composição devolve `pronto` e `iniciarGuia()`, não centenas de métodos operacionais. O guia recebe apenas leitura de sessão e adaptadores de foto/CPF e devolve sua API; a composição a mantém internamente. Falha do guia mantém o formulário completo. Falha de módulo essencial impede inicialização parcial e aciona a recuperação visual. Boot mantém checkpoints reais, 5s de abertura e 10s de apresentação.

O HTML gerado do laboratório declara `data-ambiente="laboratorio"` no elemento `html`. A configuração é uma factory pura; o ambiente não vem de URL/rascunho e não concede acesso técnico. O atributo escolhe apenas namespaces/apresentação, não autentica ninguém.

Cada documento tem seu próprio grafo/estado ES. Os módulos de interface trabalham no realm do documento (DOM e APIs do navegador); não são componentes independentes de servidor. Os repositórios e contratos puros continuam recebendo suas dependências explicitamente. Há imports recíprocos entre áreas que se atualizam; por isso os efeitos são adiados à composição, em vez de executar fluxo de atendimento durante a importação.

## Mapa de responsabilidades

| Área | Módulos | Contrato/efeitos |
| --- | --- | --- |
| Configuração e utilitários | `config.mjs`, `utils.mjs` | Factory explícita, identidade/contatos, validação, sanitização, cálculos; sem instalar globais |
| Estado por documento | `ambiente.mjs`, `aplicacao/estado.mjs`, `aplicacao/contexto.mjs` | Sessão, configuração, recursos e estado efêmero; não serializa o estado inteiro nem o publica na janela |
| Agenda/comodato/reparo | `comodato`, `agendamento-entrega`, `status-reparo`, `calendario` | Condicionais, recebimento físico, confirmação/agenda, disponibilidade/devolução do reserva |
| Orçamento e registros | `orcamento`, `pagamento`, `registros`, `escolhas-servicos` | Proposta/aprovação, itens/taxas, cálculos, invalidação das aprovações |
| Checklist/diagnóstico | `checklists`, `diagnostico`, `envio-estado`, `workflow` | Construção dos controles por área, pendências, transições, evidência de aceite |
| Eventos e navegação | `eventos-formulario`, `acesso-navegacao`, `dialogos` | Conexão explícita de listeners, modos/bloqueio visual, diálogos, seletores de cada área |
| Links e fotos | `links-atendimento`, `fotos-interface`, `fotos-processamento` | Links legados, previews, leitura/normalização JPEG, cache/fila/deduplicação, persistência/clonagem local |
| Rascunho/restauração | `rascunho`, `restauracao-atendimento`, `atendimento` | Coleta/validação/restauração de domínio, reinício e coordenação do ciclo do documento |
| Histórico | `historico-repositorio`, `historico-atendimento`, `historico-interface`, `historico-acoes` | Revisão concorrente, salvamento, numeração/contadores, visualização, exclusão/limpeza coordenada |
| Mensagens e envios | `mensagens`, `envio-mensagens`, `envio-formulario` | Conteúdo WhatsApp, termos, preparo de envio, trava síncrona e desbloqueio no finally |
| Documentos/backup | `pdf`, `pdf-editor`, `bibliotecas`, `backup` | PDF A4/58/80mm, revisão do editor, vendor sob demanda, importação/exportação |

Os nomes curtos da tabela são arquivos em `modules/aplicacao/*.mjs`. Não há duplicação de implementação entre ambientes. O mapa não transforma cada função de interface em função pura: o DOM permanece responsabilidade desses módulos.

## Contratos ES extraídos nas entregas anteriores

- `atendimento-dados.mjs`: triagem, hardware, IDs de fotos e seletores do calendário; definições sem leitura de DOM/storage.
- `sessao.mjs`: factory de sessão efêmera; snapshots congelados de modo, acesso visual, destino pendente e envio. A composição cria uma sessão por documento. Senha/URL/rascunho não restauram permissões.
- `historico.mjs`: factory com storage, chave, JSON, validador e executor de lock. Cache por instância e cópias profundas; assinatura de revisão não criptográfica. Escritas do atendimento preservam a verificação de revisão dentro da trava.
- `contador-os.mjs`: consulta/preservação dos máximos por ano com adaptadores explícitos. Próximo número é consulta, não reserva; o salvamento reserva antes do histórico. Falha pode deixar lacuna, nunca autoriza reuso. Excluir/limpar/importar histórico menor não reduz o máximo; contador inválido bloqueia em vez de zerar.
- `rascunhos.mjs`: storage local/de sessão, JSON e sanitização explícitos. Mantém cópia durável por aba, espelho legado opcional, listagem/remoção seletiva e geração da limpeza. Falha no espelho não invalida cópia durável; cópia inválida não é silenciosamente substituída.
- `rascunho-posse.mjs`: identidade, origem, geração e posse com snapshots congelados. Mantém nomes dos locks, aquisição não bloqueante, até três candidatos e retenção até destruir o documento. Sem Locks ou em falha, cria cópia independente sem alegar exclusividade. Aba duplicada clona; reload retoma a própria quando pode adquirir posse.
- `rascunho-formulario.mjs`: coleta/valida/aplica `fields/radios/checks` com documento, escape CSS e validadores explícitos. Tipos/limites, registros atuais/cancelados, recebimentos e status legados preservados. Validação precede reset/remoção de previews. Senha/arquivos e permissões ficam fora da cópia textual.
- `rascunho-fotos.mjs`: factory IndexedDB com getters explícitos de banco/API. Mesmos nomes, versão, store e keyPath. Nenhuma abertura no import/construção. A guarda de geração continua dentro da transação, impedindo foto tardia após limpeza.
- `fotos-links.mjs`: validação de URLs autorizadas e bloco de fotos categorizado ao final da mensagem, preservando links antigos.
- `fotos-upload.mjs`: transporte com rede, multipart, cancelamento e temporizadores explícitos; importar não envia nada.

## Invariantes do atendimento

- Nenhuma migração/limpeza automática de histórico, sequências, rascunhos ou bancos. IDs/names/storage e formatos continuam os mesmos.
- Rascunho inválido preserva original/campos/previews e bloqueia sobrescrita. Restaurar não faz upload nem desbloqueia acesso.
- Clonar fotos preserva a origem; reiniciar troca a chave e descarta apenas a cópia atual. Limpeza global invalida a geração antes de remover cópias/fotos e bloqueia gravações tardias. Outros atendimentos/ambientes não são mesclados pelo nome do cliente.
- A captura e a guarda de revisão mantêm sua ordem; abrir WhatsApp não fecha/substitui OS, nem comprova envio/recebimento.
- Trava de envio é adquirida sincronamente antes de preparar UI; segunda chamada é recusada e o finally libera inclusive após erro/fechamento do alerta.
- OnlyFiles primeiro (`expire=0`), depois Tmpfiles, Litterbox 72h e Catbox: retenção/disponibilidade são best-effort. Normalização, cache e fila permanecem no fluxo de fotos. Selecionar foto não faz upload; falha impede laudo incompleto.
- PDF não mistura fotos da OS aberta com outra do histórico. Bibliotecas são locais e carregadas sob demanda; caminhos usam `import.meta.url`, incluindo prefixo do Pages e laboratório.
- F5Tec, WhatsApp, ordem Fotos → Serviços → Checklist da aba 4 e demais fluxos não foram redesenhados.

## Publicação e testes

Somente a allowlist explícita de `scripts/public-files.cjs` entra no servidor de desenvolvimento/build. `.mjs` recebe MIME JavaScript, sem `<base>`, CDN, eval ou script inline. O build continua copiando arquivos estáticos; **não produz bundle da aplicação**. Boot antecipado e bibliotecas vendor são os únicos scripts clássicos remanescentes, não pontes de negócio.

A suíte jsdom antes executava `script.js` e substituía globais. Agora `tests/helpers/instrumentacao.cjs` empacota o mesmo grafo ES em memória com esbuild para o realm isolado do jsdom. Acorn identifica exports para instrumentação de dependências, sem manter cópia da lógica. Nenhum bundle temporário é versionado/publicado.

No Chromium, o servidor exclusivo dos testes fornece entrada/imports ES instrumentados, com getters e substituições para as simulações existentes. Esses hooks não existem nos módulos publicados; requests instrumentados são marcados explicitamente. `?sem-instrumentacao=1` carrega HTML/entrada/grafo públicos intactos. Há cenários dedicados dos dois ambientes nesse caminho: ausência dos antigos globais, navegação/validação, rascunho/reload, bloqueio visual/reinício e recursos essenciais ausentes. O servidor público rejeita entrada de teste e arquivos legados.

As suítes de regressão continuam cobrindo fixtures antigas, conflitos/Locks/abas duplicadas, recuperação/limpeza, fotos, mensagens e PDFs reais. Verificações estáticas leem os módulos ativos, não um snapshot do núcleo removido. `npm run check` verifica a sintaxe de todos os scripts/módulos publicáveis.

Mocks de upload não comprovam rede/CORS/disponibilidade/retenção reais dos provedores. Chromium/jsdom não substituem dispositivos físicos, Firefox/Safari ou avaliação integral de acessibilidade. O bloqueio visual continua sem autenticação de servidor; esconder globais não é uma nova barreira de segurança.

## Ferramentas, estilos e rollback

A etapa 4 foi concluída em 1.15.0: ESLint/Prettier no CI e organização dos estilos inline (inclusive dinâmicos) em folhas externas, com formatação em commit separado. Ver `QUALIDADE-ESTILOS.md`. Para rollback desta migração, restaurar e publicar o commit completo: HTML, entrada, módulos, configuração e allowlist precisam ser coerentes; não recolocar apenas o antigo `script.js`.

## Perfis de checklist — 1.17.0

`atendimento-dados.mjs` preserva a lista móvel `itensHardware` e exporta `itensHardwarePC`/seletores puros. `contexto.hardwareAtual()` consulta o perfil ativo por documento, sem mutar a lista móvel nem instalar globais. `checklists.atualizarPerfilAtendimento()` centraliza renderização síncrona, fotos e invalidação na troca de família. Triagem comum é filtrada por perfil, mas a ordem original completa é preservada no protocolo de links C1/C2.

O snapshot usa `checklist.perfil` (`movel`/`pc`) além de `hw_i`/`out_i`; sem esse campo, deriva do tipo da OS, com fallback móvel para legado. Restauração de OS/rascunho prepara a lista antes de aplicar rádios e prioridades. Editor de PDF continua livre: mudar seu texto não altera o significado do checklist já registrado. PDF/guardas/defeitos mantidos de uma OS usam o perfil dela, não o documento atualmente aberto.

A troca explícita entre famílias não migra índices: limpa checklists/ajustes/prioridades/saída por escolha/registros automáticos (inclusive recuperação de cancelamento), revoga aprovação e mantém dados comuns, anexos e registros manuais para conferência. Não há diagnóstico novo de placa nem backend. Testes PC nativos e instrumentados são privados, fora da allowlist, assim como todo o harness.

## Comprovante PDF sob solicitação — 1.18.0

`comprovante-pdf.mjs` concentra escolha, preparo em memória, revisão da OS e entrega assistida. `checkout.solicitacaoPDF` (`""`/`Sim`/`Não`) e `checkout.formatoComprovantePDF` (`""`/`a4`/`58mm`) não substituem o campo legado `preferenciaPDF`. Arquivo, geração em andamento e bloqueio de compartilhamento são transitórios por documento; não vão a rascunho, histórico ou backup.

O pipeline de encerramento só prepara arquivo após sucesso da preparação do WhatsApp e do salvamento final. Erro do PDF é tratado separadamente e não reenvia resumo. Os renderizadores aceitam opções explícitas de conteúdo, snapshot-only e não baixar; chamadas manuais preservam download e opções do editor. A cópia solicitada não usa campos/anexos de outro formulário nem muta o histórico durante a renderização.

Compartilhamento usa `File` + Web Share por clique, sem upload público. `canShare`, cancelamento, erro e fallback têm estados honestos, sem marcar entrega. Download e conversa são ações separadas; o link `wa.me` usa telefone do snapshot revisado e nunca transporta bytes/anexo ou URL pública do PDF. Token de geração e revisão da OS impedem arquivo obsoleto; reinício, restauração e alteração da solicitação limpam o estado.
