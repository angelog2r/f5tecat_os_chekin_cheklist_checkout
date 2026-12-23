> **Sistema único 1.31.0:** somente [endereço principal](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/). O antigo Dark Tech encaminha para ele. [Operação e recuperação segura de dados anteriores](docs/OPERACAO-LOCAL.md). Financeiro automático com vendido/recebido e revenda local; nuvem Supabase FREE em modo sombra, sem login obrigatório para o cliente.

# F5Tec — Sistema de Gestão de OS

Aplicação **100% client-side** para check-in, diagnóstico, orçamento, checkout e histórico de ordens de serviço. A branch principal é `main`, publicada no GitHub Pages por GitHub Actions.

**Não há backend, autenticação real, sincronização entre dispositivos ou criptografia do armazenamento local.** O bloqueio das abas é apenas visual; não serve para separar dados confidenciais entre operadores. Use perfil de navegador protegido, acesso restrito ao dispositivo e backups controlados.

## Estado deste código — 1.31.0 publicada

Identidade visual única, simples, imersiva e futurista: paleta consolidada em
`paleta.css`, abertura do cliente "Vidro Neon" (logo lettering transparente,
slogan e uma única ação principal), Teczinho recortado acompanhando cada
pergunta com uma dica prática e acompanhamento em "Linha do Tempo Viva" no
portal do link privado (cinco pontos luminosos em linguagem do cliente, ação do momento e atalhos
Fotos/Pagamento/Garantia), menu técnico "Painel Orbital" (19 cartões com título
curto e descrição) e o mascote Teczinho na área do cliente. Nenhuma regra de
negócio mudou. Detalhes: [Identidade visual](docs/IDENTIDADE-VISUAL.md).

A 1.29.2 consolidou as correções acumuladas da ativação real da nuvem: aba Equipe para uso real no endereço normal com o desbloqueio local (sem parâmetro de homologação), sessão persistente deste aparelho com textos coerentes (recarregar mantém o login; **Sair** limpa a sessão aqui), cópia em segundo plano que volta sozinha após recarregar/novo login da mesma conta (nunca para outra empresa, nem depois de sair) e roteiro no estado pós-ativação (restam somente backup antes da importação, importar catálogo+ordens no aparelho com dados reais mantendo o backup e testar no segundo dispositivo — ver [roteiro do Supabase](docs/supabase-roteiro-angelo.md)).

A 1.29.1 consolidou o roteiro da nuvem no estado real (projeto Healthy/FREE, cadastro público desligado, migration aplicada), a chave pública de produção sem ambiguidade, a regra de merge somente com CI verde ([Publicação](docs/PUBLICACAO.md)) e a limpeza residual. A 1.29.0 entregou: Financeiro automático zero-manual (fechamento do orçamento espelha a venda, peças/terceirizado/frete = custo repassado, mão de obra = lucro), visões vendido/recebido com gráfico por dia/semana/mês/ano, revenda separada da OS, backup completo incluindo revendas e a limpeza do repositório (um único publicador; volta atrás pelo GitHub).

O backup completo inclui fotos incorporadas nas OS e evidências, assinatura, termos, catálogo, quitações/repasses, lançamentos manuais, revendas e contador, com teste de restauração em contexto isolado. **Não inclui rascunhos/anexos ainda não salvos nem os bytes remotos de fotos do catálogo por URL.** Hash é conferência de integridade, não prova de autoria.

O site continua estático e sem framework. Acorn/esbuild são usados **somente pela instrumentação de testes**, fora da allowlist: não há bundle de produção, backend ou runtime Node publicado. A publicação usa o artefato validado de `dist/` pelo publicador único (`scripts/publicacao.cjs`). Evidências e procedimento: [Publicação](docs/PUBLICACAO.md).

## Correções cadastrais e encerramento sem reparo

Em OS encerrada (Concluído, Cancelado, Entregue ou Sem Reparo), **Editar** abre uma correção de nome, CPF e telefones com **Salvar alterações**. A gravação preserva status, histórico técnico, fotos, pagamento e data do encerramento/garantia; não envia mensagens nem gera PDF. O botão PDF mantém seu editor próprio. Em OS em andamento, Editar mantém a abertura do fluxo técnico.

