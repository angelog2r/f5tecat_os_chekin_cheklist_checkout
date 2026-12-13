> **Sistema único local 1.26.0:** somente [endereço principal](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/). O antigo Dark Tech encaminha para ele. [Operação e recuperação segura de dados anteriores](docs/OPERACAO-LOCAL.md). Sem login/nuvem nesta etapa.

# F5Tec — Sistema de Gestão de OS

Aplicação **100% client-side** para check-in, diagnóstico, orçamento, checkout e histórico de ordens de serviço. A branch principal é `main`, publicada no GitHub Pages por GitHub Actions.

**Não há backend, autenticação real, sincronização entre dispositivos ou criptografia do armazenamento local.** O bloqueio das abas é apenas visual; não serve para separar dados confidenciais entre operadores. Use perfil de navegador protegido, acesso restrito ao dispositivo e backups controlados.

## Estado deste código — 1.23.0 em consolidação

**Entrega única solicitada, ainda não concluída. Sem nova publicação.** Além do catálogo, descontos, Financeiro local e CSV, o código inclui assinatura desenhada opcional vinculada ao conteúdo da OS, backup unificado dos dados salvos, evidências congeladas/termos versionados, proteção de histórico financeiro, correções auditáveis de escrituração, conciliação explícita de cartões legados e filtro “sem receber” integrado. Isso **não implementa nuvem/login/RLS/sincronização/perfis/portal** nem equivale à homologação integrada. [Estado e pendências reais](docs/CONSOLIDACAO-UNICA.md).

A regressão anterior de 1.22.0 (**552 Node/JSDOM e 131 Chromium**) está preservada no [registro histórico](docs/auditorias/1.22.0-consolidacao/RESULTADOS.md). A validação 1.23.0 registrou **574 Node/JSDOM, 139 Chromium completos e 18 retestes finais aprovados**, build/lint/formatação aprovados e zero vulnerabilidades reportadas; [cenários e limites](docs/auditorias/1.23.0-consolidacao/RESULTADOS.md), sem atribuir os números antigos às mudanças novas.

O backup completo inclui fotos incorporadas nas OS e evidências, assinatura, termos, catálogo, quitações/repasses, lançamentos manuais e contador, com teste de restauração em contexto isolado. **Não inclui rascunhos/anexos ainda não salvos nem os bytes remotos de fotos do catálogo por URL.** Hash é conferência de integridade, não prova de autoria. O navegador precisa de espaço para o journal e de Web Locks para restaurar; falhas não devem ser apresentadas como sucesso. A assinatura desenhada não é autenticação digital. As correções financeiras novas são de erro de registro, não de devolução real ou chargeback. Não usar essa consolidação como controle de produção antes do aceite integrado.

Catálogo local: serviços/peças, preço padrão, foto por URL HTTPS e ativo/inativo, sem estoque. Alteração do catálogo não reescreve OS. O backup antigo de OS e os arquivos separados continuam disponíveis, mas só o backup completo agrega as bases locais salvas. [Validação histórica do catálogo 1.21.0](docs/auditorias/1.21.0-catalogo/RESULTADOS.md).

**Homologação publicada:** [testar 1.20.0](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.20.0/). Deploy `48979785998` e qualidade `48979786695` aprovados; conferência pública confirmou a versão e a separação de chaves de teste. A raiz de produção continua 1.18.4. [Registro da publicação](docs/homologacao/PUBLICACAO-TESTE.md).

Blocos locais da Fase 1: etapa/parada/prazo no histórico, estado e acessórios declarados na entrada; identificação do IMEI/série pela foto já existente no diagnóstico, **sem campo para digitar**. Esta numeração identifica o código, não comprova publicação. O último deploy confirmado antes deste bloco foi 1.18.4. O [registro inicial](docs/auditorias/1.19.0-aparelho/RESULTADOS.md) antecede a correção do IMEI; o [registro do ajuste](docs/auditorias/1.19.0-aparelho/ajuste-foto/RESULTADOS.md) separa os retestes posteriores.

**Etapas 3 e 4 concluídas:** módulos ES nativos, ESLint/Prettier no CI e estilos inline extraídos por componente, inclusive conteúdo dinâmico. Sem `script.js` nem ponte de funções/estado globais. Veja o [mapa técnico](docs/ARQUITETURA-MODULOS.md), o [guia de qualidade e estilos](docs/QUALIDADE-ESTILOS.md) e o [plano de manutenção](docs/PLANO-MANUTENCAO.md).

O site continua estático e sem framework. Acorn/esbuild são usados **somente pela instrumentação de testes**, fora da allowlist: não há bundle de produção, backend ou runtime Node publicado. Os testes Chromium também exercitam o grafo de produção sem instrumentação.

A configuração externa do Pages foi regularizada pelo responsável e confirmada pela API como `build_type: workflow`. A publicação usa o artefato validado de `dist/`; o antigo 403 permanece apenas no histórico. Evidências e procedimento de verificação: [Publicação](docs/PUBLICACAO.md).

## Correções cadastrais e encerramento sem reparo

Em OS encerrada (Concluído, Cancelado, Entregue ou Sem Reparo), **Editar** abre uma correção de nome, CPF e telefones com **Salvar alterações**. A gravação preserva status, histórico técnico, fotos, pagamento e data do encerramento/garantia; não envia mensagens nem gera PDF. O botão PDF mantém seu editor próprio. Em OS em andamento, Editar mantém a abertura do fluxo técnico.

No cancelamento para devolver sem reparo, a resposta explícita **Não** à pergunta de funcionamento permite concluir com informação verdadeira. Não dispensa as demais conferências. Em reparo aprovado, a confirmação continua exigindo Sim. Dados antigos com confirmação positiva persistida continuam compatíveis.

## Ordem da identificação do aparelho

Na aba 1, após os contatos, o tipo do aparelho vem antes de marca, modelo e cor. Depois da cor, há dois campos **opcionais**: estado informado na entrada (até 2.000 caracteres) e acessórios informados na entrada (1.000). A mesma ordem vale no guia e no formulário completo, nos dois ambientes. Smartphone continua como padrão, e voltar nas perguntas preserva as respostas.

**IMEI/série é registrado pela foto no diagnóstico, sem pergunta ou digitação adicional.** Não foi criada leitura automática (OCR), e uma foto não torna o número pesquisável por texto. Os dados textuais de identificação eventualmente já salvos em OS, rascunhos ou links continuam legíveis e preservados apenas por compatibilidade, sem controle editável na interface.

Estado e acessórios acompanham o snapshot da OS, o rascunho, o link técnico C2, as mensagens, os detalhes do histórico e os PDFs A4/58 mm. OS e links antigos continuam legíveis sem exigir esses campos; não há deduplicação automática por IMEI/série. A informação remota é **declarada pelo cliente**: não confirma recebimento físico ou conferência técnica. A senha continua apenas em memória e na mensagem destinada à assistência, fora da persistência e do link.

Este bloco não cria cadastro central de aparelhos, imutabilidade completa das evidências, catálogo, painel ou sincronização. O backup JSON continua exportando os dados atuais da OS; a restauração de fotos/arquivos de terceiros precisa de conferência específica e não é comprovada pelo teste dos campos textuais.

## Testar sem alterar o site público

