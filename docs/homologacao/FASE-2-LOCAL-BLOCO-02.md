# F5 Tec — contratos recorrentes e estoque locais

> **Estado consolidado posterior:** veja a [revisão técnica final da etapa 2 e matriz dos itens 1–27](ETAPA-2-REVISAO-FINAL-LOCAL.md). Este arquivo preserva o resultado histórico da sua rodada; pendências já resolvidas não descrevem o candidato atual. Aceite humano e autorização de produção continuam separados.

## Situação

Continuação do primeiro bloco da fase 2, autorizada por Angelo (“Avançar para próxima fase”). Este bloco implementa os **itens 25 e 26**, sem iniciar os itens externos 28–34.

**Homologação somente. Produção 1.26.0 não publicada nem alterada.** Não houve contratação de serviço, integração nova, consulta a dados reais dos apps conectados ou envio externo. As alterações continuam na branch da sessão, sem commit, push ou merge nesta continuação.

A implementação dos itens locais 19–27 está disponível para homologação, com os limites descritos aqui e no bloco anterior. Isso **não equivale ao aceite final de todas as fases 0–2**: pontos parciais anteriores e a jornada integrada completa ainda precisam ser conferidos antes de qualquer promoção.

## Onde conferir

Prévia **“Homologação F5 Tec — contratos e estoque locais”**, porta **5191**:

1. Abra **Área técnica — assistência** e use a senha local existente.
2. Abra **Gestão local — quadro, calendário e cadastros**.
3. Use as novas telas **Contratos** e **Estoque**.

A prévia é temporária da Arena, não uma nova publicação no GitHub Pages. Use somente dados fictícios. O armazenamento da prévia é de outra origem, isolado da base do domínio de produção. O bloqueio local continua sendo de interface: não é autenticação de servidor nem criptografia do perfil do navegador.

## 25 — contratos recorrentes locais

### Entregue

- Contrato por **cliente e aparelho já cadastrados**, título, data do primeiro período, periodicidade mensal/trimestral/semestral/anual e até 100 itens próprios de peça/serviço com quantidade e valor unitário.
- Geração manual por **Gerar períodos pendentes agora** ou automática ao abrir a aplicação com a assistência desbloqueada (inclusive restauração da sessão técnica). Não executa com a área técnica bloqueada e não é um agendador em segundo plano com o navegador fechado.
- Cada vencimento usa o dia original do contrato; fim de mês é ajustado ao último dia disponível. Exemplo: 31/01 → 28 ou 29/02 → 31/03, sem deriva permanente para dia 28.
- Livro de períodos gerados vincula contrato, período e número da OS. Reabrir, recarregar e repetir a ação não duplica o período. Se a OS for excluída, o período gerado continua registrado e não será recriado silenciosamente.
- Nova OS nasce em **Agendamento Pendente**, com cópia dos dados do cliente/aparelho e dos itens do contrato. **Não confirma recebimento, termos, aprovação do orçamento, reparo, pagamento, envio ou garantia.** A assistência deve continuar o atendimento pelo fluxo normal.
- Pausar impede novas gerações; reativar considera os períodos vencidos durante a pausa. A geração em lote é limitada a 24 períodos pendentes por operação; se houver mais, a geração inteira é recusada antes de gravar e o aviso pede revisão do início/escopo dos contratos.
- Para mudar cliente, aparelho, plano, início ou periodicidade, pause o contrato e cadastre outro. Não há editor que reescreva o plano histórico nem botão de excluir contratos gerados. Alterações no cadastro de cliente/aparelho não reescrevem OS já criadas.

### Não faz

Não cria cobrança recorrente, boleto, transação Pix, nota fiscal, agendamento externo ou aviso automático ao cliente. Contrato local não é aceite do orçamento nem autorização de débito.

## 26 — estoque local e baixa de peças

### Entregue

