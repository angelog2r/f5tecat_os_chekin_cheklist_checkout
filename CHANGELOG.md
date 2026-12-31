# Changelog — F5Tec

Versionamento semântico a partir de 1.5.0. Este arquivo não tenta reconstruir
releases antigas sem verificação. As versões abaixo não recebem datas
retroativas. A partir da 1.29.1 as entradas antigas guardam o essencial de cada
versão; o detalhe narrativo integral segue recuperável no histórico Git.

## [1.34.5]

### Equilíbrio de UI/UX pelo QA/QC

- Teczinho inteiro com balão menor em vidro transparente, fechar/minimizar,
  área segura e espaço inferior reservado, sem cobrir botões, campos,
  títulos nem rodapé.
- Senha numérica e senha de desenho separadas e claras, erro específico
  junto ao campo e mostrar/ocultar a senha digitada.
- Checklist uma pergunta por vez, selecionado neutro e grade uniforme.
- Termos com uma rolagem só, aceite sem inválido inicial e botão de revisar
  desabilitado explicado.
- Menu técnico sem corte horizontal e grade simétrica; título sem repetir
  o rótulo, logo sem distorção com subtítulo legível, contatos do rodapé
  recolhidos no fluxo, larguras únicas, Novo Atendimento discreto com
  confirmação e Sim/Não segmentados em todo o fluxo.

## [1.34.4]

### Teczinho, títulos, logo e larguras

- **Teczinho**: o balão não cobre título, campo, botão, aba, rodapé, Termos,
  checklist, Execução ou menu nas telas de check-in e revisão; a posição escolhida
  ao arrastar segue fixa.
- **Balão e perguntas**: a fala de Tele-Busca e Entrega segue a pergunta da
  etapa; o "?" de ajuda da etapa não se repete no menu da assistência.
- **Títulos**: o título de cada etapa não fica atrás da barra do topo.
- **Ajuda**: explicações da mesma seção (ex.: Backup completo) ficam em um só
  painel "Ajuda", sem repetir o rótulo.
- **Acesso técnico**: a sessão técnica não persiste; recarregar ou fechar pede
  a senha de novo. Cancelar recolhe a área técnica com o foco no resumo dela, e
  o campo de senha só mostra erro depois de tentar.
- **Layout**: logo completo e alinhado no computador; cabeçalho, formulário,
  Sobre, revisão e rodapé usam a mesma largura no computador e as mesmas
  margens no celular.
- **Novo atendimento**: o campo Nome vem vazio, sem exemplo pré-preenchido; o
  rascunho em andamento e os dados reais seguem preservados.
- **Nuvem e equipe**: o campo de e-mail segue o mesmo estilo dos demais campos.

## [1.34.3]

### Correção do Menu da assistência (área técnica)

- Menu ocupando a tela a partir do topo, sem centralização vertical nem
  vazio grande em cima ou embaixo, no celular e no computador.
- Grade 2 em 2 fechando sem célula vazia ao lado de item sozinho, sem
  apagar função nem item; primeiro clique descrição, segundo abre.
- Título, Recolher navegação e Bloquear área técnica sem ficar fixos por
  cima da grade nem cortar itens ao rolar.
- Botão Novo Atendimento visível no menu; Recolher esconde a grade e
  Expandir mostra de volta; corte na borda esquerda do item selecionado
  corrigido; cabeçalho alinhado sem texto cortado.

## [1.34.2]

### Padronização visual total e Teczinho inteiro

- Tokens únicos de tamanho, altura, padding, raio, fonte, espaçamento e
  vidro aplicados a todos os botões e controles clicáveis do fluxo do
  cliente e da área técnica, com uma paleta só.
- Rodapé, etapas de pergunta, tipo e senha do aparelho, checklist,
  Termos, Revisar respostas, menu da assistência e demais menus no mesmo
  padrão; selecionado verde para Sim e vermelho nítido para Não.
- Boas-vindas e Sobre sem vazios gigantes; Sobre reaberto só para ler,
  voltando de onde estava.
- Teczinho inteiro visível no canto, balão de vidro com rabinho ligando
  ao personagem, texto sempre da etapa atual, arrasto fixo onde solto.

## [1.34.1]

### Prova de uso real com dados fictícios

- Conferência clicando nos dois tamanhos de tela (celular e computador),
  com e sem OS salva e após recarregar a página: criação manual e
  assistida de OS fictícia, sessão técnica, balão do Teczinho, check-in
  do cliente e revisar respostas com envio pelo WhatsApp.
- Correções apenas do que essa conferência achar, sem tocar em dados
  existentes, fotos, Termos ou nos temas fora do escopo.
