# F5 Tec — operação local, sem conta na nuvem

## Escopo desta entrega

A versão **1.26.0** reúne os blocos locais num único sistema e endereço principal, com o layout aprovado para o endereço principal. Não exige cadastro, confirmação por email, assinatura paga, servidor próprio ou ativação de nuvem. O site continua hospedado no GitHub Pages já usado pelo projeto. Carregar a página exige acesso ao site; **não é promessa de aplicativo instalável/offline completo**.

OS, fotos salvas e demais bases ficam no armazenamento deste navegador/perfil. **Não sincronizam sozinhas com outro celular/computador.** Não use navegação anônima, não limpe os dados do site e não compartilhe o perfil com quem não deve acessar os atendimentos. A senha visual das etapas não é autenticação de servidor nem criptografia dos dados.

As ferramentas de equipe/nuvem e agenda/importação permanecem recolhidas em **Área técnica**, no rodapé. Para esta operação, mantenha a **base local original** e não configure conta/cache de nuvem. Esses recursos serão estudados depois.

## Primeira abertura da atualização

1. Use o mesmo endereço principal e o mesmo navegador/perfil onde estão suas OS. Recarregue e confira **Versão do sistema: 1.26.0** no rodapé antes de editar; se continuar aparecendo a versão antiga, faça uma recarga completa/feche e reabra a página, sem limpar os dados do site. As chaves principais de histórico, rascunhos e fotos não foram renomeadas. O caminho antigo `/dark-tech/` encaminha ao principal sem apagar dados; abrir homologação histórica não migra dados automaticamente.
2. Antes de editar atendimentos reais, abra **Área técnica → Etapa do atendimento → Histórico e Encerramento** e confira a lista. Se estiver vazia, não importe nem sobrescreva por tentativa: confira endereço e perfil. Se operava no antigo Dark Tech, use a conferência de base anterior descrita abaixo, sem restaurar por cima do principal por tentativa.
3. Exporte o **Backup completo local** e guarde o arquivo fora do armazenamento do site. A cópia do site anterior não é cópia das suas OS.
4. Faça o primeiro ensaio com uma OS fictícia. Não misture lançamentos de teste com o caixa real.

## Rotina de atendimento

1. **Triagem/check-in:** cliente, aparelho e respostas; IMEI/série pelas fotos do diagnóstico, sem campo digitável novo. Senha/padrão é transitório, não deve entrar no histórico/backup.
2. **Bancada:** confirme recebimento físico, confira acessórios/estado, fotos e checklist. Pré-check-in remoto não confirma que o aparelho chegou à loja. PC/Notebook mantém seu protocolo e não oferece aparelho reserva.
3. **Operação:** acompanhe etapa, prazo e atraso; registre parada com motivo e retome quando resolvida.
4. **Orçamento:** confira quantidade, preço, desconto e total; em orçamento salvo aguardando aprovação, o histórico oferece **PDF do orçamento** A4 ou 58 mm. Aprovar autoriza serviço, **não registra pagamento**.
5. **Financeiro:** registre quitação integral apenas quando ocorrer. Pix/dinheiro alimentam entradas efetivas; cartão aprovado quita o cliente, mas o crédito líquido da operadora é registrado separadamente quando conferido. Parcelas não são cobranças mensais da assistência. Não registre o mesmo repasse como receita manual.
6. **Saída:** documente serviço realmente realizado, checklist/fotos, conferências e retirada/entrega. Entregar e reimprimir não reiniciam a garantia de 90 dias do encerramento. Assinatura desenhada é opcional e não autentica identidade.
7. **Fechamento:** confira o histórico destinado ao cliente. PDF pode ser gerado localmente; compartilhar no WhatsApp e subir fotos por provedores continuam ações explícitas que dependem da rede e dos serviços já existentes. Não é necessário usá-los para guardar fotos no histórico/PDF/backup.

## Backup e recuperação de dados

- Exporte o **backup completo** no início de uso da versão, ao terminar o expediente e antes de restauração/limpeza/troca de aparelho. Guarde cópias com datas diferentes em local protegido fora dos dados do site.
- O arquivo inclui os dados salvos do histórico, fotos incorporadas/evidências, assinatura/documentos, catálogo, agenda, manuais e contador. **Não inclui rascunhos/anexos ainda não salvos, credenciais/tokens nem os bytes remotos de fotos do catálogo por URL.**
- CSV é relatório para planilha, **não** substitui backup.
- Para testar, use outro perfil de navegador sem dados reais, importe o backup, confirme a substituição e recarregue. Confira OS, fotos, documentos, valores e contador. Não teste restauração por cima da sua única base.
- Em interrupção de restauração, reabra o mesmo endereço/perfil; a recuperação do journal tenta preservar o conjunto anterior. Não apague o armazenamento para tentar resolver um erro. Guarde o arquivo original e a mensagem apresentada.

