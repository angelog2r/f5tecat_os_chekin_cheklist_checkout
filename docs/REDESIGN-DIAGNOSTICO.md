# Diagnóstico inicial de produto e redesign

## Inventário comprovado

O fluxo público reúne check-in guiado, dados do cliente e aparelho, checklist, aceite de termos, revisão e encaminhamento. O portal separado acompanha a OS. A área técnica mantém as cinco etapas de atendimento e outras funções no mesmo nível: financeiro, catálogo, quadro, calendário, clientes, OS interna, lembretes, contratos, estoque, importação, assinaturas, backup, base anterior e equipe/nuvem. Há funcionamento local e rascunhos; a nuvem não deve ser presumida ativa.

Fotos, fluxo de acesso, dados existentes, aceite e funcionalidades específicas da F5 Tec devem permanecer. A primeira intervenção candidata organiza a leitura do resumo financeiro e corrige uma divergência de estorno em dinheiro/Pix na visão de recebido, sem modificar o registro de pagamentos.

## Referência e critérios

A URL da referência direcionou para a tela de entrada. Posteriormente, o usuário forneceu capturas autorizadas de criação de OS e Financeiro vazios e descreveu o início, lista e quadro. Nessas evidências observam-se navegação lateral persistente, resumo financeiro com números destacados e formulário lateral com divulgação progressiva. A F5 Tec conserva sua paleta, seu fluxo guiado e suas 19 funções: a candidata reaproveita os controles técnicos existentes como navegação lateral no desktop, mantém o menu móvel e apresenta quatro indicadores financeiros com escopo explícito. As demais telas e interações do PraticOS não foram verificadas diretamente; não se presume equivalência funcional nem se copia marca ou conteúdo.

Critérios observáveis: navegação técnica e formulários funcionais por teclado e toque; zero rolagem horizontal acidental em 390 e 1280 pixels; entradas legíveis, foco visível e contraste; estados vazios, erro e sucesso; preservar dados, fotos, bloqueio e integrações; testar OS, checklist, checkout e regressões financeiras. Capturas sintéticas locais de cliente, menu e financeiro foram feitas nas duas larguras em `.cache/` (não versionadas).

## Riscos verificados

- **Garantia:** a referência de encerramento é preservada ao editar ou reabrir (`preservarEncerramentoOS`); `tests/qaqc-garantia-pdf.test.cjs` cobre data legada e reabertura. A regra de eventual nova garantia após um novo fechamento não foi alterada nem assumida sem comprovação adicional.
- **Estornos:** a visão financeira de caixa trata valores legados negativos como despesa, mas a série de vendas/recebido ignorava os estornos. A candidata registra eventos negativos em dinheiro/Pix na data do estorno, preserva o evento original e desenha valores negativos no gráfico. Estornos de cartão continuam exigindo conciliação explícita; não se inventa repasse.
- **Backup:** há limite explícito de 50 MiB na exportação/importação; a exportação falha sem gerar arquivo incompleto quando excedido. O backup completo exclui rascunhos/anexos não salvos, conforme documentação e aviso de restauração; o código informa que não os apaga. A ausência deles é uma limitação real, não prova por si só de exclusão dos originais. Alterar o formato ou a proteção de memória exige projeto e testes de recuperação, especialmente porque fotos devem permanecer intocadas.

## Revisão pendente

A candidata precisa de dois pareceres independentes sobre o commit congelado. Os revisores devem verificar a proteção e a inacessibilidade da navegação antes do desbloqueio; alternância, foco, estados desabilitados e reflow do trilho; exatidão e escopo dos indicadores financeiros, inclusive estornos e erros; preservação de OS, rascunhos, fotos e backup; acessibilidade, desempenho, contraste e qualidade visual em celular e desktop. Também devem comparar a hierarquia com as capturas fornecidas, sem presumir fluxos não observados. Não marcar como aprovada nem fazer merge por suposição. As suítes e o build precisam ser repetidos sobre a candidata congelada e os resultados registrados no PR antes de integrar.