O [guia de homologação](docs/homologacao/COMO-TESTAR.md) explica as prévias temporárias estáveis **1.20.0 com painel (porta 5185)** e **1.19.0 anterior (porta 5184)**, mais o arquivo com três OS fictícias, sem telefone/senha/fotos reais. São cópias congeladas e separadas; testar numa não sincroniza dados com outra ou com produção. Não usar prévia como única cópia de dados. O [plano consolidado](docs/EVOLUCAO-EM-EXECUCAO.md) registra a autorização para avançar sem aprovação bloco a bloco e as pendências reais.

## Painel do histórico — 1.20.0

Validação local: **532 Node/JSDOM + 123 Chromium aprovados**, build, lint, formato e auditoria aprovados. [Evidências e limitações](docs/auditorias/1.20.0-painel/RESULTADOS.md).

Mostra contagem e valor registrado por etapa. Busca e status formam a base inteira (inclusive páginas ainda não montadas); etapa e situação refinam a lista. Filtros: em andamento, parada ativa, prazo atrasado, em andamento sem prazo e encerradas. Os conjuntos se sobrepõem: uma OS pode estar parada e atrasada. O quadro de etapas fica em seção expansível; clicar numa etapa aplica o filtro e clicar novamente o remove. Limpar busca/filtros não altera registros.

**Valor registrado/orçado nas OS não é recebimento, faturamento realizado ou saldo de caixa.** Usa o total salvo, incluindo zero explícito; sem total, soma só itens selecionados. OS sem valor identificado não entram na soma e são contadas separadamente. Este bloco não cria o filtro financeiro “sem receber”, que depende do Financeiro. Controles são de visualização e não entram no rascunho do atendimento.

## Operação local: etapa, parada e prazo

No histórico, cada card mostra a **etapa normalizada** a partir do status do fluxo, sem trocar as chaves legadas nem criar um segundo seletor concorrente. A mudança continua pelo seletor de status existente. Pré-check-in não confirma recebimento; orçamento aprovado não comprova início do reparo ou pagamento.

Abra **Prazo, parada e eventos** para definir um prazo opcional de conclusão, registrar uma parada com motivo ou retomar. A parada é paralela à etapa, não suspende prazo e não modifica valores/checklists/fotos. Atraso e dias parados são calculados pelo calendário local ao renderizar o histórico. Prazo hoje não é atraso; conclusão/encerramento interrompe a contagem de atraso e fecha a parada ativa. A agenda de coleta/entrega permanece separada.

O registro acompanha a OS e o backup. Datas antigas não são reconstruídas; eventos começam nas transições observadas, sem migrar dados na leitura/importação. Os controles operacionais de OS encerradas ficam desabilitados. Motivos são internos e não foram adicionados automaticamente a links públicos, mensagens ao cliente ou PDFs. Não há sincronização ou notificações automáticas.

Validação local do snapshot **1.19.0 anterior ao painel**: **516 testes Node/JSDOM e 119 Chromium aprovados**, build e auditoria aprovados. Veja o [registro deste bloco e limites do aceite](docs/auditorias/1.19.0-operacao/RESULTADOS.md). O painel foi validado no código 1.20.0, com evidências separadas do snapshot anterior.

## Comprovante PDF solicitado pelo cliente

No fim da aba 4, **“O cliente solicitou comprovante em PDF?”** oferece Sim/Não, sem marcação padrão. Somente Sim revela a escolha A4/58 mm (também sem padrão). Sem resposta ou com Não, nenhum arquivo é preparado para compartilhamento; com Sim, é preciso escolher o formato antes do resumo. O histórico completo sempre informa a disponibilidade dos dois formatos, sem afirmar que o PDF já foi enviado.

O arquivo solicitado é preparado **localmente após o resumo e o fechamento serem salvos**, a partir do snapshot da própria OS, com checklists e fotos persistidos. Após os termos, na aba 5, use **Compartilhar PDF solicitado** e selecione WhatsApp/cliente no compartilhamento nativo. A chamada ocorre num clique explícito para respeitar as restrições do navegador. O site não pode selecionar silenciosamente o contato nem confirmar entrega; confira o destinatário e confirme o envio no WhatsApp.

Sem suporte ao compartilhamento de arquivos, **Baixar PDF solicitado** salva o arquivo e **Abrir WhatsApp do cliente para anexar PDF** prepara a conversa do telefone registrado na OS. **Abrir a conversa não anexa o PDF:** anexe-o manualmente antes de enviar. Cancelar o compartilhamento não baixa nem abre outro envio automaticamente. O PDF não é hospedado nem enviado para provedor público; só fica em memória até troca/reinício/preparo novo. Mudanças na OS exigem novo preparo, e falha do PDF não repete o histórico nem desfaz o encerramento. A aba 5 permite preparar novamente no formato solicitado; geração manual no editor continua sem compartilhar automaticamente.

## PC / Notebook

Selecione **PC / Notebook** na triagem. Entrada e saída passam imediatamente para 19 testes funcionais e as seis fotos de entrada recebem os rótulos Frente, Verso, Tela / Monitor, Teclado, Portas e laterais, Etiqueta / serial. Frente/Verso seguem obrigatórias; a saída mantém identificação obrigatória por etiqueta/serial. PC não solicita reserva nem exige comodato; coleta e entrega/retirada continuam disponíveis.

Ao mudar entre PC e outra família, refaça os checklists e os itens automáticos do orçamento: respostas, prioridades, preços/ajustes automáticos e escolhas incompatíveis são descartados, com aprovação revogada e aviso. Anexos e registros manuais permanecem e devem ser conferidos. Smartphone/Tablet/Outro compartilham o perfil móvel e não perdem respostas ao alternar entre si. OS/rascunhos persistem o perfil; o campo livre do editor de PDF não reinterpreta índices antigos. Históricos sem perfil seguem o tipo salvo (ou a lista móvel legada).

Escopo: testes funcionais de bancada conforme protocolo V4.6; componentes soldados devem ser registrados no laudo para avaliação/terceirização, sem reparo de placa nesta implementação. Garantia de 90 dias a partir do fechamento, financeiro externo, WhatsApp de fechamento e regras de fotos/reutilização de comodato permanecem.

## Evolução planejada e aceite

O [checklist de aceite da evolução F5 Tec](docs/CHECKLIST-ACEITE-EVOLUCAO.md) consolida o escopo futuro, as regras de quitação na entrega e a distinção entre aprovação do orçamento, pagamento do cliente e repasse da operadora. Seus itens só podem ser marcados após teste com evidências. Painel, catálogo, Financeiro completo e nuvem descritos nesse documento são requisitos de evolução, não funcionalidades declaradas como entregues nesta versão.

## Executar e validar

Use **Node 22.22.3**, fixado em `.nvmrc` e `engines` em `package.json`. Os dois workflows leem a mesma `.nvmrc`. Com nvm instalado, execute `nvm install && nvm use` antes dos comandos abaixo. Node é necessário apenas para desenvolvimento/CI, não para o site publicado.

```sh
npm ci
npm start                    # http://localhost:5173
npm run check                # versão + lint + formato + sintaxe + testes Node
npm run lint                 # zero avisos; lint:fix corrige o que for seguro
npm run format               # formatação do escopo próprio (revisar diff)
npx playwright install --with-deps chromium
npm run test:browser         # fluxos Chromium, duas abas, acessibilidade e PDFs reais
npm audit --audit-level=high
npm run build                # gera dist/ somente com os arquivos públicos
```

