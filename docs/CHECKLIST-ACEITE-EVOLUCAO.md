# Checklist de aceite — evolução F5 Tec

> **Um único sistema local — 1.26.0:** somente o endereço principal deve ser usado. O caminho antigo Dark Tech é encaminhamento, não segunda versão. A conferência explícita de dados anteriores exige backups, bloqueia identificadores conflitantes e não apaga origem/rascunhos. Homologações permanecem como arquivo histórico; não são alternativas de uso. Sem login/nuvem/sincronização nesta etapa. [Procedimento e limites](OPERACAO-LOCAL.md). As referências anteriores a dois ambientes abaixo registram o histórico de testes, não a oferta atual.

> **Continuidade sem nuvem:** quatro cenários Chromium nativos adicionais aprovados nos dois ambientes: cartão/repasse e reabertura sem duplicação; backup adulterado/cancelado; alteração concorrente em outra aba; restauração em base não vazia com cópia anterior real. Regressão completa repetida: **635 Node e 157 Chromium aprovados**, qualidade `49035569891` SUCCESS. Somente testes/documentação foram alterados, sem nova publicação. [Escopo, resultados e limites](auditorias/1.25.0-local/CONTINUIDADE.md). Login/nuvem/sincronização/portal não foram retomados.

> **Entrega local 1.25.0 publicada no endereço principal:** [abrir sistema](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/) · [Dark Tech](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/dark-tech/). Pages `49027655086` e qualidade `49027655706` SUCCESS, aplicação `a449c00`; 635 Node e 153 Chromium completos aprovados. Mantém triagem direta e ferramentas no rodapé, sem exigir conta ou serviço novo para uso local. Homologações preservadas byte a byte e recuperação dos arquivos da antiga raiz 1.18.4 verificada contra o artefato real antes do deploy. [Evidências/limites](auditorias/1.25.0-local/RESULTADOS.md) · [Guia de operação e backup](OPERACAO-LOCAL.md).
>
> **Limites mantidos:** impressora, entrega WhatsApp, crédito bancário e dados reais dos dispositivos não foram observados pelo agente. Nuvem/login/email/sincronização/perfis/portal remotos ficam para estudo posterior por decisão do responsável. Nenhuma base real foi coletada, apagada ou migrada automaticamente. Na primeira abertura, confira 1.25.0 e exporte backup completo no mesmo navegador/perfil antes de editar. As referências a entregas anteriores abaixo são histórico técnico, não substituem este estado atual.

> **Layout corrigido e publicado — [1.24.3](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.24.3/)**: equipe/nuvem e agenda/importação agora ficam dentro da Área técnica recolhível no rodapé, sem aparecer antes da triagem. 629 Node e 151 Chromium completos aprovados; Pages `49023150768` SUCCESS. Base local 1.24.2 mantida e versões anteriores preservadas. [Registro de aceite e limites](auditorias/1.24.3-layout/RESULTADOS.md). Login/email real continua por último.


> **Marco anterior — local primeiro:** cadastro/login/Supabase ficam por último, conforme decisão do responsável. **[Conjunto local 1.24.2 publicado](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.24.2/)**: jornada única local aprovada, PDF do orçamento aguardando aprovação e acesso ao PDF após Entregue corrigidos. 627 Node e 149 Chromium completos aprovados; Pages `49020082054` SUCCESS, versões anteriores preservadas. [Cenários, resultados e limites](auditorias/1.24.2-local/RESULTADOS.md). Não substitui o aceite operacional real; login/email, aparelhos físicos, WhatsApp/impressão/extrato continuam explicitamente pendentes.


Documento de requisitos e aceite. Consolida o checklist fornecido pelo responsável e os alinhamentos posteriores. **Não é uma declaração de funcionalidades já implementadas nem autoriza marcar itens sem teste.**

## Entrega técnica de referência

Conjunto 1.24.0 [publicado em homologação](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.24.0/), com [matriz de evidências e limites](auditorias/1.24.0-consolidacao/RESULTADOS.md). Pages/qualidade SUCCESS e 143 Chromium completos no CI; teste adicional de migração/retorno aprovado nos dois ambientes. O banco remoto tem 18 tabelas/RLS e aceite SQL real aprovado; gateway HTTP anônimo verificado.

