# Changelog — F5Tec

Versionamento semântico a partir de 1.5.0. Este arquivo não tenta reconstruir releases antigas sem verificação. As versões abaixo não recebem datas retroativas.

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
