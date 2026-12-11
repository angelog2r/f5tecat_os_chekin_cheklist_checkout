# Resposta à auditoria — correções 1.18.4

Implementação autorizada pelo responsável após a entrega do relatório original. O relatório e os hashes das evidências anteriores permanecem como registro da versão 1.18.3; não descrevem o resultado da versão corrigida.

## Achados tratados

- **F01:** reemissão sem edição não grava o histórico nem altera datas. Edições reais preservam a referência do fechamento, independentemente da data de atualização.
- **F02:** editor PDF e editor cadastral usam validação compartilhada de nome/CPF/telefones. CPF `0` continua permitido. Dados inválidos não são salvos nem geram documento; revisões e restrições financeiras continuam valendo.
- **F03:** transição de status negada restaura o valor persistido imediatamente, antes de abrir o alerta.
- **F04:** data opcional `encerradoEm` mantém o primeiro fechamento, inclusive na passagem posterior para Entregue, nos salvamentos e nas mensagens/PDFs.

## Compatibilidade e limites

- Histórico antigo não é migrado na leitura. Quando uma OS encerrada legada é alterada, fixa-se a referência antiga disponível (`atualizadoEm`, ou `criadoEm` quando ausente), sem reconstruir datas que o sistema não conhece.
- Um prazo já incorretamente deslocado por uma versão anterior não pode ser reconstruído automaticamente com segurança. Eventual correção retroativa exige conferir o fechamento real e preservar backup.
- Correção cadastral simples mantém as datas/snapshot como antes. IDs, names, chaves de storage, contador anual e rascunhos não foram trocados.
- Pagamento permanece somente consulta no PDF. Não foram criadas exigências de pagamento, confirmação extra ou novas regras de reparo parcial.
- Melhoria adicional: falha de geração mantém o editor aberto com dados preservados e permite repetir; geração concorrente é bloqueada. Conflitos reais continuam exigindo reabrir o documento, em vez de sobrescrever dados.
- As recomendações de autenticação real, criptografia, estoque de comodato e homologação externa não são falhas confirmadas corrigíveis neste patch e continuam fora do escopo. Não houve mensagem ou upload externo de teste.

## Regressões adicionadas

`tests/qaqc-garantia-pdf.test.cjs`: 20 testes cobrindo A4/58mm em quatro estados encerrados, histórico inalterado sem edições, cadastro inválido, garantia após edição/entrega, primeiro fechamento, salvamento repetido, referência legada após recarga/validação de backup, seletor recusado, falha/repetição/duplicidade do PDF e data importada inválida.

`tests/browser/qaqc-garantia-pdf.spec.cjs`: quatro cenários nos dois ambientes, com download real A4/58mm, rejeição de telefone inválido, recarga após Entregue e retorno visual após bloqueio de status.

Validação final e merge são registrados no PR correspondente, com os checks do commit efetivamente integrado. Build continua usando allowlist; este diretório e as evidências não entram no site publicado.