- **Criação assistida clicada**: a conferência achou nome vazio em
  "meu nome é ...", em nome seguido de "para conserto" e em nome seguido
  de verbo ("ligou do ..."), além de modelo perdendo o número final
  ("Redmi Note 13") e defeito trocado pelo trecho de apresentação.
  Corrigido no extrator, sempre com revisão antes de salvar.

## [1.34.0]

### Cliente limpo, Teczinho sem atrapalhar e sessão técnica preservada

- **Check-in do cliente**: sem contagem de perguntas e sem barra de
  progresso em nenhuma etapa — título, ajuda do Teczinho, validação e
  acessibilidade continuam; cliente segue sem login, sem e-mail e sem IMEI.
- **Balão do Teczinho**: o clique atravessa o balão (ele não bloqueia
  botão, campo nem rodapé em nenhum painel, inclusive Termos e Revisar
  respostas); altura limitada com rolagem interna. Esconder/reabrir segue
  no avatar e a posição arrastada continua entre etapas.
- **Ajuda atrás da senha**: balão com um texto por painel (Quadro,
  Calendário, Início e demais), atualizado ao abrir cada tela, sem
  duplicar com o bloco de ajuda. Faixa de descrição do menu agora vive no
  fluxo, após a grade: visível sem rolar e sem cobrir item, rodapé ou
  versão; a grade rola por dentro.
- **Acesso Restrito**: nenhum erro antes de tentativa inválida de verdade;
  envio vazio não conta como tentativa e digitar limpa o erro.
- **Sessão técnica**: abrir Novo Atendimento e navegar pelos painéis não
  derruba mais o desbloqueio; a senha volta a ser pedida só ao bloquear
  ou sair. Trava do modo cliente preservada.
- **Criação assistida**: a extração também encontra o nome no começo do
  texto e após "para ...", além de rótulos usuais — sempre revisável
  antes de salvar, nada salva sozinho. Diálogo com altura limitada e
  rolagem interna: nada encosta ou corta nas bordas no celular e no
  computador; voz e foto seguem só com ação explícita. Leitura de texto
  da foto (OCR) continua não entregue.
- **Revisar respostas**: o diálogo abre sempre no topo, com título e
  início visíveis, no celular e no computador.

## [1.33.0]

### Menu, criação de OS e navegação técnica

- **Menu da assistência**: a descrição do item tocado fica numa faixa fixa
  visível na tela (sem rolar até o fim da grade); primeiro clique descreve,
  segundo abre, outro item troca a descrição.
- **Criar nova OS**: o registro novo nasce válido para o validador do
  histórico (criação pelo Início não falha mais ao salvar).
- **Criação assistida de OS**: texto, voz (onde o navegador oferece) e foto
  preenchem nome, telefone, aparelho e defeito para revisão; nada é salvo
  sem clique explícito após a revisão. Sem serviço pago.
- **Quadro**: todas as etapas reais do fluxo são colunas (pré-check-in e
  recebido nas colunas certas); "Outros estados / legados" só para status
  desconhecido. Arrastar ou mover usa o status canônico da etapa.
- **Navegação técnica**: no computador, trilho lateral também na home da
  assistência; no celular, grade de dois por linha. A seleção do menu
  acompanha a tela aberta pelo Acesso rápido. Estoque e Novo Atendimento
  ocupam a largura da grade.
- **Defeitos menores**: Calendário abre na data de hoje; "Abrir" não quebra
  em duas linhas; ajuda do Teczinho sem duplicar nos painéis; balão sem
  corte lateral; rodapé com versão e build do commit visíveis no menu.

## [1.32.0]

### Versão em fonte única

- `VERSAO_SISTEMA` em `config.mjs` é a única fonte da versão. Rodapé, checagem
  de publicação, QA publicado e testes leem esse arquivo; nenhum teste trava número
  próprio. Cada entrega/publicação sobe esse valor.
- **Rodapé e Sobre**: botão Termos removido do rodapé (o texto integral segue na
  etapa de aceite); a tela Sobre perde Começar, Pular e Fechar e não fecha sozinha:
  fecha por Esc, clique fora ou pelo acesso permanente "Sobre a F5 Tec".
- **Balão do Teczinho**: abre por padrão em cada etapa e aba, com a pergunta da
  etapa; um clique na fala ou no avatar esconde, outro clique reabre; arrastar
  mantém o estado e, ao soltar, o balão é reposicionado para não cobrir campos.
  Esconder com o balão aberto antes do alinhamento inicial volta ao título.
- **Botões**: cantos arredondados e acabamento de vidro 3D em todos os botões
  (respeita movimento reduzido); cores de cada variante preservadas.
- **Revisão de respostas**: cartão de vidro e botão verde "Enviar pelo WhatsApp".
- **CPF**: a fala do Teczinho diz que o CPF ajuda a validar a garantia e mantém
  "digite 0" para não informar; o aviso visível repetido saiu da tela e o texto
  segue para leitores de tela.
