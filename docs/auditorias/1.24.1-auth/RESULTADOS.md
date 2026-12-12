# Correção 1.24.1 — senha no cadastro da equipe

## Causa e retificação

O log de Auth fornecido pelo responsável mostrou signup HTTP 400, `validation_failed`, “Signup requires a valid password”, senha vazia/ausente. O responsável informou também que o endereço já era membro ativo da organização. A atribuição anterior da tentativa ao SMTP foi precipitada: a restrição verificada existia naquele momento, mas não comprovava a causa do request observado.

Reprodução do handler 1.24.0 (`1d805b9`): Entrar capturava a senha para sua chamada e esvaziava o campo antes da resposta. Se o login fosse recusado e o operador usasse Solicitar cadastro em seguida, a nova leitura encontrava o campo vazio. Não havia bloqueio local para impedir o request vazio.

O teste nativo executado com o handler antigo falhou como esperado: após login recusado, o campo que deveria conservar a credencial fictícia estava vazio. O log dessa reprodução está em `.cache/nuvem/credenciais-antes.txt`. Nenhuma senha real foi usada ou registrada.

## Correção aplicada

Commit da aplicação: `b844f3289f4dc03c19799a057f922042c1d6e42f` (inclui o tratamento seguro de erros preparado em `78e4d8c`).

- Capturar email e senha antes de alterações de estado.
- Manter a senha somente no campo/memória se a autenticação/cadastro falhar, sem persistir em storage, histórico, rascunhos ou backup.
- Limpar o campo após autenticação/cadastro aceito e no logout.
- Recusar senha ausente no login e cadastro abaixo de seis caracteres antes de qualquer HTTP, na interface e no cliente REST.
- Enviar a senha válida exatamente como digitada, sem trim/normalização.
- Distinguir erros conhecidos do Auth com mensagens fixas, status HTTP e código em lista positiva, sem ecoar textos arbitrários do servidor.
- Não criar conta manualmente, confirmar usuário administrativamente ou desativar confirmação de email.

## Controles observados

| Controle | Resultado |
| --- | --- |
| Node completo, lint, formatação, sintaxe/check-project | 621 testes aprovados, zero falhas/skips; demais gates aprovados |
| Build e dependências | Aprovados; auditoria com zero vulnerabilidades |
| Regressores nativos de senha, principal/Dark Tech | 2 cenários aprovados: payload exato no cadastro direto e após login recusado, vazio/curto bloqueados sem rede, campo limpo após aceite, senha fora de localStorage/sessionStorage |
| Integração direcionada adicional | 4 cenários aprovados: dois contextos, fotos/bases/portal/revogação/arquivamento e migração/retorno, nos dois ambientes |
| Publicador isolado | Teste aprovado: raiz + 1.20 + 1.24.0 preservados; namespace 1241 separado; recusa de sobrescrita, versão não autorizada e origem incompleta |
| CI completo/publicação | Qualidade 49012810656 e Pages 49012810162 SUCCESS no commit b844f32; 147 Chromium completos aprovados em ambos. Preservação da publicação anterior, smoke nativo e gateway remoto aprovados |

A rede Auth/REST desses testes é interceptada/adaptada para dados sintéticos. O teste de credenciais registra somente comparações booleanas do payload, nunca corpo/senha em log. Isso comprova o envio do campo, não a entrega de email por um provedor real.

## Publicação e reteste

**[Correção publicada e conferida em 1.24.1](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.24.1/)**. Página pública exibiu 1.24.1 e o módulo público conferido contém a captura/validação das credenciais e limpeza somente após aceite.

[Qualidade 49012810656](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/49012810656) · [Pages 49012810162](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/49012810162).

Destino: `/homologacao/1.24.1/`, sem sobrescrever 1.24.0, 1.20.0 ou raiz 1.18.4. A origem de preservação é o artefato completo do Pages `49004906658`.

Para retestar, abrir a nova versão, preencher URL/chave publicável e email, digitar a senha e usar Solicitar cadastro. Confirmar o email recebido e depois entrar. Se houver erro, compartilhar apenas a mensagem/código, nunca senha, token ou link privado.

Não é necessário reinstalar o esquema ou limpar dados locais para corrigir este defeito. A 1.24.0 permanece como snapshot anterior e não deve ser usada para retestar a correção. O teste real de email/login continua aberto até o resultado informado pelo responsável.