Os checkboxes globais abaixo continuam sendo **aceite operacional**, não lista de arquivos existentes. Não foram marcados indiscriminadamente como concluídos: login por email de conta real, sincronização em aparelhos físicos, mensagens/impressão/extrato ainda não foram observados. A matriz distingue os blocos implementados/testados desses limites. Produção 1.18.4 e teste 1.20.0 permanecem preservados; nenhum histórico real foi enviado.

## Decisões confirmadas

### Entrada e evidências

- A abertura do check-in vai direto à triagem, sem painéis de equipe, conta/cache ou agenda/importação no topo. Essas ferramentas ficam dentro da Área técnica recolhível já existente no rodapé; o recolhível é organização visual, não nova barreira de autenticação.

- A aba 1 atende tanto ao preenchimento presencial pela assistência quanto ao check-in remoto do cliente pelo link do WhatsApp.
- O check-in remoto registra uma solicitação/pré-check-in; não confirma recebimento físico do aparelho, não libera bancada e não concede acesso técnico.
- As 13 perguntas mencionadas no escopo são de identificação/triagem de entrada. O mapeamento das perguntas deve ser conferido na implementação; não é autorização para reduzir os testes funcionais de bancada existentes, inclusive os 19 do perfil PC/Notebook.
- IMEI/série será identificado pela foto já existente no diagnóstico; não exigir ou oferecer campo digitável adicional. Preservar dados textuais anteriores por compatibilidade, sem prometer leitura automática da foto ou busca textual por OCR.
- Smartphone permanece padrão. Tipo vem antes de marca/modelo/cor. Troca de tipo atualiza checklist e rótulos de fotos sem recarregar, preservando as regras de compatibilidade dos dados.
- Respostas e fotos confirmadas de entrada/saída devem permanecer vinculadas à OS como evidências; alterações posteriores no cadastro do aparelho não reescrevem atendimentos anteriores.
- Senha/padrão mantém a proteção atual: em memória para preparar a mensagem à assistência, fora de histórico, rascunho, link técnico e backup. Congelar evidências não autoriza persistir credenciais.

### Orçamento, pagamento e caixa

- **Aprovar orçamento autoriza o serviço; não significa pagamento nem baixa financeira.**
- O fluxo padrão é quitação na entrega por **Pix, dinheiro ou cartão**. Transferência e boleto não fazem parte desta entrega.
- Cartão em até 18x, na mesma administradora e conforme aprovação da maquininha, vale para celular e notebook.
- Transação aprovada na maquininha quita o cliente pelo total cobrado. Não gera 18 cobranças, 18 recebimentos parciais nem dívida parcelada do cliente com a assistência.
- Segundo a operação informada pelo responsável, o repasse do cartão ocorre de uma vez em até um dia útil. Essa previsão não comprova crédito em conta: repasse previsto e valor efetivamente recebido devem ser distintos.
- Enquanto não creditado, o valor do cartão é a receber da operadora, não do cliente. O saldo de caixa considera entradas efetivas e despesas reais; taxas da operadora devem ser tratadas sem duplicidade.
- Acréscimo do orçamento cobrado do cliente e taxa efetiva da operadora não são automaticamente a mesma coisa. Não alterar as taxas/cálculos atuais por suposição.
- “Quem falta pagar” mostra dívida do cliente, sem saldo negativo e sem incluir cliente cujo cartão já foi aprovado pelo total.
- Recebimento parcial/entrada e restante depois não será criado como fluxo padrão. A solicitação antiga de teste parcial → total foi substituída pelo teste de quitação na entrega.
- Preservar registros financeiros legados eventualmente existentes; não apagar ou converter recebimentos anteriores durante a evolução.
- Não introduzir bloqueio novo de conclusão técnica/entrega por pagamento sem decisão explícita do responsável. O momento operacional esperado de quitação não autoriza, por si só, criar uma trava no software.

### Comodato e regras permanentes