O servidor de desenvolvimento escuta em `0.0.0.0`; `PORT` permite trocar a porta. Em ambiente publicado, use HTTPS. O servidor incluído não é destinado à operação pública.

Para atualizar as cópias locais das bibliotecas, altere as dependências/lockfile e rode `npm run vendor`, revisando o diff. Não edite os arquivos de `vendor/` manualmente.

## O que cada pasta/arquivo faz

| Caminho | Necessidade |
| --- | --- |
| `index.html`, `style.css`, `logo-f5tec.png` | Interface, estilos e logo exclusivo da apresentação |
| `boot.js`, `boot.css` | Boot de 5s, apresentação de 10s e recuperação de erro |
| `app-entry.mjs`, `modules/aplicacao.mjs` | Entrada e composição ES, sem núcleo clássico/ponte global |
| `modules/aplicacao/` | Domínios e interface: estado, orçamento, fotos, rascunho/restauração, histórico, mensagens/envio, PDFs/editor, backup e eventos |
| `utils.mjs`, `config.mjs` | Validação/cálculos puros e factory explícita da configuração pública |
| `modules/rascunhos.mjs`, `modules/rascunho-fotos.mjs`, `modules/rascunho-formulario.mjs` | Armazenamento textual, fotos locais e contratos dos campos do rascunho |
| `componentes.css`, `privacidade.css` | Estilos extraídos dos componentes e da política, compartilhados com o laboratório |
| `politica-privacidade.html` | Informação sobre tratamento de dados e links públicos |
| `vendor/` | jsPDF, LZString, QRCode e licenças; a licença Bootstrap Icons cobre os ícones SVG incorporados à interface |
| `scripts/serve.cjs`, `build.cjs`, `public-files.cjs` | Servidor local e publicação por lista explícita de arquivos permitidos |
| `scripts/vendor.cjs` | Atualização reproduzível das bibliotecas e suas licenças |
| `scripts/benchmark-historico.cjs` | Benchmark local reproduzível solicitado para o histórico; fora da publicação |
| `tests/`, `playwright.config.cjs` | Regressões automatizadas; `tests/fixtures/` contém uma imagem sintética usada nos testes de fotos |
| `.github/workflows/test.yml` | Validação em push/pull request |
| `.github/workflows/deploy.yml` | Validação e publicação a partir da `main` |
| `package.json`, `package-lock.json` | Dependências e versões reproduzíveis para desenvolvimento/CI; não exigem Node no site publicado |
| `docs/INICIALIZACAO.md` | Contrato técnico do boot |
| `docs/DESEMPENHO-HISTORICO.md`, `docs/benchmarks/` | Decisões da otimização, método e resultados antes/depois, sem dados reais |
| `eslint.config.mjs`, `prettier.config.mjs`, `.prettierignore` | Escopo/regras de qualidade, fora da publicação; ver `docs/QUALIDADE-ESTILOS.md` |
| `.gitignore` | Evita versionar dependências instaladas, builds, caches, logs e arquivos de ambiente |

### Pastas geradas, não versionadas

- **`node_modules/`**: dependências de desenvolvimento/CI instaladas por `npm ci`; necessárias para executar testes/build localmente, mas não para o navegador do cliente. Podem ser recriadas e não entram no Git nem na publicação.
- **`dist/`**: cópia gerada por `npm run build`. É a única pasta a publicar, não uma segunda fonte de código. Pode ser apagada e recriada; o deploy gera a própria cópia.
- **`.cache/`, `coverage/`, logs**: resultados temporários de testes, inspeções ou ferramentas. Podem ser removidos depois de analisados, sem perder código do projeto.
- **`.git/`**: histórico e metadados do repositório. Não apagar para fazer limpeza de arquivos de desenvolvimento.

## Publicação

Publique **somente `dist/`** em hospedagem estática HTTPS. Não publique a raiz do repositório: testes, ferramentas e documentos técnicos não são conteúdo do site.

A lista única está em `scripts/public-files.cjs`, usada tanto pelo servidor de desenvolvimento como pelo build. No GitHub Pages, configure a origem como **GitHub Actions**. O workflow `deploy.yml` testa, gera e publica o artefato em cada push na `main`; a execução manual também é limitada à `main`.

jsPDF e QRCode carregam somente quando usados no PDF. LZString permanece na inicialização por ser necessária para abrir links compactados recebidos. As bibliotecas são locais, sem CDN em execução.

## Fluxo atual de atendimento

1. **Triagem e check-in:** dados do cliente/aparelho, triagem e aceite dos termos. Senha/padrão é obrigatório; informe **Sem senha** quando não houver bloqueio. Segue somente no check-in para o WhatsApp oficial da assistência, nunca no link técnico, histórico, rascunho, backup, PDF ou laudo ao cliente.
2. **Vistoria e diagnóstico:** confirme a agenda da coleta quando aplicável e marque o recebimento físico do aparelho para liberar fotos, checklist e comandos de bancada. No balcão a confirmação de recebimento também é necessária. Prioridades podem ser marcadas nos defeitos; observações complementares são opcionais.
3. **Orçamento e aprovação:** campos reunidos em uma página. **Reprovado** volta à edição dos itens sem abrir WhatsApp nem liberar execução; selecione Pendente para enviar a nova proposta, ou Cancelado para devolução sem reparo. O botão dedicado permite enviar/reenviar diagnóstico e pré-orçamento. A seleção de itens registra o que entra no orçamento, sem apagar o diagnóstico original; itens adiados ficam fora da cobrança. Aprovação dos valores é separada e só libera a execução após confirmação. Alterações relevantes de valores/pagamento/escolhas invalidam a aprovação. Cancelado libera a devolução sem reparo, com as taxas aplicáveis conforme registradas.
4. **Execução e checkout:** primeiro envie ou reenvie o checklist de saída, valores e pergunta sobre retirada/tele-entrega, **sem preencher a modalidade/data da entrega**. As fotos obrigatórias e testes continuam sendo validados; uma pendência direciona ao campo correto. Após a resposta do cliente, registre a modalidade e confirme o agendamento. Confira o recolhimento e as fotos do comodato somente se houve empréstimo. Finalize depois das conferências; pagamentos/parcelamento são administrados na maquininha, banco ou caixa, sem exigir confirmação de recebimento financeiro no sistema.
5. **Histórico e encerramento:** mensagem final com histórico, avaliação Google e links de todas as fotos por categoria. O bloco de fotos permanece **no fim da mensagem**, depois do relatório, conforme a organização solicitada. Cada URL fica isolada em linha própria, com separação entre fotos, para favorecer o reconhecimento pelo WhatsApp; o app não controla a renderização de links no aplicativo destinatário. O envio não fecha/substitui a aba da OS. O envio do histórico mantém a aba 4; abrir o envio dos termos avança à aba 5, que oferece preparar o PDF e escolher seu formato; não há download automático. No editor do PDF, escolha separadamente se inclui as fotos de entrada/comodato e saída/devolução; as fotos selecionadas são paginadas, sem apagar as demais do atendimento.

