# Cinco etapas, senha obrigatória e status agrupados

> Registro da entrega anterior. O comportamento atual de envio da senha, seleção de itens, agendamento pendente e relatório de saída está documentado em [Fluxo operacional](FLUXO-OPERACIONAL.md). Os diffs abaixo são históricos e não devem ser reaplicados.

## Aplicação e compatibilidade

Alterações cirúrgicas aplicadas ao aplicativo estático. Não foi introduzido servidor Node.js, framework ou dependência de build em tempo de execução. Os comandos npm existentes servem somente para testes e empacotamento da publicação.

- IDs e nomes existentes, chaves de localStorage e nove valores legados de status foram preservados. Os novos rótulos não regravam o histórico inteiro.
- A senha de desbloqueio é obrigatória no check-in: aceita texto ou desenho; aparelho sem bloqueio deve ser declarado como **Sem senha**. Vazio/espaços não passam. Limpar o desenho volta a bloquear. A senha continua excluída de histórico, rascunho e link técnico; não se introduziu compartilhamento de senha.
- O aviso de privacidade usa o texto solicitado e uma explicação complementar: o histórico local NÃO é apagado automaticamente após abrir/enviar no WhatsApp.
- Na arquitetura atual, o **andamento automático** das abas é texto somente leitura. O seletor editável é criado por `criarCardOS` no histórico, não existe um `<select>` equivalente em `index.html`. Esse seletor agora tem cinco `<optgroup>` e 17 opções. `config.js` precisou de edição pontual porque já é a fonte central dos status.
- Novos check-ins começam aguardando confirmação; coleta só é confirmada com resposta efetiva; orçamento final tem estado próprio; laudo de saída preparado avança para espera de retirada/entrega, sem encerrar a OS; retirada no balcão não recebe rótulo de tele-entrega. Aprovação financeira e conferências finais continuam independentes do seletor manual. Estados sem ação automática específica continuam disponíveis no histórico, sem inventar novos botões ou confirmar eventos não registrados.
- Abrir orçamento não significa enviá-lo; falha de abertura do orçamento final devolve o estado anterior. Reenvio de diagnóstico não regride orçamento final/execução/encerramento.
- Integração WhatsApp, uploads por links, fotos salvas e bloqueio técnico preservados. Abrir o WhatsApp não comprova envio da mensagem pelo usuário.

## Como ler as edições por arquivo

As âncoras abaixo são trechos exatos da versão anterior à aplicação desta mudança. Nos blocos `diff`, localize o contexto (linhas sem sinal), substitua as linhas com `-` pelas linhas com `+`, e adicione as linhas com `+` quando não houver remoção. Os blocos mostram apenas os trechos alterados, não arquivos inteiros. **As alterações já estão aplicadas neste repositório; não reaplique sobre a versão atual.**

### `index.html`

Âncoras exatas: `id="btnModoCliente"`, `id="blocoDadosOS"`, `Campos marcados com * são obrigatórios.`, `Senha de Desbloqueio (opcional)`, `id="senha" aria-describedby`, `3. Orçamento e Financeiro`