- Produto local com descrição, custo unitário, preço de referência, mínimo e situação ativa/inativa.
- Saldo inicial conferido, entradas e ajustes posteriores com motivo. Quantidades são inteiras; saldo negativo, movimento zero, dados inválidos e estorno duplicado são recusados.
- Mostra saldo, alerta de estoque baixo (saldo menor ou igual ao mínimo), margem monetária e margem percentual de referência. Percentual é `(preço − custo) / preço`; preço zero mostra margem percentual indefinida, não divisão por zero.
- Livro de movimentos somente leitura, com data, tipo, quantidade, custo unitário congelado, OS quando houver e motivo. A tela mostra os últimos 200; o backup completo contém todos os movimentos, dentro dos limites da base.
- **Associação explícita da linha de peça da OS ao produto**. Não infere produto por descrição, não muda fotos do catálogo, não cria código IMEI e não altera o preço aprovado da OS. O catálogo preexistente continua independente; esta associação é feita na tela Estoque, para uma OS já salva.
- Sem associação, não há baixa. Com associação ativa, a baixa acontece automaticamente na gravação da OS em execução aprovada (**Em Manutenção ou etapa posterior**) ou imediatamente ao associar uma OS que já esteja nessa condição. Aprovar orçamento isoladamente não baixa estoque.
- A mesma quantidade não é baixada novamente ao salvar ou mudar de etapa. Um aumento baixa somente a diferença; falta de saldo impede a gravação da OS e da baixa como conjunto. Reduzir/remover uma linha já consumida exige devolução prévia, sem reposição silenciosa.
- **Cancelar, excluir ou reabrir a OS não significa devolução física.** O consumo permanece. A ação explícita **Devolver consumo desta peça**, com motivo e confirmação, devolve integralmente os consumos ativos da linha e suspende a baixa automática. Nova utilização exige **Reativar baixa automática**, também com confirmação.
- Associação sem movimento pode ser removida. Depois de consumir, o vínculo é histórico. Para corrigir produto vinculado errado após consumo, devolva fisicamente o consumo, preserve a linha/vínculo antigo suspenso e use uma nova linha de peça para o produto correto; não há remapeamento que falsifique movimentos antigos.
- Custo do movimento é congelado: editar custo/preço do produto não reescreve custo passado. A devolução usa o custo do consumo original. A OS mostra o custo líquido consumido, separado do orçamento e da quitação.
- OS de **somente serviço**, sem vínculo de peça, continua avançando sem depender de cadastro ou saldo de estoque.

### Não faz

Entrada de estoque não registra automaticamente despesa no caixa, venda não registra pagamento e margem de referência não é lucro líquido contábil. Não há sincronização entre dispositivos nem baixa por descrição aproximada.

## Persistência, concorrência e recuperação

- As coleções novas (`contratos`, `geracoes`, `produtos`, `pecasEstoque`, `movimentosEstoque`) ficam na chave de gestão local já existente. Leitura de bases do bloco anterior acrescenta coleções vazias em memória, sem migração destrutiva.
- Contratos/estoque exigem **Web Locks em HTTPS** para escrita coordenada entre abas. Em navegador sem suporte, o sistema recusa essas gravações com aviso; não simula atomicidade. Serviços sem peça e demais funções existentes continuam com seus próprios controles.
- Criação de OS recorrente e baixa de estoque passam por um journal restrito a histórico + gestão local, sob a mesma trava do histórico. Primeiro guarda os valores anteriores, depois grava o conjunto. Falha intermediária reverte ambos; se o rollback também falhar, preserva o journal e orienta recarregar antes de editar/exportar.
- O boot recupera o journal **antes de ler a base inconsistente**. Backup/unificação não exportam uma transação interrompida como se estivesse concluída. Números de OS reservados não retrocedem após falha; podem existir lacunas, nunca reutilização intencional do contador.
- Validação inclui IDs, datas civis, periodicidades, duplicatas de período/número, referências cliente/aparelho/produto, sinais de movimentos, saldo não negativo e origem/custo dos estornos. Gestão local mantém limite de 8 MB; o backup completo mantém o limite preexistente de 50 MiB.
- **Backup completo formato 4**, com leitura dos formatos **1, 2 e 3**. Inclui contratos, períodos e todo o livro de estoque, além das entidades anteriores. Restaurar backup antigo substitui o conjunto e deixa vazias as coleções que não existiam naquela versão, após a confirmação e cópia anterior existentes.
- A unificação principal/laboratório usa as novas coleções e seus validadores; conflito de identificador ou impossibilidade de conciliar os livros não é sobrescrito silenciosamente.

## Fotos, senhas e evidência

Nenhuma rotina, campo, obrigatoriedade, ordem, hospedagem, upload, link, limpeza ou incorporação de fotos em PDF/WhatsApp foi alterada neste bloco. A geração de contrato não preenche evidência de recebimento nem fornece fotos artificiais. Fotografias continuam seguindo os controles anteriores do fluxo.

