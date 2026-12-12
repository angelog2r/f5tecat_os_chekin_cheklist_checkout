# Homologação pública de teste — F5Tec 1.20.0

> **Publicado e conferido:** [Abrir homologação 1.20.0](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.20.0/). Deploy `48979785998` concluído com sucesso. O site principal permanece 1.18.4. As prévias de sandbox descritas abaixo são histórico e não devem ser usadas como acesso principal.



Use o endereço público acima. Para carregar dados fictícios, baixe [OS-DEMO.json](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.20.0/OS-DEMO.json) e importe somente no histórico de teste vazio.

### Histórico das prévias temporárias (substituídas pelo endereço público)

As seguintes prévias locais deixaram de ser o acesso recomendado:

- **TESTAR AGORA — painel e operação 1.20.0**, porta **5185**: opção mais recente, com painel, filtros, contagem/valores, aparelho e operação.
- **TESTAR AGORA — homologação estável 1.19.0**, porta **5184**: cópia anterior, sem painel, mantida se você já começou seu teste nela.

São cópias congeladas de builds validados. Os trabalhos seguintes não substituem silenciosamente a cópia que você está usando. Cada endereço possui armazenamento próprio: para levar seus testes de uma prévia à outra, exporte/importe um backup manualmente; não há sincronização automática.

**Não é o site público e ainda não contém todos os blocos.** A prévia é temporária e depende deste ambiente em execução. O endereço de homologação tem armazenamento próprio: o histórico do site público não aparece automaticamente nela, e testar ali não sincroniza com o público. Não use a prévia como única cópia de dados.

## Teste rápido do histórico

1. Abra a prévia vazia e entre na aba 5 usando o acesso normal da assistência. A senha do atendimento do aparelho não é a senha de acesso técnico.
2. Opcionalmente, importe [OS-DEMO-1190.json](OS-DEMO-1190.json), disponível junto deste guia. O mesmo arquivo funciona nas duas prévias. Ele contém três OS fictícias, sem telefone, senha ou fotos reais. **Importar substitui o histórico do destino**: faça isso somente na prévia vazia, não no sistema em uso. Se já houver dados de teste que queira conservar, exporte um backup antes.
3. Confira as OS de demonstração:
   - `2026-9901`: Em análise, com prazo vencido conforme o relógio do navegador.
   - `2026-9902`: Aguardando peça, com parada ativa.
   - `2026-9903`: Em reparo, sem prazo e sem parada.
4. Em **Prazo, parada e eventos**, altere/salve o prazo, registre um motivo e retome a parada. Confira que a etapa não mudou apenas por parar/retomar.
5. Recarregue a página e confira os dados no histórico. Mude um status permitido e veja a etapa/evento correspondente.
6. Exporte um backup dos testes. Para conferir restauração, use outra janela/perfil isolado da **mesma prévia**, importe o arquivo e compare as OS. Isso testa importação manual, não sincronização.

As OS de demonstração não são atendimentos completos homologados: não têm fotos nem checklists concluídos, e não devem permitir pular as conferências de encerramento. A indicação legada de aprovação significa apenas autorização do orçamento, não pagamento.

## Teste do painel — homologação pública 1.20.0

Depois de importar as três OS fictícias na prévia vazia:

1. Confira **3 OS** e **R$ 600,00** de valor registrado. Isso não significa pagamento ou recebimento de dinheiro.
2. Abra **Quadro por etapa**. Confira uma OS Em análise (R$ 100), uma Aguardando peça (R$ 200) e uma Em reparo (R$ 300).
3. Clique numa etapa e combine com o filtro de situação, por exemplo parada ativa ou atrasada. As contagens do quadro usam a base da busca/status; os filtros de etapa/situação refinam a lista.
4. Experimente a busca e o filtro de status. **Limpar busca e filtros** deve restaurar a visão sem editar as OS.
5. Se criar mais de 30 registros de teste, confira que as contagens abrangem a base inteira, não só a primeira página.

## Teste da entrada

Na aba 1, use nome fictício, CPF `0` e somente dados de teste. Depois de tipo, marca, modelo e cor, confira estado/acessórios opcionais. **Não há campo digitável de IMEI/série**; a foto no diagnóstico continua sendo o meio de identificação. PC/Notebook mantém os 19 testes e não oferece reserva.

## Atenção a ações externas

A prévia usa o código real, não um simulador de mensagens ou uploads. **Não envie mensagens ou fotos reais durante o teste.** Abrir WhatsApp pode preparar uma conversa real; conferir a tela não é autorização para enviar. O envio explícito de laudo pode hospedar fotos em terceiros. Links técnicos gerados ainda seguem a URL oficial configurada e não demonstram os recursos novos no site público antigo.

As três OS fornecidas não têm telefone justamente para evitar envios acidentais. Não informe senha real de aparelho nem importe a base real inteira para experimentar.

## O que está disponível agora

- Estado/acessórios da entrada; IMEI/série pela foto, sem nova digitação.
- Etapas normalizadas compatíveis com os status existentes.
- Parada, motivo, início, retomada, prazo e atraso.
- Persistência local e backup/importação desses dados.
- Na 1.20.0: painel, contagem/valor e filtros operacionais.

Catálogo, demais complementos locais, Financeiro completo, nuvem, permissões e portal continuam no plano de execução. Não estão todos disponíveis nesta cópia. A homologação integrada final será separada dos testes parciais.

## Como relatar um problema

Informe o número da OS fictícia, ambiente **prévia 5184 ou 5185**, indicando qual usou, passos, resultado esperado e o que ocorreu. Pode anexar captura sem dados reais. Diga também se recarregou a página e se o problema acontece na raiz ou no Dark Tech.
