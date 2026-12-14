# F5 Tec — fase 2 local, primeiro bloco de homologação

> **Estado consolidado posterior:** veja a [revisão técnica final da etapa 2 e matriz dos itens 1–27](ETAPA-2-REVISAO-FINAL-LOCAL.md). Este arquivo preserva o resultado histórico da sua rodada; pendências já resolvidas não descrevem o candidato atual. Aceite humano e autorização de produção continuam separados.

**Candidato parcial; não é conclusão dos itens 19–27 nem autorização de produção.**

Continuação autorizada por Angelo (“Vai pra próxima fase”). A produção 1.26.0 permanece sem publicação. Nenhum login, serviço externo, sincronização, provedor ou conta foi ativado. Os itens 28–34 continuam fora deste trabalho.

> Registro do primeiro bloco. Os itens 25 e 26 foram implementados depois e estão descritos em [Contratos e estoque locais — bloco 02](FASE-2-LOCAL-BLOCO-02.md). As pendências e a versão de backup abaixo refletem aquele primeiro momento.

## Onde conferir

Na prévia **Homologação parcial F5 Tec**, porta **5191**, abra **Área técnica — assistência**, entre com a senha local já existente e abra **Gestão local — quadro, calendário e cadastros**. A prévia usa a origem isolada da Arena; não é uma nova pasta publicada no GitHub Pages e depende da sessão. Use dados fictícios, não importe bases reais.

Este módulo só opera na base local, com a assistência desbloqueada. Quando bloqueada, a região fica oculta/inert e o conteúdo interno renderizado é removido. Cada ação de escrita revalida o acesso. Isso é um bloqueio de interface por dispositivo, **não autenticação de servidor nem proteção contra acesso ao perfil/DevTools**.

## Entregas deste bloco

| Item | Implementação e limites |
|---|---|
| **19 — quadro de OS** | Sete colunas operacionais com quantidade e soma dos valores registrados/orçados, indicação de OS sem preço, busca por OS/cliente/aparelho e filtros de paradas, atrasadas e prontas. Há uma região adicional de compatibilidade “Outros estados / legados”: status antigos, pré-recebimento e decisões intermediárias não são reescritos nem forçados para uma etapa incompatível. Mover por seletor/botão funciona no celular, pede confirmação e usa o mesmo validador de transições do histórico. Não confirma aceite, pagamento ou entrega. Parada/motivo/dias continuam paralelos à etapa. |
| **20 — calendário mensal** | Grade mensal da assistência, com dias da semana e horário de 24 horas; mostra os agendamentos salvos na OS (leitura) e permite adicionar/remover agendamentos locais de entrega, coleta e visita. A coleta de entrada existente também aparece quando há serviço e data válidos. Novos agendamentos são separados da agenda de clientes, não confirmam atendimento e não mudam a evidência da OS. Duplicata exata OS/tipo/horário é recusada. Edição de agendamento adicional é feita por remover/adicionar; não há drag-and-drop nem sincronização. |
| **21 — clientes** | Criar, consultar, editar e excluir cadastro sem vínculos; campos de nome, CPF opcional, telefones, endereço e e-mail opcional. Contatos Ligar/WhatsApp/E-mail são links manuais. Ficha mostra histórico de vínculos explícitos, valor efetivamente pago e saldo consolidado das OS aptas à cobrança; não presume dívida de orçamento pendente. A importação CSV/XLSX com prévia/mapeamento e a busca existentes continuam disponíveis na agenda abaixo. Cliente com aparelho ou vínculo histórico não pode ser excluído. |
| **22 — aparelhos** | Cadastro por cliente de tipo, marca, modelo, cor e estado de entrada; edição e exclusão só quando não há vínculo histórico. Reutilização copia cliente/aparelho para atendimento novo após confirmação, sem criar OS nem confirmar recebimento. Após salvar a OS, a assistência faz o vínculo explícito em **OS interna**. Não há associação automática por nome nem preenchimento automático de senha. Editar cadastros não reescreve o cliente/aparelho, checklist ou evidência de OS antigas. Vínculo já confirmado não pode ser trocado por esta interface. |
| **23 — comentários internos locais** | Registro por OS, com data/hora, somente no bloco técnico local. Comentários são separados da OS e não entram nos geradores de mensagens nem nos PDFs A4/térmico. Append-only neste bloco: não há edição/apagamento de comentário nem sincronização. Entram deliberadamente no backup completo: proteja o arquivo baixado. |
| **24 — lembretes manuais** | Painel derivado de OS paradas, atrasadas e prontas; prévia de mensagem de OS pronta ou de saldo a pagar para a OS escolhida. Só oferece o link de WhatsApp depois de preparar a prévia; envio exige clique e confirmação no WhatsApp. Não faz requisição externa ao preparar, não envia automaticamente, não marca mensagem como enviada e não registra pagamento. Saldo indefinido ou quitado impede lembrete de pagamento. |
| **27 — avaliação local** | A assistência registra nota de 1 a 5 e comentário informado pelo cliente para uma OS já encerrada. Registro fica associado ao número da OS e pode ser corrigido no mesmo formulário; não há link de avaliação nem envio externo nessa função. Não foi inserido um modal obrigatório no fechamento: registro é feito em **OS interna**, após encerrar pelo fluxo normal. |

