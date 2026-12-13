# Validação local — 1.19.0 — entrada do aparelho

> **Registro anterior à correção solicitada:** o campo digitável de IMEI/série foi retirado depois desta rodada. Os resultados e o manifesto abaixo identificam o snapshot anterior, não homologam o código corrigido. Consulte o [ajuste para identificação por foto e seus retestes](ajuste-foto/RESULTADOS.md).

## Identificação e alcance

- **Código:** 1.19.0, alterações locais sobre `726954c32b3297d9d3c6312f976497b2dcfbb403`, na branch `arena/e5d30b66-f5tecat-os-chekin-cheklist-che`. O manifesto SHA-256 nesta pasta identifica os arquivos efetivamente testados; o commit-base sozinho não contém as mudanças.
- **Ambiente:** sandbox Linux, Node 22.22.3, JSDOM e Chromium headless; página principal e laboratório Dark Tech, servidos em subdiretório local. Testes de guia nativo usam o grafo de produção sem instrumentação; outros cenários usam bindings exclusivos do harness, não publicados.
- **Dados:** exclusivamente sintéticos. Fixture `2026-0001` / Cliente sintético; segundo registro `2026-0002` para isolamento. Check-in guiado gera seu próprio número de OS. Identificação fictícia `QA-SERIAL-012345`.
- **Entrega parcial:** Etapa 0 + base textual de identificação/estado/acessórios da Fase 1. Não implementa Financeiro completo, nuvem, cadastro central de aparelhos, painel, catálogo ou congelamento integral das evidências.
- **Publicação:** não realizada neste registro. Último deploy confirmado antes deste bloco: 1.18.4. Servidor local/preview e build não são deploy do GitHub Pages.

## Controles

| Controle | Resultado local | Evidência |
| --- | --- | --- |
| Baseline QA antes da mudança | 31/31 aprovados | `baseline-qa.txt` |
| Consistência de versões, lint, formatação e sintaxe | Aprovados | `check.txt` |
| Suíte Node/JSDOM completa | 494/494 aprovados, nenhum ignorado | `check.txt` |
| Chromium completo | 115/115 aprovados, sem retries ou ignorados; 14,1 min, 2 workers | `browser.txt` |
| Build e allowlist | Aprovado; artefato em `dist/`, sem publicar | `build-audit.txt` |
| Auditoria npm | 0 vulnerabilidades reportadas nesta execução | `build-audit.txt` |

Comandos:

```sh
node --test tests/qaqc-bloqueios.test.cjs tests/qaqc-garantia-pdf.test.cjs
npm run check
LD_LIBRARY_PATH=/tmp/al2023/lib PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium npm run test:browser -- --workers=2
npm run build
npm audit --audit-level=high
```

O caminho do Chromium e de suas bibliotecas é específico deste sandbox; CI usa a instalação prevista no workflow. Logs iniciais com falhas não são convertidos em aprovação: na primeira rodada dirigida, dois asserts buscavam o acessório em bytes contíguos do PDF térmico, embora o texto estivesse dividido em linhas, e um assert exigia HTTPS também para a URL HTTP do laboratório local. O teste passou a reconstruir os operadores de texto do PDF e aceitar o protocolo HTTP do ambiente de teste. Nenhuma regra de negócio foi relaxada. A primeira tentativa do teste de paginação usava linhas artificiais largas demais para forçar transbordo no térmico; o mock foi ajustado para realmente atravessar páginas. A rodada completa final é a referência de aceite.

## Cenários específicos

### Novos campos — resultados Node/JSDOM observados

- [x] OS `2026-0001`: tipo Smartphone, PC/Notebook, Tablet e Outro; coletar, salvar e restaurar identificação, estado e acessórios após abrir nova janela JSDOM. Senha de teste não consta do armazenamento. OS `2026-0002` fica idêntica.
- [x] Alterar um campo em memória não reescreve o snapshot já persistido sem salvar.
- [x] Trocar perfil preserva os três campos, muda rótulo de identificação e mantém 19 testes PC, sem comodato para PC.
- [x] Gerar o link preferido com campos novos escolhe C2, preserva os valores e não inclui senha. Abrir o link não concede abas protegidas, recebimento ou aceite.
- [x] C1 e C2 anteriores continuam decodificáveis; novos campos foram anexados depois da referência de aceite, sem deslocar os anteriores.
- [x] Rascunho inclui os campos novos e não inclui senha; validação rejeita identificação excessiva.
- [x] Histórico/backup rejeita tipos inválidos e excesso em cada campo antes de sobrescrever a base existente. Limites: identificação 128, estado 2.000, acessórios 1.000 caracteres.
- [x] Link excessivo é rejeitado antes de aplicar os novos dados ou sobrescrever nome do cliente.
- [x] Busca pelo serial encontra a OS; detalhe usa texto, não interpreta marcação HTML. Mensagem à assistência contém a senha transitória; mensagem ao cliente não contém senha e inclui a identificação.
- [x] Mock de desenho PDF exercita textos longos nos novos campos, paginação A4/58 mm e coordenadas verticais dentro da área de cada formato. Isso testa a lógica de paginação, não impressão física.

