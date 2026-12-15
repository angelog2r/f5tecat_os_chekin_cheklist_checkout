# Homologação — nove correções — candidato 1.27.0

**Estado: nove correções implementadas e candidato 1.27.0 disponível na prévia “Homologação F5Tec 1.27.0”. Publicação autorizada pelo usuário na conversa; promoção em preparação, ainda não implantada.**

Escopo limitado às nove correções solicitadas. Dados, fotos e assinatura dos novos exemplos são fictícios. Os testes de compartilhamento simulam sucesso/cancelamento/erro; não comprovam entrega real no WhatsApp. Nenhum serviço remoto foi ativado e nenhum atendimento real foi modificado.

## Matriz de conferência

| Item | Implementação e evidência | Situação |
|---|---|---|
| 1 | Link do cliente sem navegação, nomes de etapas ou progresso técnico; rodapé recolhido e senha para acesso. `01-cliente-sem-barra.png`. | Teste de navegador aprovado. |
| 2 | Calendário único para coleta do cliente, contraproposta e entrega; máscara HH:MM, no máximo quatro dígitos, normalização ao sair, domingo/feriado disponíveis, somente 09:00–17:00 e limites de datas preservados. `02-calendario-domingo.png`. | Três calendários aprovados no navegador. |
| 3 | Defeito após marca/modelo/cor e antes do desbloqueio; IDs e máscara preservados. | Estrutura e recuperação conferidas. |
| 4 | Marca/modelo/cor existentes do comodato reativados e obrigatórios quando disponibilizado; descrição complementar e fotos seguintes; sem estado inicial novo. `04-identificacao-comodato.png`. | Estrutura, validação e teste visual aprovados; leitura legada preservada. |
| 5 | Botão e instrução repetida de salvar removidos; rascunho automático, preservação de posição, gravação das etapas válidas e encerramento automático; compartilhar continua separado. | Recuperação, falha real de armazenamento e seis percursos de encerramento automático aprovados. |
| 6 | Comodato → disponibilidade de horário/contraproposta → envio/resposta → recebimento físico → fotos/checklist/laudo. | Ordem e trava antes do recebimento testadas. |
| 7 | Pix como sugestão inicial na tela/mensagem, não como aprovação ou pagamento; dinheiro/troco e cartão até 18x continuam disponíveis; restauração não sobrescreve escolha. | Teste de recálculo e restauração aprovado. |
| 8 | Compartilhamento bem-sucedido avança para agendamento sem preencher respostas; cancelamento/erro permanecem; Voltar permite reenvio. Devolução começa por recolhido Sim/Não. `08-recolhimento-primeiro.png` e `08-avanco-para-entrega.png`. | Sucesso/cancelamento/reenvio aprovados; teste de erro aprovado após corrigir uma condição do próprio teste. Os sete cenários específicos passaram na rodada final. |
| 9 | Paginação A4 por setores medidos: setor que cabe permanece inteiro; setor extenso continua entre blocos com título repetido. Fotos, linhas de checklist, cláusulas e assinatura não são partidos. | PDF real de sete páginas gerado e renderizado, sem texto fora dos limites; setores e assinatura inspecionados. Térmico de cinco páginas gerado; caminho preservado. |

## Documentos para inspeção

- [PDF A4 com fotos, termos extensos e assinatura fictícios](09-os-ficticia-A4.pdf).
- [PDF térmico 58 mm com o mesmo exemplo fictício](09-os-ficticia-58mm.pdf).
- `09-a4-pagina-*.png`: páginas renderizadas para inspeção visual.

Uma cláusula isolada maior que a área inteira de uma página A4 é recusada com erro explícito, em vez de ser cortada ou reduzida artificialmente. Campos textuais extensos podem continuar entre blocos; fotos, linhas e assinatura não são cortadas.

## Validação e limites

- Lint, formatação, build e `git diff --check`: aprovados novamente no fechamento.
- `npm run check`: **750/750 testes aprovados**, além de lint, formatação e sintaxe. Rodada anterior ao último ajuste da área útil A4.
- Após esse ajuste: **15/15 testes de aparelho/PDF aprovados**, incluindo texto extenso e preservação dos limites físicos.
- Testes focados anteriores: 35/35 e 43/43 aprovados.
- Interface após correção de foco e limpeza de dados: 20/20 aprovados.
- Critérios específicos atuais: 6/6 aprovados (incluem falha de armazenamento e troca/restauração de pagamento).
- Navegador específico: **7/7 aprovados na rodada final**, incluindo erro, cancelamento e reenvio.
- Reutilização de fotos do comodato: **2/2 aprovados na rodada final**, incluindo troca para avaria e exigência de fotos novas.
- As primeiras regressões encontraram expectativas antigas e regressões reais de foco/limpeza, que foram corrigidas. A regressão geral de código passou. Uma rodada ampla de navegador teve **178 aprovados/13 falhas**, incluindo expectativas antigas e falhas de ambiente; não é aceite. A última rodada ampla executou **192 cenários: 191 passaram e um falhou** por usar um seletor incorreto no teste de retorno à disponibilidade do comodato. O seletor foi corrigido para o controle existente, sem alterar o aplicativo; a reexecução desse cenário passou (**1/1**, 18,9 s). A suíte inteira não foi repetida após essa última correção de teste.
- Seis percursos nativos completos (smartphone e PC/notebook, aprovação e cancelamento, desktop/mobile) passaram, incluindo encerramento automático, garantia +90 dias, evidências congeladas e restauração de backup. Reutilização de fotos, exigência de fotos novas com avaria e demais funções também passaram na última regressão ampla.

## Pendências e ressalvas

1. **Autorização recebida:** o usuário solicitou “Pode publicar”. A falha de acesso à prévia foi relatada antes da autorização; não se presume teste visual concluído nem validação de integrações reais.
2. **Reexecução integral única ainda pendente:** a rodada ampla terminou com 191/192; o último cenário passou isoladamente após a correção do seletor do teste. Não apresentar esse resultado como uma única execução 192/192 verde. Antes de promover, repetir a suíte integral/CI.
3. **Produção autorizada, condicionada aos gates.** A publicação somente prossegue depois da suíte integral/CI aprovada e ensaio de retorno byte a byte. Os publicadores históricos são preservados; esta entrega usa `publicacao-correcoes-127.cjs`, recuperação `antes-correcoes-127` e origem Pages 49450454320/PR70.

PDFs finais: A4 de **7 páginas** e térmico de **5 páginas**. Todas as sete páginas A4 foram renderizadas e o limite físico dos blocos de texto foi conferido; fotos e assinatura aparecem inteiras, sem redução adicional de fontes. As capturas históricas que outros testes regeneram foram restauradas para não misturar evidências antigas com esta entrega.