```diff
diff --git a/index.html b/index.html
index 945a2e3..245a181 100644
--- a/index.html
+++ b/index.html
@@ -16,9 +16,9 @@
   <script src="./vendor/lz-string.min.js" defer></script>
   <script src="./vendor/jspdf.umd.min.js" defer></script>
 
-  <script src="./config.js?v=39" defer></script>
+  <script src="./config.js?v=40" defer></script>
   <script src="./utils.js?v=36" defer></script>
-  <link rel="stylesheet" href="./style.css?v=34">
+  <link rel="stylesheet" href="./style.css?v=35">
   <link rel="stylesheet" href="./boot.css?v=6">
 </head>
 <body>
@@ -61,11 +61,11 @@
 
 <main class="container" id="main">
   <nav class="mode-switch" role="tablist" aria-label="Etapas do Atendimento">
-    <button type="button" class="mode-btn active" id="btnModoCliente" role="tab" data-modo="cliente" tabindex="0" aria-selected="true" aria-controls="painelCliente">1. Cadastro</button>
-    <button type="button" class="mode-btn" id="btnModoTecnico" role="tab" data-modo="tecnico" tabindex="-1" aria-selected="false" aria-controls="blocoTecnico">2. Diagnóstico</button>
-    <button type="button" class="mode-btn" id="btnModoOS" role="tab" data-modo="os" tabindex="-1" aria-selected="false" aria-controls="blocoOS">3. Orçamento</button>
-    <button type="button" class="mode-btn" id="btnModoCheckout" role="tab" data-modo="checkout" tabindex="-1" aria-selected="false" aria-controls="blocoCheckout" disabled>4. Checkout</button>
-    <button type="button" class="mode-btn" id="btnModoHistorico" role="tab" data-modo="historico" tabindex="-1" aria-selected="false" aria-controls="blocoHistorico">5. Histórico</button>
+    <button type="button" class="mode-btn active" id="btnModoCliente" role="tab" data-modo="cliente" tabindex="0" aria-selected="true" aria-controls="painelCliente">1. Triagem e Check-in</button>
+    <button type="button" class="mode-btn" id="btnModoTecnico" role="tab" data-modo="tecnico" tabindex="-1" aria-selected="false" aria-controls="blocoTecnico">2. Vistoria e Diagnóstico</button>
+    <button type="button" class="mode-btn" id="btnModoOS" role="tab" data-modo="os" tabindex="-1" aria-selected="false" aria-controls="blocoOS">3. Orçamento e Aprovação</button>
+    <button type="button" class="mode-btn" id="btnModoCheckout" role="tab" data-modo="checkout" tabindex="-1" aria-selected="false" aria-controls="blocoCheckout" disabled>4. Execução e Check-out</button>
+    <button type="button" class="mode-btn" id="btnModoHistorico" role="tab" data-modo="historico" tabindex="-1" aria-selected="false" aria-controls="blocoHistorico">5. Histórico e Encerramento</button>
   </nav>
 
   <!-- MODAIS -->
@@ -174,7 +174,10 @@
 <!-- #region [BLOCO 02: FORMULÁRIO E ABA 1 (CADASTRO)] - INÍCIO -->
   <!-- Ícone WhatsApp: Bootstrap Icons (MIT), licença em vendor/bootstrap-icons.LICENSE. -->
   <form id="formOS" novalidate tabindex="-1">
-    <p class="field-note">Campos marcados com * são obrigatórios. Os dados ficam neste navegador; evite dispositivos compartilhados. <a href="./politica-privacidade.html">Leia a política de privacidade</a>.</p>
+    <div id="avisoPrivacidadeCliente">
+    <p class="field-note">Campos marcados com * são obrigatórios. Seus dados ficam salvos apenas neste dispositivo até o envio seguro da solicitação para o WhatsApp oficial da F5TEC. Evite dispositivos compartilhados. <a href="./politica-privacidade.html">Leia a política de privacidade</a>.</p>
+    <p class="field-note">O histórico do atendimento permanece neste navegador após o envio, até sua exclusão. O envio só ocorre ao abrir e confirmar a mensagem no WhatsApp.</p>
+    </div>
     <div id="validationSummary" class="validation-summary hidden" role="alert">
       <span id="validationMessage"></span>
       <button type="button" id="irParaPendencia">Ir para o campo</button>
@@ -185,7 +188,7 @@
     <div id="painelCliente" role="tabpanel" aria-labelledby="btnModoCliente" tabindex="0">
     <button type="button" id="btnNovoAtendimento" class="btn-novo">🔄 Novo Atendimento</button>
     <section class="card" id="blocoDadosOS">
-      <h2>1. Dados do Cliente e do Aparelho</h2>
+      <h2>1. Triagem e Check-in</h2>
       <div class="field">
         <label for="cliente">Nome Completo *</label>
         <input type="text" id="cliente" required autocomplete="name" placeholder="João da Silva">
@@ -246,9 +249,9 @@
         <small id="confirmacaoDataHoraRetirada" class="field-note hidden" aria-live="polite"></small>
       </div>
       <div class="field">
-        <label for="senha">Senha de Desbloqueio (opcional)</label>
-        <small id="ajudaSenhaDispositivo" class="field-note">Use apenas se necessário ao serviço. A senha e o padrão não são gravados no histórico, rascunhos ou links.</small>
-        <input type="text" id="senha" aria-describedby="ajudaSenhaDispositivo" autocomplete="off" placeholder="Senha ou desenhe abaixo">
+        <label for="senha">Senha de Desbloqueio *</label>
+        <small id="ajudaSenhaDispositivo" class="field-note">Informe a senha ou desenhe o padrão abaixo. Se o aparelho não tiver bloqueio, informe “Sem senha”. A senha e o padrão não são gravados no histórico, rascunhos ou links.</small>
+        <input type="text" id="senha" required pattern=".*\S.*" aria-describedby="ajudaSenhaDispositivo" autocomplete="off" placeholder="Senha ou desenhe abaixo">
         <div class="pattern-helper">
           <small id="padraoAjuda">Senha de desenho? Toque na ordem:</small>
           <div class="pattern-grid" role="group" aria-describedby="padraoAjuda">
@@ -332,10 +335,10 @@ Termos completos: *Lidos e aceitos digitalmente*
 
     <!-- ABA 2 -->
     <section class="card hidden" id="blocoTecnico" role="tabpanel" aria-labelledby="btnModoTecnico" tabindex="0">
-      <h2>2. Checklist e Diagnóstico de Entrada</h2>
+      <h2>2. Vistoria e Diagnóstico</h2>
       <div class="field status-os-field">
         <strong>Andamento automático da OS:</strong>
-        <span id="statusOSDiagnostico" class="status-workflow-value" aria-live="polite">Em Diagnóstico</span>
+        <span id="statusOSDiagnostico" class="status-workflow-value" aria-live="polite">Pré-Check-in Recebido (Aguardando Confirmação)</span>
       </div>
       <div class="aviso-info">
         <strong>Etapa 1 — Diagnóstico e pré-orçamento</strong>
@@ -455,10 +458,10 @@ Termos completos: *Lidos e aceitos digitalmente*
 <!-- #region [BLOCO 04: ABA 3 - ORÇAMENTO E FINANCEIRO] - INÍCIO -->
     <!-- ABA 3: ORÇAMENTO -->
     <section class="card hidden" id="blocoOS" role="tabpanel" aria-labelledby="btnModoOS" tabindex="0">
-      <h2>3. Orçamento e Financeiro</h2>
+      <h2>3. Orçamento e Condições Financeiras</h2>
       <div class="field status-os-field">
         <strong>Andamento automático da OS:</strong>
-        <span id="statusOSOrcamento" class="status-workflow-value" aria-live="polite">Em Diagnóstico</span>
+        <span id="statusOSOrcamento" class="status-workflow-value" aria-live="polite">Pré-Check-in Recebido (Aguardando Confirmação)</span>
       </div>
 
       <div id="avisoReprovado" class="aviso-taxas hidden" role="alert">
@@ -597,10 +600,10 @@ Termos completos: *Lidos e aceitos digitalmente*
 <!-- #region [BLOCO 05: ABA 4 - CHECKOUT DE SAÍDA] - INÍCIO -->
     <!-- ABA 4: CHECKOUT -->
     <section class="card hidden" id="blocoCheckout" role="tabpanel" aria-labelledby="btnModoCheckout" tabindex="0">
-      <h2>4. Checkout e Encerramento</h2>
+      <h2>4. Execução e Check-out</h2>
       <div class="field status-os-field">
         <strong>Andamento automático da OS:</strong>
-        <span id="statusOSCheckout" class="status-workflow-value" aria-live="polite">Em Diagnóstico</span>
+        <span id="statusOSCheckout" class="status-workflow-value" aria-live="polite">Pré-Check-in Recebido (Aguardando Confirmação)</span>
       </div>
 
       <div id="avisoCheckoutReprovado" class="aviso-warn hidden" role="alert">
@@ -712,7 +715,7 @@ Termos completos: *Lidos e aceitos digitalmente*
 <!-- #region [BLOCO 06: ABA 5, BOTÃO DE ENVIO, FOOTER E SCRIPTS] - INÍCIO -->
     <!-- ABA 5: HISTÓRICO -->
     <section class="card hidden" id="blocoHistorico" role="tabpanel" aria-labelledby="btnModoHistorico" tabindex="0">
-      <h2>5. Histórico de Ordens</h2>
+      <h2>5. Histórico e Encerramento</h2>
       <div class="historico-toolbar">
         <input type="search" id="buscaHistorico" class="busca-historico"
                placeholder="Buscar cliente, OS, aparelho..."
@@ -754,7 +757,7 @@ Termos completos: *Lidos e aceitos digitalmente*
   </div>
 </footer>
 
-<script src="./script.js?v=46" defer></script>
+<script src="./script.js?v=47" defer></script>
 </body>
 </html>
 <!-- #endregion [BLOCO 06: ABA 5, BOTÃO DE ENVIO, FOOTER E SCRIPTS] - FIM -->
\ No newline at end of file
```

