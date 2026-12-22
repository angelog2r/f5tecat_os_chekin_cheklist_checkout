# Índice de evidências do redesign

Candidata avaliada: `a64e946a5e1544ad0f68fd162c0dcddad9849825`.

- `validacao-acesso-fotos.md`: resultados, limitações, falhas investigadas e instruções de reprodução da validação sintética de senha, bloqueio e fotos.
- `validacao-botao-foto.cjs`: cenário que utiliza a interface e uma foto recuperada após recarga, com upload e compartilhamento simulados. Não altera a senha de produção e não envia dados a serviços externos.
- `financeiro-desktop.png` e `financeiro-celular.png`: capturas sintéticas locais do financeiro, obtidas antes da correção financeira final; servem como evidência visual histórica, não de funcionamento do commit atual.

Os logs locais do commit avaliado permanecem em `.cache/redesign-financeiro-check.log` (809/809) e `.cache/redesign-financeiro-browser.log` (256/256). `.cache/concorrencia.patch` é uma preservação separada e não deve ser removida junto com estas evidências.

Estas evidências descrevem a candidata identificada acima. Alterações posteriores apenas de documentação e evidências não alteram os resultados históricos nem substituem as verificações do novo commit.
