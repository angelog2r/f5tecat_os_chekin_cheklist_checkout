# Diagnóstico do cadastro por email após a homologação 1.24.0

## Solicitação e verificação somente leitura

O responsável informou que entrar e solicitar cadastro retornavam a mesma mensagem genérica, sem confirmação de email. A consulta foi restrita ao estado da conta indicada, configuração Auth e metadados do esquema. Não foram consultados hashes de senha, tokens ou links de confirmação.

Resultados observados no projeto configurado:

- `disable_signup = false`: cadastro público habilitado.
- `external_email_enabled = true`: provedor de email habilitado.
- `mailer_autoconfirm = false`: confirmação de email exigida; mantida.
- 18 tabelas `public.f5_*`, todas com RLS; RPC `f5_minhas_empresas()` instalada.
- Nenhum registro em `auth.users` para o email comercial informado. Logo, não há conta confirmada para esse endereço.
- `smtp_host`, `smtp_user`, `smtp_admin_email` e demais campos de SMTP próprio ausentes.
- O email comercial informado não consta entre os membros da organização do projeto. Não se adicionou membro nem se ampliaram privilégios para contornar o problema.

## Impedimento encontrado e limite do diagnóstico

Segundo a [documentação oficial do SMTP do Supabase](https://supabase.com/docs/guides/auth/auth-smtp), o serviço padrão recusa destinatários que não sejam membros da equipe da organização e não é destinado ao cadastro público operacional. Com o SMTP próprio ausente e o destinatário fora da equipe, o envio de confirmação para o email desejado está bloqueado pela configuração atual. Há ainda limite reduzido de envio no serviço padrão.

Não foi capturado o código HTTP/Auth da tentativa original: a versão 1.24.0 o substituía por uma mensagem genérica. Portanto, não se inventou um log nem se atribuiu à tentativa original um código específico. O impedimento de envio acima foi constatado independentemente dessa lacuna. Entrar com um endereço sem conta tampouco pode autenticar.

O bloqueio não é ausência do esquema F5 Tec nem cadastro público desativado. Criar tabelas novamente, mudar RLS, confirmar usuário manualmente ou desativar a confirmação não resolve corretamente a configuração do remetente.

## Correção preparada no código, ainda não publicada

`modules/nuvem-api.mjs` passa a distinguir os códigos de Auth para credenciais inválidas, email não confirmado, cadastro/provedor desabilitado, destinatário não autorizado, senha fraca, email inválido, limites de envio/tentativas e falha interna. A interface apresenta diagnóstico fixo, status HTTP e somente código conhecido em lista positiva; não ecoa textos arbitrários do servidor, senha, tokens ou email.

Os erros de RPC/SQL mantêm seu contrato anterior. Não há repetição automática de cadastro/envio, criação administrativa de conta nem mudança da configuração de segurança. Os testes em `tests/nuvem-api.test.cjs` abrangem as variantes `code`, `error_code` e `error`, além de payloads desconhecidos/sensíveis. Esta correção de código não foi publicada por cima do teste 1.24.0.

## Ação necessária para habilitar a conta desejada

Configurar um provedor SMTP autorizado pelo responsável em:

`https://supabase.com/dashboard/project/ddkyxrzepniotaqhnqra/auth/smtp`

Informar host, porta, usuário, senha SMTP e remetente diretamente no painel do provedor/Supabase. Não enviar essas credenciais no chat nem adicioná-las ao repositório. Credenciais do conector Gmail não são credenciais SMTP do Supabase; não houve tentativa de reutilizá-las. Não foi contratado serviço pago, inventado remetente ou desativada confirmação.

Depois da configuração: solicitar cadastro uma vez no aplicativo, confirmar o email recebido e entrar. Só então criar a empresa na conta autenticada e prosseguir ao aceite com dados fictícios. A publicação atual 1.24.0 e a produção anterior continuam preservadas; nenhum usuário foi criado ou confirmado administrativamente nesta investigação.
