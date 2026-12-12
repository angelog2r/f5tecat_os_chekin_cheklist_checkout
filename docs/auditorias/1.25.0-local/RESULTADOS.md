# Fechamento local e preparação de produção — 1.25.0

## Decisão do responsável

Depois do layout 1.24.3, o responsável pediu executar a conferência operacional e o fechamento para produção, **sem depender de outros serviços**, deixando nuvem/login para estudo posterior. A execução não cria conta, não contrata serviço, não altera Auth/banco nem envia dados reais.

Base: aplicação `4de8ea8`, documentação `f8eaaad`. A versão 1.25.0 reúne o conjunto local já aprovado, preservando os IDs/layout e as chaves de armazenamento de produção. Publicação inicial deste registro: **em preparação, não declarar deploy concluído sem o complemento final**.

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
- Check completo inicial: **633 testes Node aprovados**, lint/formato/sintaxe/projeto, build e auditoria sem vulnerabilidades; nova rodada completa com os ajustes finais e Chromium/CI/deploy: **pendentes no registro inicial; atualizar com resultados observados**.

Logs de trabalho em `.cache/producao-local/`, não versionados. Dependências PDF/QR/CSV/XLSX são locais ao site. O workflow de produção não exige mais sucesso de gateway remoto de nuvem; as regressões sintéticas existentes de nuvem continuam testes de não regressão, não ativação de serviço.

## Publicação e proteção

- Nova versão no **endereço principal**, não apenas outro namespace de homologação, depois dos controles completos.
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