- O aparelho cedido é próprio da F5 Tec, pronto para uso e disponibilizado somente com autorização da assistência. Solicitação do cliente não garante disponibilidade.
- Controle por descrição e fotos de entrega/condição/devolução, sem cadastro dedicado de estoque ou identificação exclusiva obrigatória. Preservar compatibilidade dos dados legados.
- PC/Notebook não recebe oferta de aparelho reserva; telebusca, coleta e entrega continuam disponíveis.
- Garantia do fechamento +90 dias; reimpressão, atualização cadastral ou passagem para Entregue não reiniciam o prazo.
- WhatsApp de fechamento contém histórico de atendimento, não apenas resumo.
- Marca de apresentação: **F5 Tec**, sem H. Não renomear IDs, chaves de armazenamento ou outros contratos técnicos para alterar a apresentação.
- Usar conceitos funcionais de referência sem copiar código, marca ou design de outro produto.

## Como registrar o aceite

Em cada entrega, copiar os itens aplicáveis para um registro próprio, sem apagar os resultados anteriores. Usar:

| Campo | Preenchimento obrigatório |
| --- | --- |
| Versão / commit | Código efetivamente testado |
| Item / cenário | O que foi executado, incluindo pré-condições |
| OS | Identificador fictício, sem dados de cliente real |
| Ambiente | Local, homologação ou produção; navegador/dispositivo |
| Resultado | Aprovado, falhou, não testado ou não implementado |
| Evidência | Teste/log/captura/arquivo e resultado observado |
| Limitações | Mocks, rede externa bloqueada, aparelho não físico, integração não exercitada |

- Marcar `[x]` somente depois de observar o resultado esperado funcionando com OS de teste.
- Código existente, build aprovado ou checkbox visível não bastam para aprovar uma jornada.
- Testes locais não comprovam publicação, entrega WhatsApp, retenção de fotos, repasse financeiro real ou sincronização em aparelhos físicos.
- Backup completo só é aprovado depois de exportar, restaurar em contexto isolado e conferir registros e arquivos necessários.
- Regressões continuam obrigatórias em todas as fases; uma aprovação histórica não substitui o reteste após mudança relevante.
- Textos auxiliares não alteram silenciosamente decisões confirmadas. Divergências devem ser apontadas; mudança de regra exige decisão explícita do responsável.

## 1. Reteste dos defeitos do QA v1.18.2

As correções já constam da base 1.18.4. Reteste **local** do código 1.19.0 aprovado com OS sintética nos dois ambientes; [resultados, manifesto e limitações](auditorias/1.19.0-aparelho/RESULTADOS.md). Não equivale a homologação em produção.

- [x] OS cancelada por recusa de orçamento fecha com “funcionando plenamente? = Não”, registrando recusa e estado real, sem omitir as demais guardas.
- [x] Telefone editado em OS salva persiste após recarga e aparece no histórico correspondente; conferir também o histórico agregado do cliente quando esse recurso existir.

## 2. Fase 1 — operação sem depender da nuvem

Complementos locais 1.23.0: assinatura desenhada opcional, evidências/termos congelados, backup unificado e complementos financeiros. **574 Node/JSDOM, 139 Chromium completos e 18 retestes finais aprovados**, sem publicação e sem declarar a entrega integral. [Cenários e limitações](auditorias/1.23.0-consolidacao/RESULTADOS.md). O conjunto foi posteriormente integrado e publicado em 1.25.0; os checkboxes globais abaixo permanecem como aceite do responsável, não como ausência de implementação. [Evidência técnica consolidada](auditorias/1.25.0-local/RESULTADOS.md) e [testes adicionais de segurança operacional](auditorias/1.25.0-local/CONTINUIDADE.md).

