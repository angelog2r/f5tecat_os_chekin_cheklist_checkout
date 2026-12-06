# F5TEC — Sistema de Gestão de OS

Aplicação estática para check-in, diagnóstico, orçamento, checkout e histórico de ordens de serviço. **Não possui backend, autenticação real nem criptografia do armazenamento local.** O bloqueio das abas é apenas visual; não use para isolar dados entre pessoas ou dispositivos compartilhados. Recursos novos devem funcionar no GitHub Pages estático e não podem depender de backend não implantado.

## Executar

Use Node compatível com `engines` em `package.json` (Node 22.22.2+ na linha 22).

```bash
npm ci
npm start
```

Abra `http://localhost:5173`. O servidor escuta em `0.0.0.0`; a porta pode ser alterada com `PORT`. Para acesso pela rede e uso de recursos que exigem contexto seguro, configure HTTPS na hospedagem. O servidor incluído é para desenvolvimento, não para operação pública.

As bibliotecas do navegador estão em `vendor/`, com versões exatas e licenças. Não há dependência de CDN em execução. Após atualizar dependências, execute `npm run vendor` e revise o diff. Não altere arquivos vendorizados manualmente.

## Validar e publicar

```bash
npm run check       # sintaxe, utilitários, integração DOM, IndexedDB, axe-core e servidor
npx playwright install --with-deps chromium
npm run test:browser # Chromium: fluxos, duas abas, refresh/fotos, acessibilidade e PDF real
npm audit          # avisos conhecidos das dependências na data da execução
npm run build      # copia somente arquivos públicos para dist/
```

Publique **somente `dist/`** em hospedagem estática HTTPS. Não publique a raiz inteira: ela contém código-fonte, testes e ferramentas de diagnóstico. O snapshot legado `Backup/` foi removido da árvore ativa; suas versões anteriores continuam recuperáveis pelo histórico do Git. No GitHub Pages, use a origem **GitHub Actions**. O workflow `.github/workflows/deploy.yml` testa, gera e publica apenas `dist/` em cada push na `main`; a execução manual também é limitada à `main`. Não publique diretamente a raiz da branch.

O axe-core usa jsdom, sem mecanismo de layout: contraste, reflow, foco nativo de diálogos, leitores de tela, PDF e compartilhamento precisam dos testes manuais descritos em [`docs/AUDITORIA.md`](docs/AUDITORIA.md). Aprovação automática não comprova conformidade WCAG.

## Correções E2E de dezembro/2026

Fluxos atualizados de encerramento, isenção, desistência sem recebimento, declaração de aceite, pagamentos parciais/estornos e reserva local por unidade: consulte o [roteiro operacional e limites](docs/CORRECOES-E2E-2026-12.md). O controle de comodato é local ao navegador, sem sincronização entre dispositivos.

## Estrutura

| Caminho | Função |
| --- | --- |
| `boot.js`, `boot.css` | Tela de abertura e acompanhamento da inicialização |
| `index.html`, `style.css` | Interface em português, etapas, diálogos, foco e responsividade |
| `config.js` | Identidade, contato, taxas e configuração pública do bloqueio visual |
| `utils.js` | CPF, máscaras, números, escape HTML e validação/sanitização dos backups |
| `script.js` | Fluxos da aplicação, WhatsApp, PDF, histórico e rascunho |
| `rascunho-fotos.js` | Persistência local de arquivos do rascunho em IndexedDB, sem rede |
| `politica-privacidade.html` | Descrição do tratamento de dados e suas limitações |
| `vendor/`, `package-lock.json` | Bibliotecas locais, licenças e versões reproduzíveis |
| `scripts/` | Servidor local, atualização de bibliotecas e build por lista permitida |
| `tests/` | Testes de utilitários, segurança, interface e servidor |
| `.github/workflows/test.yml` | CI para push e pull request |
| `.github/workflows/deploy.yml` | Validação e publicação de `dist/` no Pages a partir da `main` |
| `docs/AUDITORIA.md` | Achados, correções, riscos residuais e plano de validação |

## Tela de inicialização — versão 1.4.0

