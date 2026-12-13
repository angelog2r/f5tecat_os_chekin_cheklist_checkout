# Evolução consolidada — execução e testes

> **Um único sistema local — 1.26.0:** somente o endereço principal deve ser usado. O caminho antigo Dark Tech é encaminhamento, não segunda versão. A conferência explícita de dados anteriores exige backups, bloqueia identificadores conflitantes e não apaga origem/rascunhos. Homologações permanecem como arquivo histórico; não são alternativas de uso. Sem login/nuvem/sincronização nesta etapa. [Procedimento e limites](OPERACAO-LOCAL.md). As referências anteriores a dois ambientes abaixo registram o histórico de testes, não a oferta atual.

> **Continuidade sem nuvem:** quatro cenários Chromium nativos adicionais aprovados nos dois ambientes: cartão/repasse e reabertura sem duplicação; backup adulterado/cancelado; alteração concorrente em outra aba; restauração em base não vazia com cópia anterior real. Regressão completa repetida: **635 Node e 157 Chromium aprovados**, qualidade `49035569891` SUCCESS. Somente testes/documentação foram alterados, sem nova publicação. [Escopo, resultados e limites](auditorias/1.25.0-local/CONTINUIDADE.md). Login/nuvem/sincronização/portal não foram retomados.

> **Entrega local 1.25.0 publicada no endereço principal:** [abrir sistema](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/) · [Dark Tech](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/dark-tech/). Pages `49027655086` e qualidade `49027655706` SUCCESS, aplicação `a449c00`; 635 Node e 153 Chromium completos aprovados. Mantém triagem direta e ferramentas no rodapé, sem exigir conta ou serviço novo para uso local. Homologações preservadas byte a byte e recuperação dos arquivos da antiga raiz 1.18.4 verificada contra o artefato real antes do deploy. [Evidências/limites](auditorias/1.25.0-local/RESULTADOS.md) · [Guia de operação e backup](OPERACAO-LOCAL.md).
>
> **Limites mantidos:** impressora, entrega WhatsApp, crédito bancário e dados reais dos dispositivos não foram observados pelo agente. Nuvem/login/email/sincronização/perfis/portal remotos ficam para estudo posterior por decisão do responsável. Nenhuma base real foi coletada, apagada ou migrada automaticamente. Na primeira abertura, confira 1.25.0 e exporte backup completo no mesmo navegador/perfil antes de editar. As referências a entregas anteriores abaixo são histórico técnico, não substituem este estado atual.

> **Layout corrigido e publicado — [1.24.3](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.24.3/)**: equipe/nuvem e agenda/importação agora ficam dentro da Área técnica recolhível no rodapé, sem aparecer antes da triagem. 629 Node e 151 Chromium completos aprovados; Pages `49023150768` SUCCESS. Base local 1.24.2 mantida e versões anteriores preservadas. [Registro de aceite e limites](auditorias/1.24.3-layout/RESULTADOS.md). Login/email real continua por último.


> **Marco anterior — local primeiro:** cadastro/login/Supabase ficam por último, conforme decisão do responsável. **[Conjunto local 1.24.2 publicado](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.24.2/)**: jornada única local aprovada, PDF do orçamento aguardando aprovação e acesso ao PDF após Entregue corrigidos. 627 Node e 149 Chromium completos aprovados; Pages `49020082054` SUCCESS, versões anteriores preservadas. [Cenários, resultados e limites](auditorias/1.24.2-local/RESULTADOS.md). Não substitui o aceite operacional real; login/email, aparelhos físicos, WhatsApp/impressão/extrato continuam explicitamente pendentes.


> **Entrega técnica consolidada publicada e conferida:** [Homologação 1.24.0](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.24.0/). Pages `49004906658` e qualidade `49004904178`: SUCCESS, 143 Chromium completos no CI. [Resultados/limites](auditorias/1.24.0-consolidacao/RESULTADOS.md). Raiz 1.18.4 e teste 1.20.0 preservados byte a byte. Login por email e aceite físico real ainda não foram comprovados.