No cancelamento para devolver sem reparo, a resposta explícita **Não** à pergunta de funcionamento permite concluir com informação verdadeira. Não dispensa as demais conferências. Em reparo aprovado, a confirmação continua exigindo Sim. Dados antigos com confirmação positiva persistida continuam compatíveis.

## Ordem da identificação do aparelho

Na aba 1, após os contatos, o tipo do aparelho vem antes de marca, modelo e cor. Depois da cor, há dois campos **opcionais**: estado informado na entrada (até 2.000 caracteres) e acessórios informados na entrada (1.000). A mesma ordem vale no guia e no formulário completo, nos dois ambientes. Smartphone continua como padrão, e voltar nas perguntas preserva as respostas.

**IMEI/série é registrado pela foto no diagnóstico, sem pergunta ou digitação adicional.** Não há leitura automática (OCR) e a foto não torna o número pesquisável por texto. Estado e acessórios acompanham o snapshot da OS, o rascunho, o link técnico, as mensagens, os detalhes do histórico e os PDFs A4/58 mm. Não há cadastro central de aparelhos nem deduplicação por IMEI/série; a informação é declarada pelo cliente. A senha continua apenas em memória e na mensagem destinada à assistência.

## Testar sem alterar o site público

Use `npm start` para servir a raiz local e `npm run test:browser` para a regressão Chromium. Dados de teste ficam em perfil de navegador separado. As prévias congeladas e o guia de homologação antigos foram aposentados na limpeza de 1.29.0; o script de benchmark e o preview do antigo Dark Tech foram removidos na 1.29.1.

## Painel do histórico

Mostra contagem e valor registrado por etapa. Busca e status formam a base inteira (inclusive páginas ainda não montadas); etapa e situação refinam a lista. Filtros: em andamento, parada ativa, prazo atrasado, em andamento sem prazo e encerradas. Os conjuntos se sobrepõem: uma OS pode estar parada e atrasada. O quadro de etapas fica em seção expansível; clicar numa etapa aplica o filtro e clicar novamente o remove.

**Valor registrado/orçado nas OS não é recebimento, faturamento realizado ou saldo de caixa.** Usa o total salvo, incluindo zero explícito; sem total, soma só itens selecionados. OS sem valor identificado não entram na soma e são contadas separadamente. Controles são de visualização e não entram no rascunho do atendimento.

## Operação local: etapa, parada e prazo

No histórico, cada card mostra a **etapa normalizada** a partir do status do fluxo, sem trocar as chaves legadas nem criar um segundo seletor concorrente. Pré-check-in não confirma recebimento; orçamento aprovado não comprova início do reparo ou pagamento.

Abra **Prazo, parada e eventos** para definir um prazo opcional de conclusão, registrar uma parada com motivo ou retomar. A parada é paralela à etapa, não suspende prazo e não modifica valores/checklists/fotos. Atraso e dias parados são calculados pelo calendário local ao renderizar o histórico. Prazo hoje não é atraso; conclusão/encerramento interrompe a contagem e fecha a parada ativa. O registro acompanha a OS e o backup; datas antigas não são reconstruídas. Motivos são internos e não aparecem em links públicos, mensagens ou PDFs.

## Comprovante PDF solicitado pelo cliente

No fim da aba 4, **“O cliente solicitou comprovante em PDF?”** oferece Sim/Não, sem marcação padrão. Somente Sim revela a escolha A4/58 mm. Sem resposta ou com Não, nenhum arquivo é preparado; com Sim, escolha o formato antes do resumo. O arquivo é preparado **localmente após o resumo e o fechamento serem salvos**, a partir do snapshot da própria OS. Após os termos, na aba 5, use **Compartilhar PDF solicitado** e selecione WhatsApp/cliente no compartilhamento nativo. Sem suporte, **Baixar PDF solicitado** salva o arquivo e **Abrir WhatsApp do cliente para anexar PDF** prepara a conversa — **a conversa não anexa o PDF; anexe manualmente**. O PDF não é hospedado nem enviado a provedor público; fica em memória até troca/reinício/preparo novo.

## PC / Notebook