## O que ainda falta na fase 2

- **25 — contratos recorrentes:** ainda não implementados. Próximo bloco deve criar contrato cliente/aparelho/itens/periodicidade e geração de OS por período, automática ao abrir ou manual, com prova de idempotência, concorrência e falha de persistência. Nenhuma cobrança recorrente externa será ativada.
- **26 — estoque:** ainda não implementado. Próximo bloco deve incluir custo/margem/quantidade/mínimo e baixa automática de peças na OS, com regras explícitas de cancelamento/reabertura e gravação atômica; serviço sem peça não pode ser bloqueado.
- Continua necessário o aceite integrado de uma jornada fictícia contínua por perfil (smartphone e PC), incluindo orçamento, execução, quitação e entrega, além dos pontos parciais de 0–1 documentados no candidato anterior.

Essas duas pendências permanecem **locais e autorizadas**; não foram adiadas para a fase externa e não foram escondidas como funcionalidades de catálogo ou de orçamento já existentes.

## Dados, concorrência e backup

- Módulo de domínio: `modules/gestao-local.mjs`; UI: `modules/aplicacao/gestao-local-interface.mjs`.
- Chave nova por ambiente: `<storageKey>_gestao_local_v1`. Contém aparelhos, vínculos, comentários, agenda e avaliações. Clientes continuam na chave existente; e-mail é opcional e é preservado no backup.
- Validação estrita de estrutura, IDs, datas, limites, duplicatas, notas e referências de aparelho/cliente. Campos desconhecidos de aparelho, inclusive senha, padrão, IMEI e serial, são recusados. Campos livres têm aviso para não inserir credenciais/identificadores.
- Gravações usam a mesma trava de histórico e conferem a revisão da base apresentada. Formulário concorrente é recusado com aviso sem apagar o texto digitado. A comparação otimista continua ativa no fallback de navegador sem Web Locks.
- Backup completo passa a **formato 3** e continua lendo **1 e 2**. Os backups antigos naturalmente não contêm as novas entidades: restaurá-los substitui o conjunto e deixa a gestão local vazia, após confirmação e cópia anterior.
- Journal de restauração passa a incluir seis chaves; rollback recupera o conjunto anterior inclusive se falhar a sexta escrita. Contadores continuam sem retrocesso. Aparelho/vínculo com cliente ausente é recusado na validação do backup.
- A unificação local principal/laboratório também conserva as entidades novas. Identificador com conteúdos diferentes vira conflito, nunca sobrescrita silenciosa.
- Se uma OS for excluída pelo fluxo existente, registros internos relacionados são preservados, não apagados em cascata. A agenda sinaliza OS ausente. Não há mudança na política de exclusão da OS ou de suas fotos.
- **Fotos intocadas:** nenhum campo, obrigatoriedade, ordem, upload, hospedagem, link, limpeza ou inclusão em mensagens/PDF foi modificado neste bloco. Testes de contrato imutável e testes nativos verificam os dados existentes preservados.