### `style.css`

Âncoras exatas: `.mode-btn.active { background:` — adicionar antes desta regra os ajustes de quebra de texto e limite do seletor.

```diff
diff --git a/style.css b/style.css
index ac210ee..a6ae4c6 100644
--- a/style.css
+++ b/style.css
@@ -109,6 +109,8 @@ header p { margin-top: 4px; font-size: 0.85rem; opacity: 0.8; }
 /* ================= NAV / TABLIST ================= */
 .mode-switch { display: flex; gap: 4px; margin-bottom: 16px; background: var(--surface-4); padding: 4px; border-radius: 8px; flex-wrap: wrap; }
 .mode-btn { flex: 1; min-width: 100px; padding: 10px 4px; border: none; border-radius: 6px; font-weight: 600; cursor: pointer; background: transparent; color: var(--text-muted); transition: var(--transition); font-size: 0.8rem; text-align: center; min-height: var(--touch-target); }
+.mode-btn { overflow-wrap: anywhere; line-height: 1.4; }
+.status-select { max-width: 100%; }
 .mode-btn.active { background: var(--card); color: #fff; box-shadow: var(--shadow-sm); }
 .mode-btn[aria-selected="true"] { font-weight: 700; }
 .mode-btn:disabled { opacity: 0.4; cursor: not-allowed; }
```

### `config.js`

Âncoras exatas: `statusOS: Object.freeze([` — substituir somente a lista, mantendo as chaves legadas.

