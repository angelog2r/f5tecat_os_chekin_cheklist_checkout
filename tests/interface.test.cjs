const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const axe = require('axe-core');
const { app } = require('./helpers/app.cjs');

test('inicializa sem erros, IDs duplicados, referências ARIA quebradas ou eventos inline', t => {
  const { dom, doc, errors } = app(); t.after(() => dom.window.close());
  assert.deepEqual(errors, []);
  const ids = [...doc.querySelectorAll('[id]')].map(e => e.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const el of doc.querySelectorAll('*')) {
    for (const attr of el.attributes) assert.ok(!/^on[a-z]+$/i.test(attr.name), `${el.id}: ${attr.name}`);
    for (const name of ['aria-controls', 'aria-labelledby', 'aria-describedby', 'for']) {
      for (const id of (el.getAttribute(name) || '').split(/\s+/).filter(Boolean)) assert.ok(doc.getElementById(id), `${name}=${id}`);
    }
  }
  assert.equal(doc.querySelectorAll('[role=tab][tabindex="0"]').length, 1);
});

test('assistente informa quando está desativado e impede envio sem endpoint', t => {
  const { dom, doc } = app(); t.after(() => dom.window.close());
  assert.equal(doc.getElementById('assistantSend').disabled, true);
  assert.match(doc.getElementById('assistantStatus').textContent, /Ainda não conectado/);
  const invalid = app({ assistantEndpoint: 'https://untrusted.example' }); t.after(() => invalid.dom.window.close());
  assert.equal(invalid.doc.getElementById('assistantSend').disabled, true);
});

test('assistente bloqueia identificadores pessoais e apresenta resposta como texto', async t => {
  const requests = [];
  const { dom, w, doc } = app({
    assistantEndpoint: 'https://assistant.workers.dev',
    configure(win) {
      const timer = win.setTimeout.bind(win);
      win.setTimeout = (callback, delay, ...args) => timer(callback, delay === 3000 ? 0 : delay, ...args);
      win.fetch = async (url, options = {}) => {
        requests.push({ url, options });
        if (options.method === 'POST') return { ok: true, json: async () => ({ id: '00000000-0000-4000-8000-000000000001' }) };
        return { ok: true, json: async () => ({ status: 'done', reply: '<img src=x onerror=alert(1)>' }) };
      };
    }
  });
  t.after(() => dom.window.close());
  const form = doc.getElementById('assistantForm'), prompt = doc.getElementById('assistantPrompt');
  prompt.value = 'Meu CPF 123.456.789-09';
  form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requests.length, 0);
  assert.match(doc.getElementById('assistantStatus').textContent, /remova dados que identifiquem/);

  prompt.value = 'Como organizo o checklist?';
  form.dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true }));
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(requests.length, 2);
  const botMessages = [...doc.querySelectorAll('.assistant-message-bot')];
  assert.equal(botMessages.at(-1).textContent, '<img src=x onerror=alert(1)>');
  assert.equal(botMessages.at(-1).querySelector('img'), null);
});

test('abas usam ativação manual e fechamento do diálogo restaura estado sem desbloquear', t => {
  const { dom, w, doc } = app(); t.after(() => dom.window.close());
  const cadastro = doc.getElementById('btnModoCliente'); cadastro.focus();
  cadastro.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
  assert.equal(doc.activeElement.id, 'btnModoTecnico');
  assert.equal(doc.querySelector('[aria-selected=true]').id, cadastro.id);
  assert.equal(doc.getElementById('dialogAcessoProtegido').open, false);
  doc.activeElement.click();
  assert.equal(doc.getElementById('dialogAcessoProtegido').open, true);
  doc.getElementById('senhaAbas').value = 'teste';
  doc.getElementById('dialogAcessoProtegido').close();
  assert.equal(doc.getElementById('senhaAbas').value, '');
  assert.equal(doc.activeElement.id, 'btnModoTecnico');
  assert.equal(doc.querySelector('[aria-selected=true]').id, cadastro.id);
});

test('adicionar item executa uma única vez por clique', t => {
  const { dom, w, doc } = app(); t.after(() => dom.window.close());
  w.alternarModo('os', true);
  doc.getElementById('descricaoRegistro').value = 'Serviço de teste';
  doc.getElementById('valorRegistro').value = '100';
  doc.getElementById('btnAdicionarRegistro').click();
  assert.equal(doc.querySelectorAll('.registro-item').length, 1);
});

test('link não contém senha, usa fragmento e não desbloqueia acesso', async t => {
  const { dom, w, doc } = app(); t.after(() => dom.window.close());
  doc.getElementById('cliente').value = 'Cliente Teste'; doc.getElementById('senha').value = 'segredo';
  const link = w.gerarLinkCheckin('tecnico');
  assert.ok(link.includes('#d='));
  const { dom: recebido, w: wr, doc: dr } = app({ url: link }); t.after(() => recebido.window.close());
  await new Promise(resolve => setTimeout(resolve, 120));
  assert.equal(dr.getElementById('cliente').value, 'Cliente Teste');
  assert.equal(dr.getElementById('senha').value, '');
  assert.equal(dr.getElementById('dialogAcessoProtegido').open, true);
  assert.equal(dr.getElementById('blocoTecnico').classList.contains('hidden'), true);
  assert.equal(wr.location.hash, '');
});