## Validação

### Direcionada de domínio — aprovada

**31/31 testes em America/Sao_Paulo e 31/31 em UTC**, em `fase2-dominio-final.txt` e `fase2-dominio-utc.txt`, abrangendo os arquivos:

- `tests/gestao-local.test.cjs` (10 novos casos)
- `tests/gestao-local-integridade.test.cjs` (3 novos casos)
- `tests/backup-completo.test.cjs`
- `tests/unificacao-local.test.cjs`
- `tests/fotos-contrato-imutavel.test.cjs`

Inclui campos proibidos, referências, datas inválidas, duplicatas, quota, conflito de outra aba, vínculo estável, preservação da OS, avaliação só após encerramento, quadro/valores/parada, calendário bissexto, lembrete manual, e-mail opcional, backup antigo, restauração completa, rollback de seis chaves e unificação sem perda.

### Navegador ES nativo — aprovado

**10/10 testes**, Chromium, **20,2 s**, em `fase2-browser-final.txt`:

- 4 cenários novos de fase 2: cadastro/vínculo/histórico/agenda/backup; mudança de etapa e bloqueio sem aprovação; conflito sem perder formulário e prova de comentário fora dos PDFs A4/térmico; acessibilidade WCAG automatizada do novo bloco em cinco telas e largura mobile sem rolagem lateral da página.
- 6 cenários nativos do bloco anterior repetidos, incluindo salvar/encerrar smartphone e PC aprovado/cancelado.
- Senha usada nos testes é explicitamente sintética: somente a resposta do hash da fixture é substituída. Exercita comparação SHA-256 real, não comprova a senha pessoal do Angelo.
- Instrumentação de acessibilidade é entregue como asset de teste da mesma origem. CSP não foi relaxada. O calendário rolável ganhou foco e nome acessível após o teste detectar esse defeito.
- Nenhuma requisição HTTPS nem abertura automática de WhatsApp nos cenários locais. Links reais não foram enviados.

### Regressão ampla

Primeira rodada da fase 2: **676/676 aprovados**, 355,5 s (`fase2-check.txt`). Rodada final com os últimos ajustes e três testes adicionais de integridade: **679/679 aprovados**, 0 falhas, 331,7 s (`fase2-check-final.txt`). Inclui consistência do projeto, lint, formatação, sintaxe e suíte Node.

Além disso, **4/4 cenários de navegador instrumentado** de backup completo e importação CSV/XLSX passaram, 3,7 min (`fase2-backup-importacao-browser.txt`), tanto na página principal quanto no laboratório. Esses quatro cenários validam importação/download/restauração com instrumentação de teste, não a senha. A suíte inteira de navegador anterior não foi repetida e não é substituída pelos dez cenários nativos ou por esses quatro cenários relacionados.

Lint e formatação repetidos, build e `git diff --check`: aprovados. `npm audit --audit-level=high`: **0 vulnerabilidades**. A prévia da porta 5191 foi reiniciada para carregar a allowlist dos módulos novos; HTML e ambos os módulos respondem HTTP 200 com `X-Robots-Tag: noindex, nofollow`. Smoke nativo na própria prévia: versão 1.26.0, formulário inicial visível, gestão técnica oculta e nenhum erro de página.

### Evidência visual

[Bloco de gestão local no celular](evidencias-fase-2/bloco-mobile.png).

## Escopo preservado

Não houve commit, push, PR, merge ou publicação nesta continuação. Mudanças ficam na branch da sessão. Não foram acessados dados reais dos apps conectados nem do banco externo. Não foram implementados os itens 28–34. Produção segue 1.26.0.
