# Layout do check-in — ferramentas internas no rodapé — 1.24.3

## Solicitação e escopo

O responsável mostrou a 1.24.1 no celular: os resumos de conta/cache de nuvem e agenda/importação apareciam antes da primeira pergunta. Solicitou mover os dois para a Área técnica já existente no rodapé, sem poluir a abertura do check-in, e depois continuar os blocos restantes.

A correção usa a base consolidada 1.24.2 (`3c9c2be`, documentação `35a89e1`), preservando PDF do orçamento/entrega e a jornada local. **Publicação isolada 1.24.3 confirmada**: [Dark Tech](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.24.3/dark-tech/) · [principal](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.24.3/). Snapshot **`4de8ea81081c69a04dc135ef4732f617a62cc991`**. Raiz 1.18.4 e homologações 1.20.0, 1.24.0, 1.24.1 e 1.24.2 preservadas byte a byte pelo publicador; namespace novo `f5tec_homologacao_1243_*`, sem migração automática de históricos.

## Alteração

- `index.html`: move os elementos completos `#nuvemLocal` e `#clientesLocal` de antes do formulário para filhos diretos de `footer #acessoTecnico`, após a navegação técnica existente. Não duplica elementos, IDs, handlers ou dados.
- O recolhível externo e os dois internos nascem sem `open`, também no HTML estático/sem JavaScript. Ao abrir o site ou recarregar, o cliente vê a triagem sem os resumos internos.
- `dark-tech/index.html` continua gerado da mesma fonte; não foi criada cópia divergente.
- CSS compartilhado: Área técnica aberta usa a largura disponível do rodapé; painéis com alinhamento à esquerda e quebra de texto. Não mexe no alinhamento dos contatos nem no formulário do cliente.
- IDs, textos de ajuda, validações, eventos e armazenamento dos painéis foram preservados. A navegação dos testes agora abre o recolhível externo e depois a ferramenta, por cliques reais/idempotentes, sem forçar `open` por JavaScript.

**Limite de segurança:** esta mudança atende à organização visual solicitada. O recolhível Área técnica não é uma nova barreira de autenticação. A senha das etapas técnicas e as permissões do backend continuam as existentes. Não foi criada conta ou alterada política do Supabase.

## Evidência e controles

| Cenário | Resultado inicial observado |
| --- | --- |
| Testes estruturais/DOM, inclusive sem JS, na principal/Dark Tech | Incluídos em `tests/interface.test.cjs`; ferramentas somente no rodapé, recolhidas, sem duplicação nem inclusão no formulário |
| Node direcionado interface/publicador | **21 aprovados**, 13,9 s |
| Chromium nativo do layout, principal/Dark Tech | **2 aprovados**, 1,1 min; sem instrumentação da aplicação |
| Responsividade | Verificadas larguras 320, 390 e 1280 px, sem overflow, fechadas e abertas |
| Navegação/acessibilidade | Enter abre pai e ferramentas; campos aparecem só após expansão; fechar pai esconde filhos abertos; reload volta recolhido; axe sem violações na Área técnica aberta |
| Check completo/build/audit e regressões dos painéis/fluxo | **629 Node aprovados**, zero falhas/cancelamentos/skips, 399,2 s; build aprovado/auditoria zero; **36 Chromium direcionados aprovados**, 7,8 min |
| Publicação preservada/smoke nativo do artefato final | **Aprovados no Pages**; verificação da posição no rodapé e resumos ocultos inicialmente no artefato servido sem instrumentação |

Fontes: `tests/browser/area-tecnica-layout.spec.cjs`, `tests/interface.test.cjs`, `tests/helpers/area-tecnica.cjs`. Os testes existentes de agenda CSV/XLSX, credenciais sintéticas, migração/sincronização simulada, navegação nativa e fluxo guiado foram atualizados para o caminho real do rodapé. O smoke do publicador 1.24.3 verifica a localização/visibilidade no build sem instrumentação.

Logs de trabalho em `.cache/layout-tecnico/` não versionados. Os resultados finais/IDs de CI abaixo foram observados, não inferidos apenas do código existente.

## Fechamento e conferência pública

- [Pages **49023150768**](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/49023150768): **SUCCESS** no snapshot acima, **151 Chromium completos aprovados** (13,6 min); build 17m2s e deploy 10s. Check, vendor, build/audit, preservação de todos os arquivos anteriores, smoke nativo e gateway anônimo existentes aprovados.
- [Qualidade **49023151786**](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/49023151786): **SUCCESS** no mesmo snapshot, **151 Chromium completos aprovados** (13,8 min). Contagens lidas das anotações dos checks, sem inventar logs indisponíveis.
- Conferência pública posterior: principal/Dark Tech exibem **1.24.3** e a triagem vem sem os painéis internos antes do formulário. A localização/visibilidade DOM do build final é conferida também pelo smoke nativo do publicador.
- Inspeção visual local em Chromium, viewport 390×844: captura de página inteira confirma cabeçalho → triagem/Nome Completo → rodapé com Área técnica fechada; captura após abrir confirma menu de etapas e os dois painéis abaixo dele. Capturas de trabalho em `.cache/layout-tecnico/cliente-mobile.png` e `tecnica-mobile.png` (não versionadas).
- As regressões completas incluem a jornada local 1.24.2; esta correção não remove orçamento/PDF, Financeiro, evidências, encerramento/garantia/assinatura ou backup/restauração.

### Conferência pelo responsável

1. Abra o **novo caminho 1.24.3** acima (a 1.24.1 continua congelada; não recebe silenciosamente o layout novo).
2. A tela abre no check-in, sem equipe/agenda/importação no topo.
3. No rodapé, abra **Área técnica**: menu de etapas, **Área da equipe — conta e cache de nuvem** e **Agenda e importação de clientes CSV/XLSX** estão no mesmo recolhível. Cada ferramenta mantém seu próprio resumo.
4. Recolha Área técnica ou recarregue: os dois painéis ficam ocultos novamente. Não precisa entrar em conta para conferir o layout.

## Limites e prioridade preservada

Não foi feito cadastro/login real, envio de email, mudança de Auth, migração de banco ou importação de clientes reais. A nuvem continua por último e não bloqueia a operação local. Testes de Auth usam credenciais fictícias e rede interceptada; SQL local/mocks não comprovam email ou dois aparelhos físicos.

A jornada local consolidada permanece a referência: entrada/evidências, operação/painel, catálogo/orçamento/PDF, aprovação distinta de pagamento, cartão/repasse, fechamento/garantia/assinatura e backup/restauração. Não se marcou aceite operacional de WhatsApp, impressora ou banco real. IMEI/série permanece por foto, sem campo digitável novo.