- [ ] Aparelho na OS: tipo (Smartphone padrão / PC-Notebook / Tablet / Outro), marca, modelo, IMEI/série, cor, acessórios, estado de entrada, fotos e histórico; senha/padrão conforme proteção definida acima.
- [ ] A mesma aba 1 funciona no preenchimento presencial e no check-in remoto; solicitação remota não confirma recebimento físico nem acesso técnico.
- [ ] Trocar tipo muda checklist e rótulos de fotos sem recarregar; PC não oferece aparelho reserva.
- [ ] Conferir o mapeamento das 13 perguntas de identificação/triagem e congelar respostas/checklists de entrada e saída com fotos na OS, sem reduzir o protocolo técnico existente. [Mapa explícito local 1.24.0](MAPEAMENTO-TRIAGEM.md): 6 informações + 7 respostas condicionais, com 25/19 itens de bancada preservados. Jornada técnica integrada aprovada na entrega local; aceite operacional do responsável não observado.
Registro parcial local de etapas/parada/prazo: [cenários e limitações](auditorias/1.19.0-operacao/RESULTADOS.md). Etapas são normalizadas a partir do status existente, sem pular o protocolo. Painel, financeiro e jornada técnica integrada foram entregues posteriormente; o registro 1.19.0 é histórico.

- [ ] Etapas: Recebido, Em análise, Aguardando aprovação, Aguardando peça, Em reparo, Pronto e Entregue, mantendo compatibilidade com os status legados.
- [ ] Parada paralela à etapa, com motivo e início, contador de dias, prazo e atraso derivado; registrar entrada em etapa e conclusão.
- [ ] Painel com filtros, busca e quadro por etapa com contagem e valor; filtro “sem receber” integrado na fase Financeiro. **Parte operacional validada localmente em 1.20.0**, com [evidências](auditorias/1.20.0-painel/RESULTADOS.md); filtro financeiro e jornada técnica integrada incluídos nas entregas posteriores; permanece o aceite operacional do responsável.
- [ ] Catálogo de serviços/peças com descrição, preço padrão, foto e ativo/inativo; sem estoque nesta fase. **Implementação local 1.21.0 validada**, foto por URL HTTPS sem upload novo; [escopo e limitações](auditorias/1.21.0-catalogo/RESULTADOS.md). Publicado posteriormente no conjunto 1.25.0; homologação operacional pelo responsável não observada.
- [ ] Itens da OS com quantidade, preço, desconto e total correto.
- [ ] Orçamento corresponde à OS aguardando aprovação; PDF disponível. Resposta persistida por link público depende da fase de nuvem.
- [ ] PDF da OS com logo, itens, termos e captura de assinatura; não apresentar assinatura desenhada como assinatura digital autenticada.
- [ ] Exportação livre em planilha e backup completo restaurável, com restauração e conferência em teste.

## 3. Financeiro — autorizado, com regras reconciliadas

Em 1.23.0, filtro sem receber integrado, exclusão individual protegida, correções de erros de escrituração auditadas e conciliação explícita do crédito de cartão legado, além do backup completo. **Não são estornos bancários reais nem comprovam conciliação com extrato de produção.** [Registro local](auditorias/1.23.0-consolidacao/RESULTADOS.md).

Implementação local inicial 1.22.0 com cenários de quitação/repasse/manuais e caixa aprovados; [resultados e limitações](auditorias/1.22.0-consolidacao/RESULTADOS.md). O ciclo técnico completo, backup e restauração foram validados depois e o Financeiro local foi publicado na 1.25.0. Os itens globais continuam sem aceite físico de pagamentos/extratos pelo responsável.

- [ ] Recebido efetivo, despesas reais e saldo do mês, navegando por período.
- [ ] “Quem falta pagar”: cliente, total, já pago e falta pagar, sem saldo negativo; orçamento aprovado sozinho não quita a OS.
- [ ] Registrar quitação na entrega por Pix, dinheiro ou cartão em até 18x; cartão aprovado quita o cliente pelo total, com repasse da operadora separado e sem lançamento duplicado.
- [ ] Cartão aprovado deixa de aparecer como dívida do cliente, mesmo antes do repasse; repasse previsto não aumenta o caixa efetivo automaticamente.
- [ ] Registrar data e forma do pagamento e conferir cenários de orçamento aprovado sem pagamento, quitação Pix/dinheiro e cartão aprovado com repasse posterior.
- [ ] Lançamento manual de receita e despesa com valor, categoria, data, forma, observação e vínculo opcional com cliente/OS.
- [ ] Pagamento da OS alimenta o Financeiro automaticamente; repetição de clique, recarga ou sincronização não duplica o lançamento.
- [ ] Relatório por período: recebido x despesas, ticket médio, formas, ranking de serviços/peças e exportação em planilha; explicitar a base de cada indicador.