## Conferências físicas que o agente não pode executar

A entrega técnica pode ser concluída sem contratar outro serviço. Ainda assim, os itens abaixo precisam ser **observados no seu equipamento**; não foram marcados como feitos por uma simulação:

- Abrir um PDF A4 e outro 58 mm na sua impressora, conferindo corte, escala, margens e legibilidade. Gere o arquivo antes; só selecione impressão no dispositivo conectado à impressora. Largura do PDF não configura automaticamente o driver.
- Enviar um atendimento fictício no WhatsApp, confirmar do outro lado o recebimento de texto/fotos e conferir o histórico. Preparar/abrir a mensagem não comprova entrega.
- Conferir uma quitação e o repasse real da operadora com seu comprovante/extrato. Não lance pagamento fictício para encerrar um teste nem use correção de escrituração como se fosse estorno bancário.

Essas verificações físicas não são serviços novos e não exigem compartilhar senha bancária, credencial de conta ou dados de cliente neste chat. Falhas observadas devem ser corrigidas sem inventar aceite.

### Como registrar uma falha sem expor dados reais

Anote versão, navegador/equipamento, ação feita, resultado esperado e o que apareceu. Use uma OS fictícia; remova nome, telefone, CPF, fotos e valores de clientes das capturas. Não envie backup real nem extrato completo pelo chat. Para impressão, informe formato A4/58 mm, escala selecionada e onde ocorreu o corte; para mensagens, diferencie “abriu o WhatsApp” de “o destinatário recebeu”.

Backup SHA-256 verifica integridade, não identidade de quem forneceu o arquivo. Importe somente arquivos de origem conhecida e teste primeiro num perfil vazio. A proteção contra alteração em outra aba durante a confirmação não autoriza editar a mesma base simultaneamente: finalize/feche a edição em outras abas antes de restaurar..

## Recuperação dos arquivos do site (administrativo)

A publicação guarda os arquivos públicos da produção anterior em `recuperacao/antes-1.26.0/site/` (cópia da 1.25.0; recuperação mais antiga também preservada), com extensão neutra `.snapshot` e manifesto SHA-256. Eles não são outra aplicação navegável nem backup das bases dos usuários. Todas as homologações são preservadas.

O procedimento de retorno foi simplificado junto com o publicador único (1.29.0): o retorno byte a byte por snapshots ficou aposentado. Em necessidade de retorno:

1. Interromper edições, exportar e preservar os backups completos da versão atual em todos os dispositivos envolvidos.
2. No GitHub, reverter o merge da versão problemática e republicar pelo workflow (`PUBLICAR-PRODUCAO`). O baseline fixo autentica a produção antes de qualquer publicação.
3. **Não converter nem restaurar dados para versão antiga por suposição.** Retorno de código não garante que a versão antiga saiba editar campos novos (Financeiro/evidências/assinaturas). Se houver dados novos, preserve-os e avalie compatibilidade antes de liberar escrita na versão antiga.
4. **Não converter nem restaurar dados para versão antiga por suposição.** Retorno de código não garante que a versão antiga saiba editar campos novos (Financeiro/evidências/assinaturas). Se houver dados novos, preserve-os e avalie compatibilidade antes de liberar escrita na versão antiga.

O agente não tem acesso ao armazenamento local dos seus aparelhos; nenhum deploy baixa ou apaga essas bases por conta própria.



## Conferir e integrar dados da antiga base local

Existe só um sistema ativo no endereço principal. O antigo caminho Dark Tech não inicia outro aplicativo nem copia dados ao abrir. A ferramenta abaixo é para dados salvos **neste navegador/perfil**, não para juntar aparelhos nem criar conta.

1. Em Área técnica, abra Histórico e Encerramento → **Conferir dados da base anterior** → **Conferir bases locais**.
2. A prévia informa quantas OS há em cada base e o resultado proposto, com catálogo, manuais, clientes e contador. Nada é alterado nessa conferência.
3. Baixe separadamente os backups do principal e da base anterior. Confira que os dois downloads foram salvos fora do armazenamento do site; só então marque a confirmação.
4. Se não houver conflitos, confira a integração e confirme. A principal recebe a união; a origem fica intacta. Recarregue antes de voltar a editar. Repetir a conferência não duplica registros idênticos.
5. Se houver o mesmo número/ID com conteúdo diferente, a integração é bloqueada. **Não renumere OS, não troque IDs nem escolha uma base por suposição:** valores, documentos, assinatura e lançamentos podem depender deles. Preserve os dois backups para conciliação assistida. Não deduplicamos clientes por nome/CPF nem lançamentos distintos por coincidência de valor.