Selecione **PC / Notebook** na triagem. Entrada e saída passam imediatamente para 19 testes funcionais e as seis fotos de entrada recebem os rótulos Frente, Verso, Tela / Monitor, Teclado, Portas e laterais, Etiqueta / serial. PC não solicita reserva nem exige comodato. Ao mudar entre PC e outra família, refaça os checklists e itens automáticos do orçamento: respostas, preços/ajustes e escolhas incompatíveis são descartados, com aprovação revogada e aviso. Smartphone/Tablet/Outro compartilham o perfil móvel. Escopo: testes de bancada conforme protocolo V4.6; sem reparo de placa.

## Evolução planejada e aceite

As regras de quitação na entrega e a distinção entre aprovação do orçamento, pagamento do cliente e repasse da operadora continuam valendo; painel, catálogo, Financeiro completo e nuvem só podem ser tratados como entregues com teste e evidências.

## Executar e validar

Use **Node 22.22.3 ou posterior da série 22** (`^22.22.3` em `engines`). A versão recomendada para desenvolvimento e CI está fixada em `.nvmrc`; os workflows que precisam de Node a utilizam. Com nvm instalado, execute `nvm install && nvm use` antes dos comandos abaixo. Node é necessário apenas para desenvolvimento/CI, não para o site publicado.

```sh
npm ci
npm start                    # http://localhost:5173
npm run test:quick           # subconjunto rápido; não substitui a suíte completa
npm run check                # configuração + lint + formato + sintaxe + testes Node
npm run test:coverage        # cobertura mínima focalizada nos módulos financeiros
npm run lint                 # zero avisos; lint:fix corrige o que for seguro
npm run format               # formatação do escopo próprio (revisar diff)
npx playwright install --with-deps chromium
npm run test:browser         # fluxos Chromium, duas abas, acessibilidade e PDFs reais
npm audit --audit-level=high
npm run build                # gera dist/ somente com os arquivos públicos
```

Veja [decisões técnicas e navegadores verificados](docs/DECISOES-TECNICAS.md) e [recuperação operacional](docs/OPERACAO-LOCAL.md) para limites de compatibilidade, concorrência e dados.

O servidor de desenvolvimento escuta em `0.0.0.0`; `PORT` permite trocar a porta. Para atualizar as cópias locais das bibliotecas, altere as dependências/lockfile e rode `npm run vendor`, revisando o diff. Não edite os arquivos de `vendor/` manualmente.

## O que cada pasta/arquivo faz

| Caminho | Necessidade |
| --- | --- |
| `index.html`, `style.css`, `logo-f5tec.png` | Interface, estilos e logo exclusivo da apresentação |
| `boot.js`, `boot.css` | Boot de 5s, apresentação de 10s e recuperação de erro |
| `app-entry.mjs`, `modules/aplicacao.mjs` | Entrada e composição ES, sem núcleo clássico/ponte global |
| `modules/aplicacao/` | Domínios e interface: estado, orçamento, fotos, rascunho/restauração, histórico, mensagens/envio, PDFs/editor, backup, financeiro e eventos |
| `utils.mjs`, `config.mjs` | Validação/cálculos puros e factory explícita da configuração pública |
| `modules/rascunhos.mjs`, `modules/rascunho-fotos.mjs`, `modules/rascunho-formulario.mjs` | Armazenamento textual, fotos locais e contratos dos campos do rascunho |
| `componentes.css`, `privacidade.css`, `dark-tech.css` | Estilos dos componentes, da política e do tema principal |
| `politica-privacidade.html`, `conta.html`, `portal.html` | Política de privacidade, recuperação de conta e portal de acompanhamento |
| `vendor/` | jsPDF, LZString, QRCode e licenças; a licença Bootstrap Icons cobre os ícones SVG incorporados |
| `scripts/serve.cjs`, `build.cjs`, `public-files.cjs`, `public-content.cjs` | Servidor local e publicação por lista explícita de arquivos permitidos |
| `scripts/laboratorio.cjs` | Renderizador das páginas `/dark-tech/` (compatibilidade de endereço) no build/servidor; fixture de regressão de contratos legados |
| `scripts/publicacao.cjs`, `obter-producao.cjs`, `conferir-deployment.cjs`, `producao-base.json` | Publicador único, âncora verificada da produção e checagem dinâmica da linhagem na `main` |
| `scripts/vendor.cjs` | Atualização reproduzível das bibliotecas e suas licenças |
| `tests/`, `playwright.config.cjs` | Regressões automatizadas; `tests/fixtures/` contém uma imagem sintética usada nos testes de fotos |
| `.github/workflows/test.yml` | Validação em push/pull request |
| `.github/workflows/deploy.yml` | Validação e publicação a partir da `main` |
| `supabase/migrations/`, `scripts/aceite-nuvem-transacional.sql` | Migrations idempotentes e prova transacional de segurança da nuvem |
| `package.json`, `package-lock.json` | Dependências e versões reproduzíveis para desenvolvimento/CI |
| `docs/` | Documentos vivos: arquitetura, operação, publicação, qualidade e roteiros |
| `eslint.config.mjs`, `prettier.config.mjs`, `.prettierignore` | Escopo/regras de qualidade; ver `docs/QUALIDADE-ESTILOS.md` |
| `.gitignore` | Evita versionar dependências, builds, caches, logs e arquivos de ambiente |

