# F5TEC — Sistema de Gestão de OS

Aplicação estática (sem backend) para check-in, diagnóstico, orçamento, checkout e histórico de ordens de serviço.

## Estrutura

| Arquivo | Função |
| --- | --- |
| `index.html` | Interface e marcação das cinco etapas |
| `style.css` | Tema escuro e responsivo |
| `config.js` | **Fonte única** de contatos, taxas oficiais, status e hash da senha (sem tabela de preços) |
| `utils.js` | Funções puras (CPF, máscaras, pagamento, numeração, escape HTML) |
| `script.js` | Fluxo da aplicação, WhatsApp, PDF e histórico |
| `bk/` | Snapshot antigo (legacy). **Não editar** — usar a raiz como fonte de verdade |
| `tests/` | Testes Node das funções puras |

## Rodar

Basta abrir `index.html` em um navegador moderno (ou servir a pasta com qualquer servidor estático). As dependências externas são LZ-String e jsPDF via CDN.

## Testes

```bash
npm test
```

Os testes usam apenas o runner nativo do Node — não é necessário instalar dependências.

## Agendamento e validação

- O calendário da aba 1 define a **coleta do aparelho do cliente**; o da aba 2 registra a **nova data proposta pela assistência**.
- Quando o envio é tentado com campos incompletos, apenas os controles faltantes são sinalizados. Campos já preenchidos no mesmo bloco não recebem destaque de erro.

## Orçamento

- Marcar **Defeito** no checklist de entrada adiciona automaticamente a peça correspondente e o serviço **Mão de obra (MO)** na aba de orçamento, ambos **sem valor**. O técnico informa o preço de cada item; não existe tabela de preços inventada no projeto.
- Desmarcar o defeito remove apenas o item automático; itens adicionados manualmente permanecem.
- Serviços são adicionados manualmente na aba 3 (descrição, quantidade e valor).
- Quantidade e valor unitário de cada item podem ser ajustados diretamente na lista.
- Itens sem valor aparecem como **“A definir”** no pré-orçamento e na mensagem do WhatsApp. O laudo **não é enviado** enquanto houver item “A definir”: o botão muda para “Preencher Valores do Pré-Orçamento” e o envio é bloqueado até que todos os valores sejam informados.
- A aba técnica mostra um **pré-orçamento** com peças, MO, serviços e total. O envio do diagnóstico ao WhatsApp inclui esse pré-orçamento (explicitamente identificado como estimativa, não valor final) e pede que o cliente escolha os itens e informe a intenção de pagamento.
- A **SOLUÇÃO RECOMENDADA** (na aba 2 e no WhatsApp) inclui a mão de obra com o texto padrão `solucaoManutencaoCompleta` de `config.js`, seguida dos serviços extras e das **observações do técnico**. A pergunta 1 dos próximos passos apenas reforça: “Priorize a SOLUÇÃO RECOMENDADA!”. A pergunta 2 lista as opções de pagamento (dinheiro com troco/valor exato, PIX e cartão com parcelas).
- O orçamento final (aba 3) apresenta os valores já definidos para aprovação. **Não pode ser enviado antes do laudo do diagnóstico com pré-orçamento**: a aba 3 só é liberada depois desse envio, e o envio final é bloqueado se o histórico não registrar o laudo enviado. O registro de “laudo enviado” só é gravado após o envio bem-sucedido; se o WhatsApp falhar, a liberação não acontece.

## Termos

- A aba 1 exibe os **termos completos** de serviço e garantia (seções 2, 3 e 4) antes do aceite.
- As mensagens de WhatsApp usam apenas um **resumo** dos termos, com o aviso de que os termos completos foram aceitos digitalmente no início do atendimento. O resumo está em `index.html` (`#resumoTermosWhatsapp`).

## Privacidade

- A senha das abas técnicas é armazenada como **SHA-256** em `config.js`, nunca em texto puro. Ainda assim, por ser um app puramente client-side, ela é apenas um filtro visual, não uma autenticação real.
- O link enviado ao técnico **não contém CPF nem senha do aparelho** e não é enviado a encurtadores. Os dados são compactados localmente em um formato próprio (`?d=...`), sem chamadas externas. Mesmo assim, contém nome/telefone/endereço: compartilhe apenas com a equipe. Links antigos continuam sendo aceitos.
- Fotos só são hospedadas em serviço público temporário após autorização explícita. O compartilhamento nativo (`navigator.share`) tem prioridade e não envia nada para terceiros.
- O rascunho local salvo no navegador **não inclui a senha do aparelho**.