Rascunhos e anexos ainda não salvos, inclusive fotos em IndexedDB, **não pertencem à união nem ao backup completo dos dados salvos**. Permanecem nos nomes antigos e não são apagados; havendo aviso de rascunho anterior, não limpe dados do site e solicite recuperação antes de descartá-los. Não há promessa de que foram transferidos ou salvos como OS. Dados de homologação, caches remotos ou outros perfis não são importados.

Alteração concorrente em qualquer base invalida a prévia. A escrita usa locks e o journal de restauração completo; falha de espaço/permissão tenta recuperar a principal anterior. A conferência e integração não fazem transação bancária nem acionam serviço remoto.

### Publicação administrativa da unificação

### Publicação administrativa

O workflow manual exige a confirmação `PUBLICAR-PRODUCAO` e usa o publicador único `scripts/publicacao.cjs`, que autentica a produção pelo baseline fixo e gera o candidato somente com os arquivos públicos do build. Antes do deploy, o smoke testa retorno dos arquivos, encaminhamento, ausência de segundo app, backups/integração/cancelamento/conflito e recarga com dados sintéticos. Resultado do merge/deploy deve ser conferido no run e PR; arquivos do site não são backup das bases dos usuários.

## Incidentes e recuperação

- **Aparelho perdido ou compartilhado:** os dados locais não são protegidos pela senha visual. Se houver sessão de nuvem, revogue-a pelos meios administrativos disponíveis; avalie exposição de informações e siga o procedimento de privacidade aplicável. Não tente apagar remotamente dados que o sistema não controla.
- **Armazenamento cheio ou erro ao salvar:** interrompa novas alterações, preserve os dados existentes e tente exportar um backup em um navegador com espaço livre. Antes de restaurar, teste o arquivo em um perfil isolado. Não limpe os dados do navegador como primeira medida.
- **Computador substituído:** copie o backup por canal seguro e valide a restauração em um perfil isolado. Verifique ordens, fotos, financeiro e clientes antes de utilizar a base restaurada. Guarde o arquivo protegido; ele não é criptografado.
- **Serviço externo indisponível:** não suponha que links temporários ou envios foram entregues. Confirme o estado pelo canal apropriado antes de repetir qualquer ação; nunca inclua dados reais em logs ou chamados públicos.

A restauração completa, a importação e a alteração manual de cadastros de clientes, assim como a gravação e importação do catálogo e dos lançamentos manuais do Financeiro e as alterações de revenda, exigem Web Locks em contexto seguro e são recusadas sem esse recurso; os formulários são preservados para revisão. No código atual, alterações do catálogo, dos lançamentos manuais e da revenda compartilham a trava da restauração completa, mas abas antigas não cooperam necessariamente com ela. Se houver uma operação interrompida, as gravações protegidas e o backup completo são recusados até a recuperação; mantenha os dados e recarregue em navegador compatível. Se o aviso persistir, preserve a base e procure suporte: a recuperação automática do journal do modo sombra ainda não foi integrada, e o modo sombra ainda não está integralmente coordenado com as demais gravações. Outras gravações históricas ainda possuem fallback sem exclusão mútua: a comparação de revisões não garante segurança entre abas. Mesmo quando Web Locks estiver disponível, não edite nem execute sincronização ou restauração simultaneamente em várias abas do mesmo perfil: ensaios identificaram leitura desatualizada entre abas após a liberação da trava, com possível sobrescrita. Feche outras abas e janelas deste sistema, inclusive versões antigas, antes de operar; mantenha cópias de segurança conferidas. A área técnica apresenta esse aviso mesmo quando Web Locks está disponível. Isso reduz a exposição, mas não garante proteção integral contra interrupções ou concorrência por outros caminhos. Sem Web Locks, use um navegador compatível e HTTPS; preserve e baixe o backup sem apagar o armazenamento.

## Conferência de taxas

As taxas de cartão em `config.mjs` são parâmetros locais de previsão, não uma consulta à operadora. A data de vigência e a fonte da tabela atual não estão registradas: não as presuma. Antes de informar uma condição ao cliente, confirme a tabela vigente no contrato da operadora. Ao atualizar os percentuais, registre fonte e vigência verificadas na documentação da mudança e teste as parcelas; não altere quitações ou repasses históricos já registrados.

O painel, o saldo e o resumo financeiro convertem valores em reais para centavos pela mesma regra decimal; a consulta não regrava valores históricos. Como valores legados com mais de duas casas podem aparecer arredondados, confira as condições antes de cobrar. Recebimentos e repasses já registrados continuam sendo os valores efetivos, não uma nova previsão pela taxa atual.

Nos resumos de itens, a quantidade é multiplicada pelo preço decimal antes do arredondamento da linha. Um total legado já salvo como número de ponto flutuante é convertido a partir do valor disponível: não é possível reconstruir com certeza a intenção original quando o número salvo já contém imprecisão. Revise divergências antes de cobrar; os valores registrados não são alterados automaticamente.