### Pastas geradas, não versionadas

- **`node_modules/`**: dependências de desenvolvimento/CI; não entram no Git nem na publicação.
- **`dist/`**: cópia gerada por `npm run build`. É a única pasta a publicar; pode ser apagada e recriada.
- **`.cache/`, `coverage/`, logs**: resultados temporários de testes e ferramentas.
- **`.git/`**: histórico e metadados do repositório — é onde o detalhe antigo de versões/documentos permanece recuperável.

## Publicação

Publique **somente `dist/`** em hospedagem estática HTTPS. Não publique a raiz do repositório: testes, ferramentas e documentos técnicos não são conteúdo do site. A lista única está em `scripts/public-files.cjs`. No GitHub Pages, a origem é **GitHub Actions**. O workflow `test.yml` valida cada push e pull request; o workflow `deploy.yml` é disparado **manualmente** (`workflow_dispatch`, com confirmação `PUBLICAR-PRODUCAO`) e exclusivamente na `main`.

**Regra de entrega:** PR só é mergeado com **todos os checks verdes** (mesmo com publicação autorizada); check que falhar é corrigido na mesma entrega antes do merge. Detalhe em [Publicação](docs/PUBLICACAO.md). A hospedagem é exclusivamente o GitHub Pages — a Vercel não é usada (nenhuma configuração dela existe no repositório).

jsPDF e QRCode carregam somente quando usados no PDF. LZString permanece na inicialização por ser necessária para abrir links compactados recebidos. As bibliotecas são locais, sem CDN em execução.

## Fluxo atual de atendimento

1. **Triagem e check-in:** dados do cliente/aparelho, triagem e aceite dos termos. Senha/padrão é obrigatório; informe **Sem senha** quando não houver bloqueio. Segue somente no check-in para o WhatsApp oficial, nunca no link técnico, histórico, rascunho, backup, PDF ou laudo ao cliente.
2. **Vistoria e diagnóstico:** confirme a agenda da coleta quando aplicável e marque o recebimento físico para liberar fotos, checklist e comandos de bancada. Prioridades podem ser marcadas nos defeitos.
3. **Orçamento e aprovação:** campos reunidos em uma página. **Reprovado** volta à edição dos itens; Pendente reenvia proposta, Cancelado devolve sem reparo. A seleção de itens registra o que entra no orçamento sem apagar o diagnóstico; itens adiados ficam fora da cobrança. Aprovação dos valores é separada e só libera a execução após confirmação; alterações relevantes de valores/pagamento/escolhas invalidam a aprovação. **Aprovação encerrada libera o cliente** (o checkout volta a aceitar mudança de desejo) e registra a venda no Financeiro.
4. **Execução e checkout:** primeiro envie/reenvie o checklist de saída, valores e pergunta sobre retirada/tele-entrega, sem preencher a modalidade; após a resposta do cliente, registre a modalidade e confirme o agendamento. Confira o recolhimento do comodato somente se houve empréstimo. Pagamentos são administrados na maquininha, banco ou caixa. O fechamento aprovado espelha a venda no Financeiro (itens, forma e totais) sem lançamento manual.
5. **Histórico e encerramento:** mensagem final com histórico, avaliação Google e links de todas as fotos por categoria **no fim da mensagem**, cada URL em linha própria. O envio não fecha a aba da OS. Aba 5 oferece preparar o PDF no formato solicitado.

