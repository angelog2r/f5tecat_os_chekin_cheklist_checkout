# Otimização do histórico e do carregamento inicial

## Escopo e referência

Base medida: commit `1893057395a43922c225cb5772fe7d9a2275159e` (PR27). Aplicação continua 100% client-side, sem novos pacotes, backend, migração de armazenamento ou alteração das regras de validação. Histórico continua em `CFG.storageKey`, com o limite de 2.000 OS do validador existente.

### 1. Cache de leitura (`script.js`, bloco 12)

- Cache `{ raw, parsed }`. Cada leitura verifica `localStorage.getItem(STORAGE_KEY)`; só faz parse/validação se a string mudar. Escritas externas, importação, remoção e `clear()` não ficam mascarados pelo cache.
- Foi escolhida a alternativa **congelar + clonar por chamada**: o snapshot JSON validado é congelado recursivamente uma única vez; `getHistorico()` sempre entrega uma cópia profunda nova e mutável. O copiador visita somente a árvore JSON previamente sanitizada/validada (sem getters, classes, funções, ciclos ou chaves perigosas), recriando objetos/arrays e reutilizando apenas valores primitivos imutáveis. Não há compartilhamento de objetos com os chamadores, inclusive nos registros aninhados. Funciona também sem `structuredClone`.
- Uma medição exploratória com `structuredClone` em cada leitura deu aproximadamente 1,8× no dataset de 1.000 OS: a cópia nativa passou a dominar o custo. A alternativa congelar+clonar prevista no pedido obteve 11,0×, sem remover a cópia defensiva. Não se devolve diretamente o snapshot para ganhar benchmark.
- `setHistorico()` mantém as verificações e erros de conflito/revisão. Atualiza o cache apenas depois do `setItem` bem-sucedido; a cópia normalizada por JSON nesse momento corresponde ao que efetivamente foi armazenado. Argumentos do chamador nunca são congelados. Falha de quota mantém o cache anterior.
- `erroHistoricoAvisado`, alerta adiado, recuperação explícita e retorno de lista vazia em falha permanecem. Falha de leitura não expõe dados antigos como se fossem atuais.

### 2. Índice, ordem e paginação (`script.js`, histórico; `index.html`)

- Uma lista ordenada por `criadoEm` decrescente, um `Map` por status, `buscaKey` por OS e assinaturas de revisão são derivados do snapshot **somente quando ele muda**. O índice usa os seis campos solicitados, unidos por espaço, com normalização e caixa pt-BR. A busca passa a fazer apenas `includes` na chave pré-normalizada.
- Mantido o debounce de busca de **150 ms**. Busca/status novos reiniciam o limite em 30; atualizações dos dados preservam o limite já carregado. O botão **Carregar mais** acrescenta blocos de 30, sem refazer os cards anteriores.
- Cache de cards por número + assinatura (os dois hashes numéricos de `assinaturaRevisaoOS`). Só OS alterada ganha card novo; excluídas saem do cache. Resultados que se repetem em outra busca reutilizam os mesmos nós, incluindo foco e detalhes abertos. Reconciliação move/remove somente o necessário, sem `replaceChildren` indiscriminado.
- Textos vazios preservados exatamente: `Nenhuma OS encontrada.` e `Nenhuma OS neste filtro.`. A única nova mensagem de UI é o rótulo do botão solicitado.
- O snapshot privado é usado em leitura pelo índice, sem clonar todas as fotos a cada tecla. A API externa `getHistorico()` continua devolvendo cópias mutáveis.

### 3. Eventos entre abas (`script.js`, listener storage)

- Ignora valores iguais quando não há sessão. `clear()` é tratado separadamente porque seus valores antigo/novo são ambos nulos: ainda limpa a tela e protege uma sessão aberta.
- Para a OS em edição, faz parse leve e compara `assinaturaRevisaoOS()` apenas desse registro; não executa `validarHistorico()` duas vezes no listener. Validação completa continua no leitor cacheado, antes de usar os dados na interface ou na persistência.
- O `catch` continua marcando conflito. O aviso e bloqueio de escrita são imediatos; somente a atualização visual do histórico é agrupada por **120 ms**, com um único timeout para rajadas.
- O cenário real de duas abas foi exercitado por Playwright: B altera a OS carregada em A; A recebe o aviso e a tentativa de salvar é rejeitada. Outra OS alterada não bloqueia a sessão indevidamente. Não é alegada validação manual por uma pessoa.

### 4. Bibliotecas sob demanda (`index.html`, geradores de PDF)

- Removidos do head os scripts de **jsPDF** e **QRCode**. `carregarJSPDF()` e o carregador local compartilhado usam Promise por caminho, URL relativa ao documento e carregamento único mesmo com solicitações simultâneas. Erro/timeout permite nova tentativa; o gerador mantém o fallback exato `PDF não carregado.`.
- A4/térmico aguardam jsPDF; QRCode é aguardado na própria geração do QR. Scripts continuam locais, permitidos pela mesma CSP, sem CDNs. O teste cobre o subdiretório de publicação do Pages.
- **LZString permanece defer no boot**: `descomprimirPayload()` é síncrona e usada para receber links compactados na inicialização. Movê-la para idle sem redesenhar esse fluxo quebraria links C1/C2. Ela não é usada só no envio WhatsApp; por isso não foi movida junto das bibliotecas exclusivas do PDF. Sua ordem relativa aos scripts críticos foi preservada.
- Ordem de config/utils/boot/script mantida; só os query-strings dos arquivos de produção modificados foram incrementados (`utils` 20 e `script` 60).