**Termos em mensagem separada:** não há resumo dos termos nos laudos/orçamentos nem texto completo junto ao histórico final. O botão **Enviar termos completos pelo WhatsApp**, abaixo do botão principal, envia o texto integral em mensagem própria e fica disponível somente na aba 4. Não muda o aceite, status ou valores, não pede novo aceite e não envia fotos. O rodapé de evidência de aceite não é acrescentado à mensagem de termos. Identificação, referência, versão e data de aceite já existentes continuam preservadas nos dados; o sistema não mantém um arquivo imutável de cada redação antiga dos termos. A mudança de aba acontece ao abrir o compartilhamento, pois não é possível confirmar o envio dentro do WhatsApp.

**Agendas e comodato:** proposta, autoria e aceite/recusa são registrados separadamente; mudar a proposta revoga a confirmação anterior. A assistência registra a resposta recebida — o app não lê respostas do WhatsApp. Dados/fotos do reserva ficam separados do laudo do aparelho do cliente. Não há controle por unidade única/sincronização de estoque entre dispositivos. Dados legados inativos continuam compatíveis, sem exigir seus campos antigos na interface.

O histórico usa um filtro de status único, busca com debounce e **Carregar mais** em blocos de 30. Cache e cards reutilizados não dispensam cópias profundas nem a validação dos dados. [Método, benchmarks e limitações da otimização](docs/DESEMPENHO-HISTORICO.md).

## Dados, fotos e limites de segurança

- Histórico/rascunho preservam as chaves definidas em `config.mjs`. Cada aba também mantém sua cópia durável em uma chave derivada `:aba:`, com referência em sessionStorage; a chave legada é um espelho de compatibilidade, não a única cópia. Fotos temporárias usam IndexedDB. Aguarde a confirmação local de salvamento antes de sair. Limpar dados do navegador pode apagar o atendimento.
- Selecionar/editar fotos não faz upload. O envio explícito do laudo/WhatsApp gera links públicos, sem confirmação adicional, por decisão operacional do responsável. OnlyFiles é tentado primeiro (`expire=0`, retenção sem expiração solicitada, apenas best-effort); Tmpfiles, Litterbox (72h solicitadas) e Catbox são as alternativas. Esse pipeline foi restaurado em 1.5.1 a pedido do responsável. Não há garantia de exclusão, disponibilidade ou permanência; links antigos não são revogados. **Qualquer pessoa com o link pode acessar**, inclusive imagens com IMEI. Obtenha autorização e consulte a política de privacidade.
- Fotos novas devem ser JPEG, PNG ou WebP, com até **20 MiB**, **32 megapixels** e **16.384 px por lado**. O cabeçalho (até cerca de 256 KiB) é verificado antes de criar o decodificador; cabeçalhos não suportados, arquivos truncados e WebP animado são recusados. A prévia usa o JPEG normalizado, não o original sem validação. O pipeline normaliza imagens, limita o processamento local, serializa uploads e só prepara a mensagem completa quando todas as fotos tiverem links. Links idênticos recentes podem ser reutilizados em memória. Falha/timeout/CORS permite tentar novamente; alguns arquivos podem já ter sido hospedados. Não há garantia de permanência, disponibilidade, exclusão remota ou entrega/leitura de mensagens.
- Senhas/padrões não são persistidos nem repetidos nas mensagens ao cliente; o sanitizador descarta credenciais antigas ao ler/exportar registros válidos. Isso não apaga backups antigos no disco ou mensagens já enviadas.
- Links técnicos compactados são autocontidos no fragmento, sem senha ou desbloqueio automático. A expansão LZ é interrompida ao ultrapassar **64.000 caracteres**, antes de montar uma saída excessiva. Compressão não é criptografia; quem recebe o link consegue ler seus dados. Links legados continuam compatíveis.
- Backups JSON não são criptografados. Limites de importação: **50 MiB e 2.000 OS**; validação completa antes de substituir o histórico, com confirmação e cópia de recuperação do original quando existente. Não há mesclagem automática.
- Histórico inválido não é sobrescrito silenciosamente. Erros de quota/permissão impedem alegar gravação bem-sucedida. Conflito entre abas bloqueia sobrescrita: reabra a OS pelo histórico. Web Locks e revisão otimista ajudam no mesmo navegador/origem, não são banco transacional nem colaboração multiusuário.
- **Limpar dados locais** remove histórico, todas as cópias de rascunho e atendimento nesse navegador; invalida gravações atrasadas de outras abas. O contador numérico anual de OS permanece para não reutilizar números; ele não contém cadastros nem fotos. Backups, mensagens e imagens hospedadas exigem gestão/exclusão separada.

A proteção visual não é autenticação. Uso em dispositivos compartilhados, base legal, termos, identificação fiscal e política de retenção precisam de avaliação organizacional/jurídica. Testes automatizados não certificam ISO/WCAG nem substituem leitores de tela, aparelhos físicos, Firefox/Safari e avaliação integral de acessibilidade.

Os testes de fluxo interceptam WhatsApp/upload: aprovação deles não comprova envio de mensagens nem disponibilidade real dos provedores. A suíte Chromium também gera PDFs reais e verifica persistência, duas abas, layout e acessibilidade automatizada.

## Correções priorizadas da auditoria de código

Aplicadas sem novas dependências, framework ou backend, preservando IDs/names, chaves legadas, formatos de links/backups e o fluxo de aprovação dos valores (não de recebimento financeiro).

| Achado / localização atual | Causa | Correção | Regressão |
| --- | --- | --- | --- |
| **R01 · Alta** · `index.html:149`, `script.js:3349` | Editor de PDF alterava a forma sem recalcular/aprovar os valores | Pagamento é **somente consulta** no editor, com guarda também na função de salvar. Mudanças efetivas continuam na aba 3. Edição cadastral permanece disponível | `tests/correcoes-auditoria.test.cjs` e `tests/browser/correcoes-auditoria.spec.cjs`: alteração direta recusada, pagamento/aprovação preservados |
| **R02 · Média** · `script.js:3333–3390` | Editor não guardava revisão do registro alvo | Snapshot de revisão ao abrir e comparação dentro de Web Lock antes de salvar, inclusive sem OS em sessão ou editando outra OS; cadastro aberto é sincronizado sem limpar anexos | Mesmos arquivos: atualização/exclusão concorrente, espera na trava e alvo diferente da sessão |
| **R03 · Média** · `script.js:1839–1879`, `3170–3328`; `rascunho-fotos.js:20–38` | Todas as abas sobrescreviam um único rascunho | Cópia por aba/documento, posse exclusiva quando há Web Locks, leitura legada, recuperação explícita e cópia independente de fotos. Limpeza global usa geração e guarda dentro da transação IndexedDB para barrar gravações tardias | Chromium: duas abas, pagehide/reload, aba duplicada duas vezes, ausência de Web Locks, recuperação e limpeza; teste IndexedDB de invalidação durante abertura |
| **R04 · Média** · `script.js:527–553`, `2097–2128`, `2151–2174`, `2281–2311`; `utils.js:219` | Sequência dependia apenas das OS não excluídas | Maior número anual persistido separadamente antes da gravação; considera dados anteriores/importados e sobrevive a exclusões/limpeza local. OS novas também recebem `idInterno` imutável. Mensagem de aprovação usa o número realmente gravado, não uma previsão | Testes de exclusão/importação/limpeza, migração, contador inválido, identidade interna, captura concorrente e duas criações Chromium simultâneas |
| **R05 · Média** · `utils.js:235–275`, `script.js:1733` | Limite da saída era checado só após descompactar | Decodificador URI compatível com LZString limita a expansão durante a leitura; links C/L/B continuam compatíveis | Limite exato, expansão excessiva, truncamento, Unicode/acentos e sinais de mais de links legados |
| **R06 · Média** · `utils.js:277–324`, `script.js:2180–2218` | Original era armazenado/decodificado sem orçamento | Limites de bytes e pixels, leitura limitada de cabeçalho antes da decodificação, prévia normalizada e rejeição antes de IndexedDB/upload | Cabeçalhos excessivos/truncados e formatos indevidos; JPEG/PNG/WebP reais em Chromium |
| **R10 · Baixa** · `script.js:1786`, `2097–2128`, `3282–3328`, `3510–3527`, `3574` | Causas diferentes viravam erro genérico; erros de parse podiam conter trechos da entrada | Distingue validação/quota/permissão/contador; valida rascunho antes de aplicar campos e bloqueia autosave de original inválido; não registra erro bruto de link/inicialização nem repete JSON malformado no alerta de importação | Mensagens específicas, preservação de original e ausência de marcador pessoal sintético em logs/alertas |

