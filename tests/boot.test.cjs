const test = require('node:test');
const assert = require('node:assert/strict');
const axe = require('axe-core');
const { app } = require('./helpers/app.cjs');

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
function boot(t, options = {}) {
  const result = app({ boot: true, ...options });
  t.after(() => result.dom.window.close());
  return result;
}

test('boot inicia aberto, acompanha checkpoints reais e sai automaticamente', async t => {
  const { w, doc, errors } = boot(t);
  assert.equal(doc.getElementById('bootScreen').open, true);
  assert.equal(doc.getElementById('bootProgress').value, 0);
  const deadline = Date.now() + 15000;
  while (doc.getElementById("bootScreen").open && Date.now() < deadline) await pause(50);
  assert.equal(doc.getElementById('bootProgress').value, 4);
  assert.equal(doc.getElementById('bootScreen').open, false);
  assert.equal(doc.body.classList.contains('boot-active'), false);
  assert.deepEqual(errors, []);
});

test('sem confirmação de conclusão o boot não inventa progresso', async t => {
  const { w, doc, advance } = timedBoot(t, { reducedMotion: true });
  w.F5TECBoot.checkpoint(1);
  advance(2375);
  w.F5TECBoot.checkpoint(0); w.F5TECBoot.checkpoint(99); w.F5TECBoot.checkpoint(1.5);
  assert.equal(doc.getElementById('bootProgress').value, 1);
  assert.equal(doc.getElementById('bootScreen').open, true);
  assert.match(doc.getElementById('bootStatus').textContent, /Interface/);
});

test('abertura tem loading, boas-vindas simples e nenhum botão de pular', t => {
  const { doc } = boot(t);
  assert.equal(doc.getElementById('bootTitle').textContent, 'Bem-vindo');
  assert.ok(doc.querySelector('.boot-spinner[aria-hidden="true"]'));
  assert.equal(doc.getElementById('bootSkip'), null);
  assert.equal(doc.getElementById('bootDismiss').hidden, true);
});

test('boot adapta a marca à altura disponível e não exibe rolagem', t => {
  const { w, doc } = boot(t, { initialize: false });
  const screen = doc.getElementById('bootScreen');
  assert.equal(w.getComputedStyle(screen).overflowY, 'hidden');
  const maxBrandHeight = parseFloat(w.getComputedStyle(screen.querySelector('.boot-brand')).maxHeight);
  assert.ok(Math.abs(maxBrandHeight - w.innerHeight * 0.35) < 1);
});

test('Escape fecha boot e não cancela a inicialização da aplicação', t => {
  const { w, doc } = boot(t);
  doc.getElementById('bootScreen').dispatchEvent(new w.Event('cancel', { cancelable: true }));
  assert.equal(doc.getElementById('bootScreen').open, false);
  assert.equal(doc.body.classList.contains('boot-active'), false);
  assert.ok(doc.querySelector('#perguntasTriagem input'));
});

test('boot anima a progressão e fica aberto por dez segundos mesmo com movimento reduzido', t => {
  const { w, doc, advance } = timedBoot(t, { reducedMotion: true });
  w.F5TECBoot.ready();
  advance(2375);
  assert.equal(doc.getElementById('bootProgress').value, 1);
  advance(2375);
  assert.equal(doc.getElementById('bootProgress').value, 2);
  advance(2375);
  assert.equal(doc.getElementById('bootProgress').value, 3);
  advance(2375);
  assert.equal(doc.getElementById('bootProgress').value, 4);
  assert.equal(doc.getElementById('bootScreen').open, true);
  advance(499);
  assert.equal(doc.getElementById('bootScreen').open, true);
  advance(1);
  assert.equal(doc.getElementById('bootScreen').open, false);
});

test('falha mostra recuperação, não marca pronto e permite sair', t => {
  const { w, doc, advance } = timedBoot(t, { reducedMotion: true });
  w.F5TECBoot.checkpoint(1);
  advance(2375);
  w.F5TECBoot.fail('Falha de teste');
  w.F5TECBoot.ready();
  assert.equal(doc.getElementById('bootProgress').value, 1);
  assert.equal(doc.getElementById('bootError').hidden, false);
  assert.equal(doc.getElementById('bootError').textContent, 'Falha de teste');
  assert.equal(doc.getElementById('bootRetry').hidden, false);
  doc.getElementById('bootDismiss').click();
  assert.equal(doc.getElementById('bootScreen').open, false);
});