```diff
diff --git a/config.js b/config.js
index 8b3350d..c4c6231 100644
--- a/config.js
+++ b/config.js
@@ -48,16 +48,25 @@
     solucaoManutencaoCompleta: "Para funcionamento total e pleno do aparelho, deve-se fazer a manutenção por completa dos itens com falha ou defeito.",
 
     // ================= STATUS DO HISTÓRICO =================
+    // As chaves legadas são preservadas; grupos e rótulos são apenas apresentação.
     statusOS: Object.freeze([
-      Object.freeze({ key: "Agendamento", label: "Agendamento de coleta", badge: "Agendamento"        }),
-      Object.freeze({ key: "Em Diagnóstico",         badge: "EmDiagnostico"      }),
-      Object.freeze({ key: "Em Orçamento",           badge: "EmOrcamento"        }),
-      Object.freeze({ key: "Aprovado",               badge: "Aprovado"           }),
-      Object.freeze({ key: "Reprovado",              badge: "Reprovado"          }),
-      Object.freeze({ key: "Aguardando Peça",        badge: "AguardandoPeca"     }),
-      Object.freeze({ key: "Em Manutenção",          badge: "EmManutencao"       }),
-      Object.freeze({ key: "Agendamento de Entrega", label: "Agendamento de entrega", badge: "AgendamentoEntrega" }),
-      Object.freeze({ key: "Concluído",              badge: "Concluido"          })
+      Object.freeze({"key": "Pré-Check-in Recebido", "label": "Pré-Check-in Recebido (Aguardando Confirmação)", "grupo": "1. Triagem e Check-in", "badge": "Agendamento"}),
+      Object.freeze({"key": "Agendamento", "label": "Agendamento Confirmado (Coleta / Balcão)", "grupo": "1. Triagem e Check-in", "badge": "Agendamento"}),
+      Object.freeze({"key": "Recebido na Bancada", "label": "Coletado / Recebido na Bancada", "grupo": "1. Triagem e Check-in", "badge": "EmDiagnostico"}),
+      Object.freeze({"key": "Em Diagnóstico", "label": "Em Vistoria Fotográfica e Diagnóstico", "grupo": "2. Vistoria e Diagnóstico", "badge": "EmDiagnostico"}),
+      Object.freeze({"key": "Laudo Preliminar Concluído", "label": "Laudo Preliminar Concluído", "grupo": "2. Vistoria e Diagnóstico", "badge": "EmDiagnostico"}),
+      Object.freeze({"key": "Em Orçamento", "label": "Pré-Orçamento Enviado (Aguardando Seleção)", "grupo": "3. Orçamento e Aprovação", "badge": "EmOrcamento"}),
+      Object.freeze({"key": "Orçamento Final Enviado", "label": "Orçamento Final Enviado", "grupo": "3. Orçamento e Aprovação", "badge": "EmOrcamento"}),
+      Object.freeze({"key": "Aprovado", "label": "Orçamento Aprovado", "grupo": "3. Orçamento e Aprovação", "badge": "Aprovado"}),
+      Object.freeze({"key": "Reprovado", "label": "Recusado pelo Cliente", "grupo": "3. Orçamento e Aprovação", "badge": "Reprovado"}),
+      Object.freeze({"key": "Aguardando Peça", "label": "Aguardando Peça", "grupo": "4. Execução e Check-out", "badge": "AguardandoPeca"}),
+      Object.freeze({"key": "Em Manutenção", "label": "Em Manutenção", "grupo": "4. Execução e Check-out", "badge": "EmManutencao"}),
+      Object.freeze({"key": "Check-out Concluído", "label": "Check-out Concluído (Aguardando Retirada / Entrega)", "grupo": "4. Execução e Check-out", "badge": "AgendamentoEntrega"}),
+      Object.freeze({"key": "Agendamento de Entrega", "label": "Tele-entrega Agendada", "grupo": "4. Execução e Check-out", "badge": "AgendamentoEntrega"}),
+      Object.freeze({"key": "Entregue", "label": "Entregue / Comodato Recolhido", "grupo": "5. Histórico e Encerramento", "badge": "Concluido"}),
+      Object.freeze({"key": "Concluído", "label": "OS Encerrada (Concluída)", "grupo": "5. Histórico e Encerramento", "badge": "Concluido"}),
+      Object.freeze({"key": "Sem Reparo", "label": "Sem Reparo / Inviável", "grupo": "5. Histórico e Encerramento", "badge": "Reprovado"}),
+      Object.freeze({"key": "Cancelado", "label": "Atendimento Cancelado", "grupo": "5. Histórico e Encerramento", "badge": "Reprovado"})
     ])
   });
 /* #endregion [BLOCO 01: CONFIGURAÇÃO CENTRAL, CONTATO, SEGURANÇA E REGRAS] - FIM */
```

### `script.js`

Âncoras exatas: `let statusOSAtual = "Em Diagnóstico";`, `function atualizarStatusReparo() {`, `async function processarOrcamentoCliente(waWin) {`, `function atualizarCamposEntrega() {`, `function atualizarEstadoEnvio() {`, `function addPonto(num, btn) {`, `function criarCardOS(os) {`, `function gerarMensagemCheckin(link) {`, `async function enviarDiagnosticoCliente(numeroDestino, waWin, reenvio = false) {`, `async function enviarLaudoSaidaAntecipado() {`, `function reiniciarFormulario() {`

