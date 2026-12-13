# Jornada local integrada — 1.24.2

## Prioridade e estado

Por decisão do responsável, cadastro/login/Supabase ficam por último e não bloqueiam a operação local. Esta rodada não criou conta, enviou email, mudou Auth, executou migração nem importou dados reais.

**Entrega local publicada e conferida:** [principal 1.24.2](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.24.2/) · [Dark Tech](https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/homologacao/1.24.2/dark-tech/).

Código-base: `817c4f7` (aplicação 1.24.1 em `b844f32`). Implementação/teste da jornada local: `aa4ae9c`; snapshot final publicado **`3c9c2be2b0c2004ad4e67c4092ad1334270313c7`**. Raiz 1.18.4 e homologações 1.20.0, 1.24.0 e 1.24.1 preservadas byte a byte pelo publicador, sem sobrescrever caminhos congelados. Novo namespace `f5tec_homologacao_1242_*`, sem cópia automática das bases anteriores.

## Lacunas encontradas e corrigidas

1. O histórico desabilitava o botão de PDF após mudar de **Concluído** para **Entregue**, embora preservasse o encerramento. A primeira execução integrada chegou à assinatura e parou nesse botão. O botão agora permanece disponível nos dois estados, sem reiniciar garantia nem modificar dados ao reimprimir.
2. O orçamento salvo não tinha acesso ao PDF enquanto aguardava aprovação. Os estados **Em Orçamento** e **Orçamento Final Enviado** agora oferecem **PDF do orçamento**, nos formatos A4 e 58 mm. O documento é identificado como proposta, não comprova aprovação/pagamento/execução e não imprime uma data de garantia antecipada. Identifica os serviços como propostos, mantém itens/descontos/termos e usa nome de arquivo próprio. Gerar o documento não aprova, quita ou encerra a OS.

Os demais estados não foram liberados indiscriminadamente para PDF. Termos congelados continuam preservados; seu conteúdo é acompanhado do aviso de que o snapshot não autentica identidade, leitura ou aceite. Nenhum texto jurídico histórico foi reescrito.

## Cenário único reproduzível

Fonte: `tests/browser/jornada-local-integrada.spec.cjs`, principal e Dark Tech, Chromium headless com viewport 390×844. OS **2026-9801**, exclusivamente sintética.

| Passo | O que o cenário exige |
| --- | --- |
| Entrada/evidências | Fixture declarada de OS recebida, checklist e PNG decodificável; salvamento pelo orquestrador real; snapshot de entrada e senha ausente do histórico |
| Operação | Prazo vencido, parada com motivo, retomada e tentativa de avanço sem aprovação recusada pelo seletor |
| Catálogo | Cadastro pela interface e cópia para o editor; copiar não altera aprovação, itens já salvos nem financeiro; base incluída no backup/restauração |
| Orçamento | OS salva em Em Orçamento; download real A4 e 58 mm pela interface, nome próprio e conteúdo PDF; histórico idêntico antes/depois; cabeçalho de proposta sem data de garantia |
| Aprovação | Orquestrador real de aprovação; mensagem interceptada apenas na fronteira WhatsApp; passa a Em Manutenção, total R$ 190 (2×100 − 10), sem quitação/caixa inventados |
| Cartão | Interface de quitação em 18x; dívida do cliente some, caixa continua zero; taxa real informada R$ 10, repasse a conferir R$ 180 |
| Caixa | Crédito líquido confirmado explicitamente; clique repetido não duplica; despesa manual R$ 20, saldo efetivo R$ 160 |
| Saída/encerramento | Laudo pelo orquestrador com transporte de fotos/mensagem simulado; snapshot de saída; conclusão pelo seletor, garantia +90 dias; Entregue preserva mesma referência |
| Assinatura/PDF | Desenho de mouse em canvas e confirmação na interface, hash do contexto; download PDF real após Entregue; nenhuma mutação da OS na reimpressão |
| Histórico/CSV | Mensagem de encerramento contém seção de histórico; CSV protege nome sintético iniciado com `=` contra fórmula |
| Backup/restauração | Download completo real, fotos/snapshots/assinatura/financeiro/catálogo; outro contexto Chromium vazio importa, confirma, recarrega; igualdade da OS inteira, catálogo, garantia e caixa R$ 160/2 lançamentos |
| Isolamento | Rede HTTPS externa bloqueada e nenhuma tentativa externa permitida; login/nuvem não necessários |

A entrada é uma **fixture já recebida**, não um preenchimento humano completo desde o link remoto; navegação usa o fallback suportado de formulário completo com instrumentação dos orquestradores. Os testes próprios de entrada guiada/check-in, PC, comodato e protocolos permanecem regressões separadas. O catálogo é copiado para o editor sem inserir item duplicado; os dois itens/quantidade/desconto da OS são dados sintéticos preexistentes.

## Execuções e controles

