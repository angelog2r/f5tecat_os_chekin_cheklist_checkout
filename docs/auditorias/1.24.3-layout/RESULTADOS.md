# Layout do check-in — ferramentas internas no rodapé — 1.24.3

## Solicitação e escopo

O responsável mostrou a 1.24.1 no celular: os resumos de conta/cache de nuvem e agenda/importação apareciam antes da primeira pergunta. Solicitou mover os dois para a Área técnica já existente no rodapé, sem poluir a abertura do check-in, e depois continuar os blocos restantes.

A correção usa a base consolidada 1.24.2 (`3c9c2be`, documentação `35a89e1`), preservando PDF do orçamento/entrega e a jornada local. Publicação isolada planejada para **1.24.3**, sem sobrescrever raiz ou homologações congeladas. Estado de publicação inicial: **pendente de CI/deploy**; atualizar no fechamento.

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
| Check completo/build/audit e regressões dos painéis/fluxo | Em execução no registro inicial |
| Publicação preservada/smoke nativo do artefato final | Em execução no registro inicial |

Fontes: `tests/browser/area-tecnica-layout.spec.cjs`, `tests/interface.test.cjs`, `tests/helpers/area-tecnica.cjs`. Os testes existentes de agenda CSV/XLSX, credenciais sintéticas, migração/sincronização simulada, navegação nativa e fluxo guiado foram atualizados para o caminho real do rodapé. O smoke do publicador 1.24.3 verifica a localização/visibilidade no build sem instrumentação.

Logs de trabalho em `.cache/layout-tecnico/` não versionados. Resultados finais/IDs de CI devem constar no complemento final deste registro, não ser inferidos do código existente.

## Limites e prioridade preservada

Não foi feito cadastro/login real, envio de email, mudança de Auth, migração de banco ou importação de clientes reais. A nuvem continua por último e não bloqueia a operação local. Testes de Auth usam credenciais fictícias e rede interceptada; SQL local/mocks não comprovam email ou dois aparelhos físicos.

A jornada local consolidada permanece a referência: entrada/evidências, operação/painel, catálogo/orçamento/PDF, aprovação distinta de pagamento, cartão/repasse, fechamento/garantia/assinatura e backup/restauração. Não se marcou aceite operacional de WhatsApp, impressora ou banco real. IMEI/série permanece por foto, sem campo digitável novo.