A abertura integrada tem visual clean e monocromático, com a marca da assistência em texto em destaque, boas-vindas e uma barra discreta de progresso. Ela acompanha os quatro sinais reais de preparação da aplicação e permanece visível por **10 segundos** em condições normais. O painel de terminal, a grade e as listas decorativas foram removidos.

- **Escape** libera a página sem cancelar o carregamento ou alterar o atendimento.
- Com `prefers-reduced-motion: reduce`, não há espera visual adicional.
- Erros e ausência de confirmação por 12 segundos oferecem recuperação; nunca são apresentados como sucesso.
- Diálogos de acesso/erro da aplicação têm prioridade sobre a abertura.
- A tela não instala sistema operacional, não verifica o aparelho, não autentica o operador e não coleta dados.

Arquivos: `boot.js` (ciclo de vida) e `boot.css` (visual responsivo, com a marca em texto), incluídos no build e servidos localmente. Consulte [`docs/INICIALIZACAO.md`](docs/INICIALIZACAO.md) para detalhes e verificações.

## Privacidade e comportamento atual

- O clique em enviar um laudo inicia o upload das fotos por links públicos, sem confirmação extra. Selecionar fotos não faz upload. O upload prioriza OnlyFiles com `expire=0` (retenção “Forever”, best-effort e sujeita a remoção antecipada), seguido por Tmpfiles, Litterbox e Catbox. O 0x0.st desativou uploads e não recebe novas requisições. Qualquer pessoa com o link pode acessar; obtenha autorização do titular e veja a política de privacidade. Falhas de rede/CORS não são tratadas como envio completo.
- Senha/padrão do aparelho é opcional e não entra em novos históricos, rascunhos ou links. Credenciais antigas são descartadas ao ler/exportar registros válidos; **cópias antigas no disco e em mensagens não são apagadas automaticamente**.
- Novos links usam fragmento (`#d=`), omitem a senha e não desbloqueiam abas. Links continuam contendo dados pessoais legíveis por quem os recebe; compressão não é criptografia. Links antigos com `?d=` são aceitos, mas já podem ter sido registrados pelo servidor.
- `Limpar dados locais` remove histórico, rascunho e atendimento em memória. Backups, mensagens, hospedagens antigas e outros dispositivos exigem exclusão separada.
- Backups são JSON sem criptografia: proteja os arquivos. Limites: 50 MiB, 2000 OS e validação das estruturas usadas pela interface. A importação substitui o histórico inteiro após confirmação; não faz mesclagem nem importação parcial.
- Erros de persistência impedem sucesso de gravação. Histórico corrompido não é sobrescrito silenciosamente; a importação permite recuperação com download prévio do original (que pode conter credenciais antigas).

## Limites normativos

A revisão usa WCAG 2.2, semântica HTML/WAI-ARIA e princípios de qualidade, segurança e privacidade como referência. Não é certificação ISO nem parecer jurídico. Termos de serviço, identificação fiscal, retenção, base legal e processos organizacionais precisam de validação especializada antes de produção. Leia o relatório antes de usar dados reais.

A abertura exibe somente “Bem-vindo”, mantém o subtítulo e usa um indicador circular de atividade. Em falha, os botões de recarregar e consultar a página aparecem para recuperação.

## Fluxo unificado

