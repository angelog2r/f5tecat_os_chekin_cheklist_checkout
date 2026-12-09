# Changelog — F5Tec

Versionamento semântico a partir de 1.5.0. Este arquivo não tenta reconstruir releases antigas sem verificação. As versões abaixo não recebem datas retroativas.

## [1.7.0]

### Refatoração incremental — etapa 3A
- Entrada ES nativa (`app-entry.mjs`) carrega os módulos antes do núcleo e, depois, o guia opcional.
- Definições fixas de triagem, hardware, fotos e calendários extraídas para `atendimento-dados.mjs`.
- Validação/formatação de links e transporte de fotos extraídos para módulos ES sem DOM; rede, multipart, temporizadores e cancelamento recebidos por dependências explícitas.
- Ponte transitória preserva consumidores, estados e testes do núcleo clássico, sem duplicar a implementação dos módulos.
- OnlyFiles e alternativas anteriores, prazos, cache, filas, mensagens, dados e isolamento mantidos. Servidor/allowlist/build suportam `.mjs`; falha no carregamento ES mantém recuperação de erro no boot.
- A migração integral de estado, persistência, eventos e PDFs ainda está pendente; esta é a primeira entrega da etapa 3, não a conversão completa do monólito.

## [1.6.0]

### Manutenção — etapa 2
- Laboratório gerado a partir do HTML e da política principais; removidas as cópias de scripts, estilos, logo, bibliotecas e configuração.
- Um único conjunto de assets compartilhados por caminhos relativos compatíveis com GitHub Pages; bibliotecas de PDF resolvidas pela localização do script.
- Histórico, rascunhos, contadores e bancos IndexedDB legados permanecem separados por ambiente. Falta de configuração de fotos impede abrir qualquer banco, em vez de assumir produção.
- Build e servidor usam o mesmo renderizador; testes cobrem geração, integridade dos assets, dados antigos e isolamento. Nenhum backend ou runtime Node necessário no site publicado.
- Mantido o pipeline OnlyFiles restaurado no commit anterior. Módulos ES e ferramentas de estilo/lint continuam para etapas futuras.

## [1.5.1]

Commit de restauração, incluído na publicação 1.6.0; não houve deploy separado desta versão.

### Alterado
- Por solicitação do responsável, restaurado o pipeline anterior: OnlyFiles primeiro (`expire=0`, retenção sem expiração solicitada, best-effort), seguido de Tmpfiles, Litterbox (72h solicitadas) e Catbox.
- CSP, política e testes restaurados para refletir os provedores reais. Não há garantia de permanência, privacidade dos links nem exclusão automática.
- Mantidos Node fixado, versionamento e verificações da etapa 1.

## [1.5.0]

### Segurança e privacidade
- Novos uploads somente para Litterbox (72 horas solicitadas) e Tmpfiles (alternativa temporária de aproximadamente uma hora, conforme o serviço).
- Removidos novos envios ao OnlyFiles e Catbox; nenhuma solicitação de retenção sem expiração. Falha dos serviços temporários interrompe o envio sem marcar o laudo como enviado.
- CSP restringe conexões aos dois destinos de upload; links legados continuam reconhecidos sem migração ou revogação de arquivos externos.
- Política de privacidade revisada, sem garantia de exclusão externa. Fotos permanecem locais até o envio explícito; normalização, nome genérico, timeout e ausência de credenciais preservados.

### Manutenção
- Node 22.22.3 fixado em `.nvmrc`, engines e lockfile; ambos os workflows usam `node-version-file`.
- Versões do pacote, lockfile, aplicação e laboratório alinhadas. Verificação automática bloqueia divergências de release, changelog e configuração do Node.
- Plano de refatoração incremental documentado; módulos ES, eliminação da duplicação, seletores, estilos e lint/format ainda não foram implementados nesta etapa.

## [1.4.12]

### Alterado
- Grafia da assistência padronizada como F5Tec na interface, mensagens e PDFs.
- Última publicação anterior ao alinhamento de versões; o pacote ainda declarava 1.4.0. Nenhuma reescrita de registros históricos.