### Efeito operacional

- **PDF:** para alterar pagamento, use a aba 3 e aprove novamente os valores. Corrigir cadastro/observação e escolher fotos/formato continua possível no editor. Uma edição obsoleta permanece aberta para consulta, mas não pode sobrescrever a OS: feche e reabra.
- **Rascunhos:** recarregar retoma a cópia da própria aba quando possível. Outras cópias podem ser recuperadas explicitamente na **aba 5**, sob o mesmo bloqueio visual do histórico; a recuperação preserva o atendimento atual e retorna à aba 1. Sem Web Locks, são criadas cópias por documento em vez de arriscar sobrescrita. A chave legada continua como última cópia de compatibilidade. Essas cópias locais, inclusive fotos, ocupam espaço até serem removidas; não são incluídas no backup JSON do histórico. Fechar uma aba não apaga sua cópia.
- **Numeração:** lacunas são aceitáveis em caso de falha após reservar. Excluir uma OS ou importar histórico menor não volta o contador. A limpeza completa dos dados do site pelo navegador, outro perfil/dispositivo ou um backup antigo sem metadados não preserva esse contador; não há unicidade global entre dispositivos. Identificadores antigos não são renumerados e registros antigos sem `idInterno` continuam legíveis. A serialização entre abas depende de Web Locks; sem essa API, a revisão ainda é verificada, mas não há exclusão mútua atômica entre documentos. Evite criar/editar OS em paralelo nesses navegadores.
- **Fotos:** exporte HEIC/HEIF ou imagens acima dos limites para JPEG menor antes de selecionar. As restrições mitigam consumo excessivo; não substituem testes em aparelhos físicos nem garantem a segurança/eficiência dos codecs do navegador.

### Pendências e revisão humana

- **R07 · Alta:** bloqueio de abas continua visual; não é autorização real. Restringir dispositivo e perfil. Resolver isolamento entre operadores exigiria revisão da arquitetura, fora deste patch client-side.
- **R08 · Alta:** fotos continuam em hospedagem pública por decisão operacional anterior. Não há revogação/exclusão remota pelo app. Obter autorização e gerir cópias; não declarar confidencialidade desses links.
- **R09 · Média:** o app prepara o compartilhamento, mas não confirma abertura, envio, entrega ou leitura no WhatsApp. O encerramento e a navegação continuam seguindo o contrato atual, sem nova confirmação extra. Uma confirmação técnica exigiria integração apropriada ou mudança explícita do fluxo.
- Cadastros já afetados por alterações financeiras anteriores precisam ser revisados: o patch não recalcula cobranças históricas automaticamente.
- Permanecem as limitações de localStorage, ausência de sincronização/criptografia, cópias de rascunho preservadas e necessidade de avaliar retenção. Não foi executado pentest da hospedagem pública, varredura SAST dedicada, Firefox/Safari ou testes em celulares físicos nesta rodada.

### Executar a validação

```sh
npm ci
npm run check
npx playwright install --with-deps chromium
npm run test:browser
npm run vendor && git diff --exit-code -- vendor
npm audit --audit-level=high
npm run build
git diff --check
```

**Resultado final em 03/12/2026:** `npm run check` **329/329**; Playwright Chromium **28/28**; build aprovado; auditoria npm **0 vulnerabilidades**; vendor reproduzível sem diferenças; `git diff --check` aprovado. O Chromium deste ambiente foi executado com `LD_LIBRARY_PATH=/tmp/al2023/lib PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium`; esses caminhos são específicos do sandbox, não requisito da aplicação.

São também as etapas de qualidade do CI (o deploy só executa após integração na `main`). Testes usam dados sintéticos e interceptam serviços externos; não comprovam upload ou envio real. As referências de linhas acima são da versão auditada, anterior à migração. A implementação atual está em `modules/aplicacao/`, `utils.mjs`, `modules/rascunho-fotos.mjs` e `index.html`; testes novos nos dois arquivos de auditoria citados acima e no teste de IndexedDB.

## Auditoria de necessidade e limpeza

A revisão separou **arquivos usados pelo site**, **suporte reproduzível de desenvolvimento** e **resíduos de etapas anteriores**.

Removidos da árvore ativa:

- `logo-f5tec-abertura.jpg`: não era referenciado pela interface nem pela lista pública; o boot atual usa marca em texto.
- `.github/workflows/photo-probe.yml` e os dois `scripts/probe-photo-*.cjs`: diagnósticos pontuais de upload, fora do build e da suíte, com hipóteses antigas de provedores e chamadas externas reais. A aplicação e os testes de upload simulados permanecem; a fixture sintética compartilhada foi movida para `tests/fixtures/`.
- Sete documentos de etapas anteriores (`ALTERACOES-ETAPAS-SENHA`, `AUDITORIA`, `AUDITORIA-QA-QC-2026-12`, `CORRECOES-E2E-2026-12`, `ENCERRAMENTO`, `FLUXO-OPERACIONAL` e `INVESTIGACAO-FOTOS`): orientações vigentes e limites consolidados neste README, removendo repetições e instruções contraditórias já superadas. Os originais continuam recuperáveis no histórico Git anterior a esta limpeza.
- Cópias locais descartáveis em `.cache/` e `dist/`, após a validação. Não eram arquivos versionados nem os dados armazenados no navegador do cliente.

Mantidos todos os testes de regressão, a imagem sintética de teste, a allowlist pública, os dois workflows necessários (qualidade e publicação), bibliotecas/licenças, lockfile e benchmark reproduzível. **Nenhum arquivo da aplicação publicada ou dado de cliente foi removido.**

Validação da limpeza: **298 testes Node e 19 testes Chromium aprovados**, build e atualização reproduzível de `vendor/` sem diferenças, auditoria npm sem vulnerabilidades e links Markdown locais válidos. Os **17 arquivos públicos foram comparados por SHA-256 antes/depois e com o build: conteúdo idêntico**. A árvore versionada passou de **79 para 68 arquivos**; aproximadamente **116 MiB** de caches/build locais foram descartados. Essa redução é de manutenção/disco, não um ganho de download do site, pois os itens removidos já não eram publicados.