- **Cliques sob o balão**: a caixa transparente do Teczinho não captura mais o
  ponteiro (só avatar e a caixa da fala capturam), a fala clicável esconde de
  verdade e o posicionamento seguro também evita resumos clicáveis (summary),
  como o do acesso técnico. Nas abas técnicas sem etapa, o balão aberto entra
  no fluxo da página em vez de ficar fixo sobre os controles.
- **Termos**: o bloco do fluxo ganhou "Ler os termos completos", que abre o
  diálogo integral com botão próprio de fechamento; o rodapé segue sem botão
  de Termos e o texto é o mesmo texto canônico do bloco do fluxo.
- **Calendário do fluxo**: o `aria-invalid` marcado pelo fluxo guiado não é mais
  apagado pela rotina de pendências enquanto o campo seguir vazio.

## [1.31.0]

### Ajustes do redesenho após uso no celular

- **Check-in contínuo**: marca F5 Tec, logo transparente, slogan e gestão de OS
  acompanham cada etapa do cliente; Novo Atendimento fica entre Voltar e
  Continuar, confirma antes de limpar e conserva o rascunho quando cancelado.
- **Teczinho no contexto**: estreia à direita, alinhado ao título; Ajuda? e a
  ajuda contextual ficam junto ao mascote, dentro da tela, com posição de sessão
  validada ao redimensionar e girar.
- **Rodapé linear**: política, copyright, área técnica recolhida e versão em
  sequência vertical; contatos e redes permanecem disponíveis em detalhe fechado.
- **Novo atendimento contextual**: o comando legado da área técnica permanece
  recolhido; na jornada, a ação usa a confirmação e a limpeza centralizadas, sem
  duplicar o menu técnico nem permitir perda silenciosa de dados.
- **Marca fiel**: logo anexado pelo Angelo é usado byte a byte em todos os
  pontos, somente com “F5 Tec” e “Atualização Tecnológica”, sem rosto ou fundo.
- **Teczinho recortado**: a imagem transparente anexada é usada sem alterações
  em todos os nomes de pose, sem quadrado branco, borda ou moldura. O balão é
  menor e muda com cada pergunta do cliente, trazendo uma dica prática; o
  personagem continua ausente da área técnica.
- **Jornada e menu**: mantidos a abertura imersiva, os pontos de acompanhamento
  em verde menta e os cartões técnicos tocáveis; a navegação do cliente não
  mostra barra nem rótulos de etapa técnica.
- **Primeira abertura**: URLs das folhas de estilo, do módulo de entrada, do
  fluxo guiado e das imagens foram invalidadas para evitar mistura de arquivos
  antigos em cache após o redesenho. Salvamento automático, fotos, financeiros,
  nuvem, PDF A4 e etiqueta térmica permanecem sem alteração funcional.

## [1.30.0]

### Identidade visual única e imersiva: paleta consolidada, abertura "Vidro Neon", acompanhamento em Linha do Tempo Viva, menu técnico "Painel Orbital" e o mascote Teczinho

- **Paleta única em `paleta.css`**: os nove valores canônicos (fundo `#080d11`,
  cartão `#10191f`, borda `#31464f`, texto `#e0ecef`, texto secundário
  `#9fb3ba`, ação/destaque `#7fe4ee`, progresso/sucesso `#89f6bd`, aviso
  `#efcf86`, erro `#ff979f`) viraram tokens `--f5-*`; `style.css` guarda só os
  aliases legados e os demais CSS passaram a referenciar os tokens, sem
  duplicidades de valores entre arquivos. Botões de ação usam ciano com texto
  escuro (contraste alto); componentes, alertas, PDF e etiqueta continuam
  funcionando.
- **Frente 1 — abertura "Vidro Neon"**: primeira tela com logo F5 Tec, o
  slogan "Tecnologia em foco. Cuidado em cada etapa.", um único botão grande de
  ação principal ("novo atendimento") e três atalhos discretos
  (Triagem/Diagnóstico/Entrega) para os blocos existentes do formulário.
  Brilho ciano suave, cartões translúcidos de borda fina e título grande com
  pouco texto por tela. A apresentação de carregamento (boot) e as regras do
  formulário não mudaram.
- **Frente 2 — acompanhamento "Linha do Tempo Viva"** no portal do link
  privado: cinco pontos luminosos numa linha acendem em menta conforme a OS
  avança, com estados em linguagem do cliente (ex.: "Seu aparelho está no
  diagnóstico"), um botão de ação do momento (ver laudo e orçamento / escolher
  pagamento / confirmar coleta / avaliar atendimento) e atalhos discretos para
  Fotos, Pagamento e Garantia (90 dias). Transições suaves respeitam
  `prefers-reduced-motion`. O backend, o RPC e as regras de resposta/avaliação
  seguem intactos; o estado técnico sai da vista do cliente.
