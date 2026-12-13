# Entrega local consolidada em produção — 1.25.0

> Continuidade posterior, sem mudar ou republicar a aplicação: [testes nativos de cartão e proteção de restauração](CONTINUIDADE.md). Os totais abaixo pertencem à publicação original.

## Decisão do responsável

Depois do layout 1.24.3, o responsável pediu executar a conferência operacional e o fechamento para produção, **sem depender de outros serviços**, deixando nuvem/login para estudo posterior. A execução não cria conta, não contrata serviço, não altera Auth/banco nem envia dados reais.

Base: aplicação `4de8ea8`, documentação `f8eaaad`. A versão 1.25.0 reúne o conjunto local já aprovado, preservando os IDs/layout e as chaves de armazenamento de produção. O registro começou como preparação; o fechamento observado está abaixo. **Publicação controlada concluída**, sem afirmar aceite físico nem remoto.

## Aceite técnico local consolidado

| Bloco | Evidência / distinção |
| --- | --- |
| Triagem, aparelho, fotos, evidências e protocolos | Regressões de entrada guiada, PC, comodato, acessórios e snapshots; não exigem OCR/campo digitável de IMEI |
| Operação/painel/catálogo | Etapas, prazos, parada/retomada, filtros, CRUD/cópia e descontos testados; sem estoque |
| Orçamento/PDF/termos/assinatura | PDF aguardando aprovação e após Entregue; garantia preservada; assinatura desenhada não é identidade autenticada |
| Financeiro | Aprovação distinta de quitação; Pix/dinheiro/cartão, crédito da operadora separado, manuais e correções auditáveis; não efetua transações bancárias |
| Exportação/backup | CSV protegido; backup completo e restauração isolada com fotos/documentos/bases e contador; limites no guia local |
| Layout público | Ferramentas de equipe/agenda no recolhível do rodapé; cliente abre direto na triagem |
| Funcionamento sem serviços novos | Teste nativo adicional com HTTPS externo bloqueado, sem stubs de PDF/QR/fotos/download: quitação Pix/dinheiro, PDFs A4/58 mm, CSV e restauração |
| Recuperação da publicação | Publicador próprio guarda raiz antiga em arquivos neutros `.snapshot`, verifica contratos de storage e hashes, mantém homologações; restauração de arquivos ensaiada antes de publicar |

Os itens acima são aceite **técnico** com dados sintéticos. Não marcam automaticamente o aceite físico ou a nuvem do checklist mestre.

## Controles observados na preparação