A nova persistência de rollback guarda os valores anteriores do histórico para recuperação atômica, sem transformar ou reordenar anexos. Contratos e estoque não possuem campo de senha, padrão, IMEI ou serial; campos desconhecidos são recusados. Senhas do aparelho continuam efêmeras no fluxo existente.

## Testes e evidências

### Domínio direcionado

`tests/recursos-locais.test.cjs`: **12 casos novos**. Com os oito contratos imutáveis de fotos, **20/20 aprovados** em **UTC** e **20/20 em America/Sao_Paulo**.

Inclui: vencimento em fim de mês/bissexto, periodicidades, idempotência mesmo após excluir OS, pausa, snapshots, pendência sem aprovação fictícia, referências inválidas, baixa única, diferença de quantidade, saldo insuficiente, redução bloqueada, cancelamento/exclusão sem retorno fictício, devolução/reativação, custo congelado, margem/mínimo, vínculo duplicado, campos proibidos, quota, falha antes do journal, recuperação interrompida e backup/restauração compatível.

Logs: `.cache/homologacao-local/recursos-dominio-utc.txt` e `recursos-dominio-final-sp.txt`.

### Navegador ES nativo

**14/14 aprovados**, Chromium, **38,2 s** (`recursos-browser-final.txt`):

- Quatro cenários novos: contrato gerado manualmente com backup/restauração; associação/execução/baixa única/falha de quota/devolução/serviço sem peça; geração automática ao abrir; recuperação de boot com histórico propositalmente inconsistente e journal válido.
- Dez cenários anteriores repetidos, incluindo acesso técnico real da UI, formulário inicial, smartphone/PC aprovado e cancelado, vínculos, comentários fora dos PDFs A4/térmico e acessibilidade automatizada.
- Acessibilidade WCAG automatizada e largura mobile verificadas nas **sete telas** de gestão, incluindo Contratos e Estoque.
- Hash substituído somente na resposta da fixture para senha sintética. Exercita SHA-256 da interface, não comprova a senha pessoal do Angelo.
- Fixtures locais/fictícias, sem requisições HTTPS externas. Não houve envio real de WhatsApp, pagamento ou contratação de serviço.

### Regressão ampla e controles

Primeira rodada: **691/691 testes aprovados**, 358,4 s (`recursos-check.txt`). Conferência final: **691/691 aprovados**, 0 falhas, 360,9 s (`recursos-check-final.txt`). Reteste direcionado final de recursos, gestão, integridade e contratos de fotos: **33/33 aprovados** (`recursos-direcionados-final.txt`), incluindo recusa de livro de estoque nulo/ausente quando a base já possui os recursos novos. Bases antigas sem nenhuma das cinco coleções continuam legíveis.

Regressão adicional de navegador: **4/4 aprovados**, 3,7 min (`recursos-backup-browser.txt`), com download/restauração de backup e importação CSV/XLSX, principal e laboratório. Esses quatro cenários usam a instrumentação de teste preexistente para importação/backup, não comprovam a senha. A suíte inteira de navegador anterior não foi repetida; os cenários nativos e relacionados acima não são alegados como substituição de todos os testes antigos.

Lint, formatação, consistência do projeto, build, `git diff --check`: aprovados. `npm audit --audit-level=high`: **0 vulnerabilidades**.

Smoke na própria prévia 5191: versão 1.26.0, formulário inicial funcionando, gestão técnica oculta antes da senha, zero erro de página; ambos os módulos novos respondem HTTP 200 com `X-Robots-Tag: noindex, nofollow`. Servidor reiniciado para carregar a allowlist atualizada.

### Evidência visual

- [Contrato no celular](evidencias-fase-2/contrato-local-mobile.png)
- [Estoque no celular](evidencias-fase-2/estoque-local-mobile.png)

## Próximo marco

Revisão integrada do candidato local e dos pontos parciais anteriores, com jornada fictícia contínua por perfil/decisão, quitação, entrega e restauração em perfil isolado. Não promover produção automaticamente. **Itens 28–34 continuam adiados**: este avanço não autoriza cloud/equipe, portal, cobrança externa, NFS-e, mensagens automáticas ou IMEI digitável.