- **Frente 3 — menu técnico "Painel Orbital"**: os 19 destinos viraram cartões
  grandes de toque (dois por linha no celular, três no desktop), com título
  curto e uma linha dizendo o que há dentro, sem numeração. Os painéis, IDs,
  funções e a senha da área técnica não mudaram.
- **Teczinho, o mascote**: presente só na área do cliente (abertura e
  acompanhamento), num canto da tela, sem cobrir botões, campos ou preços; fala
  curta e divertida por momento (chegada, diagnóstico, orçamento, reparo,
  entrega), pose muda com a emoção (acenando, pensando, comemorando), toque no
  avatar esconde/mostra a fala e a fala acompanha cada ponto da linha do tempo.
  A área técnica segue sem mascote.
- **Documentação**: `docs/IDENTIDADE-VISUAL.md` registra a paleta, a tipografia
  e onde o Teczinho aparece; as specs de visual (menu, abertura e a nova
  `identidade-visual.spec.cjs`) cobrem as três frentes em 390px e 1280px.

## [1.29.2]

### Correções acumuladas da ativação real: área da equipe para uso real, sessão coerente, cópia em segundo plano que volta sozinha e roteiro pós-ativação

- **Aba Equipe para uso real, sem parâmetro**: com o desbloqueio local da Área
  técnica, a aba Equipe e a seção Nuvem aparecem no endereço normal (o opt-in
  `?equipe=homologacao` foi removido; o parâmetro antigo não muda nada). Sem
  desbloqueio, o cliente não vê a aba. Testes reescritos cobrem os dois casos.
- **Sessão persistente com textos coerentes**: recarregar mantém o login neste
  aparelho e **Sair** limpa a sessão deste aparelho; os textos da tela e do
  roteiro que diziam "tokens só na memória/recarregar exige nova entrada" foram
  corrigidos. A sessão e a configuração da cópia são guardadas pela chave da
  base original, válidas ao trocar entre base local e cache isolado.
- **Cópia em segundo plano (modo sombra) que volta sozinha**: ativa para uma
  empresa, ela é retomada sem clique após recarregar e após novo login da mesma
  conta; o painel mostra o estado ativo (o aviso discreto do rodapé continua só
  com pendência/falha real). **Sair** encerra a cópia aqui (a configuração fica
  guardada); nunca reativa para outra empresa nem depois de sair.
- **Roteiro/operação no estado pós-ativação**: a ativação real ficou registrada
  como concluída (usuário técnico, chave de produção, login, empresa "F5 Tec"
  criada uma única vez, administrador confirmado, aparelho vinculado, cópia
  ativa, pendências zero) com "não criar a empresa de novo"; restam somente
  backup completo antes de qualquer importação, importar catálogo+ordens no
  aparelho com dados reais mantendo o backup e testar no segundo dispositivo.
  Alegações obsoletas removidas (projeto UNHEALTHY, opt-in de homologação,
  "não importar dados reais").

## [1.29.1]

### Correções pós-entrega: roteiro no estado real, chave de produção sem
ambiguidade, regra de merge com CI verde e limpeza residual

- **Roteiro da nuvem no estado real** (`docs/supabase-roteiro-angelo.md`):
  registrado como já conferido — projeto retomado e `ACTIVE_HEALTHY`, plano
  FREE, cadastro público desligado (`disable_signup: true`) e migration de
  ativação aplicada e conferida no banco real (23 tabelas `f5_*`, 3 helpers, 17
  policies, bucket privado, fila vazia, leitura sem login recusada 42501). A
  sequência restante fica num único bloco de 9 passos na ordem exata, com os
  rótulos reais do sistema (Área técnica → aba Equipe → Nuvem), e cada passo foi
  conferido contra a interface — sistema e roteiro batem; o roteiro foi o que
  mudou.
- **Chave publicável sem ambiguidade**: no projeto existem duas chaves
  publicáveis — a **padrão (`default`) é a de produção**; a
  `f5tec_homologacao_1240` é de homologação e nunca deve ser usada em produção
  (a documentação citava a de homologação e foi corrigida para a de produção,
  identificadas por nome/prefixo, sem chave secreta em lugar algum). Chave
  secreta continua fora do sistema, do repositório e de documentos.
- **Regra de entrega registrada** em `docs/PUBLICACAO.md`: PR só é mergeado
  depois de **todos os checks verdes** (mesmo com publicação autorizada); check
  que falhar é corrigido na mesma entrega antes do merge. Vale para as próximas
  rodadas sem repetir a ordem.
