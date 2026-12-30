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
    // Tempo da página Sobre: o mesmo da barrinha de contagem
    // (.presentation-timer, 10s). Ao terminar, o atendimento começa sozinho.
    APRESENTACAO_MS = 10000;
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
  let ultimoFoco = null;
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

  // O conteúdo só aparece após a abertura ser encerrada E a aplicação ter
  // concluído a restauração/montagem (app-entry marca body[data-aplicacao-pronta]).
  // Sem esse portão, fechar a abertura cedo revelaria o formulário estático
  // do HTML antes da montagem guiada — o flash antigo/novo. A abertura
  // (boas-vindas → Sobre) permanece visível enquanto o app termina.
  function aplicacaoPronta() {
    return (
      document.body.dataset.aplicacaoPronta === "1" ||
      displayed >= messages.length
    );
  }

  function revelarConteudo() {
    if (!aplicacaoPronta()) return;
    document.body.classList.add("f5tec-pronto");
  }

  function dismiss({ focusPage = true } = {}) {
    if (finished) return;
    finished = true;
    const eraReaberto = dialog.dataset.modo === "reaberto";
    delete dialog.dataset.modo;
    // Reseta o estado da apresentação: sem isto, `presenting` e
    // data-phase ficavam presos e o Sobre nunca reabria na mesma carga.
    presenting = false;
    delete dialog.dataset.phase;
    const hadFocus = dialog.contains(document.activeElement);
    cleanup();
    try {
      localStorage.setItem("f5tec:abertura-assistida", "1");
      const versao = document
        .getElementById("versaoSistema")
        ?.textContent?.trim();
      if (versao && versao !== "—")
        localStorage.setItem("f5tec:abertura-versao", versao);
    } catch {
      // A abertura segue normalmente se a persistência local estiver bloqueada.
    }
    if (dialog.open) dialog.close();
    revelarConteudo();
    // Sobre reaberto volta o foco para onde o usuário estava; a abertura
    // inicial foca o formulário. Nunca rouba o foco de outros diálogos.
    if (!document.querySelector("dialog[open]")) {
      if (eraReaberto && ultimoFoco && ultimoFoco.isConnected) {
        ultimoFoco.focus({ preventScroll: true });
        ultimoFoco = null;
      } else if (focusPage && hadFocus) {
        document.getElementById("formOS")?.focus({ preventScroll: true });
      }
    }
  }

  // Registra a versão/build vista para conferência. A abertura completa
  // (boas-vindas → Sobre → atendimento) é exibida em TODA carga — visita
  // anterior, OS salva, histórico ou autosave nunca pulam o fluxo; a
  // detecção de mudança de versão/build não é mais usada para pular.
  function registrarVersao(versao) {
    if (!versao || versao === "—") return;
    try {
      localStorage.setItem("f5tec:abertura-versao", versao);
    } catch {
      // Ignora falha de gravação; a abertura segue normalmente.
    }
  }

  function present() {
    if (finished || failed || presenting) return;
    presenting = true;
    delete dialog.dataset.modo;
    const voltarInicial = document.getElementById("presentationVoltar");
    if (voltarInicial) voltarInicial.hidden = true;
    dialog.dataset.phase = "presentation";
    document.getElementById("bootLoadingPanel").hidden = true;
    document.getElementById("presentationPanel").hidden = false;
    dialog.setAttribute("aria-labelledby", "presentationTitle");
    dialog.setAttribute("aria-describedby", "presentationDescription");
    document.getElementById("presentationTitle").focus({ preventScroll: true });
    // A página Sobre avança sozinha ao fim do seu tempo (contagem da
    // barrinha): dispensa para o atendimento sem clique, na primeira
    // abertura e em toda recarga. O Sobre reaberto pelo botão
    // (reapresentar) não arma este timer: continua fechável na mão e
    // volta para onde estava, sem reiniciar o atendimento.
    clearTimeout(presentationTimer);
    presentationTimer = setTimeout(() => dismiss(), APRESENTACAO_MS);
  }

  // Reabrir a apresentação aprovada (Sobre / boas-vindas) por decisão real do
  // usuário: atualização de versão ou acesso permanente ao Sobre. Não altera o
  // conteúdo aprovado nem a linha do tempo da abertura inicial.
  function reapresentar() {
    if (presenting || dialog.dataset.phase === "presentation") return;
    if (failed) return;
    clearTimeout(presentationTimer);
    presenting = true;
    finished = false;
    ultimoFoco = document.activeElement;
    dialog.dataset.modo = "reaberto";
    const voltarReaberto = document.getElementById("presentationVoltar");
    if (voltarReaberto) voltarReaberto.hidden = false;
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
    .getElementById("presentationVoltar")
    ?.addEventListener("click", () => dismiss());
  dialog.addEventListener("cancel", (event) => {
    event.preventDefault();
    dismiss();
  });
  // Na abertura inicial, o Sobre avança sozinho ao fim do seu tempo (timer
  // armado em present()) e também fecha por Esc ou por toque fora do cartão;
  // reaberto pelo acesso permanente "Sobre a F5 Tec", fecha só na mão, sem
  // avançar sozinho. Na fase de carregamento, toques não fecham nada.
  dialog.addEventListener("click", (event) => {
    if (dialog.dataset.phase !== "presentation") return;
    const r = document
      .getElementById("presentationPanel")
      .getBoundingClientRect();
    const dentro =
      event.clientX >= r.left &&
      event.clientX <= r.right &&
      event.clientY >= r.top &&
      event.clientY <= r.bottom;
    if (!dentro) dismiss();
  });
  dialog.addEventListener("close", () => dismiss());
  try {
    // Fluxo obrigatório em toda carga: boas-vindas (loading) → Sobre
    // (apresentação) → atendimento. Nenhum estado persistido (visita
    // anterior, OS salva, histórico, autosave) pula a abertura.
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
