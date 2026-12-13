# Validação local — painel do histórico — código 1.20.0

## Snapshot e alcance

- Código local sobre `726954c32b3297d9d3c6312f976497b2dcfbb403`, na branch `arena/e5d30b66-f5tecat-os-chekin-cheklist-che`. Manifesto `FONTES-SHA256.txt` identifica os arquivos do snapshot testado, não o commit-base sozinho.
- Linux, Node 22.22.3, JSDOM e Chromium headless; raiz e Dark Tech em subdiretório local. Testes de interface usam o harness para preparar dados/abrir a aba; as interações com painel e eventos usam a implementação real. Regressões nativas também exercitam o grafo sem instrumentação.
- Dados sintéticos: `2026-9901`, `2026-9902`, `2026-9903` do arquivo de demonstração, mais 92 OS fictícias para paginação. Sem telefone, credencial ou foto real no arquivo fornecido ao responsável.
- A cópia congelada **1.19.0**, disponibilizada para o responsável na porta 5184, permanece separada e sem painel. A versão do código em desenvolvimento foi incrementada para 1.20.0 para não confundir os snapshots.
- **Sem merge/deploy público.** Último deploy anteriormente confirmado: 1.18.4. Preview/build não são publicação no GitHub Pages.

## O que o painel faz

Na aba 5, depois do filtro de status existente:

- Contagem de OS, valor registrado, paradas ativas e prazos atrasados.
- Quadro expansível com contagem/valor por etapa, incluindo as sete etapas normalizadas e as situações legadas auxiliares quando existentes.
- Filtros combinados por etapa e situação: em andamento, parada ativa, atrasada, em andamento sem prazo e encerrada.
- Busca/status formam a base completa das facetas, **inclusive páginas ainda não montadas**. Etapa/situação refinam a lista. Uma OS pode estar simultaneamente parada e atrasada: as contagens não são categorias mutuamente exclusivas.
- Clique numa etapa aplica o filtro; novo clique na mesma etapa o remove. Limpar busca e filtros restaura a visão sem editar registros.
- Paginação continua montando 30 por vez; busca mantém normalização de acentos/debounce; cache preserva cards, detalhes e foco. Dados atualizados em outra aba invalidam o painel pelo mesmo mecanismo do histórico.
- Controles do painel não entram no rascunho do atendimento. Renderizar/filtrar não cria eventos, não migra base e não altera OS, pagamento, garantia, fotos ou checklists.

## Significado dos valores

**Não é receita recebida, faturamento realizado, saldo de caixa ou dívida do cliente.** É o valor total registrado/orçado nas OS que compõem a base, incluindo OS não aprovadas e encerradas. Não há baixa financeira por filtrar ou somar.

1. Usa o total salvo da OS; **zero explícito é respeitado**, não substituído pela soma dos itens.
2. Sem total salvo, usa somente itens selecionados; itens recusados/desmarcados ficam fora desse fallback.
3. Sem valor identificável, a OS continua contada e é sinalizada fora da soma. Não é silenciosamente tratada como orçamento zero.
4. As somas usam centavos e sinalizam quando o limite de precisão numérica é excedido, sem apresentar uma soma inexata.

O card da OS foi alinhado ao mesmo critério para não divergir do painel no caso de total salvo zero. Isso não reescreve os valores nem altera cálculo de taxas/orçamento.

O filtro financeiro **“sem receber” continua pendente do Financeiro completo**. Não foi inferido de aprovação, forma de pagamento ou total salvo, pois esses dados não comprovam quitação.

## Controles e cenários

| Controle | Resultado | Evidência |
| --- | --- | --- |
| Domínio/painel e integração JSDOM específicos | 16/16 aprovados | Incluídos na suíte final |
| Projeto, lint, formato, sintaxe, Node/JSDOM completos | Aprovados; 532/532 testes, nenhum ignorado | `check.txt`, `controles-final.txt` |
| Chromium completo | 123/123 aprovados; 4 workers, 9,3 min, sem retries/ignorados | `browser.txt` |
| Build/auditoria | Aprovados; 0 vulnerabilidades reportadas | `build-audit.txt` |

Comandos:

```sh
npm run check
LD_LIBRARY_PATH=/tmp/al2023/lib PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/tmp/chromium npm run test:browser -- --workers=4
npm run build
npm audit --audit-level=high
```

Na primeira rodada dirigida, a tentativa de inserir axe por uma tag de script inline foi corretamente bloqueada pela CSP. O harness foi ajustado para usar `page.evaluate(axe.source)`, o mesmo mecanismo dos testes existentes. A CSP de produção **não foi relaxada**. A rodada completa final, não essa tentativa inicial, é a referência do snapshot. Lint, formato, sintaxe e consistência foram repetidos após o ajuste do harness.

### Casos específicos

- Domínio: contagens por etapa, valores em centavos, total explícito zero, exclusão de itens não selecionados, valores ausentes, limite numérico e entrada não alterada.
- Filtros: interseção de etapa/situação, encerradas sem atraso ativo, OS com parada e atraso simultâneos, estágios auxiliares e legado desconhecido, base vazia e seleção ausente sem quebra.
- UI/JSDOM: busca com acentos/status alteram a base; facetas não são reduzidas ao subconjunto de etapa/situação; limpar filtros não grava; 95 registros com só 30/60 montados; cache de cards/quadro reaproveitado; controles fora do rascunho; leitura inválida remove valores antigos da tela sem sobrescrever o original.
- Chromium nos dois ambientes: contagens/valores reais das 95 OS, carregar mais sem perder o card, filtro por botão e select, combinações vazias, busca/status e limpar, igualdade da árvore do histórico antes/depois.
- Chromium nos dois ambientes: total salvo zero, foco no select preservado após render, varredura axe do painel, viewport 390/1280 sem overflow e atualização por storage real entre duas páginas do mesmo contexto.

**Resultado observado:** os quatro cenários novos de navegador passaram nos dois ambientes e estão incluídos nos 123 aprovados, junto de todas as regressões anteriores. A [captura em 390px](painel-390px.png) mostra as três OS sintéticas, soma R$ 600,00, uma parada e uma atrasada, sem overflow horizontal na viewport medida.

## Homologação disponibilizada ao responsável

O responsável autorizou avançar por todos os blocos sem aprovação rotineira por etapa, com homologação consolidada no final. Foi disponibilizada também homologação parcial agora, sem esperar Financeiro/nuvem ficarem prontos.

[Guia de teste](../../homologacao/COMO-TESTAR.md) e [plano de execução consolidada](../../EVOLUCAO-EM-EXECUCAO.md). A prévia 1.19.0 foi verificada no navegador nativo: versão correta, IMEI digitável oculto, nenhuma ponte global de teste, sem erros locais de carregamento. Seu snapshot não foi substituído ao desenvolver 1.20.0.

Após os gates, foi aberta também **TESTAR AGORA — painel e operação 1.20.0**, porta **5185**, como outra cópia congelada do build. Smoke nativo confirmou 1.20.0, painel presente, IMEI digitável oculto, ausência de instrumentação e nenhum erro local/404 no carregamento. Na mesma rodada, a porta 5184 continuou mostrando 1.19.0 sem painel. Resultados em `smoke-previas.txt`. As duas cópias são temporárias e não sincronizam entre si ou com produção.

## Limitações e pendências

- Este bloco entrega visualização operacional, não Financeiro. Não implementa quitação, repasse, receita/despesa, relatórios financeiros ou “quem falta pagar”.
- Catálogo, complementos de itens/desconto, evidências congeladas, mapeamento final da triagem, PDF/assinatura/planilha e nuvem ainda têm pendências no checklist mestre.
- Sem Supabase, RLS, sincronização, permissões de servidor ou portal por esta entrega. Duas páginas compartilhando localStorage não provam sincronização entre dispositivos.
- Dados e cenários sintéticos, viewport/casos medidos. Axe não certifica acessibilidade integral. Não houve teste em aparelho físico nem entrega WhatsApp/upload/retenção real.
- Datas e atraso seguem relógio/fuso local, como no bloco anterior. Não há notificações automáticas.
- Prévia de teste é temporária e usa código real de WhatsApp/fotos; não enviar material real nem usá-la como única cópia de dados. Não contém toda a evolução autorizada.