- **Vercel fora do caminho**: nenhum arquivo, configuração ou referência da
  Vercel existe no repositório (conferido); os status de deployment que falham
  vêm da integração da Vercel na conta do GitHub, fora do repositório — a
  desconexão é passo a passo no relatório da entrega.
- **Limpeza residual segura**: removida a pasta `dark-tech/` restante (só
  documentação; o servidor já retornava 404 e o build gera as páginas
  `/dark-tech/` a partir da raiz, sem ler a pasta) e os scripts órfãos
  `benchmark-historico.cjs` e `preview-dark-tech.cjs` (com o script npm
  `preview:dark-tech`); mantidos `laboratorio.cjs` (build/testes),
  `globais-testes.cjs` (eslint), `serve.cjs` (operação),
  `aceite-nuvem-transacional.sql` (roteiro) e `verificar-nuvem-remota.cjs`
  (testes). Comportamento do sistema, fotos e dados intocados; referências de
  workflow atualizadas junto.
- **README e CHANGELOG enxutos**: o README fica operacional; o detalhe
  narrativo antigo das versões 1.4.x–1.6.0, das auditorias de 03/12/2026 e das
  limpezas antigas é consolidado em resumo neste arquivo (fim) e recuperável no
  histórico Git.

## [1.29.0]

### Financeiro automático com vendido/recebido, revenda, gráfico e limpeza do repositório

- **Financeiro zero-manual**: o fechamento do orçamento final grava data/hora da
  venda na OS e espelha os itens autorizados e a forma (Pix/dinheiro/cartão 1–18x)
  no Financeiro sem lançamento manual. Peça, serviço terceirizado e frete entram
  como custo repassado; mão de obra entra como lucro (`naturezaRegistro` nos
  serviços). Cartão conta como vendido na aprovação e como recebido no repasse
  líquido da taxa conhecida; Pix/dinheiro são recebidos no fechamento (registro
  contrário salvo).
- **Visões e gráfico**: período por dia/semana/mês/âncora (`finUnidade` +
  `finAncora`) com visão vendido/recebido e quebra custo/lucro/total; gráfico de
  barras empilhadas em SVG (dia/semana/mês/ano), clicável, com resumo do período
  selecionado. Falta a pagar, ticket médio e ranking de OS preservados. Formulário
  manual reduzido a despesa avulsa efetiva (o sistema já conhece a receita de OS
  e revenda).
- **Revenda separada da OS** (na aba Financeiro): aparelho comprado (nome, valor,
  data), custos de manutenção/peça/terceirizado/frete, preço de mercado e
  pretendido; venda com data e forma. Lucro = venda − (compra + custos); não
  vendida entra como estoque com custo acumulado; vendida entra no mesmo gráfico
  como revenda.
- **Backup completo** inclui as revendas (`_revendas_v1`), compatível com
  backups antigos.
- **Limpeza do repositório**: um único publicador (`scripts/publicacao.cjs`,
  token `PUBLICAR-PRODUCAO`), sem a cadeia de snapshots `recuperacao/` (rollback
  byte a byte aposentado — volta atrás pelo GitHub). Publicadores, baselines e
  evidências antigas de publicação removidos; documentos vivos de `docs/`
  preservados.
- **Nuvem Supabase**: arquivo único de ativação idempotente da fila de envio
  (outbox) para a base real, roteiro com a ordem exata e conferência por
  evidência — nunca se afirma nuvem ativada sem evidência.

## [1.28.0]

### Chave Pix no pré-orçamento, máscara de hora e modo sombra Supabase FREE

- **Chave Pix no pré-orçamento**: a mensagem de sugestão de pagamento passa a
  mostrar `- PIX: *…*` com a mesma chave do orçamento final (`config.mjs`,
  fonte única), exatamente uma vez, mesmo quando a forma sugerida já é Pix.
- **Campo de hora dos calendários**: nunca mais registra horários inválidos
  (90:00, 24:60); dígitos únicos 7/8/9 viram 07:00/08:00/09:00; só a hora
  completa com :00. Domingos e feriados continuam permitidos com agendamento
  (09:00–17:00); fora da janela o sistema avisa **sem apagar** o valor.
- **Modo sombra Supabase FREE**: a base local continua sendo a verdade (o
  autosave não muda e nada trava com a nuvem fora do ar); uma cópia em segundo
  plano sobe com fila persistente, repetição automática e indicador discreto
  que só aparece com pendência ou falha real. Migrations versionadas completam
  clientes, OS (retrato), eventos, financeiro, configurações, links públicos e
  metadados de fotos com RLS em todas as tabelas (zero leitura sem login;
  link público só por token validado). Login do técnico por Supabase Auth com
  sessão persistente e saída no rodapé; cadastro público removido da interface
  (desligar no projeto — ver roteiro do Angelo). Busca na nuvem com cache
  local, financeiro vinculado à OS, link público por OS gerado/revogado com
  validação server-side (comentários internos nunca vazam), fotos comprimidas
  para bucket privado com URL assinada curta, painel de uso do plano FREE
  (banco/storage/pendências/alertas) e backup manual com restauração testada.
