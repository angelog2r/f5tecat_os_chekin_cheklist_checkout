# Continuidade local — segurança operacional sem nuvem

## Autorização e escopo

Após a entrega 1.25.0, o responsável pediu continuar o que pode ser executado pelo agente, sem iniciar as etapas finais de login/nuvem/sincronização/portal. Esta rodada acrescenta testes e clareza documental; **não muda o código público, versão, chaves ou regras financeiras e não republica o site**. Produção permanece na aplicação `a449c00`, Pages `49027655086` SUCCESS.

Não foram acessados dados de clientes, dispositivos do responsável, serviços de mensagens, maquininha ou banco. Não foram feitas chamadas a Auth/banco remoto nem contratados serviços.

## Novos cenários observados

Arquivo: `tests/browser/seguranca-operacional-nativa.spec.cjs`, commit `c8d2015`.

**Quatro Chromium nativos aprovados em 3,2 minutos**, principal e Dark Tech. HTML/grafo público servido sem instrumentação; sem stubs de funções do domínio, storage, locks, confirmação ou download. Apenas pré-condições sintéticas são gravadas no storage dos contextos descartáveis. A navegação ao histórico usa o orquestrador ES público intacto, portanto **não testa a senha visual das etapas**. Requisições HTTPS externas são bloqueadas e contabilizadas: zero tentativas; zero `pageerror`.

| Cenário | Resultado observado |
| --- | --- |
| Cancelar quitação | Nenhuma alteração nas bases salvas |
| Cartão em 18x | OS de R$ 50,00 quitada, taxa sintética R$ 5,00; não gera 18 cobranças nem entrada efetiva enquanto só previsto; status/checkout intactos |
| Cancelar confirmação do repasse | Histórico financeiro permanece byte a byte igual |
| Registrar repasse e repetir ação | Entrada única de R$ 45,00; a taxa não é descontada duas vezes |
| Despesa e navegação mensal | Despesa de R$ 7,00; saldo R$ 38,00 em dezembro e zero em novembro; reabertura em outra aba mantém dois lançamentos, sem duplicação |
| Backup após financeiro | Download real inclui quitação, repasse e manual; não exporta OS da outra base visual |
| Backup adulterado sem atualizar SHA-256 | Recusado antes de confirmar/substituir, sem gravação nem download da cópia anterior |
| Cancelar restauração válida | Nenhuma alteração nem download |
| Outra aba grava durante a confirmação | Despesa registrada pela própria UI na segunda aba; restauração recusa base alterada, preserva a nova despesa e não baixa cópia obsoleta |
| Nova tentativa de restauração em base não vazia | Cópia anterior real baixada com a OS anterior e a despesa concorrente; somente então conjunto importado, edição bloqueada até recarga; OS importada persiste após recarga |
| Isolamento e origem | Outra base visual do mesmo perfil permanece intacta; contexto de origem do backup não é alterado |

O SHA-256 detecta alteração não acompanhada de atualização do hash; **não autentica a origem do backup nem equivale a assinatura contra adulteração intencional**. Principal e Dark Tech têm bases operacionais separadas, mas compartilham origem: não são barreira de segurança entre usuários.

## Controles da rodada

- Formatação, lint e `git diff --check`: aprovados.
- Quatro novos Chromium: aprovados localmente, sem serviços externos.
- `npm run check`: **635 testes Node aprovados**, 342,7 s, mais projeto/lint/formatação/sintaxe aprovados. Build aprovado e auditoria sem vulnerabilidades.
- **[Qualidade 49035569891](https://github.com/angelog2r/f5tecat_os_chekin_cheklist_checkout/actions/runs/49035569891): SUCCESS**, commit `c8d20150b365eecd0c09cc89b8e10b97ffb2dd0f`. **157 Chromium completos aprovados em 14,1 min**, anotação do check `150829488085`. Vendor/check/browser/auditoria/build aprovados.
- Comparação Git da lista pública e dos geradores (`public-content`, `laboratorio`, `public-files`, `build`) contra a aplicação publicada `a449c00`: nenhuma diferença. Os novos testes não exigem deploy nem migração.
- Nenhum deploy novo é necessário, pois os arquivos públicos não foram alterados.

Logs locais em `.cache/continuidade-local/`, não versionados. O [registro da produção 1.25.0](RESULTADOS.md) conserva as evidências dos 635 Node/153 Chromium anteriores e da preservação/recuperação do artefato real. A suíte atual tem 157 cenários após os quatro novos; o deploy original continua corretamente registrado com os 153 que executou.

## O que continua dependendo do equipamento/responsável

1. Conferir lista real no navegador/perfil habitual e guardar backup completo antes de editar.
2. Imprimir A4/58 mm e conferir driver, escala, corte e fotos reais.
3. Confirmar recebimento de mensagem/fotos no outro lado do WhatsApp.
4. Conferir pagamento/repasse com comprovante e extrato reais, sem lançar testes no caixa real.

Esses itens permanecem **não observados**. O agente não deve repetir indefinidamente testes sintéticos como substituto do aceite físico. Se nenhum defeito for encontrado nos testes locais, não há motivo para alterar novamente a aplicação ou bloquear o uso local pela etapa remota adiada.
