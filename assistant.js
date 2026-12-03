"use strict";
(() => {
  const openButton = document.getElementById("assistantOpen");
  const dialog = document.getElementById("assistantDialog");
  const closeButton = document.getElementById("assistantClose");
  const form = document.getElementById("assistantForm");
  const promptField = document.getElementById("assistantPrompt");
  const sendButton = document.getElementById("assistantSend");
  const statusElement = document.getElementById("assistantStatus");
  const messagesElement = document.getElementById("assistantMessages");
  const endpointValue = window.F5TEC_CONFIG?.assistenteEndpoint?.trim() || "";

  if (!openButton || !dialog || !closeButton || !form || !promptField || !sendButton || !statusElement || !messagesElement) {
    throw new Error("Elementos do assistente de IA não encontrados.");
  }

  let endpoint = "";
  if (endpointValue) {
    try {
      const parsed = new URL(endpointValue);
      if (parsed.protocol === "https:" && parsed.hostname.endsWith(".workers.dev")) {
        endpoint = parsed.origin;
      }
    } catch { endpoint = ""; }
  }

  const conversa = [];
  let enviando = false;
  sendButton.disabled = !endpoint;
  statusElement.textContent = endpoint
    ? "Disponível para perguntas gerais. A IA pode errar; confira as orientações."
    : "Ainda não conectado. O serviço seguro precisa ser publicado e configurado.";

  function definirStatus(texto, estado = "") {
    statusElement.textContent = texto;
    if (estado) statusElement.dataset.state = estado;
    else delete statusElement.dataset.state;
  }

  function adicionarMensagem(tipo, texto) {
    const mensagem = document.createElement("p");
    mensagem.className = `assistant-message assistant-message-${tipo}`;
    mensagem.textContent = texto;
    messagesElement.appendChild(mensagem);
    messagesElement.scrollTop = messagesElement.scrollHeight;
  }

  function contemIdentificadorPessoal(texto) {
    return /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/.test(texto) ||
      /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/.test(texto) ||
      /\b\d{14,16}\b/.test(texto) ||
      /(?:\+?55[\s-]*)?(?:\(\d{2}\)|\d{2})[\s.-]*9?\d{4}[\s.-]?\d{4}\b/.test(texto);
  }

  async function requisicaoComLimite(url, options, limiteMs) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), limiteMs);
    try { return await fetch(url, { ...options, signal: controller.signal }); }
    finally { window.clearTimeout(timeoutId); }
  }

  async function lerJson(response) {
    let dados;
    try { dados = await response.json(); }
    catch { throw new Error("O servidor do assistente retornou uma resposta inválida."); }
    if (!response.ok) throw new Error(dados.error || "Não foi possível consultar o assistente.");
    return dados;
  }

  async function aguardarResposta(id) {
    const limite = Date.now() + 90000;
    while (Date.now() < limite) {
      await new Promise(resolve => window.setTimeout(resolve, 3000));
      const response = await requisicaoComLimite(`${endpoint}/api/chat/${encodeURIComponent(id)}`, {
        headers: { Accept: "application/json" }
      }, 10000);
      const dados = await lerJson(response);
      if (dados.status === "done" && typeof dados.reply === "string" && dados.reply.trim()) return dados.reply.trim();
      if (dados.status === "error") throw new Error(dados.error || "A IA não conseguiu responder.");
      definirStatus(dados.waitSeconds
        ? `Aguardando um worker da comunidade (estimativa: ${dados.waitSeconds}s)…`
        : "Aguardando um worker da comunidade…");
    }
    throw new Error("A resposta demorou demais. Tente novamente mais tarde.");
  }

  openButton.addEventListener("click", () => {
    dialog.showModal();
    promptField.focus();
  });
  closeButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => openButton.focus());

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!endpoint) {
      definirStatus("O endpoint do serviço ainda não foi configurado.", "error");
      return;
    }
    if (enviando) return;
    const pergunta = promptField.value.trim();
    if (!pergunta) return;
    if (contemIdentificadorPessoal(pergunta)) {
      definirStatus("Não foi possível enviar: remova dados que identifiquem pessoas ou aparelhos.", "error");
      return;
    }

    enviando = true;
    sendButton.disabled = true;
    promptField.disabled = true;
    conversa.push({ role: "user", content: pergunta });
    adicionarMensagem("user", pergunta);
    promptField.value = "";
    definirStatus("Enviando pergunta…");

    try {
      const response = await requisicaoComLimite(`${endpoint}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ messages: conversa.slice(-6) })
      }, 15000);
      const dados = await lerJson(response);
      if (typeof dados.id !== "string" || !/^[0-9a-f-]{36}$/i.test(dados.id)) {
        throw new Error("O servidor não retornou um identificador válido.");
      }
      definirStatus("Pergunta na fila. O tempo de resposta varia conforme os workers disponíveis.");
      const resposta = await aguardarResposta(dados.id);
      conversa.push({ role: "assistant", content: resposta });
      adicionarMensagem("bot", resposta);
      if (conversa.length > 8) conversa.splice(0, conversa.length - 8);
      definirStatus("Resposta recebida. Confira as informações antes de aplicá-las.");
    } catch (erro) {
      definirStatus(erro.message || "Não foi possível concluir a consulta.", "error");
    } finally {
      enviando = false;
      promptField.disabled = false;
      sendButton.disabled = !endpoint;
      promptField.focus();
    }
  });
})();