- **QA interativo móvel 390 px** com dados fictícios cobrindo máscara de hora
  (domingo/feriado), ordem do formulário, comodato, autosave, Pix no
  pré-orçamento, auto-avanço de entrega e PDF A4 sem corte de setor.
- **Apresentação (sem código) de cobrança Pix/boleto com baixa automática e
  NFS-e por OS** em `docs/apresentacao-cobranca-pix-boleto-nfse.md` —
  implementação somente após aprovação explícita.

## [1.27.5]

### Menu da assistência em página própria — correção autorizada

- O menu em grade passa a ser a página própria da área técnica: desbloquear com a senha cai direto nele; acesso fixo "Menu" no topo de cada aba volta à grade. "Bloquear área técnica" preservado; 18 itens, conteúdo e regras intactos.

## [1.27.4]

### Home da assistência em grade — homologada e publicação autorizada

- Os 18 itens do menu protegido em cartões com ícones locais (duas colunas no celular, três no desktop); botão fixo para voltar à grade. Ícones Noto Emoji em subconjunto WOFF2 de 9,4 KB, licença SIL OFL preservada.

## [1.27.3]

### Abertura visual — homologada e publicação autorizada

- Logo com transparência real (rosto opaco preservado); título “Sobre a F5 Tec” sem quadro de foco. Textos, ordem e temporização preservados.

## [1.27.2]

### Acesso direto às abas técnicas — publicação autorizada

- Entrar/reabrir o menu técnico seleciona a aba 2; aba 4 navegável para visualizar sem aprovação. Senha local, aprovação e validações preservadas.

## [1.27.1]

### Menu técnico no local correto — publicação autorizada

- As abas enumeradas ficam somente no menu oculto da área técnica no rodapé, liberadas pela senha, sem navegação no topo. As nove correções 1.27.0 são preservadas.

## [1.27.0]

### Correções pontuais de 15/12 — publicação autorizada

- Cliente sem barra técnica; horário com máscara e agendamento em domingos/feriados (09:00–17:00); defeito antes da senha; identificação do comodato antes do recebimento físico; salvamento automático local; Pix como sugestão substituível; saída compartilhada com avanço; recolhimento do comodato antes das conferências; paginação A4 por setores/blocos preservando o caminho térmico.

## [1.26.0]

### Candidato local aceito — itens 1–27

- Revisão local de cadastro/triagem, checklist PC, termos, acesso técnico, datas, valores, encerramento, garantia e gravação sem compartilhar; compatibilidade histórica preservada.
- Gestão local com quadro, calendário, clientes/aparelhos, comentários internos, alertas manuais, contratos idempotentes, estoque e avaliação; backup completo restaurável; financeiro distinguindo aprovação, quitação e repasse. Aceite e autorização de publicação declarados por Angelo; não presumem testes físicos.

### Unificação anterior

- Um único sistema local no endereço principal; o caminho antigo Dark Tech passa a encaminhar para a principal, sem apagar armazenamento. Ferramenta explícita para conferir/exportar/integrar dados da base anterior, com backup e bloqueio de conflitos. Homologações históricas preservadas para auditoria, não como alternativas de uso.

## [1.25.0]

- Entrega local consolidada para o endereço principal, sem cadastro/login ou serviço remoto como pré-requisito; espaçamento dos rótulos longos do PDF A4 corrigido e publicação protegida contra CSS/script alterado com URL de cache antiga.
- Publicador de produção com manifesto SHA-256 dos arquivos públicos anteriores e restauração testada; aceite nativo sem serviços externos (leitura de base legada, quitação Pix/dinheiro, PDF A4/58 mm com QR real, CSV, backup completo restaurado em contexto separado).
- Impressora, entrega de mensagens e extrato bancário continuam verificações físicas não executadas pelo agente.

## [1.24.3]

- Painéis “Área da equipe — conta e cache de nuvem” e “Agenda e importação de clientes” movidos para dentro da Área técnica recolhível no rodapé; triagem abre sem resumos/campos internos no topo. IDs, eventos e funcionalidades preservados; acessibilidade e sem rolagem horizontal em 320/390/1280 px.

## [1.24.2]

- Operação local priorizada: nenhum login real necessário para a jornada de teste. PDF do orçamento salvo (A4/58 mm, como proposta sem aprovação/pagamento) nos estados de orçamento; acesso ao PDF preservado de Concluído para Entregue. Jornada única Chromium cobrindo prazo/parada, catálogo, aprovação sem quitação, cartão 18x/repasse líquido, despesa, garantia, assinatura/PDF, CSV e restauração.