## Sistema único principal — fluxo guiado

A Dark Tech foi promovida para a **raiz do site**, substituindo apenas a apresentação anterior por decisão do usuário. A principal oferece navegação das cinco etapas por **menu suspenso na Área técnica do rodapé**, recolhida ao abrir o check-in do cliente. Cadastro, vistoria e checkout mantêm uma pergunta por vez, progresso, Voltar/Continuar e neon contextual. Nenhuma etapa tem uma tela extra de revisão. Na última pergunta, o botão original fica disponível, sem um clique adicional de conclusão; o envio e a aprovação continuam explícitos e validados. A **aba 3 inteira fica em uma página**, com itens, valores, pagamento e resposta do cliente juntos; o histórico permanece pesquisável. As orientações curtas e pontuais explicam cada etapa em linguagem acolhedora, sem repetir parágrafos em cada pergunta, e o aviso de rascunho fica no fim da página.

**Dados de produção preservados:** as chaves `f5tec_os_history_v1`, `f5tec_os_rascunho_v1` e derivados (incluindo sequência anual, sessão e cópias por aba), o banco IndexedDB `f5tec_fotos_rascunho_v1` e a URL principal dos links técnicos continuam os mesmos. Não há limpeza, renumeração nem importação automática da cópia de testes. Faça backups periódicos como antes; os dados continuam vinculados ao navegador/origem.

Desde a 1.26.0 há **um único sistema no endereço principal**. `/dark-tech/` é somente encaminhamento ao principal, não outro app ou base de uso. Dados antigos não são apagados: use a conferência explícita de bases na Área técnica/Histórico, com backups e bloqueio de conflitos. Não há conta nem sincronização automática.

`dark-tech.css` e o guia (hoje `modules/fluxo-guiado.mjs`) são as implementações homologadas, compartilhadas com o laboratório. As regras de negócio da principal incluem os mesmos ganchos de visibilidade/validação do guia. Os namespaces de produção da configuração e do armazenamento de fotos **não** foram substituídos pelos namespaces de teste. HTML, boot e bibliotecas continuam servidos localmente, sem dependências novas.

### Testes após a promoção

As dez regressões de apresentação e fluxo guiado executam na **principal com o guia ativo**. As suítes históricas de domínio também verificam o fallback de formulário completo (bloqueando apenas o carregamento do guia nos testes); não substituem a validação do novo fluxo. Um cenário Chromium dedicado preenche localStorage e IndexedDB com dados legados antes do primeiro carregamento e verifica histórico, contador, rascunho, fotos e destino dos links, sem mesclar laboratório. Testes Node fixam os namespaces e conferem os assets homologados/allowlist.


### Ajustes de usabilidade — 1.4.2

- O menu (agora na Área técnica do rodapé) espelha a etapa ativa e o bloqueio do checkout, inclusive nas navegações automáticas. Cancelar a senha mantém a etapa anterior e devolve o foco ao seletor.
- “Disponibilidade” identifica explicitamente o aparelho reserva que a assistência pode emprestar, sem confundir com agenda ou recebimento físico.
- Recusa do pré-orçamento preserva os itens/diagnóstico, revoga eventual aprovação anterior e permite voltar à edição mesmo sem ter preenchido pagamento. Não equivale a cancelamento; o envio fica bloqueado nessa resposta até mudar para Pendente, Aprovado ou Cancelado.
- Fotos usam URLs HTTPS em texto puro e linhas separadas no fim da mensagem. Não há encurtador, HTML ou formatação de negrito no URL. A cor e o reconhecimento como link são controlados pelo WhatsApp; testes interceptados não validam esse comportamento externo.
- Melhorias aplicadas também ao laboratório, sem trocar seus namespaces/banco/URL pelos da principal. Nenhuma migração ou limpeza de dados.


### Interface limpa — 1.4.3

- Removidas as telas/listas de revisão de todas as etapas, bem como o passo extra de “concluir preenchimento”. Voltar preserva respostas; o botão do atendimento aparece na última pergunta e as validações completas continuam no envio. Enter em campos simples navega, sem disparar mensagem implicitamente; textarea mantém nova linha.
- A seleção de etapas está no rodapé, em **Área técnica**, fechada inicialmente para não competir com o preenchimento do cliente. Ao entrar em etapa técnica, fica expandida; ao voltar ao check-in, recolhe novamente. Usa details/summary e select nativos, com foco visível e senha de acesso preservada.
- Os links de todas as categorias de fotos voltaram ao fim das mensagens WhatsApp. Permanecem completos, em linhas próprias, sem negrito nos URLs e sem encurtador; cor e detecção de links dependem do aplicativo destinatário.
- Textos reduzidos e distribuídos entre cadastro, diagnóstico, orçamento, devolução, histórico e introdução da política. A orientação do cabeçalho aparece só no começo de cada etapa guiada; obrigações, avisos de segurança, termos e regras operacionais não foram removidos.


### Blocos de trabalho e integridade — 1.4.4

- Smartphone pré-selecionado no novo check-in. Proposta de coleta antes da resposta. Fotos/checklist de bancada juntos; pré-orçamento e observações juntos.
- Saída com fotos/checklist no mesmo bloco, calendário/origem/resposta juntos, condição do comodato antes da resolução da ocorrência, recolhimento/observação juntos e fotos de devolução juntas. Confirmações de recolhimento e aparelho testado em Sim/Não, mantendo os IDs legados de persistência.
- Primeiro envio principal da aba 3 é estimativa pendente; o seguinte confirma escolhas para orçamento final. Aprovação continua separada. O reenvio dedicado de diagnóstico continua disponível e não aprova valores.
- Fotos das mensagens anteriores e finais usam a mesma função de formatação, com URLs HTTPS isoladas no fim. O resumo final não repete todas as linhas de testes OK dos laudos anteriores; detalhes permanecem nos registros/PDFs. Testes validam payloads e abertura do WhatsApp com mocks, não envio real nem renderização no aplicativo destinatário.
- Resumo final preparado bloqueia outro disparo, inclusive ao reabrir/restaurar. O sistema não consegue confirmar que o usuário efetivamente enviou a mensagem dentro do WhatsApp.
- Link técnico com a mesma referência de aceite retoma a OS local após acesso protegido. Não identifica por nome/telefone e não mescla registros. Referências ambíguas exigem abertura pelo histórico; OS ausente não é recriada silenciosamente. Outros navegadores continuam tendo históricos locais independentes, sem sincronização por servidor.


### Confirmações por botões e retomada do aceite — 1.4.5

- Recebimento físico, recolhimento do comodato, teste final e aceite da entrega agora usam radios Sim/Não no estilo do checklist. Campos legados ficam ocultos e sincronizados para preservar histórico, rascunhos e regras existentes. Sem resposta não significa aceite; alterações na modalidade, data ou proponente revogam a confirmação anterior.
- A ação “Registre o aceite da entrega / retirada” fica habilitada como navegação e revela/foca os botões da resposta, mesmo quando o operador está no fim das fotos. Aceite pendente/recusado não envia o resumo. Após aceitar e concluir as conferências, o resumo usa a mesma OS e o bloqueio contra duplicação permanece.
- O aviso da bancada diferencia agendamento pendente de aparelho ainda não recebido. Nenhuma confirmação automática e nenhum apagamento/mesclagem de OS.
- Regressão guiada cobre fotos → ação de aceite → Não → Sim → conferência final → resumo único com compartilhamento simulado; não confirma envio efetivo no aplicativo WhatsApp.


