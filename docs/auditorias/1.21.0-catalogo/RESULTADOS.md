# Catálogo local — código 1.21.0 validado localmente

## Escopo executado

Continuação autorizada das modificações do sistema, na mesma branch de trabalho. Não houve troca de branch, merge ou nova publicação por este bloco. A homologação pública **1.20.0** continua congelada e a raiz pública continua **1.18.4**.

Na aba 3, o catálogo local tem:

- Serviços/peças com descrição, preço padrão, URL HTTPS de foto opcional e situação ativo/inativo.
- Cadastro/edição/reativação/inativação; nenhuma exclusão automática e nenhum controle de estoque.
- Preços validados em centavos: até duas casas, sem separador de milhares, sem expoentes ou negativos. Zero explícito é aceito.
- Busca normalizada e filtro ativos/inativos/todos; até 500 registros e primeiros 50 resultados na tela, com indicação para refinar a busca.
- Descrições renderizadas por `textContent`. Fotos não são carregadas automaticamente nem enviadas a terceiros: o operador pode abrir o endereço fornecido em outra aba, sem credenciais na URL e com `noopener noreferrer`.
- Uso no orçamento preenche os campos existentes, quantidade inicial 1. O operador confere e pressiona **Adicionar**, seguindo o fluxo normal, que invalida aprovação anterior quando necessário. Apenas escolher um item não grava OS, não quita, não altera aprovação nem libera checkout.
- A OS recebe cópia de descrição/categoria/preço, não uma referência mutável ao catálogo. Edições/inativação no catálogo não reescrevem itens já adicionados à OS.

Não há catálogo remoto, estoque, upload novo de foto, desconto novo, autenticação ou integração financeira por este bloco.

## Persistência, conflito e recuperação

Chave derivada de `CFG.storageKey + '_catalogo_v1'`: separa principal/Dark Tech e também a homologação, cujo prefixo próprio já é aplicado no build de teste. Controles não entram no rascunho de atendimento. Trocar/iniciar atendimento não exclui o catálogo.

- Leitura não grava nem migra a base. JSON/formato/IDs/campos/limites inválidos bloqueiam edição sem sobrescrever o original.
- Escrita compara o texto original para recusar uma base obsoleta detectada de outra aba. O evento `storage` avisa sem descartar o formulário em edição; o operador recarrega explicitamente. Isso é proteção otimista local, **não uma transação serializável de servidor**, nem sincronização entre dispositivos.
- Erro de quota/permissão não é tratado como sucesso.
- Exportação JSON própria. Importação valida tamanho (até 1,5 MB), formato e todos os itens antes de confirmar substituição. Após confirmar, revalida a base e solicita download do catálogo anterior antes da troca. Cancelar não substitui.
- Download solicitado não prova que o usuário guardou o arquivo; conferir downloads. Catálogo não está embutido no backup de OS e essa limitação aparece junto aos controles. Backup completo unificado continua pendente no checklist mestre.

## Casos e evidências

Dados fictícios: Limpeza sintética, Peça sintética de catálogo, Item de teste A/B; fotos em `https://example.com/` apenas como link não carregado automaticamente. Nenhuma OS/credencial real foi usada.

| Controle | Estado |
| --- | --- |
| 8 testes novos Node/JSDOM de domínio/repositório/interface | Aprovados |
| 12 testes direcionados catálogo/publicador congelado/módulos ES | Aprovados |
| 4 cenários Chromium específicos, principal + Dark Tech | Aprovados (2,1 min, um worker por arquivo) |
| Regressão completa Node/JSDOM após revisão | 541/541 aprovados, nenhum ignorado; `check.txt` |
| Regressão completa Chromium após revisão | 127/127 aprovados, 4 workers, 9,9 min; `browser.txt` |
| Build/auditoria do snapshot final | Aprovados; 0 vulnerabilidades reportadas; `build-audit.txt` |

Comandos:

```sh
npm run check
LD_LIBRARY_PATH=/tmp/al2023/lib PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium npm run test:browser -- --workers=4
npm run build
npm audit --audit-level=high
```

Os novos casos de Node cobrem validação/limites/centavos/zero, IDs duplicados, URLs inseguras, cópia independente, item inativo recusado, não gravação na leitura, quota, conflito, corrupção preservada, interface de cadastro/uso/edição/inativação, HTML literal e exclusão do rascunho.

Os quatro casos de Chromium exercitam CRUD, cópia sem alterar aprovação/OS, exportação real para download, importação e download de segurança, recarga, varredura axe do catálogo, viewport 390/1280 e conflito por alteração em outra página do mesmo contexto; importação inválida deixa o original intacto. Isso não prova funcionamento físico, sincronização remota ou entrega de foto externa.

O [registro visual de 390px](catalogo-390px.png) usa um item fictício e foi capturado com os estilos finais. A última revisão visual ficou restrita aos seletores do catálogo (campos/botões com tema e altura mínima e uma coluna em telas pequenas). Ela ocorreu durante a rodada completa; por isso, **os quatro cenários específicos foram repetidos depois dela**: 4/4 aprovados, com axe e viewports 390/1280, em `browser-estilo-final.txt`. Os 28 testes direcionados catálogo/fluxo operacional, lint, formato e build também foram repetidos após esse acabamento. Não apresentar a soma dessas rodadas como testes diferentes na suíte completa.

### Ajustes encontrados na revisão

- Catálogo não deve impedir validação de uma OS por uma URL ainda não salva no editor; foto usa texto com teclado de URL e validação própria ao cadastrar.
- A primeira rodada completa Node detectou dois placeholders ausentes nos novos campos. Foram adicionados sem retirar o teste; 28 testes direcionados operacionais/catálogo passaram após o ajuste.
- A rodada antiga Chromium foi interrompida para repetir sobre o HTML final. O servidor órfão exclusivo dos testes na porta 5174 foi encerrado pelos PIDs identificados; não se alteraram os servidores das cópias de teste.
- A regressão de grafo detectou duas importações antigas em `utils.mjs`: módulos vinham com os identificadores 12 e 13 ao mesmo tempo. Os imports foram alinhados; a rodada antiga foi interrompida e a completa 127/127 foi repetida, sem relaxar a exigência de um único grafo. Identificadores finais: entry21 / ES13 / guia14 / componentes5.
- O publicador de homologação está explicitamente congelado em 1.20.0 e agora recusa código de outra versão. Antes de publicar 1.21.0 será necessário preparar o novo caminho e preservar 1.20.0; não sobrescrever silenciosamente a cópia que o responsável está testando.

## Próximos itens já autorizados

Complementos de itens/quantidade/desconto e orçamento/PDF/exportações/evidências conforme checklist mestre, depois Financeiro e nuvem. Aprovação não é pagamento; não alterar taxas, protocolo de bancada, senha transitória ou guardas de entrega por este catálogo.

## Identificação da evidência

Base versionada anterior: `2933f398dc36928ac64799ecf3d098711bb6e97a`, com as modificações 1.21.0 deste diretório de trabalho. `FONTES-SHA256.txt` identifica os arquivos finais; não atribuir estes testes ao commit-base sem as alterações. As fontes finais são o mesmo grafo de produção; instrumentação dos cenários só é usada no harness, fora da allowlist.
