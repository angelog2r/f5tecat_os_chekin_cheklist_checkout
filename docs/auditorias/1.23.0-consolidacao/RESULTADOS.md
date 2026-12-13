# 1.23.0 — consolidação interna local (não é a entrega integral)

## Identificação e limites do aceite

- Branch: `arena/e5d30b66-f5tecat-os-chekin-cheklist-che`; base anterior da implementação: `c7c8e7d` (1.22.0).
- Código testado: release 1.23.0, identificado pelo manifesto `FONTES-SHA256.txt` neste diretório. O commit que acompanha este registro é um checkpoint interno, não publicação.
- Ambiente: Node 22.22.3/JSDOM e Chromium automatizado, Linux; aplicação servida sob `/f5tec-pages/`, nas apresentações normal e Dark Tech, inclusive jornadas com grafo nativo sem instrumentação.
- Dados: somente OS/pessoas/fotos sintéticas. Não foram usados dados de cliente real, extrato, maquininha, smartphone físico ou impressora física.
- Não substitui aceite integrado do responsável, nuvem/sincronização nem publicação. Produção 1.18.4 e homologação pública 1.20.0 permanecem sem alteração por este trabalho.

## Resultado dos controles

| Controle | Resultado observado | Evidência |
| --- | --- | --- |
| `npm run check` | Aprovado: consistência de versão, ESLint, Prettier, sintaxe e **574/574 testes Node/JSDOM**, zero falha/skip/cancelamento | `check.txt` |
| Chromium completo, 4 workers | **139/139 aprovados**, 11,5 minutos | `browser.txt` |
| Reteste após atualização imediata do painel pelo Financeiro | **18/18 aprovados**: Financeiro, correções/conciliação/proteção, assinatura e grafo nativo; inclui zerar imediatamente a lista filtrada “sem receber” após quitar | `browser-direcionado-final.txt` |
| `npm run build` | Aprovado, artefato preparado em `dist/`; não publicado | `build.txt` |
| `npm audit --audit-level=high` | Zero vulnerabilidades reportadas | `audit.txt` |
| `git diff --check` / manifesto | Conferidos na geração do registro | `FONTES-SHA256.txt` |

A regressão Chromium completa precede o pequeno ajuste que chama a atualização do painel depois de gravar quitação/correção/repasse na mesma aba. O reteste dirigido de 18 jornadas e o `npm run check` final exercitaram o código com esse ajuste. Não se atribui a uma rodada anterior uma alteração ainda não presente nela.

## Cenários novos observados

| Item/cenário | OS fictícia / pré-condição | Resultado | Evidência / limite |
| --- | --- | --- | --- |
| Assinatura opcional | 2026-9901, Concluído; desenho por eventos reais de ponteiro no canvas | Aprovado: imagem PNG, nome, data/hash persistidos; não sobrescreve evidência existente; permanece após reload | `tests/browser/assinatura.spec.cjs`, duas apresentações |
| Assinatura no PDF real | Mesma OS e OS com total alterado de 100 para 101 | Aprovado: PDF correspondente contém imagem; alterado não recebe a imagem | Mesmo teste, jsPDF real; QR externo substituído por `null`, sem impressão física |
| Assinatura/backup inválidos | Imagem SVG, campos inválidos e tentativa de sobrescrita | Recusados; assinatura opcional e apenas estados finais admitidos | `tests/assinatura-os.test.cjs`; A4/58mm também com mock de PDF |
| Backup completo baixado e restaurado | 2026-9901, fotos PNG sintéticas válidas nas duas etapas, assinatura, quitação Pix, catálogo e despesa manual | Aprovado: download JSON real; restauração em outro contexto de navegador vazio; conferência de todos os registros e bytes; caixa esperado de R$ 80,00 após reload | `tests/browser/backup-completo.spec.cjs`, duas apresentações |
| Integridade e arquivos incompletos | Mesmo backup alterado; imagem com cabeçalho PNG mas sem corpo completo | Recusados antes de substituir a base; original permanece igual | Mesmo teste; hash e decodificador real do navegador |
| Interrupção de restauração | Journal com conjunto anterior e escrita parcial simulada | Aprovado: boot **nativo, sem instrumentação**, recupera todas as chaves anteriores e remove journal | Mesmo teste, duas apresentações |
| Falha de quota/rollback/concorrência/contador | Armazenamento isolado com falha intermediária, falha de rollback e contador anterior maior | Aprovado: erro sem alegar sucesso, rollback ou journal preservado; base concorrente não substituída; sequência não retrocede | `tests/backup-completo.test.cjs`; falhas de armazenamento simuladas |
| Evidência de entrada | 2026-9901, recebimento físico confirmado, checklist completo e foto salva | Aprovado: congela respostas/aparelho/checklist/foto no primeiro registro completo; não congela pré-check-in remoto ou checklist incompleto | `tests/evidencias-os.test.cjs` |
| Evidências após correção cadastral e termos posteriores | Modelo original/corrigido e texto de termos alterado depois | Aprovado: snapshot original permanece; download da evidência e PDF real com foto/checklist congelados e termos preservados; reload mantém dados | `tests/browser/evidencias.spec.cjs`, duas apresentações; saída também coberta em Node |
| Termos versionados | Primeiro salvamento local, seguido de alteração do HTML de termos | Aprovado: salva texto/versão/data e preserva nas gravações seguintes; A4/58mm usam o snapshot | `tests/evidencias-os.test.cjs`; não é comprovação autenticada de leitura/aceite |
| Filtro “sem receber” | OS autorizada sem quitação, orçamento ainda não autorizado, cartão já aprovado, excesso legado e total desconhecido | Aprovado: somente dívida conhecida do cliente; não inclui repasse da operadora nem saldo negativo | `tests/financeiro-preservacao.test.cjs`; UI e atualização imediata no teste Chromium correspondente |
| Correção de quitação errada | 2026-9901, Pix registrado por engano, posterior registro correto em dinheiro | Aprovado: original/motivo/data em auditoria, saldo reaberto, nova quitação uma vez, garantia/status não alterados | `tests/browser/financeiro-preservacao.spec.cjs`, duas apresentações; domínio/roundtrip em Node |
| Correção de manual errado | Despesa sintética inexistente | Aprovado: original preservado em auditoria/backup; deixa de contar no caixa, sem gerar despesa de estorno fictícia | Mesmos testes; não é devolução real/chargeback |
| Cartão legado | 2026-9902, recebimento antigo sem prova de crédito; conciliação posterior de R$ 90,00 | Aprovado: antes não entra no caixa; confirmação explícita do crédito líquido entra uma vez, sem nova quitação e sem reescrever recebimento original | Mesmos testes; sem extrato bancário real |
| Exclusão protegida | OS com quitação/recebimento legado, inclusive eventos já estornados | Aprovado: exclusão individual recusada; confirmação de exclusão de OS antes sem financeiro aborta se outra aba gravar pagamento | `tests/financeiro-preservacao.test.cjs` e Chromium |
| Regressões anteriores | Aprovação, cartão 18x, repasse, CSV, comodato, PC/Notebook, garantia/fechamento, fotos/rascunhos/recuperação, acessibilidade | Aprovadas nos testes existentes da suíte completa | Logs de 574 Node/JSDOM e 139 Chromium; não comprova operação física ou envio externo |

