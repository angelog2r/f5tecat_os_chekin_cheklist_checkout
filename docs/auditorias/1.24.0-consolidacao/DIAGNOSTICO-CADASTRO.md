# Diagnóstico do cadastro por email após a homologação 1.24.0

## Retificação após o log real de Auth

O responsável forneceu nova evidência: signup HTTP 400, `validation_failed`, “Signup requires a valid password”, senha vazia/ausente. Também informou ter adicionado o endereço à equipe da organização e reproduzido a recusa. A análise anterior identificou uma restrição de email existente naquele momento, mas **não comprovava a causa dessa tentativa**. O diagnóstico abaixo é mantido como histórico e não deve ser tratado como causa fechada do erro observado.

A revisão e reprodução do frontend identificaram o defeito: o handler de Entrar lia a senha corretamente para sua própria chamada, mas limpava o campo **antes da resposta**, inclusive se o login fosse recusado. Ao usar Solicitar cadastro em seguida, o handler lia o campo já vazio e enviava o cadastro sem senha válida. Os testes anteriores de integração simulavam login bem-sucedido sem validar a senha do payload, por isso não cobriam essa sequência.

Correção 1.24.1: captura explícita das credenciais antes de alterações de estado; em falha, mantém a senha apenas no campo/memória, sem salvá-la; limpa após autenticação/cadastro aceito ou logout. UI e cliente REST recusam senha ausente e cadastro abaixo de seis caracteres antes de qualquer requisição. Senha válida é enviada exatamente como digitada (sem trim/normalização). A interface informa esse comportamento.

Regressão nativa, sem instrumentação, nas páginas principal e Dark Tech: login recusado → cadastro com a mesma senha exata; cadastro direto; confirmação pendente não finge login; campo limpo após sucesso; senha vazia/curta bloqueada sem HTTP; senha fora de localStorage/sessionStorage. Somente credenciais fictícias e rede interceptada, sem criar usuário real nem enviar email. O fluxo de confirmação/login real continua dependendo do reteste do responsável.

A correção foi publicada e conferida em **[1.24.1](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.24.1/)**, preservando byte a byte raiz, teste 1.20 e teste 1.24.0. [Resultados finais](../1.24.1-auth/RESULTADOS.md): 621 Node, 147 Chromium completos no CI e deploy aprovado.

---

## Histórico da primeira investigação (superado quanto à causa da recusa)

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

## Orientação histórica de SMTP — não é a correção deste defeito

A orientação abaixo foi emitida antes do log de senha ausente e da atualização de membros informada pelo responsável. **Não é requisito para retestar esta correção:** não atribuir a recusa por `validation_failed` à entrega de email. Para a correção e o reteste atuais, usar o início deste relatório e a versão 1.24.1.

Configurar um provedor SMTP autorizado pelo responsável em:

`https://supabase.com/dashboard/project/ddkyxrzepniotaqhnqra/auth/smtp`

Informar host, porta, usuário, senha SMTP e remetente diretamente no painel do provedor/Supabase. Não enviar essas credenciais no chat nem adicioná-las ao repositório. Credenciais do conector Gmail não são credenciais SMTP do Supabase; não houve tentativa de reutilizá-las. Não foi contratado serviço pago, inventado remetente ou desativada confirmação.

Depois da configuração: solicitar cadastro uma vez no aplicativo, confirmar o email recebido e entrar. Só então criar a empresa na conta autenticada e prosseguir ao aceite com dados fictícios. A publicação atual 1.24.0 e a produção anterior continuam preservadas; nenhum usuário foi criado ou confirmado administrativamente nesta investigação.