- Primeira jornada: falhou no botão PDF desabilitado em Entregue; defeito de aplicação corrigido, sem tratar a falha como aprovação.
- Jornada inicial corrigida, antes de ampliar orçamento/catálogo: **2 Chromium aprovados**, 1,7 min (principal/Dark Tech), incluindo restauração isolada.
- Ampliação: ajustes de expectativa do teste para termo genérico de garantia (não data) e envelope `{formato,itens}` do catálogo. Não eram perda de dados nem falhas de restauração.
- Node direcionado `tests/qaqc-garantia-pdf.test.cjs`: **26 aprovados**, incluindo seis casos novos de acesso ao botão por estado.
- Regressões Chromium dos blocos locais: **36 aprovados**, 10,3 min, incluindo a jornada ampliada nos dois ambientes, entrada guiada, evidências, catálogo, operação/painel, Financeiro, assinatura, PDF e backup/restauração.
- Primeiro check completo: **626/627 aprovados**, uma expectativa estática da marca exigia o literal do nome antigo `F5Tec_OS_${os.numero}`. Os nomes dos documentos de OS foram mantidos explicitamente, com ramo próprio para orçamento, sem enfraquecer o teste. Reteste de marca/publicador/PDF: **29 aprovados**. Check completo final e publicação aprovados conforme complemento abaixo.
- Revisão de texto para reabertura: a proposta informa que não inicia **novo** prazo de garantia, evitando afirmar que uma OS reaberta nunca foi encerrada. Não altera cálculo/dados de garantia. Deploy inicial `49020002874` cancelado deliberadamente antes da publicação para testar/publicar o snapshot com essa redação final.

Logs locais de trabalho: `.cache/jornada-local/` (não versionados). Evidências duráveis são os testes versionados e os resultados CI identificados no complemento final deste registro.

## Fechamento dos controles e publicação

| Controle no snapshot final | Resultado observado |
| --- | --- |
| `npm run check` local (projeto/lint/formatação/sintaxe/Node) | **627 aprovados**, zero falhas/cancelamentos/skips, 349,9 s |
| Build local / dependências | **Aprovado**, auditoria **zero vulnerabilidades** |
| Jornada ampliada final após revisão da redação | **2 Chromium aprovados**, 1,7 min; principal e Dark Tech com exportação/restauração isolada |
| Regressões locais dos blocos | **36 Chromium aprovados**, 10,3 min; detalhados acima |
| CI Qualidade no commit final | **SUCCESS**, **149 Chromium completos aprovados**, 13,6 min; check/build/audit/vendor aprovados |
| CI Pages no mesmo commit | **SUCCESS**, **149 Chromium completos aprovados**, 13,6 min; build 17m36s, deploy 9s |
| Preservação e smoke nativo | **Aprovados** no Pages; compara cada arquivo anterior e valida navegação/configuração/namespace no build servido sem instrumentação |
| Gateway anônimo existente | **Aprovado** no Pages; smoke somente leitura, sem cadastro/login, não equivale a aceite de Auth |
| Conferência pública posterior | Página principal e Dark Tech exibem **1.24.2**; fontes públicas `pdf.mjs` e `historico-interface.mjs` contêm proposta/garantia sem novo prazo e botão disponível após Entregue |

Evidências duráveis: [Pages 49020082054](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/49020082054) e [Qualidade 49020082317](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/49020082317), ambos SUCCESS no commit final. Contagens Chromium lidas das anotações dos checks; não se inventou conteúdo de logs indisponíveis.

## Como conferir localmente sem conta

1. Abra a homologação 1.24.2 e permaneça na **base local original**; não é necessário cadastrar/entrar ou configurar Supabase. Use dados fictícios. As bases anteriores continuam nos respectivos caminhos, não foram apagadas nem migradas automaticamente.
2. Na OS salva aguardando aprovação, use **PDF do orçamento** no histórico. Ele é uma proposta, não quitação nem serviço executado.
3. Após aprovação, administre quitação e crédito real da operadora separadamente no Financeiro. Um crédito deve constar uma só vez; só confirme movimentos que realmente aconteceram no uso operacional.
4. Conclua o protocolo, entregue e confira que o PDF continua acessível, com o mesmo encerramento/garantia. A assinatura desenhada é opcional e não autentica identidade.
5. Exporte o backup completo e confira a restauração em perfil separado, nunca descartando sua única cópia. CSV é relatório, não substitui backup.

## Limites que permanecem explícitos

Não se comprovou impressão física, entrega de WhatsApp/fotos, crédito de banco/maquininha, identidade do signatário nem login/confirmação por email ou sincronização em dois aparelhos físicos. `18x` é informação da transação da operadora, não 18 dívidas do cliente. Os valores são escrituração sintética, não transações financeiras executadas.

O backup abrange dados salvos, não rascunhos, credenciais, tokens nem bytes remotos de fotos por URL do catálogo. IMEI/série continua por foto, sem novo campo digitável ou OCR. Aceite operacional global não é marcado como 100% por estes testes. Cloud fica para a retomada final, com calma e sem bloquear estes blocos.