## Forma de trabalho confirmada

O responsável autorizou seguir com todos os blocos já alinhados, sem pedir nova autorização a cada etapa. A execução continua incremental por segurança, com objetivo de homologação integrada e entrega consolidada. Essa autorização não amplia o escopo, não muda as regras acordadas e não libera contratação paga, descarte de dados ou migração destrutiva por suposição.

Não há prazo de calendário confirmado para o conjunto inteiro. O acesso a testes parciais não significa que o sistema completo já esteja pronto.

## O que pode ser testado agora

O acesso atual para operação local é a **produção 1.25.0 no endereço principal**, com operação/evidências, catálogo/itens, orçamento/PDF/assinatura, backup/exportações, Financeiro e agenda/importação. Equipe/nuvem continua recolhida e não é requisito de uso. Homologações e antigas prévias são referências históricas, com bases próprias; não devem substituir o endereço habitual de quem já tem OS salvas.

[Status consolidado e regras preservadas](CONSOLIDACAO-UNICA.md) · [Conexão da nuvem e cuidados de uso](NUVEM-OPERACAO.md) · [Checklist de aceite](CHECKLIST-ACEITE-EVOLUCAO.md).

## Histórico da execução original 1.24.0

O estado atual é a entrega 1.25.0 e sua continuidade técnica descritas no início deste documento. Os números e ações abaixo registram a homologação original, sem representar nova execução de serviços remotos.

- Implementação agrupada no commit `256a87d`; contrato integrado e teste do entry independente do portal no commit `dd41211`, publicado.
- Check completo, build, vendor, auditoria, 143 Chromium completos, preservação da publicação anterior e smoke nativo aprovados no CI.
- Migração no Supabase aplicada: 18 tabelas com RLS, 26 funções, três papéis/isolamento validados em teste SQL real revertido; gateway HTTP sem login verificado no CI.
- Mais dois cenários Chromium de migração/retorno passaram na principal e Dark Tech; fonte adicional não altera os arquivos públicos publicados.
- Sem merge em `main`, importação de dados reais, conta operacional inventada ou contratação paga.
- Aceite técnico documentado; login GoTrue de conta real, dois aparelhos físicos, envio WhatsApp/impressão/extrato continuam verificações operacionais não observadas. Não marcar o aceite global como 100% por causa de fixtures.

## Critério de liberação de uma nova prévia

1. Exercitar os recursos novos com OS fictícia e registrar cenário/ambiente/evidências/limitações.
2. Passar nos controles de código e regressões aplicáveis; controles completos sobre o snapshot final antes de merge/publicação.
3. Verificar a prévia real, sem instrumentação de teste, sem confundir build com publicação ou mocks com entrega WhatsApp/upload/sincronização.
4. Disponibilizar o snapshot identificado sem substituir silenciosamente uma cópia que o responsável esteja testando.
5. Para produção, confirmar deploy e versão pública antes de declarar publicado e fornecer o link atualizado.

## Decisões que continuam valendo

O [checklist mestre](CHECKLIST-ACEITE-EVOLUCAO.md) é a fonte detalhada de escopo/aceite. Aprovação não é pagamento; quitação na entrega por Pix/dinheiro/cartão; cartão aprovado quita o cliente pelo total e o repasse da operadora é separado. Não introduzir trava técnica de entrega por pagamento sem decisão explícita. Senha do aparelho continua transitória. Comodato próprio conforme autorização e sem estoque/unidade obrigatória; PC sem reserva e com 19 testes.

Os blocos futuros não incluem estoque, cobrança automática, NFS-e ou outras evoluções não autorizadas. Divergências de regra ou decisões externas que afetem custo, privacidade ou perda de dados exigem alinhamento específico, não aprovação rotineira de cada bloco de código.