## O que o backup realmente abrange

Inclui OS salvas, fotos incorporadas em dados e evidências, assinatura, termos, catálogo, quitações/repasses/conciliações/correções, lançamentos manuais e máximos do contador. A contagem de fotos considera ocorrências nos registros/snapshots, não necessariamente imagens únicas.

Não inclui rascunhos nem anexos ainda não salvos, bytes remotos das fotos de catálogo por URL, imagens acessíveis somente por links externos, arquivos de outros aplicativos ou mensagens já enviadas. O catálogo guarda seu endereço de foto; não transforma URL em arquivo preservado. Não usar a expressão “backup completo” para atribuir a esse arquivo conteúdo que não foi salvo no app.

Restauração requer Web Locks em contexto seguro e espaço para manter journal/cópia anterior. Sem espaço/permissão, deve falhar preservando originais/journal, não continuar silenciosamente. A aba que concluiu restauração desabilita a edição até recarregar. O teste não cobre cada combinação possível de fechamento simultâneo de processos/disco/navegadores; a revisão de concorrência entre domínios segue no aceite integrado. Base atual inválida ou imagem atual indecodificável impede gerar a cópia validada prévia pelo restaurador completo; preservar os originais antes de recuperação especializada.

## Limites da assinatura e das evidências

- O hash vincula os **dados da OS selecionados pelo contexto**, incluindo snapshots/termos, não os bytes exatos de um arquivo PDF. Layout, logo/configuração da empresa, template e opções de impressão não são uma assinatura criptográfica de PDF.
- Não autentica identidade, não é certificado digital, carimbo de tempo de terceiros ou armazenamento inviolável. O usuário com acesso ao navegador continua podendo alterar/apagar dados locais.
- A jornada Chromium de impressão da assinatura foi exercitada em **Concluído**; os demais estados finais aceitos pelo domínio não ampliam automaticamente as guardas legadas do botão de PDF.
- Snapshot de legado só nasce ao confirmar/gravar agora: não fabrica data histórica nem atribui recebimento físico ao check-in remoto.
- Não foram adicionados IMEI digitável, OCR, exigência de assinatura para entregar, pagamento para concluir ou estoque de comodato.

## Diagnósticos anteriores, não usados como aceite

Arquivos `diagnostico-*` preservam rodadas que falharam durante o desenvolvimento: grafo lido enquanto um módulo novo ainda estava sendo montado; comparação textual da ordem de propriedades no JSON; fixture PNG de teste com corpo inválido; e uma execução de formatação durante edição de teste. O PNG foi substituído por bytes sintéticos válidos, a comparação passou a conferir os objetos e o navegador agora decodifica as imagens antes de exportar/restaurar. Essas rodadas não foram renomeadas como aprovadas. O aceite local acima usa os logs finais identificados.

## Nuvem e pendências reais da entrega única

Pré-verificação repetida pelo conector habilitado: projeto F5 Tec saudável; consulta de metadados de tabelas do schema `public` retornou zero tabelas. **Somente leitura.** Nenhuma migração, chave, autenticação, storage ou dado de cliente foi criado/alterado por esta consolidação.

Continuam não implementados: login/sincronização entre aparelhos, esquema e RLS multiempresa, perfis efetivos no backend, portal/token público para acompanhamento/aprovação/comentário/avaliação com projeções seguras, migração remota reversível, importação de clientes CSV/XLSX e avisos internos dedicados. Também faltam fechar o mapeamento explícito das 13 perguntas, concorrência integrada e a jornada final completa do checklist. Paradas/atrasos já aparecem no painel, mas isso não é um sistema novo de notificações.

Portanto, **não é a entrega integral solicitada nem uma versão publicada**. Não houve push, merge ou deploy deste checkpoint. Manter a homologação pública 1.20.0 disponível e a produção 1.18.4 preservada.