### 5. Micro-otimizações

- `normalizarTexto()` pula NFD/remoção de diacríticos para ASCII, mantendo exatamente o colapso de espaços e o trim. Unicode/acento continua no caminho original. Teste compara centenas de entradas com a implementação anterior, incluindo controles, espaços Unicode e acentos decompostos.
- O ID de detalhes do card só chama `replace` quando há caractere a substituir. As instâncias de cards inalterados são reutilizadas pelo índice.

## Benchmark reproduzível

Harness: [`scripts/benchmark-historico.cjs`](../scripts/benchmark-historico.cjs). Resultados brutos pequenos, sem os datasets: [`benchmarks/historico-antes.json`](benchmarks/historico-antes.json) e [`benchmarks/historico-depois.json`](benchmarks/historico-depois.json).

Ambiente: Chromium headless **158.0.8127.0**, viewport 390×844, movimento reduzido, mesma sandbox, sem CPU throttling, servidores locais; chamadas HTTPS externas bloqueadas. Dados inteiramente fictícios (500/1.000/2.000 OS, ~282/563/1.128 kB de JSON), com cliente, aparelho, registros, pagamento e checklist. Não inclui arquivos de fotos grandes. A versão anterior foi servida de uma cópia descartável em `.cache/benchmark-baseline`, sem trocar a branch de trabalho. Medições antes/depois sequenciais, sem executar as suítes em paralelo com elas.

| OS | `getHistorico ×100` antes → depois | Ganho | Render ×20 antes → depois | Busca/tecla p95 antes → depois |
|---:|---:|---:|---:|---:|
| 500 | 724,3 → 77,0 ms | **9,4×** | 2.440,0 → 0,6 ms | 121,4 → 6,3 ms |
| 1.000 | 1.460,7 → 132,7 ms | **11,0×** | 4.940,8 → 0,3 ms | 284,0 → 0,7 ms |
| 2.000 | 3.020,1 → 256,5 ms | **11,8×** | 9.280,7 → 0,3 ms | 1.562,6 → 6,1 ms |

- Leitura ×100 é feita **com cache aquecido e cópia profunda em todas as chamadas**, não acesso direto ao cache. A meta >10× foi alcançada em 1.000 e 2.000 OS; no lote de 500 ficou em 9,4×, sem arredondar para declarar uma meta não atingida.
- Busca mede o trabalho síncrono de filtro + render após o debounce, não os 150 ms de espera intencional. Sequência de 16 teclas de `J` até `Joao Cliente 1000`, incluindo pesquisas que estreitam/zeram os resultados. O p95 corresponde ao máximo nesse conjunto pequeno. Com 1.000 OS, média 0,15 ms e máximo 0,7 ms, abaixo da meta de 16 ms no ensaio.
- Render ×20 mede a repetição sem mudar dados/filtro, aproveitando índice e nós existentes (estado estável). Não representa o custo de criar milhares de cards novos. Cada primeira página monta **30** cards, contra todos os registros anteriormente. O custo inicial de parse/validação/congelamento foi registrado separadamente nos JSONs e não desaparece.
- A primeira renderização de 1.000 OS caiu de **202,2 para 15,7 ms**. Valores frios e FCP variam por JIT/GC/escalonamento: FCP observado 76 → 72 ms, sem atribuir causalidade a uma única amostra. A verificação determinística é que **jsPDF/QRCode tiveram zero requisições e não estavam carregados no boot otimizado**. A duração visual de abertura de dez segundos não foi alterada.
- A granularidade do relógio é de aproximadamente 0,1 ms; medidas muito pequenas não são precisão submilissegundo garantida. Não é benchmark de aparelhos físicos, Firefox/Safari, produção, rede móvel ou limite de quota com fotos. Não estabelece SLA.

Reproduzir (com dependências instaladas e Chromium disponível):

```sh
# Em um processo, mantenha o servidor em execução:
npm start
# Em outro:
BENCH_URL=http://127.0.0.1:5173 node scripts/benchmark-historico.cjs resultado.json
```

Se usar Chromium externo, definir `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`; as bibliotecas locais do ambiente podem exigir `LD_LIBRARY_PATH`. Para o antes, servir os arquivos públicos do commit de referência em outro diretório/porta e apontar `BENCH_URL` para ele. O harness usa dados fictícios no localStorage desse contexto isolado, não no navegador do operador.

## Validação

- `npm run check`: **298/298** testes aprovados (287 anteriores + 11 regressões de desempenho/segurança da cópia).
- Playwright: **19/19** cenários aprovados (17 anteriores + paginação/storage real e lazy-load/PDF/QR reais).
- A suíte anterior de PDFs apenas passou a aguardar explicitamente `carregarJSPDF()` antes de instrumentar a biblioteca; as asserções de fotos, paginação e documentos reais não foram reduzidas.
- `npm run build`: aprovado; `npm audit --audit-level=high`: **zero vulnerabilidades**; `git diff --check`: aprovado.
- Testes novos verificam uma única leitura parseada para raw constante, cópias profundas sem alias, cache atualizado após gravação, quota/corrupção/remoção externa, alerta adiado único, reuso de nós, limites 30/60/65, ordem/status/busca, assinaturas entre abas, debounce de rajadas, ausência de bibliotecas pesadas no boot e deduplicação de carregamento.

WhatsApp/upload externos continuam simulados nas suites de fluxo; nenhuma mensagem/foto real foi enviada para medir desempenho. Os arquivos de benchmark e testes não entram na publicação, que usa a allowlist pública existente.