```diff
diff --git a/script.js b/script.js
index 9255704..7594d53 100644
--- a/script.js
+++ b/script.js
@@ -57,7 +57,7 @@ let ultimoFocoAntesDialog = null, ultimoFocoAntesCalendario = null, ultimoFocoAn
 let financeiroAprovado = false, osSessaoNumero = null, filtroHistoricoAtual = "Todos";
 let preOrcamentoEnviado = false;
 let laudoSaidaEnviado = false;
-let statusOSAtual = "Em Diagnóstico";
+let statusOSAtual = "Pré-Check-in Recebido";
 let osEmEdicaoPDF = null, debounceEnvioId = null, registrosOS = [], proximoRegistroId = 1;
 const ajustesChecklist = {};
 let moDispensada = false;
@@ -267,9 +267,9 @@ function atualizarStatusReparo() {
     const chkD = document.getElementById("chkTaxaDeslocamento");
     if (chkD.checked) { chkD.checked = false; toggleTaxaDeslocamento(); }
   }
-  if (modoAtual === "os" && !["Em Manutenção", "Agendamento de Entrega", "Concluído"].includes(statusOSAtual)) {
+  if (modoAtual === "os" && !["Aprovado", "Aguardando Peça", "Em Manutenção", "Check-out Concluído", "Agendamento de Entrega", "Entregue", "Concluído", "Sem Reparo", "Cancelado", "Orçamento Final Enviado"].includes(statusOSAtual)) {
     if (s === "Cancelamento") atualizarStatusOS("Reprovado");
-    else if (s === "Reprovado" || s === "Pendente") atualizarStatusOS("Em Orçamento");
+    else if ((s === "Reprovado" || s === "Pendente") && preOrcamentoEnviado) atualizarStatusOS("Em Orçamento");
   }
   atualizarEstadoEnvio();
 }
@@ -301,7 +301,7 @@ function copiarEnderecoColeta() {
   const chk = document.getElementById("chkMesmoEndereco"), campo = document.getElementById("enderecoEntregaFinal");
   const origem = document.getElementById("enderecoEntrega").value.trim();
   if (chk.checked) {
-    if (!origem) { mostrarAlerta("Preencha o endereço na aba 1 (Cadastro) primeiro.", "Endereço vazio"); chk.checked = false; return; }
+    if (!origem) { mostrarAlerta("Preencha o endereço na aba 1 (Triagem e Check-in) primeiro.", "Endereço vazio"); chk.checked = false; return; }
     campo.value = origem; campo.disabled = true; campo.required = false;
   } else { campo.disabled = false; campo.required = true; }
 }
@@ -395,8 +395,8 @@ async function enviarConfirmacaoColeta() {
   }
   const wpp = getWhatsappCliente();
   if (!wpp) { await mostrarAlerta("Telefone do cliente inválido ou ausente.", "Sem WhatsApp"); return; }
-  if (["Em Diagnóstico", "Agendamento"].includes(statusOSAtual)) atualizarStatusOS("Agendamento");
-  const msg = `Oi, ${primeiroNomeCliente()}! Tudo bem?\n\nAtualização da coleta do seu *${modeloAparelho()}*.\n\n${secaoStatusAtendimento("Agendamento")}\n\n*Agendamento de coleta*\n${resumoAgendamentoColeta()}\n\n*Comodato*\n${resumoDisponibilidadeComodato()}\n\nPara concluir o agendamento, envie por esta conversa sua *localização fixa/atual* pelo WhatsApp. Não é necessário compartilhar a localização em tempo real.\n\nEquipe F5TEC`;
+  if (["Pré-Check-in Recebido", "Em Diagnóstico", "Agendamento"].includes(statusOSAtual) && isBancadaLiberada()) atualizarStatusOS("Agendamento");
+  const msg = `Oi, ${primeiroNomeCliente()}! Tudo bem?\n\nAtualização da coleta do seu *${modeloAparelho()}*.\n\n${secaoStatusAtendimento()}\n\n*Agendamento de coleta*\n${resumoAgendamentoColeta()}\n\n*Comodato*\n${resumoDisponibilidadeComodato()}\n\nPara concluir o agendamento, envie por esta conversa sua *localização fixa/atual* pelo WhatsApp. Não é necessário compartilhar a localização em tempo real.\n\nEquipe F5TEC`;
   abrirWhatsApp(`https://wa.me/${wpp}?text=${encodeURIComponent(formatarMensagemWhatsApp(msg))}`);
 }
 
@@ -407,10 +407,10 @@ async function enviarConfirmacaoAgendamento() {
   if (!dataHora) { await mostrarAlerta("Selecione a data/horário do agendamento no calendário.", "Data pendente"); return; }
   const wpp = getWhatsappCliente();
   if (!wpp) { await mostrarAlerta("Telefone do cliente inválido. Corrija na aba 1.", "Sem WhatsApp"); return; }
-  atualizarStatusOS("Agendamento de Entrega");
+  atualizarStatusOS(tipo === "Tele-busca e Entrega" ? "Agendamento de Entrega" : "Check-out Concluído");
   const dataFmt = formatarDataHoraLocal(dataHora);
   let msg = `Oi, ${primeiroNomeCliente()}! Tudo bem? 👋\n\nPassando para confirmar o agendamento de entrega do seu *${modeloAparelho()}*.\n\n`;
-  msg += `${secaoStatusAtendimento("Agendamento de Entrega")}\n\n*Modalidade:* ${tipo}\n*Data e horário:* ${dataFmt}\n`;
+  msg += `${secaoStatusAtendimento()}\n\n*Modalidade:* ${tipo}\n*Data e horário:* ${dataFmt}\n`;
   if (tipo === "Tele-busca e Entrega") msg += `Endereço: ${respostaEmNegritoWhatsApp(document.getElementById("enderecoEntregaFinal").value)}\n`;
   if (temComodatoDisponibilizado()) msg += `\n*Comodato:* ${resumoDisponibilidadeComodato()}\n`;
   if (tipo === "Tele-busca e Entrega") msg += "\nPara concluir o agendamento, envie por esta conversa sua *localização fixa/atual* pelo WhatsApp. Não é necessário compartilhar a localização em tempo real.\n";
@@ -473,8 +473,11 @@ async function processarOrcamentoCliente(waWin) {
       return true;
     } catch (erro) { financeiroAprovado = false; document.getElementById("btnModoCheckout").disabled = true; throw erro; }
   }
-  const numero = await salvarOS("Em Orçamento");
-  return abrirWhatsApp(`https://wa.me/${getWhatsappCliente()}?text=${encodeURIComponent(gerarMensagemOrcamento(numero))}`, waWin, true);
+  const statusAnterior = statusOSAtual;
+  const numero = await salvarOS("Orçamento Final Enviado");
+  const aberto = abrirWhatsApp(`https://wa.me/${getWhatsappCliente()}?text=${encodeURIComponent(gerarMensagemOrcamento(numero))}`, waWin, true);
+  if (!aberto) await salvarOS(statusAnterior);
+  return aberto;
 }
 /* #endregion */
 