### Abertura e apresentação — 1.4.6

- Boot visual de 5 segundos, seguido de apresentação de 6 segundos com o logo local e “Sobre a F5TEC” em destaque, na paleta Dark Tech. O formulário aparece depois dessa sequência de 11 segundos, sem recarregar/navegar a página nem alterar OS ou rascunhos.
- Logo removido do cabeçalho das etapas e das páginas de privacidade (principal e laboratório); imagem aparece apenas na apresentação. Boas-vindas e frase da abertura mantidas.
- Checkpoints reais, recuperação de falha e prioridade de diálogos de senha/aviso preservados: inicialização incompleta não simula sucesso nem libera a apresentação artificialmente. O tempo pode aumentar se o carregamento real estiver atrasado.
- Movimento reduzido mantém os tempos, mas desativa a animação da apresentação. Layout testado em retrato/paisagem e desktop, com rolagem disponível em telas baixas.
- Limite dos jobs de validação ampliado para 15 minutos para acomodar os testes da nova sequência, sem cortar testes ou verificações.


### Tempo do Sobre — 1.4.7

- Apresentação “Sobre a F5TEC” ampliada de 6 para 10 segundos; boot mantido em 5 segundos (sequência normal total de 15 segundos). Layout, conteúdo, logo e dados do atendimento não foram alterados.
- Indicador visual sincronizado com os 10 segundos. Testes atualizados para verificar a nova duração, inclusive movimento reduzido; limites de execução ajustados para acomodar a espera real maior nos cenários existentes, sem remover verificações.


### Texto institucional do Sobre — 1.4.8

- Texto fornecido pela F5TEC incluído integralmente na apresentação, em dois parágrafos e com o slogan final destacado em verde menta. Substitui a descrição e o slogan anteriores sem duplicar mensagens.
- Tipografia e espaçamento adaptados para leitura no celular; logo exclusivo da apresentação e identidade Dark Tech preservados. Boot de 5s e apresentação de 10s mantidos; nenhum dado ou fluxo de atendimento alterado.


### Páginas agrupadas e navegação no topo — 1.4.9

- Toda troca de página guiada (Continuar, Voltar ou revelação de uma pendência) e de aba retorna imediatamente ao topo; uma atualização dos campos da mesma página não altera a rolagem. As cinco abas também retornam ao topo se o guia não carregar. Acesso protegido mantém a senha obrigatória.
- Aba 2: disponibilidade, marca, modelo, cor e estado/observação do comodato reunidos em uma página. Fotos em página própria, junto do envio e da resposta da proposta; se não houver reserva, fotos e identificação não são exigidas. Os números se ajustam às condições do atendimento.
- Recebimento de bancada, fotos de entrada (juntas) e checklist de entrada (completo) em páginas separadas. Aba 4: fotos de saída juntas em uma página, checklist de saída completo em outra. Comandos em lote preservados.
- IDs, nomes, dados, fotos, rascunhos, autenticação e pipeline de WhatsApp mantidos; laboratório sincronizado sem compartilhar armazenamento.


### YouTube no rodapé — 1.4.10

- Canal `https://www.youtube.com/@F5Tecat` adicionado junto das redes sociais, com o mesmo estilo, ícone SVG local e abertura em nova aba com `noopener noreferrer`. Produção e laboratório atualizados, sem embed, rastreamento ou dependência externa adicional.


### Ordem inicial da aba 4 — 1.4.11

- Sequência confirmada: Fotos de saída → Serviços realizados → Checklist do check-out. Cada bloco continua em sua própria página, com os mesmos campos, obrigatoriedades e dados preservados ao voltar. Ordem também aplicada ao laboratório e ao formulário sem o guia.


### Grafia da marca — 1.4.12

- Nome da assistência padronizado como **F5Tec** nos textos da interface, apresentação, termos, política de privacidade, mensagens de WhatsApp e PDFs, na produção e laboratório.
- URLs, canal YouTube, e-mail, identificadores JavaScript, chaves de armazenamento e registros históricos preservados. Arte do logo original mantida; nenhuma migração de dados.


### Manutenção por etapas — 1.5.0 (histórico)

- Etapa 1: uploads somente temporários, CSP restrita aos dois destinos, privacidade revisada, Node fixado e versões alinhadas. Consulte [CHANGELOG.md](CHANGELOG.md) e [plano das próximas etapas](docs/PLANO-MANUTENCAO.md).
- `npm run check:project` bloqueia divergências entre versão SemVer do pacote, lockfile, configuração principal e laboratório derivado, changelog e Node dos workflows. É executado em `npm run check` (CI) e no build.
- Para uma nova versão, atualize `package.json`, os dois números de versão do lockfile, `config.mjs`, a versão derivada do laboratório (automática desde 1.6.0) e a seção correspondente do changelog. Revise os parâmetros de cache dos assets modificados. Não altere versões de dependências ou namespaces de dados por causa do número da release.
- SemVer a partir de 1.5.0: patch para correções compatíveis, minor para funcionalidades/mudanças compatíveis de política, major para mudanças incompatíveis de contratos. A versão 1.4.12 documenta a última publicação anterior; não foram inventadas datas nem reconstruído um histórico não verificado.


### Etapa 2 concluída e fotos restauradas — 1.6.0

- **Pipeline de fotos atual:** OnlyFiles primeiro, solicitando retenção sem expiração (`expire=0`, best-effort), depois Tmpfiles, Litterbox e Catbox, conforme pedido do responsável. Política e CSP correspondem ao comportamento restaurado. Testes de contrato simulados não comprovam disponibilidade real ou exclusão externa.
- **Fonte única:** scripts, estilos, logo e bibliotecas existem só na raiz. `dark-tech/` mantém apenas documentação. As páginas `/dark-tech/index.html` e `/dark-tech/politica-privacidade.html` são apenas encaminhamentos ao principal, gerados por `scripts/public-content.cjs`. `scripts/laboratorio.cjs` permanece somente como fixture explícita de compatibilidade para regressões, fora do site publicado.
- `scripts/public-content.cjs` fornece o mesmo conteúdo ao servidor e ao build. `npm start` e `npm run preview:dark-tech` continuam funcionando sem gerar cópias no workspace. Para hospedagem estática, publique **apenas `dist/`**, nunca a raiz nem o diretório de documentação `dark-tech/`.
- Configuração comum seleciona o ambiente pelo atributo `data-ambiente="laboratorio"` no HTML gerado (desde 1.14.0, no elemento `html`, não mais no script). Isso não libera acesso técnico. URLs técnicas do laboratório continuam no subdiretório, sem usar `<base>` nem parâmetros públicos para conceder acesso.
- Histórico `f5tec_os_history_v1` / `f5tec_darktech_os_history_v1`, rascunhos e bancos de fotos anteriores permanecem intactos e separados. Falta de configuração de IndexedDB rejeita a operação sem abrir o banco de produção.
- Bibliotecas de PDF/QRCode são resolvidas pela localização do script compartilhado; nenhuma cópia em `/dark-tech/vendor/` é necessária. A atualização de `vendor/` passa a ser feita uma única vez.
- O próximo passo é a migração gradual para módulos ES; não foi feita nesta etapa.