**Termos em mensagem separada:** o botão **Enviar termos completos pelo WhatsApp**, abaixo do botão principal, envia o texto integral em mensagem própria (somente aba 4), sem mudar aceite, status ou valores.

**Agendas e comodato:** proposta, autoria e aceite/recusa são registrados separadamente; mudar a proposta revoga a confirmação anterior. Dados/fotos do reserva ficam separados do laudo do aparelho do cliente.

O histórico usa filtro de status único, busca com debounce e **Carregar mais** em blocos de 30; cache e cards reutilizados validam cópias profundas dos dados.

## Dados, fotos e limites de segurança

- Histórico/rascunho preservam as chaves definidas em `config.mjs`. Cada aba mantém sua cópia durável em uma chave derivada `:aba:`; a chave legada é espelho de compatibilidade. Fotos temporárias usam IndexedDB. Aguarde a confirmação local de salvamento antes de sair. Recarregar retoma a cópia da própria aba quando possível; outras cópias são recuperáveis na aba 5 (não entram no backup JSON). Fechar uma aba não apaga sua cópia.
- **Numeração:** lacunas são aceitáveis após falha pós-reserva; excluir/importar não volta o contador. Não há unicidade global entre dispositivos nem renumeração de identificadores antigos. A serialização entre abas depende de Web Locks; sem ela, evite criar/editar OS em paralelo.
- Selecionar/editar fotos não faz upload. O envio explícito gera links públicos (OnlyFiles primeiro, `expire=0` best-effort; Tmpfiles, Litterbox e Catbox como alternativas). Não há garantia de exclusão, disponibilidade ou permanência; **qualquer pessoa com o link pode acessar**, inclusive imagens com IMEI. Obtenha autorização e consulte a política de privacidade.
- Fotos novas devem ser JPEG, PNG ou WebP, com até **20 MiB**, **32 megapixels** e **16.384 px por lado**; cabeçalhos não suportados, arquivos truncados e WebP animado são recusados. Exporte HEIC/HEIF para JPEG menor antes de selecionar. Falha/timeout/CORS permite tentar novamente; alguns arquivos podem já ter sido hospedados.
- Senhas/padrões não são persistidos nem repetidos nas mensagens ao cliente; o sanitizador descarta credenciais antigas ao ler/exportar.
- Links técnicos compactados são autocontidos no fragmento, sem senha; a expansão LZ é interrompida em **64.000 caracteres**. Compressão não é criptografia. Backups JSON não são criptografados; limites de importação: **50 MiB e 2.000 OS**, validação completa antes de substituir o histórico, sem mesclagem automática.
- Histórico inválido não é sobrescrito silenciosamente. Conflito entre abas bloqueia sobrescrita. **Limpar dados locais** remove histórico, rascunhos e atendimento neste navegador; o contador anual de OS permanece. Backups, mensagens e imagens hospedadas exigem gestão separada.
- **PDF:** o editor de PDF é somente consulta para pagamento/forma (mudanças efetivas são na aba 3, com nova aprovação); edição obsoleta não sobrescreve a OS.
- Bloqueio de abas é visual, não autorização real. Fotos seguem em hospedagem pública por decisão operacional (sem revogação pelo app). O app prepara o compartilhamento no WhatsApp mas não confirma envio, entrega ou leitura. Cadastros afetados por alterações financeiras antigas precisam de revisão manual (não há recálculo histórico).
- A proteção visual não é autenticação. Testes automatizados não certificam ISO/WCAG nem substituem aparelhos físicos, Firefox/Safari e avaliação de acessibilidade. Os testes interceptam WhatsApp/upload: não comprovam envio real.

## Sobre o sistema único e o antigo Dark Tech

Desde a 1.26.0 há **um único sistema no endereço principal**. `/dark-tech/` é somente encaminhamento ao principal (gerado pelo build a partir da raiz), não outro app ou base de uso. Dados antigos não são apagados: use a conferência explícita de bases na Área técnica/Histórico, com backups e bloqueio de conflitos. O visual aprovado é o atual (`dark-tech.css` e `modules/fluxo-guiado.mjs`); os namespaces de produção não foram substituídos. `scripts/laboratorio.cjs` permanece como fixture de compatibilidade para regressões de contratos legados.