- Aba 2 sem o atalho laranja de ajustar valores. O botão principal sempre abre o topo da aba 3 para preencher/revisar valores, sem enviar fotos ou mensagens.
- Aba 3 com seletor de resposta e um único botão principal contextual: enviar orçamento pendente/revisado; registrar aprovação confirmada; ou enviar cancelamento e liberar devolução. O diagnóstico com fotos fica visível em botão próprio na aba 3, desativado após o primeiro envio bem-sucedido, com o mesmo padrão verde/ícone dos demais envios.
- O envio do orçamento não aprova automaticamente o serviço. Alterar valores ou pagamento invalida a aprovação, inclusive no histórico.
- Agenda de coleta/entrega identifica autor da proposta e aceite/recusa/pendência da outra parte; mudanças revogam a confirmação anterior. O envio de agendamento/comodato leva somente fotos do reserva, separado do diagnóstico e das fotos do aparelho do cliente.
- A seção de acessórios foi retirada das abas 1 e 4, das validações, dos novos links e das mensagens/PDFs; dados antigos permanecem compatíveis, mas inativos. Orçamento final exige status de agenda/comodato atualizados e situação do orçamento selecionada; aprovação confirmada abre o checkout no topo.
- Prioridades são marcadas diretamente nos defeitos da aba 2 e entram automaticamente no laudo; observações complementares continuam opcionais. A aba 4 sugere os serviços pelos itens autorizados, preserva ajustes manuais e permite restaurar a automação.
- Encerramento registra a preferência de PDF (A4/58 mm/não solicitado) e, após preparar o resumo no WhatsApp, abre a aba 5 com acesso ao formato escolhido, sem pop-up ou download automático. A avaliação mantém cinco estrelas com apresentação emoji na linha do título.
- Link técnico compara C1/C2 e usa a menor codificação autocontida, sem senha e sem encurtador externo. A redução é limitada pelos dados transportados; links legados continuam compatíveis.
- O botão dedicado de envio do checklist de saída permanece visível antes da entrega, mesmo com pendências, e informa o que falta. A mensagem leva testes, pagamento e a pergunta sobre tele-entrega/retirada na bancada; após preparar o envio, o botão mostra esse estado e uma edição permite nova preparação.
- No checkout, defeitos constatados cujas peças foram adiadas pelo cliente vêm pré-marcados como Defeito somente nas respostas vazias, com aviso explícito do motivo e revisão individual preservada. O laudo/PDF identifica os defeitos mantidos por escolha do cliente. O laudo de saída é preparado primeiro, depois vêm entrega/recolhimento e finalização. A situação do comodato fica visível após o agendamento; fotos e confirmação são exigidas somente quando houve empréstimo. Sem comodato disponível, não há lembrete de devolução nem exigência de fotos/recolhimento do aparelho reserva.
- Rotinas comuns concentram validação de diagnóstico, envio, trava de cliques, erros/janelas do WhatsApp e processamento de imagens. Formatos de PDF e documentos distintos não foram removidos como se fossem duplicatas.

Detalhes e limites dos links externos: [`docs/ENCERRAMENTO.md`](docs/ENCERRAMENTO.md).

## Novo atendimento e restauração dos links

- “Novo Atendimento” fica no topo do conteúdo da primeira aba, dentro de seu painel. Não aparece nem pode reiniciar dados nas abas 2–5. A confirmação de reiniciar o formulário foi preservada; somente a confirmação extra de envio de fotos foi removida.
- O histórico completo foi consultado após recuperar os commits anteriores ao checkout raso. As versões `ce12a37` e `a6101c2`, entre outras, usavam Catbox, Tmpfiles e 0x0.st, não Telegram/Telegraph.
- O diagnóstico real encontrou a causa do “link inválido”: o Tmpfiles agora retorna IDs alfanuméricos, antes recusados pelo código. O validador aceita esses IDs e mantém a página oficial que exibe a foto; links numéricos antigos seguem compatíveis. Upload/CORS e leitura da imagem foram testados no Chrome via GitHub Actions com imagem sintética.
- O processamento local prepara até três fotos simultâneas; a rede hospeda um arquivo por vez para evitar rajadas. Mantém a ordem e deduplica imagens iguais. Erros HTTP 5xx do Litterbox recebem uma única repetição; links Tmpfiles com nomes escapados e parâmetro de download são normalizados com validação de origem. Falhas identificam qual provedor retornou erro HTTP, timeout, rede/CORS ou link inválido, sem concluir um envio parcial como se fosse completo.
- GitHub Pages não executa proxy/backend. Se os três serviços recusarem o navegador por CORS, é necessário um provedor compatível ou backend próprio; não se deve contornar com tokens públicos, `no-cors` ou proxies abertos.

A comparação dos dez primeiros commits e os limites da validação de upload estão em [docs/INVESTIGACAO-FOTOS.md](docs/INVESTIGACAO-FOTOS.md).

## Diagnóstico real de hospedagem

O workflow manual “Diagnóstico real de fotos (imagem sintética)” testa os serviços com JPEG sem dados pessoais e verifica upload/CORS/abertura em Chrome. Os scripts `scripts/probe-photo-providers.cjs` e `scripts/probe-photo-browser.cjs` são diagnósticos opcionais, fora do build e de `npm test`. Não usar fotos de clientes como fixtures. Resultados do protocolo ficam nas anotações da execução; o build público continua limitado pela allowlist.