## [1.24.1]

- Sequência Entrar recusado → Solicitar cadastro corrigida (senha não é limpa antes da resposta); senha ausente e cadastro <6 caracteres bloqueados antes do HTTP. Mensagens de Auth distinguem credenciais, confirmação, cadastro, SMTP e falha interna, sem ecoar respostas sensíveis. Retificada a atribuição anterior ao SMTP (log mostrou `validation_failed` por senha ausente).

## [1.24.0]

- Integração de nuvem em validação interna: cliente REST com tokens só em memória, seleção de conta/empresa/papel e cache isolado; cópia inicial explícita com backup e retorno à base local. Esquema PostgreSQL multiempresa (18 tabelas, RLS, RPCs autorizadas, CAS de revisão, recibos idempotentes, livro financeiro separado) aplicado e aceito com fixtures revertidas.
- Sincronização explícita de OS/fotos/documentos/checklists/pagamentos e bases de catálogo/agenda/manuais, com fila durável e conflito sem mesclagem. Portal por token com validade/revogação, conversa pública e resposta de orçamento por revisão. Agenda de clientes com importação CSV/XLSX (sem fórmulas/macros). Backup completo formato 2. Arquivamento administrativo remoto com backup e revogação de links. Login de conta real segue aberto.

## [1.23.0]

- Evidência opcional de assinatura desenhada em OS encerrada (nome/data + SHA-256 do documento; não é assinatura digital autenticada). Snapshots de checklists/fotos na primeira confirmação local; termos versionados na OS e PDFs.
- Backup completo JSON (OS/fotos/assinatura/evidências/termos, catálogo, manuais, contador) com SHA-256 e restauração por journal; filtro “sem receber do cliente” integrado à dívida; exclusão individual protege OS com histórico financeiro; correção de escrituração preserva original/motivo/data e concilia crédito líquido de cartão legado.

## [1.22.0]

- Descontos monetários por linha e totais líquidos em orçamento/mensagens/PDF/painel; Financeiro local separado de aprovação; quitação integral por Pix/dinheiro/cartão até 18x, com repasse previsto e efetivo distintos.

## [1.21.0]

- Consolidação do atendimento: encerramento, garantia e mensagens com os dados preservados; ajustes de usabilidade do histórico.

## [1.20.0]

- Painel do histórico com contagem/valor por etapa, busca + status como base inteira, filtros (em andamento, parada ativa, prazo atrasado, sem prazo, encerradas) sobrepostos e quadro de etapas expansível. Valor registrado não é recebimento nem caixa.

## [1.19.0]

- Operação local de etapa, parada e prazo: etapa normalizada pelo status do fluxo (sem trocar chaves legadas), prazo opcional, parada com motivo, atraso/dias parados pelo calendário local; controle dos registros e eventos de transição.

## [1.18.4]

- Correções finais do ciclo 1.18: integridade dos PDFs e preservação de dados no encerramento.

## [1.18.3] / [1.18.2] / [1.18.1]

- Correções pontuais de PDF/mensagens e ajustes de fluxo do ciclo 1.18.

## [1.18.0]

- Comprovante PDF solicitado pelo cliente (A4/58 mm), preparado após o resumo do fechamento e compartilhado por ação explícita; preparo local a partir do snapshot da OS.

## [1.17.0]

- PC/Notebook como família própria: 19 testes funcionais, fotos de entrada rotuladas, perfil desktop sem reserva/comodato; troca de família refaz checklists e itens automáticos com aprovação revogada e aviso.

## [1.16.0]

- Orçamento: resposta ao fim da aba 3, pendente/aprovação separados; recolhimento do comodato permite reutilizar foto da entrega por posição (frente/verso/IMEI) em estado OK, com referência persistida; defeito/ocorrência exige foto nova.

## Manutenção de infraestrutura após 1.15.0

- Actions atualizadas para runtimes Node 24 e fixadas por SHA oficial; checkout sem persistência de credenciais. Nova tentativa de trocar Pages legado para workflow negada por 403 (ajuste externo concluído depois; ver `docs/PUBLICACAO.md`).

## [1.15.0]

- Etapa 4: ESLint 10 e Prettier em toda a aplicação própria, scripts e testes, integrados ao `npm run check`/CI sem avisos; estilos inline extraídos para `componentes.css`/`privacidade.css`; regressões de estilos/lint/ramo de prioridades.

## [1.14.0]

- Conclusão da etapa 3: todo o restante do núcleo distribuído em `modules/aplicacao/` com imports ES; removidos `script.js` e a ponte de compatibilidade; chaves, IDs, WhatsApp, fluxos e marca preservados; instrumentação só nos testes. Validação local: 412 Node/jsdom + 81 Chromium.