Evidência: os 15 testes de `tests/aparelho-entrada.test.cjs` estão incluídos nos 494 de `check.txt`.

### Navegador — resultados observados

Os seis novos cenários de `tests/browser/aparelho-entrada.spec.cjs` foram aprovados, em ambos os ambientes:

1. Check-in guiado com os três campos; preparação da mensagem interceptada, OS de pré-check-in salva, sem recebimento físico. Link reaberto em outra página preserva os campos e não leva senha nem concede acesso técnico.
2. Geração real de arquivos PDF A4 e 58 mm, leitura dos textos e conferência de que a geração não altera o histórico. Download real do backup JSON, importação pelo controle de arquivo em um **contexto Chromium novo**, igualdade completa dos registros restaurados e busca/detalhes pelo serial.
3. Guia nativo, sem instrumentação: preencher PC/Notebook, recuperar rascunho após reload e voltar a Smartphone sem perder os novos campos, com mudança do rótulo.

A suíte também repete QA de cancelamento com resposta Não, edição cadastral/telefone após reload, garantia, PDFs sem alteração, status visual negado, fotos, comodato, PC, bloqueios de acesso e falhas de persistência. Resultado final: **115/115 aprovados** em `browser.txt`; inclui os seis novos cenários e todos os 109 cenários de regressão anteriores.

### Etapa 0 — reteste local com OS sintética

- [x] Cancelamento por recusa: selecionar Não no funcionamento, concluir uma única vez e preservar o estado declarado. Cenários `QA cancelamento` aprovados na raiz e no Dark Tech. Demais guardas permanecem cobertas pela suíte Node e pelos cenários de integridade.
- [x] Cadastro: editar telefone de `2026-0001`, salvar, recarregar, reabrir o editor pelo histórico e conferir o novo valor sem alterar status, histórico técnico ou garantia. Cenários `QA cadastro` aprovados na raiz e no Dark Tech. Histórico agregado de cliente ainda não existe e não foi alegado como aprovado.

## Limites e pendências do aceite

- A restauração descrita acima compara os registros do backup testado. A fixture contém apenas referência de foto sintética; **não comprova backup integral de arquivos reais, disponibilidade de URLs, retenção de fotos ou recuperação de mídia em aparelho físico**.
- WhatsApp é interceptado/mockado nos cenários automatizados: verifica preparação da mensagem e prevenção de duplicidade, não entrega real ao destinatário.
- PDF é gerado pelo jsPDF real no Chromium e seu texto é conferido; não houve impressão física nem homologação visual em todos os equipamentos.
- Os valores de estado/acessórios são declarados na entrada, inclusive no atendimento remoto. Não equivalem a conferência física e não liberam a bancada.
- O novo serial não identifica automaticamente uma unidade única nem mescla OS/clientes. O snapshot da OS é independente; congelamento imutável completo de respostas/fotos permanece pendente.
- Rascunho recuperado após reload não significa sincronização entre dispositivos. O contexto novo do teste de backup recebe um arquivo importado manualmente.
- Não houve uso ou mutação do Supabase. Não há autenticação de servidor, RLS, sincronização ou portal persistente nesta entrega.
- O mapeamento final das 13 perguntas do escopo e o aceite completo de aparelho/evidências permanecem pendentes; não reduziram os 19 testes PC ou os 25 móveis existentes.
- Histórico agregado do cliente, planilha completa, etapas/parada/prazo, painel, catálogo, assinatura e Financeiro ficam nos blocos seguintes. As regras financeiras reconciliadas estão documentadas, não implementadas por este bloco.
- O checklist mestre continua sendo modelo de aceite integrado. Os subitens locais acima não autorizam marcar um item amplo como concluído nem substituem homologação do responsável ou confirmação de deploy.
