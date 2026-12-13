# Evidência de ativação de nuvem 1.24

## Projeto e alterações autorizadas

- Projeto F5 Tec: `ddkyxrzepniotaqhnqra`, região `sa-east-1`.
- Migração `f5tec_nuvem_multiempresa_1240`: versão do histórico remoto `20261212172718` (timestamp gerado pelo serviço; não usado como data local da documentação).
- 18 tabelas `public.f5_*`; todas com RLS. Nenhuma concede SELECT/INSERT/UPDATE/DELETE direto a `anon`; nenhuma concede INSERT/UPDATE/DELETE direto a `authenticated`.
- 26 funções SQL. SHA-256 do contrato normalizado de nomes/argumentos/retornos/definer/volatilidade/configuração/corpo sem whitespace/comentários: `efdda1df365359af4b2d69bf4bbd7619d4852e150e4c2b4e659699ce55d8079b`, igual no PostgreSQL remoto e PGlite com a migração local.
- Auth, REST e banco saudáveis, confirmado pela API de saúde do serviço.
- Somente uma chave **publicável** criada para o frontend; nome `f5tec_homologacao_1240`. Nenhuma chave secreta recuperada ou publicada.
- Site URL e allowlist do Auth ajustados somente para os caminhos 1.24.0 e 1.24.0/dark-tech no Pages. Email/senha habilitado; confirmação de email mantida; login anônimo e telefone desabilitados. Nenhum SMTP próprio contratado/configurado.

## Aceite real de SQL/RLS

Executado `scripts/aceite-nuvem-transacional.sql` no projeto pelo conector. Resultado:

> PASS: RPC, 10 recusas, 3 papéis, isolamento, retry, CAS, portal, aprovação sem quitação e revogação; fixtures revertidas

O script cria UUIDs/usuários/empresas/OS apenas sintéticos, dentro de BEGIN/ROLLBACK. Não enviou email, não criou conta permanente, não importou histórico real nem atribuiu administrador a pessoa desconhecida. Alterna `SET LOCAL ROLE authenticated/anon` e `request.jwt.claim.sub` para comprovar autorização do banco sem privilégios de superusuário nas chamadas verificadas. O próprio setup é administrativo e temporário.

Cobertura: isolamento entre duas empresas; retry sem duplicar; revisão obsoleta recusada; técnico sem pagamentos, bases de Financeiro, configurações, arquivamento nem promoção de papel; atendente pode registrar recebimento, mas não arquivar/alterar catálogo; portal sem valores não envia preços/total; dados privados e comentários internos ausentes; termos públicos preservados; aprovação não cria quitação; link revogado é recusado; anônimo não lê tabelas diretamente.

## Gateway HTTP remoto e limpeza confirmados

O step `Verificar gateway de nuvem sem dados reais` passou no [Pages 49004906658](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/49004906658). O script `scripts/verificar-nuvem-remota.cjs` confere configuração pública do Auth (email habilitado, confirmação mantida), recusa real de leitura direta de tabela/RPC autenticada por anônimo e recusa de token inexistente no portal. Sem login, email enviado ou leitura de dados reais.

Após o aceite transacional, foram reconfirmados **zero empresas, OS, membros, links e mutações persistidos**. O serviço permanece pronto para o responsável cadastrar a própria conta e empresa, sem senha inventada ou compartilhada.

## Limites e próximos aceites

Esse resultado **não** é login HTTP GoTrue nem teste de JWT emitido pelo serviço. O Chromium de integração usa uma adaptação Auth/REST para PostgreSQL local; isso não foi renomeado para “teste remoto”. Ainda é necessário comprovar cadastro/confirmação de email/login real, CORS da jornada autenticada e jornada entre dispositivos reais. Não foi enviada mensagem WhatsApp nem consultado extrato bancário real. Nenhuma conclusão física pode ser deduzida de fixtures.

A aplicação depende de ação explícita para selecionar cache, migrar cópia e sincronizar. Conflitos não são mesclados automaticamente; backup não inclui rascunhos/tokens. Ver o contrato em `docs/NUVEM-OPERACAO.md`.
