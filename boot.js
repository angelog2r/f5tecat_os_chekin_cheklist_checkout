/* Abertura visual da aplicação web: não simula testes do dispositivo ou segurança. */
(function () {
  "use strict";
  const dialog = document.getElementById("bootScreen");
  if (!dialog || typeof dialog.showModal !== "function") return;

  const steps = Array.from(dialog.querySelectorAll(".boot-step"));
  const progress = document.getElementById("bootProgress");
  const status = document.getElementById("bootStatus");
  const skip = document.getElementById("bootSkip");
  const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
  const MIN_VISIBLE_MS = 3000, STEP_INTERVAL_MS = 625, READY_HOLD_MS = 500;
  let shownAt = 0;
  let completed = 0, displayed = 0, finished = false, failed = false;
  let tick = null, exitTimer = null, watchdog = null;
  const messages = [
    "Interface e configuração carregadas.",
    "Calendário e módulos preparados.",
    "Formulário preparado após a leitura do atendimento local.",
    "Tudo pronto. Bem-vindo à sua bancada digital."
  ];

  function cleanup() {
    clearTimeout(tick); clearTimeout(exitTimer); clearTimeout(watchdog);
    observer.disconnect();
    window.removeEventListener("error", onResourceError, true);
    motion?.removeEventListener?.("change", onMotionChange);
    document.body.classList.remove("boot-active");
  }

  function dismiss({ focusPage = true } = {}) {
    if (finished) return;
    finished = true;
    const hadFocus = dialog.contains(document.activeElement);
    cleanup();
    if (dialog.open) dialog.close();
    // Nunca rouba o foco de diálogos de acesso/erro abertos pela aplicação.
    if (focusPage && hadFocus && !document.querySelector("dialog[open]")) {
      document.getElementById("formOS")?.focus({ preventScroll: true });
    }
  }

  function render() {
    steps.forEach((step, i) => {
      step.dataset.state = i < displayed ? "done" : i === displayed ? "active" : "waiting";
      step.querySelector(".boot-step-state").textContent = i < displayed ? "✓" : "";
    });
    progress.value = displayed;
    document.getElementById("bootCount").textContent = `${displayed} / ${steps.length}`;
    if (displayed) status.textContent = messages[displayed - 1];
  }

  function advance() {
    tick = null;
    if (finished || failed) return;
    if (motion?.matches) displayed = completed;
    else if (displayed < completed) displayed++;
    render();
    if (displayed === steps.length) {
      clearTimeout(watchdog);
      if (motion?.matches) dismiss();
      else exitTimer = setTimeout(dismiss, Math.max(READY_HOLD_MS, MIN_VISIBLE_MS - (performance.now() - shownAt)));
    } else if (displayed < completed) tick = setTimeout(advance, STEP_INTERVAL_MS);
  }

  function checkpoint(value) {
    if (finished || failed || !Number.isInteger(value) || value < 1 || value > steps.length) return;
    completed = Math.max(completed, value);
    if (completed === steps.length) clearTimeout(watchdog);
    const version = window.F5TEC_CONFIG?.versao;
    if (version) document.getElementById("bootVersion").textContent = `v${version}`;
    if (motion?.matches) advance();
    else if (!tick) tick = setTimeout(advance, STEP_INTERVAL_MS);
  }

  function fail(message = "Não foi possível concluir a inicialização. Recarregue a página para tentar novamente.") {
    if (finished || failed) return;
    failed = true;
    clearTimeout(tick); clearTimeout(exitTimer); clearTimeout(watchdog);
    if (displayed === steps.length) { displayed--; render(); }
    dialog.dataset.state = "error";
    status.textContent = "A inicialização não foi confirmada.";
    const error = document.getElementById("bootError");
    error.textContent = message;
    error.hidden = false;
    document.getElementById("bootRetry").hidden = false;
    skip.textContent = "Ver página do sistema";
    // O erro nunca recebe aparência de conclusão ou progresso de 100%.
    dialog.querySelectorAll('[data-state="active"]').forEach(step => { step.dataset.state = "waiting"; });
  }

  function onResourceError(event) {
    const source = event.target?.src || event.filename || "";
    if (/(?:config|utils|script)\.js(?:[?#]|$)/.test(source)) fail();
  }
  function onMotionChange() {
    if (motion?.matches && !failed && !finished) {
      clearTimeout(tick); clearTimeout(exitTimer);
      advance();
    }
  }

  // Links recebidos e alertas de recuperação podem abrir outro diálogo durante o boot.
  const observer = new MutationObserver(records => {
    if (!dialog.isConnected) { dismiss({ focusPage: false }); return; }
    if (records.some(record => record.target !== dialog && record.target.matches?.("dialog[open]"))) dismiss({ focusPage: false });
  });
  window.F5TECBoot = Object.freeze({ checkpoint, ready: () => checkpoint(steps.length), fail });
  skip.addEventListener("click", () => dismiss());
  document.getElementById("bootRetry").addEventListener("click", () => window.location.reload());
  dialog.addEventListener("cancel", event => { event.preventDefault(); dismiss(); });
  dialog.addEventListener("close", () => dismiss());
  try {
    dialog.showModal();
    shownAt = performance.now();
    document.body.classList.add("boot-active");
    observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"], childList: true });
    window.addEventListener("error", onResourceError, true);
    motion?.addEventListener?.("change", onMotionChange);
    // Sem sinal de conclusão real, não mantém uma animação infinita nem exibe sucesso.
    watchdog = setTimeout(() => fail("O carregamento está demorando mais que o esperado. Verifique sua conexão e recarregue, ou abra a página para consultar possíveis avisos."), 12000);
  } catch {
    dismiss({ focusPage: false });
  }
})();
