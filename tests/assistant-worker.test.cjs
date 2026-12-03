const test = require('node:test');
const assert = require('node:assert/strict');
const { default: worker, AssistantRateLimiter } = require('../worker/ai-assistant/worker.mjs');

const ORIGIN = 'https://angelog2r.github.io';
const GENERATION_ID = '00000000-0000-4000-8000-000000000001';

function createRateBinding() {
  const instances = new Map();
  return {
    idFromName: name => ({ name }),
    get(id) {
      if (!instances.has(id.name)) {
        const values = new Map();
        const state = { storage: {
          get: async key => values.get(key),
          put: async (key, value) => values.set(key, value),
          delete: async key => values.delete(key),
          setAlarm: async () => {}
        } };
        instances.set(id.name, new AssistantRateLimiter(state));
      }
      return instances.get(id.name);
    }
  };
}

function makeEnv(overrides = {}) {
  return {
    AI_HORDE_API_KEY: 'test-key-not-a-real-credential',
    ALLOWED_ORIGINS: ORIGIN,
    RATE_LIMITER: createRateBinding(),
    ...overrides
  };
}

function makeRequest(path, { method = 'GET', body, origin = ORIGIN, ip = '192.0.2.10' } = {}) {
  const headers = { Origin: origin, 'CF-Connecting-IP': ip };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return new Request(`https://assistant.workers.dev${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  });
}

test('Worker envia somente o texto, inicia geração e retorna o status da AI Horde', async t => {
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (String(url).endsWith('/generate/text/async')) {
      return new Response(JSON.stringify({ id: GENERATION_ID }), { status: 202 });
    }
    return new Response(JSON.stringify({
      done: true,
      generations: [{ text: 'Confira o checklist com um técnico.' }]
    }), { status: 200 });
  };
  t.after(() => { global.fetch = originalFetch; });
  const env = makeEnv();
  const submitted = await worker.fetch(makeRequest('/api/chat', {
    method: 'POST',
    body: { messages: [{ role: 'user', content: 'Como organizar o checklist?' }] }
  }), env);
  assert.equal(submitted.status, 202);
  assert.equal(submitted.headers.get('access-control-allow-origin'), ORIGIN);
  assert.equal((await submitted.json()).id, GENERATION_ID);
  const prompt = JSON.parse(calls[0].options.body).prompt;
  assert.match(prompt, /Como organizar o checklist/);
  assert.doesNotMatch(prompt, /123\.456\.789-09|5551999990000|IMEI 351234567890123/);
  assert.equal(calls[0].options.headers.apikey, 'test-key-not-a-real-credential');
  assert.doesNotMatch(calls[0].url, /api\/v2\/generate\/text\/async\?.*apikey/i);

  const status = await worker.fetch(makeRequest(`/api/chat/${GENERATION_ID}`), env);
  assert.equal(status.status, 200);
  assert.deepEqual(await status.json(), { status: 'done', reply: 'Confira o checklist com um técnico.' });
});

test('Worker rejeita origem e padrões de dados pessoais antes de chamar AI Horde', async t => {
  const originalFetch = global.fetch;
  let externalCalls = 0;
  global.fetch = async () => { externalCalls++; throw new Error('Não deve chamar a API'); };
  t.after(() => { global.fetch = originalFetch; });
  const env = makeEnv();

  const originResponse = await worker.fetch(makeRequest('/api/chat', {
    method: 'POST',
    origin: 'https://site-invadido.example',
    body: { messages: [{ role: 'user', content: 'Olá' }] }
  }), env);
  assert.equal(originResponse.status, 403);
  assert.equal(originResponse.headers.get('access-control-allow-origin'), null);

  const privateData = await worker.fetch(makeRequest('/api/chat', {
    method: 'POST',
    body: { messages: [{ role: 'user', content: 'CPF 123.456.789-09' }] }
  }), env);
  assert.equal(privateData.status, 400);
  assert.match((await privateData.json()).error, /dados pessoais/);

  const invalidBody = await worker.fetch(makeRequest('/api/chat', { method: 'POST', body: null }), env);
  assert.equal(invalidBody.status, 400);
  assert.equal(externalCalls, 0);
});

test('Worker aplica limite de solicitações por IP', async t => {
  const originalFetch = global.fetch;
  global.fetch = async () => new Response(JSON.stringify({ id: GENERATION_ID }), { status: 202 });
  t.after(() => { global.fetch = originalFetch; });
  const env = makeEnv();
  const send = () => worker.fetch(makeRequest('/api/chat', {
    method: 'POST',
    ip: '192.0.2.30',
    body: { messages: [{ role: 'user', content: 'Pergunta geral de teste' }] }
  }), env);

  for (let count = 0; count < 5; count++) assert.equal((await send()).status, 202);
  const limited = await send();
  assert.equal(limited.status, 429);
  assert.match((await limited.json()).error, /Limite temporário/);
});