## 4. Fase 2 — nuvem

Implementação local 1.24.0 em validação: autenticação REST em memória, caches isolados, 18 tabelas/RLS/RPCs, revisão/recibos/filas/journals, portal, membros, conversa separada, agenda CSV/XLSX e bases. **Migração remota aplicada e aceite SQL/RLS transacional aprovado; gateway HTTP anônimo e publicação isolada aprovados; login HTTP real ainda pendente.** [Contrato, limites e ativação](NUVEM-OPERACAO.md). Os itens de aceite permanecem abertos; prova local com PGlite e rede adaptada não é backend publicado.


- [ ] Login e sincronização celular/computador na mesma conta, sem perder check-in, vistoria, orçamento, check-out, histórico ou WhatsApp de fechamento.
- [ ] Migração com backup, conferência e possibilidade de retorno, sem apagar a base local por simplesmente ativar a nuvem.
- [ ] RLS em todas as tabelas e isolamento de conta/empresa; chave secreta nunca no frontend ou no repositório.
- [ ] Clientes, aparelhos, OS, itens, pagamentos, fotos, documentos, checklists, comentários e eventos de etapa vinculados corretamente.
- [ ] Link público por OS com token: acompanhar, aprovar, comentar e avaliar; valores ocultáveis sem enviá-los indevidamente ao navegador do cliente.
- [ ] Comentário interno NÃO aparece no link, na resposta pública da API nem em documento destinado ao cliente.
- [ ] Termos da empresa acompanham OS/PDF/link como snapshot versionado.
- [ ] Administrador com acesso total; Técnico sem Financeiro/configurações; Atendente sem excluir/configurações, com recebimento permitido. Restrições efetivas no backend, não apenas botões ocultos.
- [ ] Avisos internos de OS parada/atrasada e importação de clientes CSV/XLSX com mapeamento de colunas.

## Regressões obrigatórias em qualquer fase

- [ ] Comodato próprio da F5 Tec, autorizado e descrito com fotos, sem controle dedicado de estoque/unidade exclusiva.
- [ ] Garantia do fechamento +90 dias preservada em edição, PDF e Entregue.
- [ ] Fechamento WhatsApp como histórico de atendimento, sem alegar entrega de mensagem não comprovada.
- [ ] PC sem reserva; Smartphone padrão; telebusca/coleta/entrega preservadas.
- [ ] Nome, CPF 0, telefones, revisões, contador de OS, fotos e recuperação continuam compatíveis.
- [ ] Aprovação de orçamento, pagamento do cliente e repasse da operadora permanecem eventos distintos.
- [ ] Marca de apresentação “F5 Tec”, sem H.

## Critério integrado final

- [ ] Abrir OS completa com cliente/aparelho e evidências; mover etapas; marcar parada com motivo; verificar prazo/atraso; gerar orçamento PDF; aprovar orçamento sem registrar pagamento automático; quitar na entrega; conferir Financeiro e repasse de cartão sem duplicidade; concluir preservando garantia/histórico; exportar e restaurar; sincronizar celular/computador sem perda de dados.

## Publicação por etapa

- [ ] Conferir itens aplicáveis com OS de teste e registrar limitações; controles completos aprovados antes do merge.
- [x] Confirmar deploy concluído e versão na página pública antes de declarar a entrega publicada. Produção local 1.25.0, Pages `49027655086` SUCCESS; principal/Dark Tech e config públicos conferidos, homologações preservadas e recuperação testada contra o artefato anterior real.
- [x] Enviar ao responsável o link atualizado, com versão e resumo do que foi realmente entregue; separar pendências e recomendações. Entrega 1.25.0 comunicada com links principal/Dark Tech, instruções de backup e limites físicos/remotos explícitos.

Este checklist não autoriza estoque, cobrança automática, emissão fiscal ou outras evoluções futuras por antecipação. A implementação deve ocorrer em etapas verificáveis, respeitando as decisões acima.