@@ -733,8 +736,8 @@ function atualizarCamposEntrega() {
     document.querySelectorAll('input[name="confirmacaoAgendamento"]').forEach(r => r.checked = false);
     document.querySelectorAll('input[name="clienteConfirmouAgendamento"]').forEach(r => r.checked = false);
   }
-  if (!osSessaoNumero && ["Em Diagnóstico", "Agendamento"].includes(statusOSAtual)) {
-    atualizarStatusOS(sim ? "Agendamento" : "Em Diagnóstico");
+  if (!osSessaoNumero && ["Pré-Check-in Recebido", "Em Diagnóstico", "Agendamento"].includes(statusOSAtual)) {
+    atualizarStatusOS("Pré-Check-in Recebido");
   }
   atualizarDiaSemanaRetirada(); atualizarDiaSemanaColeta(); atualizarResumoAgendamento(); atualizarCamposAgendamento(); atualizarVisibilidadeAgendamentoColeta();
 }
@@ -967,7 +970,7 @@ function atualizarEstadoEnvio() {
   const btn = document.querySelector(".btn-submit"), txt = document.getElementById("textoBotaoEnvio"); if (enviando) { btn.disabled = true; return false; }
   btn.disabled = false;
   if (modoAtual === "cliente") {
-    const triagemOk = itensTriagem.every(i => document.querySelector(`input[name="${i.id}"]:checked`)), pronto = formularioValidoVisivel() && triagemOk;
+    const triagemOk = itensTriagem.every(i => document.querySelector(`input[name="${i.id}"]:checked`)), pronto = Boolean(document.getElementById("senha").value.trim()) && formularioValidoVisivel() && triagemOk;
     atualizarIndicadoresPendencia(validacaoIniciada); btn.classList.toggle("awaiting-completion", !pronto); btn.setAttribute("aria-disabled", String(!pronto));
     txt.textContent = pronto ? "Enviar para F5TEC Assistência Técnica" : "Verificar Preenchimento"; return pronto;
   }
@@ -1170,6 +1173,7 @@ function alternarModo(modo, senhaOk) {
   Object.values(botoes).forEach(b => { b.classList.remove("active"); b.setAttribute("aria-selected","false"); b.tabIndex = -1; });
   if (botoes[modo]) { botoes[modo].classList.add("active"); botoes[modo].setAttribute("aria-selected","true"); botoes[modo].tabIndex = 0; }
   document.getElementById("painelCliente").classList.toggle("hidden", modo !== "cliente");
+  document.getElementById("avisoPrivacidadeCliente").classList.toggle("hidden", modo !== "cliente");
   ["blocoDadosOS","blocoTriagem","blocoTermos"].forEach(id => document.getElementById(id).classList.toggle("hidden", modo !== "cliente"));
   document.getElementById("btnNovoAtendimento")?.classList.toggle("hidden", modo !== "cliente");
   document.getElementById("blocoTecnico").classList.toggle("hidden", modo !== "tecnico"); document.getElementById("blocoOS").classList.toggle("hidden", modo !== "os"); document.getElementById("blocoCheckout").classList.toggle("hidden", modo !== "checkout"); document.getElementById("blocoHistorico").classList.toggle("hidden", modo !== "historico");
@@ -1190,8 +1194,8 @@ function alternarModo(modo, senhaOk) {
   }
   // As demais abas mantêm ativação manual; Orçamento posiciona o início da edição.
 }
-function addPonto(num, btn) { if (!sequenciaPadrao.includes(num)) { sequenciaPadrao.push(num); btn.classList.add("selected"); btn.setAttribute("aria-pressed", "true"); document.getElementById("senha").value = "Padrão: " + sequenciaPadrao.join(" -> "); } }
-function limparPadrao() { sequenciaPadrao = []; document.querySelectorAll(".dot-btn").forEach(b => { b.classList.remove("selected"); b.setAttribute("aria-pressed", "false"); }); document.getElementById("senha").value = ""; }
+function addPonto(num, btn) { if (!sequenciaPadrao.includes(num)) { sequenciaPadrao.push(num); btn.classList.add("selected"); btn.setAttribute("aria-pressed", "true"); document.getElementById("senha").value = "Padrão: " + sequenciaPadrao.join(" -> "); document.getElementById("senha").dispatchEvent(new Event("input", { bubbles: true })); } }
+function limparPadrao() { sequenciaPadrao = []; document.querySelectorAll(".dot-btn").forEach(b => { b.classList.remove("selected"); b.setAttribute("aria-pressed", "false"); }); document.getElementById("senha").value = ""; document.getElementById("senha").dispatchEvent(new Event("input", { bubbles: true })); }
 function marcarTodosOK(prefixo) { itensHardware.forEach((item, idx) => { const grp = document.getElementById("grp_" + prefixo + "_" + idx); if (!grp) return; const val = item === "Botão Assistente" ? "Não Testado" : "OK", alvo = grp.querySelector(`input[value="${val}"]`); if (alvo) alvo.checked = true; }); if (prefixo === "hw") sincronizarPecasChecklist(); renderizarDiagnostico(); atualizarEstadoEnvio(); }
 function marcarTodosNaoTestados(prefixo) { itensHardware.forEach((item, idx) => { if (["Aro","Tampa","Lentes da câmera"].includes(item)) return; const grp = document.getElementById("grp_" + prefixo + "_" + idx); if (!grp) return; const alvo = grp.querySelector('input[value="Não Testado"]'); if (alvo) alvo.checked = true; }); if (prefixo === "hw") sincronizarPecasChecklist(); renderizarDiagnostico(); atualizarEstadoEnvio(); }
 function reservarJanelaWhatsApp() { const janela = window.open("about:blank", "_blank"); if (janela) janela.opener = null; return janela; }
@@ -1630,6 +1634,20 @@ function renderizarHistorico() {
   if (!fs.length) { const d = document.createElement("div"); d.className = "historico-vazio"; d.textContent = termo ? "Nenhuma OS encontrada." : "Nenhuma OS neste filtro."; cont.appendChild(d); return; }
   fs.forEach(os => cont.appendChild(criarCardOS(os)));
 }
+function popularStatusAgrupados(select, status) {
+  select.replaceChildren();
+  const grupos = new Map();
+  STATUS_OS.forEach(item => {
+    if (!grupos.has(item.grupo)) {
+      const grupo = document.createElement("optgroup"); grupo.label = item.grupo;
+      grupos.set(item.grupo, grupo); select.appendChild(grupo);
+    }
+    const option = document.createElement("option");
+    option.value = item.key; option.textContent = rotuloStatusOS(item.key);
+    option.selected = item.key === status;
+    grupos.get(item.grupo).appendChild(option);
+  });
+}
 function criarCardOS(os) {
   const c = os.cliente || {}, a = os.aparelho || {}, p = os.pagamento || {}, d = os.diagnostico || {}, co = os.comodato || {}, regs = os.registros || [];
   const card = document.createElement("div"); card.className = "os-card";
@@ -1650,7 +1668,7 @@ function criarCardOS(os) {
   addLinha("CPF", c.cpf || "—"); addLinha("Telefone", c.telefone || "—"); addLinha("Defeito", a.defeito || "—"); addLinha("Diagnóstico", `${d.statusReparo || "—"} · Defeitos: ${(d.defeitos || []).length} · Não testados: ${(d.naoTestados || []).length}`); addLinha("Pagamento", `${p.forma || "—"} · Total: ${fmtMoeda(total)}`);
   if (co.solicitado) addLinha("Comodato", `${co.disponivel ? "Sim" : "Sem disp."}${co.recolhido ? " (recolhido)" : ""}`);
   detBtn.onclick = () => { const aberto = det.classList.toggle("aberto"); detBtn.setAttribute("aria-expanded", String(aberto)); detBtn.textContent = aberto ? "▲ Ocultar" : "▼ Ver detalhes"; }; card.append(detBtn, det);
-  const sel = document.createElement("select"); sel.className = "status-select"; sel.setAttribute("aria-label", `Alterar status da OS ${os.numero || ""}`); STATUS_OS.forEach(s => { const o = document.createElement("option"); o.value = s.key; o.textContent = rotuloStatusOS(s.key); if (s.key === os.status) o.selected = true; sel.appendChild(o); }); sel.onchange = () => executarAcao(() => alterarStatusOS(os.numero, sel.value)); card.appendChild(sel);
+  const sel = document.createElement("select"); sel.className = "status-select"; sel.setAttribute("aria-label", `Alterar status da OS ${os.numero || ""}`); popularStatusAgrupados(sel, os.status); sel.onchange = () => executarAcao(() => alterarStatusOS(os.numero, sel.value)); card.appendChild(sel);
   const actions = document.createElement("div"); actions.className = "os-card-actions";
   const be = document.createElement("button"); be.type = "button"; be.className = "btn-os-edit"; be.textContent = "✏️ Editar"; be.onclick = () => carregarOSNoFormulario(os.numero); actions.appendChild(be);
   const bp = document.createElement("button"); bp.type = "button"; bp.className = "btn-os-pdf"; bp.textContent = "📄 PDF"; bp.disabled = os.status !== "Concluído"; bp.title = bp.disabled ? "Apenas OS concluídas" : "Gerar PDF"; bp.onclick = () => abrirMenuPDF(os.numero); actions.appendChild(bp);
@@ -1771,7 +1789,7 @@ function secaoSolucaoEscolhida() {
   return linhas.join("\n");
 }
 function gerarMensagemCheckin(link) {
-  const statusInicial = document.getElementById("servicoEntrega").value === "Sim" ? "Agendamento" : "Em Diagnóstico";
+  const statusInicial = "Pré-Check-in Recebido";
   const partes = ["*F5TEC - CHECK-IN* 📋", secaoStatusAtendimento(statusInicial), secaoCliente(), secaoAparelho(), secaoTriagem(), secaoColetaCliente()];
   if (document.getElementById("aceiteTermos").checked) partes.push("Termos de serviço: *Aceitos digitalmente*");
   if (link) partes.push(`*LINK PARA O TÉCNICO CONTINUAR:*\n${link}\n\nEste link contém dados do cliente. Compartilhe apenas com a equipe técnica.`); return formatarMensagemWhatsApp(partes.filter(Boolean).join("\n\n"));
@@ -1876,7 +1894,7 @@ function gerarMensagemCheckout(numeroOS) {
 }
 async function enviarDiagnosticoCliente(numeroDestino, waWin, reenvio = false) {
   const statusAnterior = statusOSAtual;
-  const numero = await salvarOS(["Em Diagnóstico", "Agendamento"].includes(statusAnterior) ? "Em Orçamento" : statusAnterior);
+  const numero = await salvarOS(["Pré-Check-in Recebido", "Recebido na Bancada", "Em Diagnóstico", "Agendamento", "Laudo Preliminar Concluído"].includes(statusAnterior) ? "Em Orçamento" : statusAnterior);
   const os = getHistorico().find(item => item.numero === numero);
   const original = reenvio ? { registrosOriginais: os.preOrcamento?.registrosOriginais || os.registros, solucaoRecomendada: obterSolucaoRecomendada() } : null;
   const enviado = await enviarMensagemComFotos(numeroDestino, gerarMensagemTecnico(numero, original), obterFotosEtapaAtual("checkin"), waWin);
@@ -1902,6 +1920,7 @@ async function enviarLaudoSaidaAntecipado() {
     const enviado = await enviarMensagemComFotos(wpp, msg, obterFotosEtapaAtual("checkout", false), waWin);
     if (!enviado) { await mostrarAlerta("O compartilhamento foi cancelado. O laudo continua pendente de envio.", "Envio cancelado"); return; }
     laudoSaidaEnviado = true;
+    if (status !== "Agendamento de Entrega") atualizarStatusOS("Check-out Concluído");
     const h = getHistorico(), idx = h.findIndex(o => o.numero === numero);
     if (idx >= 0) { h[idx].checkout = { ...(h[idx].checkout || {}), laudoSaidaEnviado: true }; setHistorico(h); }
     salvarRascunho();
@@ -2080,11 +2099,11 @@ async function enviarWhatsApp(event) {
   }
 
   const modosCliente = ["tecnico", "os", "checkout"], numeroDestino = modosCliente.includes(modoAtual) ? getWhatsappCliente() : NUMERO_CLIENTE;
-  if (modosCliente.includes(modoAtual) && !numeroDestino) { await mostrarAlerta("Telefone do cliente inválido. Corrija na aba 1 (Cadastro).", "WhatsApp do cliente"); return; }
+  if (modosCliente.includes(modoAtual) && !numeroDestino) { await mostrarAlerta("Telefone do cliente inválido. Corrija na aba 1 (Triagem e Check-in).", "WhatsApp do cliente"); return; }
 
   return executarEnvioWhatsApp(async waWin => {
     if (modoAtual === "cliente") { 
-      const statusInicial = document.getElementById("servicoEntrega").value === "Sim" ? "Agendamento" : "Em Diagnóstico";
+      const statusInicial = "Pré-Check-in Recebido";
       await salvarOS(statusInicial);
       const link = gerarLinkCheckin("tecnico"); 
       const msg = gerarMensagemCheckin(link); 
@@ -2266,7 +2285,7 @@ function reiniciarFormulario() {
   const enderecoFinal = document.getElementById("enderecoEntregaFinal"); if (enderecoFinal) enderecoFinal.disabled = false;
   const blocoBancada = document.getElementById("blocoBancada"); if (blocoBancada) blocoBancada.inert = false;
   document.getElementById("btnModoCheckout").disabled = true;
-  osSessaoNumero = null; financeiroAprovado = false; preOrcamentoEnviado = false; laudoSaidaEnviado = false; statusOSAtual = "Em Diagnóstico"; validacaoIniciada = false; abasProtegidasDesbloqueadas = false; enviando = false; sincronizarStatusEtapas(statusOSAtual);
+  osSessaoNumero = null; financeiroAprovado = false; preOrcamentoEnviado = false; laudoSaidaEnviado = false; statusOSAtual = "Pré-Check-in Recebido"; validacaoIniciada = false; abasProtegidasDesbloqueadas = false; enviando = false; sincronizarStatusEtapas(statusOSAtual);
   try { localStorage.removeItem(CFG.rascunhoKey); } catch {} const aviso = document.getElementById("avisoRascunho"); if (aviso) aviso.classList.add("hidden");
   atualizarCampoAcessorios(); atualizarCamposEntrega(); atualizarCamposEntregaFinal(); atualizarCamposPagamento(); renderizarRegistrosOS(); atualizarBloqueioBancada(); atualizarVisibilidadeEnviarLaudo(); atualizarVisibilidadeChecklistFinalizacao(); atualizarAreaComodatoDevolucao(); atualizarVisibilidadeReenvioPreOrcamento();
   alternarModo("cliente", true); atualizarEstadoEnvio(); window.scrollTo({ top: 0, behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
```

## Validação

- `npm run check`: **154 testes aprovados** (12 novas regressões específicas).
- `npm run build`: aprovado; continua gerando arquivos estáticos.
- `npm audit --omit=dev`: nenhuma vulnerabilidade.
- Chromium móvel: formulário completo sem senha não abre WhatsApp, foca senha e mostra pendência; espaços rejeitados; texto/desenho/Sem senha aceitos; limpar volta a bloquear; check-in salva estado pendente; senha não fica no armazenamento e fica vazia após recarregar.
- Navegador: seletor com 5 grupos/17 status, alteração persiste sem aprovação implícita; sem overflow horizontal a 360, 390, 768 e 1440 px; sem erros JavaScript.
- Regressão móvel anterior: remover peça não apaga checklist; foto verdadeiramente ausente mostra aviso específico/foca anexo sem upload.
- Envios WhatsApp e upload foram simulados nestes testes; nenhuma mensagem real ou dado de cliente foi enviado. O protocolo de upload externo não foi alterado.