Ao enviar o diagnóstico, uma pendência real é identificada pelo nome e o sistema leva ao campo correto. Remover uma peça do orçamento não apaga o checklist técnico já realizado; rascunhos antigos afetados são recuperados quando há evidência válida do ajuste salvo.

### Etapas operacionais e senha de desbloqueio

As cinco abas foram padronizadas e a senha de desbloqueio é obrigatória no check-in (texto ou desenho; informe **Sem senha** em aparelho sem bloqueio), sem gravá-la no histórico, rascunho ou link técnico. O histórico organiza os status em cinco grupos, preservando os valores legados. [Guia cirúrgico por arquivo, âncoras e validação](docs/ALTERACOES-ETAPAS-SENHA.md).

### Fluxo operacional revisado

A senha agora segue no check-in para o WhatsApp oficial da assistência, sem persistência em histórico/rascunho/link e sem repetição nas mensagens ao cliente. Campos compatíveis têm placeholders. A aba 3 registra escolhas sem apagar itens do diagnóstico; cancelamento retira reparos/MO da cobrança e mantém as taxas aplicáveis. Agendamento pendente tem estado próprio. A saída usa **Relatório de Reparo e Testes**, sem modal ou substituição da aba da OS, e o PDF inclui todas as fotos disponíveis com paginação corrigida. [Guia do fluxo, limitações e validação](docs/FLUXO-OPERACIONAL.md).

As escolhas do cliente agora são geradas diretamente das marcações **Incluir no orçamento final** e da forma de pagamento. Não é preciso digitar as escolhas nem marcar outra confirmação; apenas a aprovação dos valores finais permanece separada. Dados legados são preservados.

## Pré-diagnóstico e fotos dos PDFs

- Aba 3: botão dedicado permite enviar e reenviar o diagnóstico/pré-orçamento, acima do botão de orçamento final, inclusive após restaurar o atendimento. Bloqueia apenas enquanto envia; não registra aprovação financeira.
- PDFs A4 e térmicos incluem automaticamente todas as fotos de entrada, saída, comodato e devolução. Anexos novos da OS ativa são capturados antes da geração; fotos de outras OS não são misturadas.

## Integridade dos dados e limites de segurança

- Alterar itens/preços/escolhas revoga a aprovação financeira. Alterar o checklist de saída, inclusive em lote, permite preparar novo laudo.
- O reenvio do pré-orçamento usa a revisão atual; o primeiro registro permanece preservado no histórico. Observações e prioridades revisadas são salvas.
- Fotos ainda não salvas na OS ficam no IndexedDB deste perfil de navegador. Aguarde a confirmação local antes de fechar. Bloqueio de armazenamento/quota gera aviso explícito; senha e padrão continuam fora de qualquer persistência.
- Importar backup reinicia a sessão de edição anterior. Conflitos com outra aba bloqueiam sobrescrita da mesma OS; reabra pelo histórico para carregar a revisão mais recente. Gravações de OS usam Web Locks quando disponíveis, com verificação de revisão também no fallback. Isso não cria sincronização entre dispositivos, banco transacional ou colaboração multiusuário.
- O bloqueio de abas **não se tornou autenticação**. Use perfil de navegador exclusivo, proteção de acesso do sistema operacional e backups controlados. O sistema permanece inadequado para segregação confidencial entre operadores em dispositivo compartilhado. Resolver isso integralmente exigiria uma arquitetura de autenticação/autorização fora deste front-end estático.
- A identificação foi padronizada como **CPF/CNPJ**, mantendo o cadastro existente. A confirmação fiscal e a revisão jurídica dos termos continuam sendo responsabilidade do titular.

Rastreabilidade das correções: [`docs/AUDITORIA-QA-QC-2026-12.md`](docs/AUDITORIA-QA-QC-2026-12.md).

### Desempenho do histórico

Leitura cacheada com cópias profundas, índice de busca por snapshot, cards reutilizados e paginação de 30 OS com **Carregar mais**. jsPDF/QRCode carregam apenas quando necessários ao PDF. [Implementação por tarefa, benchmarks reproduzíveis antes/depois e validações](docs/DESEMPENHO-HISTORICO.md).