- `tests/publicacao-local.test.cjs`: **5 testes aprovados**; preservação/retorno byte a byte, confirmação de backup de dados separado, recusa de destinos destrutivos, arquivos indevidos/links, corrupção/traversal, troca de chaves e asset alterado com URL de cache antiga.
- `tests/browser/operacao-local-sem-servicos.spec.cjs`: **2 Chromium nativos aprovados**, 1,6 min, principal/Pix e Dark Tech/dinheiro; rede externa bloqueada, PDFs com QR local real, CSV, backup completo e restauração em contexto vazio. Pré-condição é uma OS legada sintética; o histórico é aberto pelo orquestrador ES público intacto, não com senha real nem alteração/instrumentação do arquivo servido.
- Ensaio inicial do smoke de produção: **PASS** principal/Dark Tech, base legada sintética intacta e exportação completa sem serviços. Neste primeiro ensaio local a raiz 1.18.4 foi **reconstruída do Git `db56853`**, com homologação sentinela: não é a cópia do artefato publicado. O download local do artefato falhou por EOF de rede; não foi repetido como se tivesse sido obtido. O CI deve conferir contra o **artefato real** de Pages `49023150768` antes do novo deploy.
- Revisão pré-publicação identificou o CSS do recolhível alterado desde 1.18.4 mas ainda com query `v=6`. Foi atualizado para `v=7`, com guarda no publicador contra scripts/CSS alterados que reutilizem a mesma URL de cache. Primeira tentativa Pages `49026214354` cancelada deliberadamente antes de publicar para incluir esta proteção.
- Conferência visual adicional com PDFs nativos e renderizador PDFium: A4 210 × 297 mm, térmico 58 × 400 mm por página. Identificada e corrigida sobreposição dos rótulos longos do diagnóstico no A4: largura do rótulo em negrito passa a determinar início/quebra do valor. Regressão de coordenadas e margem direita aprovada (17 testes de fotos/PDF). Tentativa Pages `49026849718` cancelada antes da publicação para incorporar a correção. Fotos neste ensaio são pixels sintéticos, não evidência de legibilidade de fotos reais.
- Código final `a449c00`: **635 testes Node aprovados** (369,3 s), lint/formato/sintaxe/projeto, build e auditoria sem vulnerabilidades. Cinco regressões do publicador e 17 de fotos/PDF incluídas nesse total. Os dois Chromium nativos sem serviços foram repetidos após o ajuste do PDF: **2 aprovados, 1,6 min**. Ensaio final com origem reconstruída também aprovado; não substitui a verificação do artefato real no CI.
- **Pages [49027655086](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/49027655086): SUCCESS**, aplicação `a449c005b862c4ebb8bd01d063f59862ce7c7aa3`. **153 Chromium completos aprovados, 13,9 min** (anotação do check `150803914818`); check, vendor, auditoria, build, preparação/recuperação e deploy verdes.
- **Qualidade [49027655706](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/49027655706): SUCCESS**, mesmo commit, **153 Chromium aprovados, 13,8 min** (anotação `150803906349`). Logs completos remotos não foram baixados localmente por EOF do host de logs; conclusões/etapas e contagens foram verificadas pela API/checks.
- A etapa de preparação passou usando o **artefato real de Pages `49023150768`**, exigido no workflow; preservação byte a byte das homologações, recuperação da raiz anterior, hashes da raiz nova e smoke nativo principal/Dark Tech aprovados antes do deploy. Isso encerra a pendência do ensaio local reconstruído, sem reclassificá-lo como artefato real.
- Conferência HTTP pós-publicação: [principal](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/) e [Dark Tech](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/dark-tech/) retornaram 1.25.0, sem título de homologação; `config.mjs` confirmou versão/chaves originais; manifesto público de recuperação retornou 1.25.0 e hashes. A [homologação 1.24.3](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.24.3/) continuou com título TESTE 1.24.3 e versão própria. Esta conferência HTTP não executa o armazenamento de aparelhos dos usuários.

Logs de trabalho em `.cache/producao-local/`, não versionados. Dependências PDF/QR/CSV/XLSX são locais ao site. O workflow de produção não exige mais sucesso de gateway remoto de nuvem; as regressões sintéticas existentes de nuvem continuam testes de não regressão, não ativação de serviço.

## Publicação e proteção

- Nova versão publicada no **endereço principal**, não apenas outro namespace de homologação, depois dos controles completos.
- Workflow passa a ser manual, com confirmação exata de versão e guarda do ID da publicação anterior. Um push ou merge sozinho não substitui mais o site nem apaga as homologações.
- Cópia pública dos arquivos anteriores, verificação de integridade e retorno em diretório separado. Nenhum histórico real é coletado pelo deploy. Chaves de histórico/rascunhos/fotos são conferidas contra o config anterior, sem executar esse config no publicador.
- **Backup do código não é backup dos dados dos usuários**; o agente não acessa armazenamento de aparelhos. A primeira ação operacional recomendada é conferir a lista no mesmo navegador/perfil e exportar backup completo antes de editar.
- O retorno de código não converte dados novos para o formato antigo. Não autoriza editar registros recentes numa versão que possa descartar campos novos. Procedimento e advertências em [Operação local](../../OPERACAO-LOCAL.md).

## Pendências explicitamente não executadas

| Item | Estado |
| --- | --- |
| Impressão física A4/58 mm | Arquivos gerados/testados; impressora/driver/margens reais não observados |
| Recebimento WhatsApp e fotos | Mensagens/compartilhamento têm regressões; entrega do outro lado não observada nesta rodada |
| Crédito bancário/maquininha | Escrituração e cálculos testados; nenhuma transação ou extrato real acessado |
| Dados reais já existentes nos aparelhos | Nenhuma base foi acessada/importada; conferir e exportar no dispositivo antes de edição |
| Login/email/sincronização/aparelhos reais/perfis e portal remotos | Adiados por decisão expressa; não bloqueiam a entrega local |

Portanto, a parte técnica local e a publicação podem ser entregues, mas seria incorreto dizer que o agente fez as conferências físicas do item 2. O usuário foi informado dessa distinção antes da execução.
