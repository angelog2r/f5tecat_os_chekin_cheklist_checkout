# WhatsApp oficial — preparação segura (item 33)

## Estado e limites

O código desta entrega é um candidato e não comprova implantação ou ativação remota. Não foram provisionados pelo agente função, tarefa cron, credenciais, conta ou número Meta, e nenhuma mensagem real foi enviada por ele. Confira a saúde dos serviços no momento da homologação; se estiverem indisponíveis, não contorne esse bloqueio.

**Não presuma que a estrutura remota esteja ausente só porque uma migração não aparece com o nome local.** Antes de aplicar qualquer SQL, compare tabelas, funções, permissões, gatilhos e histórico com a estrutura existente, sem ler dados de atendimentos. A migração local cria objetos e não é uma atualização idempotente de estruturas já existentes: não a execute por cima delas nem recrie empresa. Preserve o estado e defina uma migração compatível e um plano de recuperação antes de qualquer alteração.

Na inspeção de metadados de 21/12/2026, as seis funções WhatsApp candidatas tinham as mesmas assinaturas, configuração de segurança e corpos que as locais, exceto por um comentário ausente no corpo remoto de reserva. As restrições de chave, unicidade e validação e as três políticas de leitura das tabelas corresponderam às do banco de teste local. Também corresponderam as 28 colunas (posição, nome, tipo, obrigatoriedade, valor padrão, identidade e geração), os quatro índices e a definição e habilitação do gatilho sobre ordens. Para os papéis `anon`, `authenticated` e `service_role`, os privilégios efetivos de execução das seis funções corresponderam ao teste local: reserva e finalização são acessíveis somente ao papel de serviço entre os três consultados.

**Diferença de permissões:** nas três tabelas, o banco remoto concedia diretamente ao `service_role` `REFERENCES`, `TRIGGER`, `TRUNCATE` e `MAINTAIN`, ausentes no banco sintético; ambos concediam `SELECT` ao `authenticated`, sem outros privilégios de tabela para esse papel ou para `anon` entre os privilégios examinados. As três tabelas remotas pertencem ao papel `postgres`. Na consulta das associações diretas, `anon`, `authenticated` e `service_role` não eram membros de outros papéis; também não apareceram privilégios adicionais por coluna para esses três papéis. `TRUNCATE` é uma operação destrutiva e não é filtrada pelas políticas de linha; o papel de serviço exige proteção e revisão cuidadosa. A migração candidata foi ajustada para remover grants diretos e de `PUBLIC` nessas tabelas, inclusive os privilégios que poderiam vir dos padrões de criação; o worker usa apenas as funções de reserva e finalização. Um teste sintético com grants padrão permissivos confirma a restrição e o funcionamento da reserva. Isso não altera as tabelas remotas existentes nem elimina permissões herdadas de outros papéis: avalie-as separadamente. Não reaplicar a migração nem alterar permissões remotamente de forma automática ou interpretar o resultado como aprovação de ativação. A comparação não abrange todos os papéis, permissões indiretas por funções e dependências, nem comprova equivalência integral. Não foram consultados atendimentos nem alterado o banco.

A primeira automação preparada é **OS pronta**, disparada por mudança remota de status para `Check-out Concluído`, `Agendamento de Entrega` ou `Concluído`, após sincronização explícita. Uso offline sozinho não dispara envio. Não há disparo retroativo ao registrar autorização ou ativar configuração. Não há importação automática de atendimentos. Demais automações exigem definição posterior.

Não muda WhatsApp manual, histórico de atendimento, PDF, pagamento, fotos ou documentos. O modelo automático contém somente **número da OS**, um parâmetro textual no corpo. Não inclui foto, senha, comentário, link de portal, orçamento ou cobrança. O texto final do modelo precisa ser aprovado pelo responsável e pela Meta; o código não cria modelos. Nenhum teste local comprova compatibilidade/entrega no ambiente Meta real.

## Componentes

- `202612030002_whatsapp_outbox.sql`: três tabelas com RLS; configuração por empresa; consentimento por OS/telefone, autor e referência; fila com chave única empresa/OS/tipo; RPCs autenticadas limitadas por papel. Não toca as tabelas de fotos/documentos.
- Consentimento e consulta operacional ficam na área da equipe (desbloqueio local da Área técnica, no endereço normal), após login e seleção de cache. Administrador/atendente registram autorização explícita ou revogação. Técnico não administra essa fila.
- `f5_configurar_whatsapp`: somente administrador, sem credenciais, desativado na ausência de configuração. O site não oferece botão de ativação nesta etapa. Alterar modelo/idioma invalida avisos pendentes na próxima reserva.
- `f5_whatsapp_reservar` / `f5_whatsapp_finalizar`: somente `service_role`, nunca expostas ao cliente publicável. Reserva transacional de até dez avisos com `FOR UPDATE SKIP LOCKED`, lease individual e revalidação de consentimento/telefone/status/configuração.
- `supabase/functions/whatsapp-worker/`: adaptador servidor para Cloud API oficial, sem SDK e sem logs de dados sensíveis. Arquivos fora da lista de publicação estática. Recebe POST com segredo próprio; rejeita antes de acessar rede quando desativado. O JWT do gateway Supabase, se habilitado, continua sendo uma exigência adicional; não desativar verificações como atalho.

## Estados e prevenção de duplicação

