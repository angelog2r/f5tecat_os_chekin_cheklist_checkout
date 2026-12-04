# Tratamento da auditoria QA/QC — 03/12/2026

Escopo: achados da auditoria solicitada pelo responsável, seguidos de autorização para tratar todos. Aplicação estática mantida, sem backend ou novos serviços externos. IDs, chaves de armazenamento e WhatsApp preservados. A auditoria anterior em `AUDITORIA.md` continua sendo registro histórico, não evidência do estado atual.

## Rastreabilidade

| ID | Tratamento | Âncora de implementação e evidência |
| --- | --- | --- |
| QC-01 | Corrigido | `script.js`, B04 `sincronizarPecasChecklist`: alterações de itens revogam aprovação e laudo. Sincronização idempotente preserva aprovação. Regressão unitária e Chromium. |
| QC-02 | Corrigido nos cenários reproduzidos; limite arquitetural explicitado | B12 `salvarOS`, `comTravaHistorico`, `exigirRevisaoOS`, `setHistorico`, listener `storage`; B15 revisão de base no rascunho. Histórico relido após captura, revisão da OS verificada antes da gravação e Web Locks quando disponíveis. OS distintas preservadas, mesma OS conflitante bloqueada, rascunho obsoleto não restaura aprovação após refresh. PDF também verifica revisão das fotos. Regressões de concorrência simulada e duas abas reais. |
| QC-03 | Corrigido | B16 `importarBackup` reinicia formulário, flags, timers e sessão antigos depois da importação bem-sucedida. Mantém confirmação/cópia de recuperação. Regressão unitária e importação de arquivo JSON no Chromium. |
| QC-04 | Corrigido | B13 `enviarDiagnosticoCliente` usa registros atuais no reenvio. Primeira versão preservada em `preOrcamento.registrosOriginais`. Unitário e Chromium: R$100 → R$200, reenvio com R$200 e original com R$100. |
| QA-01 | Mitigação operacional/documentação; limitação permanece | README e política deixam explícito: bloqueio visual não é autenticação, armazenamento não é criptografado, perfil/dispositivo compartilhado não fornece segregação. Nenhum hash novo é apresentado como solução de segurança. Autenticação/autorização real exigiria outro escopo arquitetural. |
| QC-05 | Corrigido com falha explícita quando armazenamento indisponível | Novo módulo local `rascunho-fotos.js` usa IndexedDB, sem rede. B11 salva/recupera arquivos por chave de atendimento e não dispara eventos artificiais de edição ao restaurar. Aviso aguarda confirmação local; erro não promete salvamento. Reset/importação/troca de OS descartam rascunho anterior, limpeza geral limpa a base. Regressões fake-indexeddb e Chromium com arquivo real, refresh, exclusão e falha de quota simulada. Senha/padrão não persistem. |
| QC-06 | Corrigido | B10 `marcarChecklistEmLote` e B03 `invalidarLaudoSaida`: ações em lote e individuais compartilham invalidação. Sem mudança real, laudo não é revogado. Defeitos adiados continuam respeitados. Unitário e Chromium. |
| QC-07 | Corrigido | B12 `salvarOS`: dados atuais prevalecem sobre os antigos, exceto registros originais deliberadamente preservados. Teste salva/reabre observação e prioridade revisadas. |
| QC-08 | Corrigido | B04 `revalidarCamposCliente`, chamado nas atualizações de estado; B09 usa o mesmo validador nos eventos. Reset, OS e link programáticos não conservam erro de outro CPF/telefone. Regressões unitárias e Chromium. |
| QC-09 | Corrigido | B04 `validarTroco`, integrado à validação do orçamento e resumo. Exige valor numérico positivo, não inferior ao total; dispensa condição fora do pagamento em dinheiro com troco. Regressões de texto, vazio, negativos, Infinity, abaixo/igual/acima do total. |
| QA-02 | Corrigido | `playwright.config.cjs`, `tests/browser/`, script `test:browser`; workflows `test.yml` e `deploy.yml` instalam Chromium e exigem suíte antes do build/publicação. Testes no subdiretório `/f5tec-pages/`. |
| QA-03 | Redução cirúrgica de acoplamento; dívida residual documentada | Centralizadas invalidações, ações de checklist em lote e validação CPF/telefone/troco. Persistência binária isolada em módulo próprio. Sem reescrita ampla, framework ou alteração dos contratos legados. O arquivo `script.js` ainda contém responsabilidades acopladas e deve continuar sendo modularizado apenas com regressões correspondentes. |
| QA-04 | Corrigido | Removidos CSS `.pre-linha input` e três funções sem chamadas de produção. Testes passaram a consultar a função de pendências efetivamente utilizada. Controles ocultos de acessórios preservados por compatibilidade. Artefatos de navegador permanecem em `.cache/`, ignorados e fora da lista pública. |
| QC-10 | Inconsistência de rótulo corrigida; cadastro não inventado | Rodapé e política usam CPF/CNPJ, como os PDFs. Número existente e chave `config.cnpj` preservados. A confirmação do cadastro pelo titular e a revisão jurídica dos termos não são substituídas por esta alteração técnica. |

## Resultado local

- 240 testes automatizados aprovados (incluindo 17 regressões novas de auditoria/IndexedDB).
- 8 cenários Chromium aprovados, em subdiretório Pages e com telas de 320 a 1440 px.
- Build concluído, `npm audit` sem vulnerabilidades e `git diff --check` sem erros.
- Sem envio de mensagens ou upload externo nesta validação.

## Validação reproduzível

```sh
npm ci
npm run check
npx playwright install --with-deps chromium
npm run test:browser
npm audit
npm run build
git diff --check
```

A suíte de navegador bloqueia requisições HTTPS externas, usa dados sintéticos, simula WhatsApp e não executa upload de fotos para provedores. Os PDFs usam jsPDF real; os testes verificam 20 imagens por documento, posições dentro da página e continuação da paginação.

## Limites que não devem ser confundidos com defeitos resolvidos

- Web Locks e verificações de revisão reduzem conflitos locais; isso **não converte localStorage em banco transacional**, não sincroniza dispositivos e não fornece colaboração multiusuário. Em navegadores sem Web Locks, há verificação otimista de revisão, sem promessa de atomicidade entre processos.
- Dados no localStorage/IndexedDB podem ser removidos pelo navegador, pelo usuário ou por políticas de armazenamento. Aguarde a confirmação local, mantenha backups do histórico e trate avisos de falha antes de fechar a página. Fotos apenas do rascunho ainda não fazem parte do backup do histórico até serem salvas na OS.
- O bloqueio visual permanece contornável por quem tem acesso ao perfil do navegador. Resolver confidencialidade multiusuário não cabe exclusivamente neste front-end estático.
- CI cobre Chromium. Não equivale a homologação de Safari/iOS, Firefox, leitores de tela, WhatsApp real ou disponibilidade dos provedores externos.
- CPF/CNPJ é identificação neutra, não validação de titularidade nem homologação fiscal/jurídica.