## [1.13.0] – [1.7.0] (etapa 3A–3G, refatoração incremental ES)

- Extração progressiva do monólito para módulos ES, sempre com dependências explícitas e sem efeitos no import: posse do rascunho (3G), campos do rascunho (3F), repositório de rascunhos/fotos (3E), contador de OS (3D), repositório do histórico (3C), sessão e guia (3B), entrada ES nativa e primeiros módulos (3A). Em cada fatia: contratos, chaves legadas, locks, fallbacks e ordem de gravação preservados; sem migração ou limpeza automática de dados.

## [1.6.0]

- Manutenção etapa 2: laboratório gerado a partir do HTML/política principais (assets compartilhados por caminhos relativos); build e servidor usam o mesmo renderizador; histórico/rascunhos/contadores legados permanecem separados por ambiente.

## [1.5.1]

- Restauração do pipeline de fotos por pedido do responsável: OnlyFiles primeiro (`expire=0`, best-effort), Tmpfiles, Litterbox (72h) e Catbox; CSP/política/testes alinhados. Incluído na publicação 1.6.0, sem deploy separado.

## [1.5.0]

- Segurança e privacidade: uploads só para serviços temporários na época, CSP restrita, política revisada; Node 22.22.3 fixado; versões do pacote/lockfile/aplicação/laboratório alinhadas com verificação automática; SemVer a partir daqui.

## [1.4.12]

- Grafia da assistência padronizada como F5Tec na interface, mensagens e PDFs. Última publicação anterior ao alinhamento de versões (o pacote ainda declarava 1.4.0).

## [1.4.2 – 1.4.11] (resumo consolidado do README antigo)

- **1.4.2**: menu espelha etapa ativa/bloqueio; disponibilidade identifica o reserva; recusa do pré-orçamento preserva itens/diagnóstico e revoga aprovação; fotos como URLs HTTPS em linhas separadas no fim da mensagem.
- **1.4.3**: telas de revisão removidas (botão direto na última pergunta); seleção de etapas na Área técnica do rodapé; links de fotos no fim das mensagens; textos enxutos sem remover obrigações/termos.
- **1.4.4**: blocos de trabalho agrupados (coleta, bancada, orçamento, comodato, saída); Smartphone pré-selecionado; primeiro envio da aba 3 é estimativa pendente; link técnico retoma a OS local após acesso protegido; resumo final bloqueia duplicação.
- **1.4.5**: confirmações por radios Sim/Não (recebimento, recolhimento, teste final, aceite da entrega) com campos legados ocultos/sincronizados; sem resposta não é aceite; regressão guiada completa.
- **1.4.6**: boot de 5 s + apresentação de 6 s (logo só na apresentação); checkpoints reais e recuperação de falha preservados; movimento reduzido mantém tempos sem animação.
- **1.4.7**: apresentação ampliada para 10 s (sequência total de 15 s).
- **1.4.8**: texto institucional da F5TEC integral na apresentação (dois parágrafos + slogan em verde menta).
- **1.4.9**: toda troca de página/aba volta ao topo; páginas agrupadas por bloco de trabalho.
- **1.4.10**: canal YouTube no rodapé, com ícone SVG local e `noopener noreferrer`.
- **1.4.11**: ordem inicial da aba 4 confirmada: Fotos de saída → Serviços realizados → Checklist do check-out.

## Auditorias e limpezas históricas (resumo consolidado do README antigo)

- **Auditoria de código de 03/12/2026 (R01–R09)**: correções aplicadas sem dependências novas — pagamento do editor de PDF virou somente consulta (R01), guarda de valores na aba 3, sanitização de credenciais antigas, limites de imagem (20 MiB/32 MP/16.384 px, cabeçalho verificado), compressão LZ interrompida em 64.000 caracteres e limites de importação (50 MiB/2.000 OS). Permanecem como limites operacionais: bloqueio de abas é visual (R07), fotos em hospedagem pública por decisão do responsável (R08) e WhatsApp sem confirmação de envio (R09). Resultado da validação então: 329 Node + 28 Chromium, audit 0 vulnerabilidades.
- **Auditoria de necessidade e limpeza de 03/12/2026**: removidos logo de abertura não usado, workflow `photo-probe` e sete documentos de etapas anteriores; árvore versionada de 79 para 68 arquivos; 17 arquivos públicos comparados por SHA-256 idênticos antes/depois.
- **Validações históricas citadas**: painel do histórico validado no código 1.20.0 (532 Node + 123 Chromium); snapshot 1.19.0 (516 Node + 119 Chromium); promoção da Dark Tech para a principal com dez regressões de apresentação/fluxo guiado e cenário de dados legados em localStorage/IndexedDB.
