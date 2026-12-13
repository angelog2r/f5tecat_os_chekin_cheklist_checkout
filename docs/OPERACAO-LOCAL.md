# F5 Tec — operação local, sem conta na nuvem

## Escopo desta entrega

A versão **1.25.0** reúne os blocos locais e o layout da 1.24.3 para o endereço principal. Não exige cadastro, confirmação por email, assinatura paga, servidor próprio ou ativação de nuvem. O site continua hospedado no GitHub Pages já usado pelo projeto. Carregar a página exige acesso ao site; **não é promessa de aplicativo instalável/offline completo**.

OS, fotos salvas e demais bases ficam no armazenamento deste navegador/perfil. **Não sincronizam sozinhas com outro celular/computador.** Não use navegação anônima, não limpe os dados do site e não compartilhe o perfil com quem não deve acessar os atendimentos. A senha visual das etapas não é autenticação de servidor nem criptografia dos dados.

As ferramentas de equipe/nuvem e agenda/importação permanecem recolhidas em **Área técnica**, no rodapé. Para esta operação, mantenha a **base local original** e não configure conta/cache de nuvem. Esses recursos serão estudados depois.

## Primeira abertura da atualização

1. Use o mesmo endereço principal e o mesmo navegador/perfil onde estão suas OS. Recarregue e confira **Versão do sistema: 1.25.0** no rodapé antes de editar; se continuar aparecendo a versão antiga, faça uma recarga completa/feche e reabra a página, sem limpar os dados do site. As chaves de histórico, rascunhos e fotos não foram renomeadas; abrir uma homologação é outra base, não migração automática.
2. Antes de editar atendimentos reais, abra **Área técnica → Etapa do atendimento → Histórico e Encerramento** e confira a lista. Se estiver vazia, não importe nem sobrescreva por tentativa: confira endereço, perfil e ambiente visual (principal/Dark Tech têm bases separadas).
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

Backup SHA-256 verifica integridade, não identidade de quem forneceu o arquivo. Importe somente arquivos de origem conhecida e teste primeiro num perfil vazio. A proteção contra alteração em outra aba durante a confirmação não autoriza editar a mesma base simultaneamente: finalize/feche a edição em outras abas antes de restaurar. [Conferência técnica dessa proteção](auditorias/1.25.0-local/CONTINUIDADE.md).

## Recuperação dos arquivos do site (administrativo)

A publicação guarda os arquivos públicos da produção anterior em `recuperacao/antes-1.25.0/site/`, com extensão neutra `.snapshot` e manifesto SHA-256. Eles não são outra aplicação navegável nem backup das bases dos usuários. Todas as homologações são preservadas.

O procedimento automatizado de retorno é ensaiado em diretório separado, antes do deploy, contra o artefato anterior real. Em necessidade de retorno:

1. Interromper edições, exportar e preservar os backups completos da versão atual em todos os dispositivos envolvidos.
2. Obter o artefato público atual e executar, em diretório administrativo separado:

   `node scripts/publicacao-local.cjs restaurar publicacao-atual destino-novo ARQUIVOS-APENAS-DADOS-SALVOS-A-PARTE`

3. Conferir a integridade/arquivos, validar o conjunto e só então republicar o destino. O script recusa caminhos indevidos, cópias alteradas e raiz diferente da manifestada.
4. **Não converter nem restaurar dados para versão antiga por suposição.** Retorno de código não garante que a versão antiga saiba editar campos novos (Financeiro/evidências/assinaturas). Se houver dados novos, preserve-os e avalie compatibilidade antes de liberar escrita na versão antiga.

O agente não tem acesso ao armazenamento local dos seus aparelhos; nenhum deploy baixa ou apaga essas bases por conta própria.


### Republicação idêntica após integração na main

O workflow manual de Pages usa confirmação `REPUBLICAR-LOCAL-1.25.0` e exige como última publicação válida o artefato `49027655086`. Não reaplica a atualização inicial da 1.18.4 nem sobrescreve sua recuperação.

O comando `node scripts/publicacao-local.cjs republicar publicacao-atual build destino-novo` só aceita a mesma lista e os mesmos bytes públicos da aplicação já publicada. Confere também hashes das homologações, snapshots e lista integral de arquivos reservados; ensaia a restauração e copia o conjunto inteiro sem alterá-lo. Mudança de código, artefato divergente, corrupção ou caminho destrutivo interrompem a ação antes de criar o destino.

Depois de merge com testes aprovados, o workflow pode ser disparado explicitamente para o commit integrado. Repete os controles completos, baixa o artefato real, confere igualdade com o build e executa os smokes antes de publicar. O resultado deve ser conferido no run/PR e nas páginas públicas; merge sozinho não confirma deploy. Não exige novo backup de dados pelo agente, pois nenhum navegador de usuário é lido ou modificado; os cuidados de backup antes de uso/retorno continuam válidos.
