# Backup manual e restauração TESTADA (plano FREE)

O Supabase FREE não tem backup automático. A garantia é o **backup manual
completo do balcão** (arquivo `.json` baixado pelo próprio sistema) e este
procedimento de restauração, que já roda como teste automatizado a cada
publicação.

## O que o backup contém

Gerado em **Área técnica → Gestão → Backup completo**
(`modules/backup-completo.mjs`, formato `f5tec-completo`, versão 4):

- todas as OS com as **fotos em bytes** (não links temporários);
- financeiro (lançamentos manuais), catálogo, clientes importados;
- contadores de numeração e gestão local;
- hash SHA-256 de integridade por arquivo.

Não contém: credenciais de aparelhos, rascunhos de tela nem fotos do catálogo
que só existem na nuvem.

## Rotina recomendada (5 minutos por semana)

1. Toda sexta, baixe um **Backup completo** e guarde fora do computador do
   balcão (pen drive, Google Drive pessoal, e-mail para si mesmo).
2. Nomeie o arquivo com a data (`backup-2026-12-18.json`).
3. Uma vez por mês, faça o **teste de restauração** no celular/navegador
   secundário (passo 3 abaixo). É este teste que mantém este runbook "testado".

## Restauração passo a passo

1. Abra o sistema no navegador onde quer restaurar.
2. **Área técnica → senha → Gestão → Restaurar backup** e escolha o arquivo.
3. O sistema:
   - valida o formato e o hash SHA-256 (arquivo adulterado é recusado antes
     de tocar em qualquer dado);
   - mostra o resumo do que será aplicado e pede confirmação;
   - confere que a base não mudou desde a leitura (mudança concorrente aborta
     antes de escrever);
   - aplica tudo numa transação com **journal**: se o navegador cair no meio,
     o próximo carregamento reverte o conjunto inteiro — nunca fica metade;
   - garante que os **contadores de numeração nunca retrocedem** (um backup
     antigo não faz novas OS repetirem número).
4. Confira a lista de OS e o financeiro antes de trabalhar.

## Recuperação de queda no meio

Se a restauração cair, na próxima abertura o sistema reverte sozinho pelo
journal e mantém os originais. Se a reversão também falhar, os dados
originais e o journal ficam preservados — não apague nada e chame suporte
com o aparelho em mãos.

## Provas automatizadas (executadas a cada publicação)

| Prova | Teste |
| --- | --- |
| Ciclo completo backup → apagar → restaurar com fotos, caixa, catálogo e contadores | `tests/backup-completo.test.cjs` ("backup completo restaura em armazenamento isolado…") |
| Arquivo adulterado/foto falsa/contador inválido recusado antes de escrever | `tests/backup-completo.test.cjs` ("adulteração de conteúdo…") |
| Mudança concorrente aborta antes do journal; contador nunca retrocede | `tests/backup-completo.test.cjs` ("mudança concorrente aborta…") |
| Queda em escrita intermediária desfaz tudo e conserva originais | `tests/backup-completo.test.cjs` ("falha em escrita intermediária…") |
| Recuperação de interrupção usa só chaves do ambiente correto | `tests/backup-completo.test.cjs` ("recuperação de interrupção…") |
| Restauração de fotos com cabeçalho/assinatura válidos | `tests/restauracao-fotos.test.cjs` |

Qualquer publicação que quebre estas provas **não é publicada**.

## E a nuvem (Supabase)?

- A cópia em segundo plano (modo sombra) **não substitui** o backup manual:
  ela espelha o balcão para consulta/relatórios e sobrevive a quedas, mas o
  backup `.json` é o que permite restaurar o balcão inteiro em qualquer lugar.
- Se o projeto Supabase for pausado ou excluído, nada local se perde: o
  balcão continua abrindo e salvando normalmente.
- Exportação de planilha (relatórios) continua disponível para conferência
  manual do financeiro.