test('rascunho não guarda senha nem padrão e restauração não libera abas', t => {
  const { dom, w, doc } = app(); t.after(() => dom.window.close());
  doc.getElementById('senha').value = 'segredo';
  w.addPonto(1, doc.querySelector('.dot-btn'));
  w.alternarModo('historico', true); assert.equal(w.salvarRascunho(), true);
  const raw = w.localStorage.getItem(w.F5TEC_CONFIG.rascunhoKey);
  assert.ok(!raw.includes('segredo')); assert.ok(!raw.includes('sequenciaPadrao')); assert.ok(!Object.hasOwn(JSON.parse(raw).fields, 'senha'));
  const nova = app({ storage: { [w.F5TEC_CONFIG.rascunhoKey]: raw } }); t.after(() => nova.dom.window.close());
  assert.equal(nova.doc.querySelector('[aria-selected=true]').id, 'btnModoCliente');
});

test('falha ao persistir OS não atribui número nem anuncia sucesso', async t => {
  const { dom, w } = app(); t.after(() => dom.window.close());
  w.Storage.prototype.setItem = () => { throw new Error('quota'); };
  await assert.rejects(w.salvarOS('Em Diagnóstico'), /Não foi possível salvar/);
  assert.equal(w.eval('osSessaoNumero'), null);
  assert.equal(w.salvarRascunho(), false);
});

for (const page of ['index.html', 'politica-privacidade.html']) {
  test(`axe-core: ${page} (sem layout/contraste no jsdom)`, async t => {
    const { dom, w } = app({ page }); t.after(() => dom.window.close());
    w.eval(axe.source);
    const result = await w.axe.run(w.document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }, rules: { 'color-contrast': { enabled: false } } });
    assert.equal(result.violations.length, 0, JSON.stringify(result.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }))));
  });
}

test('backup inválido ou grande é rejeitado antes de substituir dados', async t => {
  const { dom, w } = app(); t.after(() => dom.window.close());
  const key = w.F5TEC_CONFIG.storageKey, original = '[{"numero":"2026-0001"}]';
  w.localStorage.setItem(key, original);
  const avisos = []; w.mostrarOpcoesDialogo = async texto => { avisos.push(texto); return "ok"; };
  w.confirmarAcao = async () => { throw new Error('Não deveria confirmar'); };
  await w.importarBackup({ size: 50 * 1024 * 1024 + 1, text() { throw new Error('Não deveria ler'); } });
  await w.importarBackup({ size: 40, text: async () => '[{"numero":"2026-0002"},null]' });
  assert.match(avisos[0], /50 MiB/); assert.match(avisos[1], /inválido/);
  assert.equal(w.localStorage.getItem(key), original);
});

test('importação válida permite recuperar histórico corrompido preservando original', async t => {
  const { dom, w } = app(); t.after(() => dom.window.close());
  const key = w.F5TEC_CONFIG.storageKey;
  w.localStorage.setItem(key, '{corrompido');
  w.mostrarOpcoesDialogo = async () => "ok"; w.confirmarAcao = async () => true;
  w.eval("getHistorico()");
  let original; w.baixarTextoJSON = texto => { original = texto; };
  await w.importarBackup({ size: 30, text: async () => '[{"numero":"2026-0002"}]' });
  assert.equal(original, '{corrompido'); assert.equal(JSON.parse(w.localStorage.getItem(key))[0].numero, '2026-0002');
});

test('limpeza remove histórico, rascunho, formulário e salvamento pendente', async t => {
  const { dom, w, doc } = app(); t.after(() => dom.window.close());
  const cfg = w.F5TEC_CONFIG;
  w.localStorage.setItem(cfg.storageKey, '[{"numero":"2026-0001"}]');
  doc.getElementById('cliente').value = 'Dado pessoal'; w.salvarRascunho(); w.agendarSalvamentoRascunho();
  w.confirmarAcao = async () => true; w.mostrarOpcoesDialogo = async () => "ok";
  await w.limparHistorico();
  assert.equal(w.localStorage.getItem(cfg.storageKey), null);
  assert.equal(w.localStorage.getItem(cfg.rascunhoKey), null);
  assert.equal(doc.getElementById('cliente').value, '');
  await new Promise(resolve => setTimeout(resolve, 1600));
  assert.equal(w.localStorage.getItem(cfg.rascunhoKey), null);
});

for (const modo of ['tecnico', 'os', 'checkout', 'historico']) {
  test(`axe-core: painel ${modo} sem layout/contraste`, async t => {
    const { dom, w } = app(); t.after(() => dom.window.close());
    w.alternarModo(modo, true); w.eval(axe.source);
    const result = await w.axe.run(w.document, { rules: { 'color-contrast': { enabled: false } } });
    assert.equal(result.violations.length, 0, JSON.stringify(result.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }))));
  });
}

test('envio de fotos não pede confirmação extra nem exibe aviso adicional na interface', async t => {
  const { dom, w, doc } = app(); t.after(() => dom.window.close());
  w.mostrarOpcoesDialogo = () => { throw Error('Não deve abrir confirmação'); };
  w.obterLinkFotoPublica = async () => 'https://0x0.st/teste.jpg';
  let mensagem; w.abrirWhatsApp = url => { mensagem = decodeURIComponent(url); return true; };
  assert.equal(await w.enviarMensagemComFotos('5551999990000', 'Laudo', [{}]), true);
  assert.match(mensagem, /https:\/\/0x0.st\/teste.jpg/);
  assert.equal(doc.getElementById('avisoLinksFotos'), null);
  assert.equal(doc.getElementById('dialogoModal').open, false);
});