- `pendente`: na fila, **não enviado**.
- `em_envio`: reservado por um worker; não reservar novamente.
- `aceito`: Meta retornou identificador; **não comprova entrega/leitura**.
- `incerto`: timeout, 5xx, resposta de sucesso sem ID ou lease vencido. **Sem retry automático**, pois pode já ter enviado.
- `falhou`: erro definitivo 4xx (exceto 429), configuração inválida de item ou limite de tentativas atingido.
- `cancelado`: autorização/configuração revogada ou destino/status deixou de ser válido antes da reserva.

Somente rejeição HTTP 429 admite retry automático, após quinze minutos, máximo cinco tentativas. Falha ao confirmar resultado no banco interrompe o lote; leases restantes expiram para `incerto`. Reiniciar worker não repete mensagem aceita ou ambígua. Chave única impede reenvio por repetir sincronização ou alternar entre etapas prontas. Não há botão de “reenviar” nem alteração automática de status local/laudo/pagamento. Não há webhook de entrega/leitura nesta etapa.

Revogação cancela pendentes; envio já iniciado pode terminar. Antes da reserva, o telefone precisa continuar igual ao do consentimento e ao da OS (aceita telefone brasileiro local com DDI 55). Telefones internacionais devem estar com DDI no cadastro. Mudança de destinatário exige nova autorização; não herdar consentimento por nome. Aviso cancelado não volta à fila automaticamente. Em resultado incerto, consultar o provedor com acesso autorizado antes de qualquer intervenção; não apagar a chave de deduplicação para tentar novamente.

## Antes de qualquer ativação real

1. Restabelecer saúde do projeto F5 Tec existente; conferir migrações, RLS, grants e backups **sem ler atendimentos reais**. Revisar e aplicar migração somente com ambiente saudável e procedimento seguro.
2. Homologar Auth, recuperação, papéis, isolamento entre empresas, portal e comentários usando somente contas/OS fictícias; comprovar email/HTTP em dois dispositivos. Os testes SQL históricos não substituem isso.
3. Confirmar com o responsável conta empresarial Meta, número oficial, propriedade/permissões e custos. Não criar compromisso pago automaticamente.
4. Aprovar modelo utilitário e idioma exatos. Contrato atual: um parâmetro de corpo, o número da OS, sem header/botão parametrizado. Validar a versão Graph suportada na documentação oficial atual antes de configurá-la; não há versão de produção embutida.
5. Guardar segredos **no cofre do servidor**, nunca no site, chat, Git ou `localStorage`: `SUPABASE_SERVICE_ROLE_KEY`, `META_WHATSAPP_TOKEN`, `META_WHATSAPP_PHONE_NUMBER_ID`, `META_GRAPH_VERSION` e `F5_WHATSAPP_WORKER_SECRET` (aleatório, mínimo 32 caracteres). `SUPABASE_URL` precisa ser a raiz HTTPS do projeto. O teste contém apenas valores fictícios.
6. Revisar autorização do agendador/gateway e implantar a função no projeto escolhido. O agendador do GitHub é preparado com bloqueio por variável e permanece inativo sem configuração. Configurar execução protegida, sem expor segredo em URL/log.
7. Com custos e modelo confirmados, configurar a empresa via RPC administrativa e, separadamente, definir `F5_WHATSAPP_ENABLED=CONFIRMADO` no servidor. Sem ambos os gates, não envia. Fazer primeiro teste autorizado com destinatário fictício/controlado, nunca com base real importada.
8. Registrar evidência sem telefone/token/senha em logs públicos. Aceitação HTTP não é entrega nem aceite do cliente.

Para parar: desativar o worker imediatamente e desabilitar a empresa; pendentes são cancelados. Não apagar fila/auditoria. Não interromper nem limpar a base offline.

## Rotação e recuperação operacional

Para trocar o segredo de invocação, pause o agendador, gere um novo segredo no cofre do servidor, atualize o worker e o agendador, execute uma chamada controlada e só então retome a rotina. Para o token Meta, obtenha e configure primeiro um substituto válido, valide com destinatário autorizado e revogue o token anterior; nunca registre valores em logs ou em URL. Para credenciais Supabase, siga o procedimento oficial do projeto e avalie outros serviços afetados antes da rotação.

Monitore falhas do agendador, itens pendentes e leases expirados sem expor telefones. Cada invocação reserva no máximo dez itens; dimensione a frequência ao volume e aos limites acordados. Não reprocesse automaticamente itens `incerto` ou um lote cuja confirmação falhou: confira o provedor e a auditoria primeiro. O workflow preparado não ativa o worker e não invoca a função sem configuração explícita.

## Agendador preparado no GitHub

O workflow de agendamento consulta a fila a cada quinze minutos **somente** se a variável de repositório `F5_WHATSAPP_AGENDADOR` for igual a `CONFIRMADO`. Sem essa variável, o job não roda. A ativação exige ainda `F5_WHATSAPP_WORKER_URL` apontando para a função HTTPS no projeto autorizado e o segredo `F5_WHATSAPP_WORKER_SECRET` no cofre do GitHub, igual ao configurado no worker. O workflow não instala segredos nem ativa a função; os dois controles de ativação do worker continuam obrigatórios.

Antes de ativar, homologue o gateway e sua autenticação: o endpoint precisa aceitar o Bearer específico do worker sem abrir mão da proteção configurada no projeto. Não desative o gateway como atalho. Não armazene segredos em URL, variáveis públicas, arquivos ou logs. Se a proteção do gateway exigir outra credencial incompatível com esse contrato, o agendador deve permanecer desativado até ser adaptado e testado. O GitHub pode atrasar ou omitir execuções agendadas; monitore a fila e não o trate como garantia de entrega em tempo real. Para suspender, remova a confirmação da variável e desative também o worker. Falha da chamada não deve disparar reenvio manual dos estados incertos.
