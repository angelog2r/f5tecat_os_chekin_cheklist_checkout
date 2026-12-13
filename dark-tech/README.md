# Endereço antigo — compatibilidade, não outra versão

Desde a 1.26.0 há somente um sistema local no endereço principal. `/dark-tech/` e sua página de privacidade encaminham para os equivalentes principais, preservando consulta e fragmento do link. Nenhum storage é lido ou apagado pelo encaminhamento.

A principal já usa o visual aprovado. Não há outro tema, conta ou base a escolher para a operação nova. Dados salvos antigos podem ser conferidos na principal em Área técnica → Histórico → Conferir dados da base anterior; integração exige backups e é bloqueada se o mesmo identificador tiver conteúdos diferentes. A origem não é apagada e rascunhos/anexos não salvos não são integrados automaticamente.

`scripts/laboratorio.cjs` e a opção interna `compatibilidade: true` permanecem somente para fixtures de regressão de contratos legados. Não são o HTML servido por `npm start` nem pelo build publicado. Homologações congeladas são arquivo histórico, não alternativa recomendada de produção.
