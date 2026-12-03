const HORDE_API = "https://aihorde.net/api/v2";
const CLIENT_AGENT = "F5TEC-OS-AI:1.0:f5tecat@gmail.com";
const ASSISTANT_INSTRUCTIONS = [
  "Você é o assistente interno da F5TEC. Responda em português brasileiro, de forma clara e objetiva.",
  "Ajude somente com dúvidas gerais de checklist, atendimento e procedimentos de assistência técnica.",
  "Você não vê a OS, o formulário, fotos nem dados do cliente; não invente preços, prazos, garantias ou diagnósticos específicos.",
  "Não aprove orçamentos, altere status ou prometa resultados. Deixe claro quando algo precisa de conferência por um técnico.",
  "Não solicite nem repita CPF, telefone, endereço, senha, IMEI, número de série, fotos ou outros dados pessoais.",
  "Não dê instruções para contornar proteções nem para lidar com bateria estufada, eletricidade ou riscos físicos; recomende interromper e procurar um técnico habilitado."
].join("\n");
const IDENTIFIER_PATTERNS = [
  /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/,
  /\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/,
  /\b\d{14,16}\b/,
  /(?:\+?55[\s-]*)?(?:\(\d{2}\)|\d{2})[\s.-]*9?\d{4}[\s.-]?\d{4}\b/
];

function allowedOrigins(env) {
  return String(env.ALLOWED_ORIGINS || "")
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);
}

function corsHeaders(origin) {
  const headers = new Headers({
    "Cache-Control": "no-store",
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff",
    "Vary": "Origin"
  });
  if (origin) {
    headers.set("Access-Control-Allow-Origin", origin);
    headers.set("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    headers.set("Access-Control-Allow-Headers", "Content-Type");
    headers.set("Access-Control-Max-Age", "600");
  }
  return headers;
}

function jsonResponse(data, status, origin) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders(origin) });
}

function validRequestId(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function validateMessages(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 8) return null;
  const messages = [];
  let totalLength = 0;
  for (const message of value) {
    if (!message || !["user", "assistant"].includes(message.role) || typeof message.content !== "string") return null;
    const content = message.content.trim();
    if (!content || content.length > 800 || IDENTIFIER_PATTERNS.some(pattern => pattern.test(content))) return null;
    totalLength += content.length;
    messages.push({ role: message.role, content });
  }
  if (totalLength > 4000 || messages[messages.length - 1].role !== "user") return null;
  return messages;
}

async function applyRateLimit(request, env, category) {
  if (!env.RATE_LIMITER) return { error: "Rate limiting is not configured." };
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  const ipHash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const limit = category === "chat" ? 5 : 45;
  const id = env.RATE_LIMITER.idFromName(`${category}:${ipHash}`);
  const limiter = env.RATE_LIMITER.get(id);
  let response;
  try {
    response = await limiter.fetch("https://rate-limit/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ limit, windowMs: 60000 })
    });
  } catch {
    return { error: "Rate limiter is unavailable." };
  }
  if (response.status === 429) return { limited: true };
  if (!response.ok) return { error: "Rate limiter is unavailable." };
  return { limited: false };
}

async function handleSubmit(request, env, origin) {
  if (!env.AI_HORDE_API_KEY) return jsonResponse({ error: "O serviço ainda não foi configurado." }, 503, origin);
  const contentLength = Number(request.headers.get("Content-Length") || 0);
  if (contentLength > 12000) return jsonResponse({ error: "A conversa está muito longa." }, 413, origin);

  let rawBody;
  try { rawBody = await request.text(); }
  catch { return jsonResponse({ error: "Não foi possível ler a pergunta." }, 400, origin); }
  if (new TextEncoder().encode(rawBody).length > 12000) return jsonResponse({ error: "A conversa está muito longa." }, 413, origin);

  let body;
  try { body = JSON.parse(rawBody); }
  catch { return jsonResponse({ error: "Formato de pergunta inválido." }, 400, origin); }
  const messages = body && typeof body === "object" ? validateMessages(body.messages) : null;
  if (!messages) return jsonResponse({
    error: "Envie até oito mensagens curtas, sem dados pessoais ou identificadores."
  }, 400, origin);

  const prompt = `${ASSISTANT_INSTRUCTIONS}\n\nConversa:\n${messages.map(message =>
    `${message.role === "user" ? "Usuário" : "Assistente"}: ${message.content}`
  ).join("\n")}\nAssistente:`;

  let hordeResponse;
  try {
    hordeResponse = await fetch(`${HORDE_API}/generate/text/async`, {
      method: "POST",
      headers: {
        "apikey": env.AI_HORDE_API_KEY,
        "Client-Agent": CLIENT_AGENT,
        "Content-Type": "application/json",
        "Accept": "application/json"
      },
      body: JSON.stringify({
        prompt,
        params: {
          n: 1,
          max_context_length: 2048,
          max_length: 320,
          temperature: 0.55,
          top_p: 0.9,
          rep_pen: 1.08
        },
        trusted_workers: true
      })
    });
  } catch {
    return jsonResponse({ error: "Não foi possível conectar à AI Horde." }, 502, origin);
  }
  if (!hordeResponse.ok) {
    const status = hordeResponse.status === 401 ? 503 : hordeResponse.status === 429 ? 429 : 502;
    const message = hordeResponse.status === 429
      ? "A AI Horde está limitando solicitações. Tente novamente mais tarde."
      : hordeResponse.status === 503
        ? "A AI Horde está temporariamente indisponível."
        : "A AI Horde não aceitou a solicitação.";
    return jsonResponse({ error: message }, status, origin);
  }

  let queued;
  try { queued = await hordeResponse.json(); }
  catch { return jsonResponse({ error: "A AI Horde retornou uma resposta inválida." }, 502, origin); }
  if (!queued || typeof queued.id !== "string" || !validRequestId(queued.id)) {
    return jsonResponse({ error: "A AI Horde não retornou um identificador válido." }, 502, origin);
  }
  return jsonResponse({ id: queued.id }, 202, origin);
}

