# F5TEC — laboratório Dark Tech

> **Ajustes atuais:** menu de etapas na Área técnica recolhida no rodapé; nenhuma etapa com revisão extra; orçamento inteiro em uma página; recusa retorna à edição sem envio; aviso de rascunho no fim e links das fotos no fim da mensagem. Estas melhorias também estão na principal, mas os dados de cada uma continuam separados.

> **Após a promoção:** a principal na raiz agora também usa Dark Tech e o guia. Seus dados reais mantêm os namespaces originais; os deste laboratório continuam separados. As notas abaixo registram a criação e evolução da cópia, não a manutenção do visual antigo em produção.

Cópia experimental independente da versão original, tomada do commit `d67f6fb1d7f2271ad46458be85f6bab2ebf87785` (PR #31). A raiz continua sendo o sistema original; não há redirecionamento, importação nem migração automática dele para a cópia.

## Ver e comparar

```sh
npm ci
npm run preview:dark-tech
# Abre /dark-tech/ na porta 5181; /index.html mostra a original.
# PORT permite escolher outra porta. Servidor vinculado a 0.0.0.0.
```

`npm start` também serve `/dark-tech/`, preservando a raiz original. Após eventual publicação, o caminho será `https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/dark-tech/`. Criar a cópia não publica esse endereço: depende de integração/deploy posterior.

## Organização

- Snapshot dos HTML, scripts, CSS-base, logo e bibliotecas locais em `dark-tech/`. Sem CDN, fontes remotas ou dependências novas.
- `dark-tech.css` sobrepõe somente o visual da cópia: grafite, verde menta, ciano, grade sutil, cabeçalho editorial e formulários responsivos. Inclui abas, checklists, orçamento, histórico, diálogos, calendário, boot e política. PDFs continuam claros e adequados para impressão.
- `index.html` tem cabeçalho experimental, aviso de separação, link explícito para a original e folha do tema. IDs/names e fluxo das cinco abas permanecem intactos.
- `config.js` mantém regras de negócio, contato e bloqueio visual; somente edição/versão, namespaces locais e endereço base dos links técnicos diferem. Links gerados ficam na cópia, incluindo prévias em subdiretórios.
- `rascunho-fotos.js` usa um banco IndexedDB próprio. Nenhum registro da original é copiado automaticamente.
- `script.js`, `utils.js`, `boot.js` e as bibliotecas são snapshots funcionais; alterações futuras da raiz **não atualizam a cópia automaticamente**. Reaplicar correções de segurança nas duas versões e reexecutar testes. O comando vendor padrão atualiza apenas a raiz; ao atualizar dependências, sincronizar também o vendor desta cópia e suas licenças.

## Isolamento operacional (não de segurança)

| Dado | Original | Dark Tech |
| --- | --- | --- |
| Histórico e contador anual | `f5tec_os_history_v1` e derivados | `f5tec_darktech_os_history_v1` e derivados |
| Rascunhos, posse, sessão e geração | `f5tec_os_rascunho_v1` e derivados | `f5tec_darktech_os_rascunho_v1` e derivados |
| Fotos temporárias IndexedDB | `f5tec_fotos_rascunho_v1` | `f5tec_darktech_fotos_rascunho_v1` |

Limpar dados dentro de uma versão não limpa a outra. **Apagar todos os dados do site no navegador remove ambas**, pois compartilham a origem. Isso não é sandbox de segurança: JavaScript da mesma origem pode tecnicamente acessar os dois namespaces. Para isolamento de confiança seria necessário outro domínio/origem.

A cópia não é um simulador: WhatsApp, uploads públicos, exportação/importação e geração de PDF continuam funcionais. Use dados sintéticos para avaliar o visual. Um backup pode ser importado manualmente, mas isso não mantém sincronização com a original. Números podem coincidir entre versões: não operar ambas como produção ao mesmo tempo sem um plano de identificação e migração. O teste não dispara uploads nem mensagens reais.

## Validação

- Node: namespaces distintos, contato/regras preservados, sintaxe dos scripts e IDs/names preservados; allowlist e servidor com caminhos em subdiretório.
- Playwright: cinco abas de 320 a 1440 px, axe, foco e modal; salvar/limpar original e cópia sem cruzar históricos/rascunhos/fotos; JPEG local, PDFs A4/58mm com jsPDF real, links técnicos no caminho da cópia e política temática.

```sh
npm run check
npm run test:browser
npm run build
```

A allowlist inclui explicitamente os arquivos públicos da cópia; este README, testes e arquivos internos continuam fora da publicação. O build não substitui arquivos raiz pelos da experiência.

Validação desta implementação: **331/331 testes Node** e **31/31 testes Chromium** aprovados, incluindo as regressões da versão original. Build aprovado; comparação confirmou que HTML/CSS/JS/configuração, política, logo e bibliotecas da raiz não foram alterados. A prévia não implica publicação nem merge.

## Dark Tech / 02 — fluxo guiado

A cópia agora abre **uma pergunta por vez** no cadastro, na vistoria e no checkout; o orçamento fica inteiro em uma página. `fluxo-guiado.js` é uma camada de apresentação local; não substitui as regras de negócio de `script.js`.

- Voltar/Continuar e Enter em campos simples; textarea mantém Enter para nova linha. Não há avanço automático ao escolher uma resposta, evitando toques acidentais e mantendo a revisão da escolha.
- A lista de perguntas se adapta às condições reais (Tele-Busca, comodato, cartão/troco, recebimento físico e entrega). Rótulos de fotos indicam a etapa. Calendário e padrão de desbloqueio continuam como widgets próprios.
- Resumos, itens editáveis, ferramentas e envios são tarefas/telas de conferência, não fragmentados em campos que perderiam seu contexto. O histórico permanece como lista pesquisável, não como questionário.
- Neon em foco/seleção: verde para respostas positivas, vermelho para negativas e âmbar para indefinidas. Cor não é o único indicador: resposta, seleção nativa e borda continuam presentes. Sem efeitos piscantes ou animação obrigatória; respeita movimento reduzido e cores forçadas.
- Não há mais tela de revisão: o botão original fica disponível na última pergunta, sem passo de conclusão adicional. Não duplica senha, fotos ou valores pessoais em resumos. Envios/aprovações continuam **explícitos**, nos botões originais; navegar não envia nem aprova.
- A ocultação do guia **não dispensa validação**: a cópia diferencia visibilidade de negócio da apresentação, valida campos que estão em outras perguntas e revela a primeira pendência quando necessário. Campos ocultos por regra de negócio continuam fora da validação como antes.
- Voltar não limpa respostas. Trocar uma condição mantém o comportamento de negócio existente (por exemplo, desativar Tele-Busca limpa os dados de coleta, como já fazia). Novo Atendimento continua com confirmação. Avisos de bloqueio/cancelamento e o comando de reiniciar não são omitidos pelo guia.
- A posição atual é temporária por aba; recarregar volta à primeira pergunta com os dados válidos do rascunho, sem persistir a senha nem criar outro armazenamento. Carregar outra OS/Novo Atendimento reinicia a posição do guia.
- Todo o HTML funcional continua disponível se o script do guia não carregar. O guia não contorna senha de abas, bloqueio físico da bancada, aprovação financeira ou exigências do encerramento.

Regressões em `tests/browser/dark-tech-guiado.spec.cjs`: cadastro completo com navegação, validação de CPF e campos ainda não exibidos, Enter sem envio implícito, condicionais/calendário, neon, reinício confirmado, bloqueios, cartão/PIX e acessibilidade/reflow nas cinco abas. A versão original da raiz não recebe alterações.

Validação da rodada / 02: **331/331 testes Node e 39/39 testes Chromium** aprovados, incluindo oito cenários específicos do guia e as regressões da original. Build e auditoria npm aprovados, sem novas dependências. Não foram realizados uploads ou mensagens externos reais nos testes.
