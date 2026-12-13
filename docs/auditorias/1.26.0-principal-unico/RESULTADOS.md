# 1.26.0 — um único sistema local principal

## Decisão e limites

O responsável pediu uma única versão/conta/interface. Foi esclarecido que a principal e Dark Tech usavam o mesmo código, mas armazenamento local separado, e foi escolhida explicitamente a opção **um sistema principal, sem nuvem**. Portanto esta entrega não cria conta nem sincroniza aparelhos, não ativa Auth e não altera banco remoto.

O uso novo é somente no endereço principal. `/dark-tech/` e sua privacidade encaminham para os equivalentes principais, mantendo consulta/fragmento, sem inicializar outro app e sem ler/apagar storage. Homologações congeladas e recuperações são arquivo histórico preservado, não alternativas de operação.

## Dados locais anteriores

A principal mantém suas chaves originais. A ferramenta “Conferir dados da base anterior” fica no histórico interno, acessível pela Área técnica. Não executa no boot nem copia registros só por abrir um link.

- Lê os cinco conjuntos salvos da principal e da antiga base local: OS, catálogo, manuais, sequências e agenda.
- Cria prévia com os mesmos validadores/limites do backup completo e valida decodificação de imagens antes de liberar os backups.
- Exige baixar separadamente os dois backups e confirmar que foram guardados fora do armazenamento do site. Download solicitado não comprova que o usuário guardou o arquivo; a confirmação é explícita.
- Deduplica somente o mesmo identificador com conteúdo normalizado igual. Não junta por nome/CPF/valor e não renumera OS com vínculos financeiros/documentais.
- Mesmo número/ID com conteúdos diferentes bloqueia a integração. O limite combinado também bloqueia, mantendo disponíveis os backups individuais válidos.
- Confere as duas bases antes e depois de operações assíncronas; a confirmação usa Web Locks nos dois namespaces. Grava a união apenas no principal usando o journal/rollback do backup completo. A base antiga não é apagada.
- Rascunhos e anexos não salvos NÃO são integrados nem incluídos no backup completo. Nomes e IndexedDB antigos permanecem intactos, com aviso explícito se houver rascunho local. Não afirmar que foram transformados em OS nem pedir limpeza de dados.
- Caches remotos, homologações, outros perfis e outros aparelhos não são integrados por esta ferramenta. Conflitos exigem conciliação assistida com os dois backups preservados.

## Evidência técnica

- `tests/unificacao-local.test.cjs`: união de OS distintas, deduplicação, contadores máximos, origem intacta, conflitos nas quatro entidades, concorrência nas duas bases, journal interrompido, exclusão de credencial legada dos novos dados/backups e preservação de rascunhos/outras bases; bloqueio de limite combinado sem impedir backups individuais.
- `tests/publicacao-unica.test.cjs`: preservação/retorno de todos os bytes anteriores; recusa de segundo app, lista indevida, origem corrompida, destino destrutivo, falta de confirmação de backup separado, corrupção e traversal.
- `scripts/verificar-principal-unico.cjs`: Chromium nativo sobre o build público real, sem instrumentação de domínio, PDF/storage/locks/download simulados. Pré-condições sintéticas; navegação interna por orquestrador ES público, não aceite da senha visual. Verifica encaminhamento, ausência de segundo app, storage sem migração automática, prévia, backups reais, confirmação cancelada, integração/recarga, conflitos bloqueados e origem/rascunho/arquivo do IndexedDB anterior preservados. Rede HTTPS externa bloqueada, tentativas e erros JS contabilizados.
- Suíte histórica dos dois namespaces permanece como regressão de compatibilidade: `tests/browser/server.cjs` e `tests/helpers/public.cjs` pedem explicitamente a fixture `compatibilidade: true` para o laboratório antigo. Isso NÃO é o HTML de `/dark-tech/` servido por `npm start` ou pelo build publicado. A qualidade executa adicionalmente o smoke sobre `dist/`, sem essa fixture.
- Todas as URLs internas de módulos passam para `v=26`, inclusive a instrumentação dos testes. O bootstrap passa a `app-entry.mjs?v=26`, evitando grafo de módulos/config de gerações diferentes em navegador com cache antigo.

O ensaio local de publicação parte da reconstrução sintética mantida em `.cache/producao-local/site-pdf-final`; não equivale ao artefato realmente publicado. O workflow exige baixar o artefato real de Pages `49067668911`, verifica integridade, preserva homologações/recuperações byte a byte, salva a raiz 1.25 em `.snapshot` sob `recuperacao/antes-1.26.0/` e testa retorno antes de publicar. O estado final de CI/merge/Pages fica no PR e nos runs associados; não presumir deploy pela existência deste documento.

Logs locais não versionados: `.cache/principal-unico/`.

## Controles locais observados

- Check completo: **647 testes Node aprovados**, 332,6 s; lint/formatação/sintaxe/configuração aprovados. Build aprovado e auditoria sem vulnerabilidades.
- Aceite nativo sobre o build público final: **PASS** nas duas jornadas (união e conflito), incluindo preservação de um arquivo sintético no IndexedDB anterior; zero erros JS e zero tentativas HTTPS externas. Os backups foram realmente baixados.
- Ensaio local do publicador e retorno: **PASS**, byte a byte, contra origem reconstruída/sentinela explicitamente identificada, não contra o artefato remoto.
- A qualidade executa a suíte Chromium completa e o smoke do principal real após build. O workflow de Pages repete controles e exige o artefato remoto real antes de publicar; resultados finais verificáveis ficam no PR/run de integração.

## Ajuste do contrato de regressão

O CI do candidato `6cb6e0e` executou 157 Chromium: 156 passaram e um teste de grafo falhou porque contava toda a allowlist de módulos, excluindo só o portal. O novo módulo de encaminhamento tem entrada de página independente e corretamente não é carregado como parte do núcleo da aplicação/fixture legada. O teste foi corrigido para excluir explicitamente ambas as entradas independentes e exigir igualdade da lista completa de caminhos carregados, não apenas reduzir uma contagem. Reteste local direcionado: **1 aprovado, 16,3 s**. A suíte completa deve ser repetida no CI; essa falha não foi declarada aprovação nem usada para publicar.

## O que não foi comprovado

Nenhum armazenamento real dos aparelhos do responsável foi acessado ou integrado pelo agente. A ferramenta só pode tratar o perfil em que o próprio usuário a executar. Impressão física, recebimento WhatsApp, crédito bancário, identidade de assinatura e login/sincronização remotos continuam fora do aceite desta rodada. Não são necessários novos serviços para usar o sistema local único.