async function handleStatus(id, env, origin) {
  if (!validRequestId(id)) return jsonResponse({ error: "Solicitação inválida." }, 400, origin);
  let hordeResponse;
  try {
    hordeResponse = await fetch(`${HORDE_API}/generate/text/status/${encodeURIComponent(id)}`, {
      headers: { "Client-Agent": CLIENT_AGENT, "Accept": "application/json" }
    });
  } catch {
    return jsonResponse({ error: "Não foi possível consultar a AI Horde." }, 502, origin);
  }
  if (!hordeResponse.ok) {
    const status = hordeResponse.status === 404 ? 404 : 502;
    return jsonResponse({ error: status === 404 ? "A solicitação expirou. Envie outra pergunta." : "Não foi possível consultar a AI Horde." }, status, origin);
  }

  let statusData;
  try { statusData = await hordeResponse.json(); }
  catch { return jsonResponse({ error: "A AI Horde retornou uma resposta inválida." }, 502, origin); }
  if (!statusData || typeof statusData !== "object") {
    return jsonResponse({ error: "A AI Horde retornou uma resposta inválida." }, 502, origin);
  }
  if (statusData.faulted) return jsonResponse({ error: "A AI Horde não conseguiu concluir a resposta." }, 502, origin);
  if (statusData.done) {
    const reply = statusData.generations?.[0]?.text;
    if (typeof reply !== "string" || !reply.trim()) {
      return jsonResponse({ error: "A AI Horde concluiu sem uma resposta de texto." }, 502, origin);
    }
    return jsonResponse({ status: "done", reply: reply.trim().slice(0, 4000) }, 200, origin);
  }
  if (statusData.is_possible === false) {
    return jsonResponse({ error: "Não há workers compatíveis disponíveis no momento." }, 503, origin);
  }
  return jsonResponse({ status: "pending", waitSeconds: Number.isFinite(statusData.wait_time) ? statusData.wait_time : null }, 200, origin);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    if (!origin || !allowedOrigins(env).includes(origin)) {
      return jsonResponse({ error: "Origem não autorizada." }, 403, null);
    }
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }

    const url = new URL(request.url);
    const isChat = url.pathname === "/api/chat" && request.method === "POST";
    const statusMatch = /^\/api\/chat\/([0-9a-f-]{36})$/.exec(url.pathname);
    const isStatus = Boolean(statusMatch) && request.method === "GET";
    if (!isChat && !isStatus) return jsonResponse({ error: "Rota não encontrada." }, 404, origin);

    const rateLimit = await applyRateLimit(request, env, isChat ? "chat" : "status");
    if (rateLimit.error) return jsonResponse({ error: "O serviço está temporariamente indisponível." }, 503, origin);
    if (rateLimit.limited) return jsonResponse({ error: "Limite temporário atingido. Aguarde um minuto." }, 429, origin);
    if (isChat) return handleSubmit(request, env, origin);
    return handleStatus(statusMatch[1], env, origin);
  }
};

export class AssistantRateLimiter {
  constructor(state) {
    this.state = state;
  }

  async fetch(input, init) {
    const request = input instanceof Request ? input : new Request(input, init);
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
    let options;
    try { options = await request.json(); }
    catch { return new Response("Invalid limit request", { status: 400 }); }
    const { limit, windowMs } = options || {};
    if (!Number.isInteger(limit) || limit < 1 || limit > 100 || !Number.isInteger(windowMs) || windowMs < 1000 || windowMs > 3600000) {
      return new Response("Invalid limit request", { status: 400 });
    }

    const now = Date.now();
    let bucket = await this.state.storage.get("bucket");
    if (!bucket || now >= bucket.resetAt) bucket = { count: 0, resetAt: now + windowMs };
    if (bucket.count >= limit) {
      return new Response(null, {
        status: 429,
        headers: { "Retry-After": String(Math.max(1, Math.ceil((bucket.resetAt - now) / 1000))) }
      });
    }
    bucket.count++;
    await this.state.storage.put("bucket", bucket);
    await this.state.storage.setAlarm(bucket.resetAt);
    return new Response(null, { status: 204 });
  }

  async alarm() {
    await this.state.storage.delete("bucket");
  }
}