test('watchdog interrompe espera sem fim quando script não sinaliza conclusão', async t => {
  const { doc } = boot(t, { initialize: false, configure(w) {
    const timeout = w.setTimeout.bind(w);
    w.setTimeout = (fn, ms) => timeout(fn, ms === 12000 ? 0 : ms);
  } });
  await pause(10);
  assert.equal(doc.getElementById('bootScreen').dataset.state, 'error');
  assert.equal(doc.getElementById('bootProgress').value, 0);
  assert.equal(doc.getElementById('bootRetry').hidden, false);
});

test('outro diálogo tem prioridade sobre o boot sem roubo de foco', async t => {
  const { doc } = boot(t);
  const access = doc.getElementById('dialogAcessoProtegido'); access.showModal();
  doc.getElementById('senhaAbas').focus();
  await pause(0);
  assert.equal(doc.getElementById('bootScreen').open, false);
  assert.equal(access.open, true);
  assert.equal(doc.activeElement.id, 'senhaAbas');
});

test('sem bootstrap JS o diálogo não oculta o sistema', t => {
  const { dom, doc } = app({ initialize: false }); t.after(() => dom.window.close());
  assert.equal(doc.getElementById('bootScreen').open, false);
  assert.equal(doc.body.classList.contains('boot-active'), false);
});

test('axe-core: abertura e falha do boot (sem layout/contraste no jsdom)', async t => {
  const { w, doc } = boot(t, { initialize: false });
  w.eval(axe.source);
  for (const state of ['loading', 'error']) {
    if (state === 'error') w.F5TECBoot.fail();
    const results = await w.axe.run(doc.getElementById('bootScreen'), { rules: { 'color-contrast': { enabled: false } } });
    assert.equal(results.violations.length, 0, JSON.stringify(results.violations.map(v => ({ id: v.id, nodes: v.nodes.map(n => n.target) }))));
  }
});

function timedBoot(t, { reducedMotion = false } = {}) {
  let now = 0, nextId = 0;
  const tasks = new Map();
  const result = boot(t, { initialize: false, reducedMotion, configure(w) {
    Object.defineProperty(w.performance, 'now', { value: () => now });
    w.setTimeout = (fn, delay) => {
      const id = ++nextId;
      tasks.set(id, { fn, at: now + delay });
      return id;
    };
    w.clearTimeout = id => tasks.delete(id);
  } });
  return { ...result, advance(ms) {
    const target = now + ms;
    for (;;) {
      const next = [...tasks.entries()].filter(([, task]) => task.at <= target).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      const [id, task] = next; tasks.delete(id); now = task.at; task.fn();
    }
    now = target;
  } };
}

test('animação normal fica aberta até completar dez segundos no total', t => {
  const { w, doc, advance } = timedBoot(t);
  w.F5TECBoot.ready();
  advance(9500);
  assert.equal(doc.getElementById('bootProgress').value, 4);
  assert.equal(doc.getElementById('bootScreen').open, true);
  advance(499);
  assert.equal(doc.getElementById('bootScreen').open, true);
  advance(1);
  assert.equal(doc.getElementById('bootScreen').open, false);
});

test('passar de dez segundos não dispensa a confirmação real do sistema', t => {
  const { w, doc, advance } = timedBoot(t);
  advance(10100);
  assert.equal(doc.getElementById('bootScreen').open, true);
  assert.equal(doc.getElementById('bootProgress').value, 0);
  w.F5TECBoot.ready();
  advance(10000);
  assert.equal(doc.getElementById('bootScreen').open, false);
});


test('abertura clean destaca a marca em texto sem painel de terminal', t => {
  const { doc } = boot(t, { initialize: false });
  const screen = doc.getElementById('bootScreen');
  assert.equal(screen.querySelectorAll('img').length, 0);
  const brand = screen.querySelector('.boot-brand');
  assert.ok(brand);
  assert.equal(brand.getAttribute('aria-label'), 'F5TEC Assistência Técnica');
  assert.equal(brand.querySelector('.boot-brand-name').textContent, 'F5 Tec');
  assert.equal(brand.querySelector('.boot-brand-sub').textContent, 'Assistência Técnica');
  assert.equal(brand.querySelector('.boot-brand-tag'), null);
  assert.doesNotMatch(screen.textContent, /Atualização Tecnológica/);
  assert.equal(screen.querySelectorAll('.boot-terminal, .boot-step, .boot-services').length, 0);
  assert.equal(doc.getElementById('bootProgress').max, 4);
});
