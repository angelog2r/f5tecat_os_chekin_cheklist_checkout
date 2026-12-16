# Cobrança Pix/boleto com baixa automática + NFS-e ligada à OS

**Apresentação apenas — nada será implementado sem o OK explícito do Angelo.**
Nenhum código foi escrito; este documento reúne opções, custos por operação e
o que é preciso ter em conta para decidir.

## O que está proposto

1. **Cobrança Pix e boleto** geradas a partir da OS (valor, parcelas, quem
   deve) com **baixa automática**: quando o cliente paga, o webhook do
   provedor confirma e o sistema marca a OS como paga — sem digitação.
2. **NFS-e vinculada à OS**: a nota sai com o número da OS como referência
   (`external_id`), evitando nota duplicada e permitindo rastrear
   nota → serviço → pagamento.
3. **Lembretes automáticos e WhatsApp oficial continuam DESLIGADOS** — a fila
   de automações não será tocada (decisão anterior mantida).

## Opção recomendada: Asaas (cobrança + NFS-e na mesma conta)

Conta digital PJ com API de cobrança e emissão de NFS-e integradas, sem
mensalidade — você paga só por operação. É o único da comparação que faz
Pix + boleto + NFS-e no mesmo lugar.

| Operação | Custo (tabela pública dez/2026) |
| --- | --- |
| Pix recebido | R$ 1,99 por transação (R$ 0,99 nos 3 primeiros meses; promoções por contrato podem chegar a R$ 2,15/R$ 1,08 — confirme em Taxas na sua conta) |
| Boleto pago | R$ 1,99 por transação (R$ 0,99 nos 3 primeiros meses) |
| Cartão de crédito à vista | R$ 0,49 + 2,99% |
| Cartão parcelado | R$ 0,49 + 3,49% (2–6x) · +3,99% (7–12x) · +4,29% (13–21x) |
| **NFS-e emitida** | **R$ 0,49 por nota** |
| Mensalidade / adesão | Nenhuma |
| Notificações WhatsApp de cobrança | R$ 0,55 por envio (opcional; lembretes automáticos seguem OFF) |

**Baixa automática**: inclusa (webhook assinado + consulta de status por API).
**Conta necessária**: cadastro PJ (CNPJ) com KYC do Asaas — abertura grátis.

## Alternativas avaliadas

| Provedor | Pix | Boleto | NFS-e | Mensalidade | Observação |
| --- | --- | --- | --- | --- | --- |
| **AbacatePay** | R$ 0,80 fixo | R$ 2,50 (R$ 0,80 se pago via Pix) | não emite | nenhuma | Bom para ticket baixo; NFS-e sairia em outro serviço |
| **Emissor Nacional (gov.br)** | — | — | **gratuita** (API oficial) | nenhuma | Exige credenciamento (conta gov.br/certificado); desde 01/11/2026 é o padrão obrigatório para ME/EPP do Simples (Res. CGSN 191/2026) |
| **FiscalAPI / Focus NFe / Notaas / Emitare** (só NFS-e) | — | — | R$ 0,07–R$ 0,50/nota + plano de R$ 50–R$ 190/mês (há planos grátis com 10–20 notas/mês) | varia | Combinam com AbacatePay se o volume de nota for baixo |

### Caminho de custo mínimo (se quiser pagar o mínimo possível)

- Cobrança: **AbacatePay** (R$ 0,80/Pix, R$ 2,50/boleto).
- NFS-e: **Emissor Nacional via API** (gratuito) ou **Emitare/Notaas free**
  (10–20 notas/mês sem custo).
- Custo: ~R$ 0,80–2,50 por cobrança paga + R$ 0 de nota (até o limite free).
- Contra: dois cadastros/two integrations, mais suporte a cuidar.

### Recomendação

**Asaas para tudo** (uma conta, uma integração, baixa automática + NFS-e com
`external_id` = número da OS). Diferença de centavos por cobrança contra o
caminho mínimo, com muito menos manutenção. Para o volume de uma assistência
típica (dezenas de OS/mês), a diferença prática é de poucos reais por mês.

## O que a implementação exigiria (após o OK)

1. Nova área de **Financeiro → Cobrança** vinculada à OS (Pix com QR/copia e
   cola, boleto, parcelamento em até 18x como já registrado no sistema).
2. **Webhook** do provedor com verificação de assinatura → baixa automática
   (idempotente; nunca baixa duas vezes; nenhuma etapa é pulada).
3. Botão **Emitir NFS-e** na OS (status "nota emitida" + link do PDF/XML),
   com cancelamento dentro do prazo.
4. Configuração do técnico: credenciais do provedor **em segredo do Edge
   Function** (como a chave secreta do Supabase), nunca no navegador.
5. Tudo continua funcionando offline-first: cobrança gerada fica na fila até
   ter internet; nenhuma tela deixa de salvar localmente.

## Contas/cadastros que o Angelo precisa abrir (só quando aprovar)

- [ ] **Asaas** (asaas.com) — CNPJ + dados do responsável (KYC). Grátis.
- [ ] **Certificado digital A1** (e-CNPJ) — exigido para emitir NFS-e por API
  em alguns fluxos; o Emissor Nacional também aceita login gov.br em alguns
  casos. Custo de mercado ~R$ 100–200/ano (caso opte por provedor pago de
  NFS-e; confirmar com o contador).
- [ ] Conferir com o **contador** o enquadramento (Simples/MEI) e o código de
  serviço/ISS correto para "assistência técnica" no município.

## Resposta esperada do Angelo

- [ ] **Aprovo o escopo** (Pix + boleto + baixa automática + NFS-e por OS) —
      dizer qual provedor: `Asaas` ou `caminho mínimo`.
- [ ] **Aguarda** — nada é implementado até novo comando.