## Histórico da migração (as pendências abaixo descrevem cada release passada)

### Primeira migração ES — 1.7.0 (etapa 3A)

- `app-entry.mjs` é a entrada nativa `type="module"`; importa os contratos ES, carrega o núcleo clássico e depois o guia opcional. `script.js` não é mais incluído diretamente no HTML.
- Triagem/hardware/seletores fixos, validação/formatação de links e transporte de fotos saíram do monólito para módulos ES reais. O upload recebe rede, multipart e temporizadores por parâmetros; importar o módulo não lê dados nem inicia envios.
- OnlyFiles e alternativas anteriores preservados. Boot, restauração local, namespaces e autenticação visual não foram redesenhados. Módulo ausente leva à recuperação do boot; guia ausente mantém o fallback do formulário.
- **Migração ainda parcial:** uma ponte mantém consumidores clássicos até migrar estado, persistência, mensagens/PDFs e eventos. Consulte [arquitetura e próximos passos](docs/ARQUITETURA-MODULOS.md); não foi apenas renomeado o monólito nem concluída a migração integral.
- Não há nova dependência ou backend; use HTTP(S) com MIME JavaScript para `.mjs` e navegador com ES modules. Não abra o HTML por `file://`.


### Sessão e guia ES — 1.8.0 (etapa 3B)

- O guia agora é `modules/fluxo-guiado.mjs`, com inicialização explícita e dependências injetadas. Não depende das variáveis lexicais do núcleo. O arquivo clássico foi removido, não duplicado.
- `modules/sessao.mjs` cria uma sessão por documento: modo, acesso técnico, destino pendente e trava de envio. Leituras fornecem snapshots imutáveis; escritas passam por ações explícitas. Importar o módulo não cria uma sessão compartilhada.
- Senha e transições continuam validadas pelo núcleo. A sessão não é um mecanismo de autenticação seguro de servidor, não lê links nem persiste permissões. Rascunhos mantêm seus contratos antigos.
- Persistência, estado restante do atendimento, mensagens/PDFs e eventos do núcleo ainda não foram migrados. Consulte [arquitetura](docs/ARQUITETURA-MODULOS.md).


### Repositório do histórico ES — 1.9.0 (etapa 3C)

- Histórico extraído para `modules/historico.mjs`: instância por documento, storage/chave/JSON/validação/lock explícitos, snapshot congelado e leitura com cópia profunda.
- Formato/chaves antigos, reserva de números antes da gravação, recuperação explícita e tratamento de quota/permissão preservados. Sem migração ou limpeza automática.
- Guardas de conflito, aviso visual, contador, rascunhos/IndexedDB e estado restante do atendimento ainda ficam no núcleo. Esta entrega não conclui toda a persistência nem a migração ES.


### Contador de OS ES — 1.10.0 (etapa 3D)

- `modules/contador-os.mjs` separa leitura/preservação dos máximos por ano e consulta do próximo número, com storage/chave/JSON/ano/cálculo injetados.
- Sequências legadas mantidas, sem reset/migração. Excluir/limpar/importar histórico menor não reduz o máximo reservado; falha após reserva pode deixar lacuna, mas não libera o número.
- Consulta de próximo número não é reserva. O núcleo mantém Web Locks e guardas de revisão na criação; contador inválido bloqueia gravação em vez de zerar silenciosamente.
- Rascunhos, IndexedDB e o restante do estado/eventos/mensagens/PDFs ainda não foram migrados; a etapa 3 continua em andamento.


### Armazenamento de rascunhos e fotos ES — 1.11.0 (etapa 3E)

- `modules/rascunhos.mjs` recebe storage local/de sessão, chave, JSON e sanitização. Mantém cópia durável por aba, espelho opcional e geração de limpeza.
- `modules/rascunho-fotos.mjs` substitui o script clássico sem duplicação. A entrada instala a API legada antes do núcleo; banco só abre quando usado, com os mesmos nomes/versão/estrutura.
- Nenhuma migração, limpeza automática ou upload ao restaurar. Falhas não confirmam salvamento; cópia inválida não é silenciosamente trocada pelo espelho.
- Posse das abas, coleta/validação/restauração, clonagem das fotos e limpeza global continuam no núcleo. A etapa 3 continua em andamento.


### Campos do rascunho ES — 1.12.0 (etapa 3F)

- `modules/rascunho-formulario.mjs` separa coleta dos grupos `fields/radios/checks`, validação do conteúdo e aplicação dos campos, recebendo documento/escape/validadores explicitamente.
- Senha e arquivos continuam fora da cópia textual. Controles externos ao formulário não são restaurados; o módulo não altera permissões ou estado de envio.
- Tipos, limite de texto, registros, recebimentos e compatibilidade de status legados preservados. Validação vem antes do reset: dados inválidos não apagam campos/previews e bloqueiam sobrescrita do original.
- Ainda faltam partes do estado e da restauração de domínio, posse/clonagem/limpeza coordenadas, mensagens/PDFs, eventos e remoção das pontes; etapa 3 não concluída.


### Coordenação de rascunhos ES — 1.13.0 (etapa 3G)

- `modules/rascunho-posse.mjs` encapsula identidade, posse, origem e geração por documento, com snapshots imutáveis. Recebe gerador de IDs/Locks e adaptadores de preparação; não acessa DOM/storage no import.
- Preserva lock `:aba:posse:`, até três candidatos e retenção da posse até o documento ser destruído. Aba duplicada obtém outra cópia; reload retoma a própria quando pode adquirir posse.
- Ausência/falha de Locks mantém fallback sem exclusividade e recuperação das cópias. Não há migração, remoção de dados ou concessão de acesso técnico.
- Clonagem de fotos, limpeza global coordenada e restauração de domínio continuam no núcleo, assim como o restante do estado, mensagens/PDFs e eventos. A etapa 3 segue em andamento.


### Conclusão dos módulos ES — 1.14.0

- Todo o restante do núcleo foi distribuído por áreas em `modules/aplicacao/`, com dependências ES explícitas, estado por documento e composição/inicialização ordenadas.
- Rascunhos, restauração e fotos mantêm posse/geração, cópias locais e comportamento de falhas. Limpeza e clonagem não foram substituídas por migração de dados.
- Configuração/utilitários ES e ambiente explícito no elemento HTML; guia retorna API à composição. Não há namespace substituto com centenas de ações na janela.
- Mensagens, envios, PDF/editor e eventos são módulos, não uma renomeação do monólito. Apenas boot antecipado e bibliotecas vendor permanecem scripts clássicos independentes.
- Chaves, IDs/names, WhatsApp, fluxos e marca F5Tec preservados. Instrumentação de teste não entra no servidor/build público.

### Orçamento e fotos de recolhimento — 1.16.0

A resposta ao orçamento fica ao fim da aba 3, após o botão principal; pendente/aprovação continuam separados e editar a resposta revoga aprovação anterior. No recolhimento do reserva, **OK — sem novas avarias** permite selecionar por frente/verso/IMEI a foto já registrada na entrega, sem upload antecipado. Sem foto original, é necessário registrar a posição faltante. Qualquer estado não confirmado/defeito ou ocorrência exige fotos novas; a referência de reutilização é preservada no histórico/rascunho e identificada na mensagem, sem alegar captura recente.
