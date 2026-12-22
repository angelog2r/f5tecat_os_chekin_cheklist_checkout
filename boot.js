/* Abertura visual da aplicação web: não simula testes do dispositivo ou segurança. */
(function () {
  "use strict";
  const dialog = document.getElementById("bootScreen");
  if (!dialog || typeof dialog.showModal !== "function") {
    // Sem suporte a diálogos modals: a interface segue normalmente, sem abertura.
    document.body.classList.add("f5tec-pronto");
    return;
  }

  const progress = document.getElementById("bootProgress");
  const status = document.getElementById("bootStatus");
  const MIN_VISIBLE_MS = 5000,
    STEP_INTERVAL_MS = 1125,
    READY_HOLD_MS = 500,
    PRESENTATION_MS = 10000;
  let shownAt = 0;
  let completed = 0,
    displayed = 0,
    finished = false,
    failed = false;
  let tick = null,
    exitTimer = null,
    watchdog = null,
    presentationTimer = null;
  let presenting = false;
  const messages = [
    "Interface e configuração carregadas.",
    "Calendário e módulos preparados.",
    "Formulário preparado após a leitura do atendimento local.",
    "Tudo pronto. Bem-vindo à sua bancada digital.",
  ];

  function cleanup() {
    clearTimeout(tick);
    clearTimeout(exitTimer);
    clearTimeout(watchdog);
    clearTimeout(presentationTimer);
    observer.disconnect();
    window.removeEventListener("error", onResourceError, true);
    document.body.classList.remove("boot-active");
  }

  // O conteúdo só aparece após a abertura ser encerrada: a CSS crítica já
  // esconde a interface até esta classe, eliminando o flash do sistema antigo
  // antes da primeira pintura, com ou sem atendimento salvo.
  function revelarConteudo() {
    document.body.classList.add("f5tec-pronto");
  }

  function dismiss({ focusPage = true } = {}) {
    if (finished) return;
    finished = true;
    const hadFocus = dialog.contains(document.activeElement);
    cleanup();
    try {
      localStorage.setItem("f5tec:abertura-assistida", "1");
      const versao = document
        .getElementById("versaoSistema")
        ?.textContent?.trim();
      if (versao) localStorage.setItem("f5tec:abertura-versao", versao);
    } catch {
      // A abertura segue normalmente se a persistência local estiver bloqueada.
    }
    if (dialog.open) dialog.close();
    revelarConteudo();
    // Nunca rouba o foco de diálogos de acesso/erro abertos pela aplicação.
    if (focusPage && hadFocus && !document.querySelector("dialog[open]")) {
      document.getElementById("formOS")?.focus({ preventScroll: true });
    }
  }

  // Registrar a versão vista na última abertura concluída. Se a versão
  // publicada mudou, a boas-vindas aprovada é mostrada novamente.
  function registrarVersao(versao) {
    if (!versao) return;
    let anterior = null;
    try {
      anterior = localStorage.getItem("f5tec:abertura-versao");
    } catch {
      // Sem persistência: a abertura segue sem histórico de versão.
    }
    try {
      localStorage.setItem("f5tec:abertura-versao", versao);
    } catch {
      // Ignora falha de gravação; a versão não é reposta.
    }
    if (
      anterior &&
      anterior !== versao &&
      localStorage.getItem("f5tec:abertura-assistida") === "1" &&
      !presenting &&
      !failed
    ) {
      reapresentar();
    }
  }

  function present() {
    if (finished || failed || presenting) return;
    presenting = true;
    dialog.dataset.phase = "presentation";
    document.getElementById("bootLoadingPanel").hidden = true;
    document.getElementById("presentationPanel").hidden = false;
    dialog.setAttribute("aria-labelledby", "presentationTitle");
    dialog.setAttribute("aria-describedby", "presentationDescription");
    document.getElementById("presentationTitle").focus({ preventScroll: true });
    presentationTimer = setTimeout(dismiss, PRESENTATION_MS);
  }

  // Reabrir a apresentação aprovada (Sobre / boas-vindas) por decisão real do
  // usuário: atualização de versão ou acesso permanente ao Sobre. Não altera o
  // conteúdo aprovado nem a linha do tempo da abertura inicial.
  function reapresentar() {
    if (presenting || dialog.dataset.phase === "presentation") return;
    if (failed) return;
    presenting = true;
    finished = false;
    if (!dialog.open) dialog.showModal();
    dialog.dataset.phase = "presentation";
    document.getElementById("bootLoadingPanel").hidden = true;
    document.getElementById("presentationPanel").hidden = false;
    dialog.setAttribute("aria-labelledby", "presentationTitle");
    dialog.setAttribute("aria-describedby", "presentationDescription");
    document.getElementById("presentationTitle").focus({ preventScroll: true });
    document.body.classList.add("boot-active");
    // Reestabelecer a observação e o erro de recursos caso a abertura tenha
    // sido pulada inicialmente (cleanup já disparado).
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["open"],
      childList: true,
    });
    window.addEventListener("error", onResourceError, true);
    if (!watchdog) {
      watchdog = setTimeout(
        () =>
          fail(
            "O carregamento está demorando mais que o esperado. Verifique sua conexão e recarregue, ou abra a página para consultar possíveis avisos.",
          ),
        12000,
      );
    }
    presentationTimer = setTimeout(dismiss, PRESENTATION_MS);
  }

  function temAtendimentoSalvo() {
    const chaveHistorico =
      document.documentElement.dataset.ambiente === "laboratorio"
        ? "f5tec_darktech_os_history_v1"
        : "f5tec_os_history_v1";
    try {
      const historico = JSON.parse(
        localStorage.getItem(chaveHistorico) || "null",
      );
      return Array.isArray(historico) && historico.length > 0;
    } catch {
      return false;
    }
  }

  function render() {
    progress.value = displayed;
    if (displayed) status.textContent = messages[displayed - 1];
  }

  function advance() {
    tick = null;
    if (finished || failed) return;
    if (displayed < completed) displayed++;
    render();
    if (displayed === messages.length) {
      clearTimeout(watchdog);
      exitTimer = setTimeout(
        present,
        Math.max(READY_HOLD_MS, MIN_VISIBLE_MS - (performance.now() - shownAt)),
      );
    } else if (displayed < completed)
      tick = setTimeout(advance, STEP_INTERVAL_MS);
  }

  function checkpoint(value) {
    if (
      finished ||
      failed ||
      presenting ||
      !Number.isInteger(value) ||
      value < 1 ||
      value > messages.length
    )
      return;
    completed = Math.max(completed, value);
    if (completed === messages.length) clearTimeout(watchdog);
    if (!tick && displayed < messages.length)
      tick = setTimeout(
        advance,
        Math.max(
          0,
          (displayed + 1) * STEP_INTERVAL_MS - (performance.now() - shownAt),
        ),
      );
  }

  function fail(
    message = "Não foi possível concluir a inicialização. Recarregue a página para tentar novamente.",
  ) {
    if (finished || failed) return;
    failed = true;
    clearTimeout(presentationTimer);
    if (presenting) {
      presenting = false;
      delete dialog.dataset.phase;
      document.getElementById("bootLoadingPanel").hidden = false;
      document.getElementById("presentationPanel").hidden = true;
      dialog.setAttribute("aria-labelledby", "bootTitle");
      dialog.setAttribute("aria-describedby", "bootDescription");
    }
    clearTimeout(tick);
    clearTimeout(exitTimer);
    clearTimeout(watchdog);
    if (displayed === messages.length) {
      displayed--;
      render();
    }
    dialog.dataset.state = "error";
    status.textContent = "A inicialização não foi confirmada.";
    const error = document.getElementById("bootError");
    error.textContent = message;
    error.hidden = false;
    document.getElementById("bootRetry").hidden = false;
    // O erro nunca recebe aparência de conclusão ou progresso de 100%.
  }

  function onResourceError(event) {
    const source = event.target?.src || event.filename || "";
    if (
      /\.mjs(?:[?#]|$)/.test(source) &&
      !/fluxo-guiado\.mjs(?:[?#]|$)/.test(source)
    )
      fail();
  }
  // Links recebidos e alertas de recuperação podem abrir outro diálogo durante o boot.
  const observer = new MutationObserver((records) => {
    if (!dialog.isConnected) {
      dismiss({ focusPage: false });
      return;
    }
    if (
      records.some(
        (record) =>
          record.target !== dialog && record.target.matches?.("dialog[open]"),
      )
    )
      dismiss({ focusPage: false });
  });
  window.F5TECBoot = Object.freeze({
    checkpoint,
    ready: () => checkpoint(messages.length),
    fail,
    reapresentar,
    registrarVersao,
  });
  document
    .getElementById("bootRetry")
    .addEventListener("click", () => window.location.reload());
  document
    .getElementById("startPresentation")
    .addEventListener("click", () => dismiss());
  document
    .getElementById("skipPresentation")
    .addEventListener("click", () => dismiss());
  document
    .getElementById("fecharPresentation")
    .addEventListener("click", () => dismiss());
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    dismiss();
  });
  dialog.addEventListener("close", () => dismiss());
  try {
    if (
      localStorage.getItem("f5tec:abertura-assistida") === "1" ||
      temAtendimentoSalvo()
    ) {
      finished = true;
      cleanup();
      revelarConteudo();
      return;
    }
    dialog.showModal();
    shownAt = performance.now();
    document.body.classList.add("boot-active");
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["open"],
      childList: true,
    });
    window.addEventListener("error", onResourceError, true);
    // Sem sinal de conclusão real, não mantém uma animação infinita nem exibe sucesso.
    watchdog = setTimeout(
      () =>
        fail(
          "O carregamento está demorando mais que o esperado. Verifique sua conexão e recarregue, ou abra a página para consultar possíveis avisos.",
        ),
      12000,
    );
  } catch {
    dismiss({ focusPage: false });
  }
})();
