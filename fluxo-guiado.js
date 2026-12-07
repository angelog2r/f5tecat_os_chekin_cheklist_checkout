/* Dark Tech: apresentação progressiva. Nunca altera respostas, permissões ou status. */
(function (root) {
  'use strict';
  const form = document.getElementById('formOS');
  if (!form) return;
  const panelIds = { cliente: 'painelCliente', tecnico: 'blocoTecnico', os: 'blocoOS', checkout: 'blocoCheckout' };
  const names = { cliente: 'Triagem e check-in', tecnico: 'Vistoria e diagnóstico', os: 'Orçamento e aprovação', checkout: 'Execução e check-out' };
  const states = new Map();
  let scheduled = false, lastMode = null;
  const $ = id => document.getElementById(id);
  const mode = () => typeof modoAtual === 'string' ? modoAtual : 'cliente';
  const isBusy = () => typeof enviando !== 'undefined' && enviando;

  // Ocultar uma pergunta pela apresentação NÃO a torna opcional no domínio.
  function visivelNoNegocio(el) {
    for (let p = el; p && p !== document; p = p.parentElement) {
      if (p.hidden || p.classList.contains('hidden') || p.inert || p.style.display === 'none') return false;
    }
    return true;
  }
  // Campos condicionais com mais de uma pergunta ganham wrappers, sem mover
  // controles para fora dos seus containers de negócio ou modificar IDs/names.
  function separarCampos() {
    for (const container of form.querySelectorAll('.field')) {
      if (container.closest('dialog') || container.matches('fieldset') || container.querySelector('input[type="radio"]')) continue;
      const labels = [...container.children].filter(el => el.matches('label[for]'));
      const nested = [...container.children].some(el => el.classList.contains('field'));
      if (labels.length < 2 && !nested) continue;
      for (const label of labels) {
        if (label.parentElement !== container) continue;
        const wrapper = document.createElement('div'); wrapper.className = 'field flow-question';
        container.insertBefore(wrapper, label);
        let node = label;
        while (node && !(node !== label && node.nodeType === 1 && (node.matches('label[for]') || node.classList.contains('field')))) {
          const next = node.nextSibling; wrapper.appendChild(node); node = next;
        }
      }
    }
  }
  separarCampos();

  const header = document.createElement('section');
  header.id = 'flowHeader'; header.className = 'flow-header'; header.setAttribute('aria-label', 'Progresso do atendimento'); header.dataset.flowUi = '';
  header.innerHTML = '<div class="flow-meta"><span id="flowStage"></span><span id="flowCount"></span></div><progress id="flowProgress" max="1" value="0" aria-label="Posição nesta etapa"></progress><div class="flow-heading"><div><p class="flow-kicker">UMA COISA DE CADA VEZ</p><h2 id="flowTitle" tabindex="-1"></h2></div><span class="flow-orbit" aria-hidden="true">✧</span></div>';
  form.before(header);
  const nav = document.createElement('nav');
  nav.id = 'flowNavigation'; nav.className = 'flow-navigation'; nav.setAttribute('aria-label', 'Navegação entre perguntas'); nav.dataset.flowUi = '';
  nav.innerHTML = '<p id="flowFeedback" role="status" aria-live="polite"></p><div class="flow-controls"><button type="button" id="flowBack">← Voltar</button><span id="flowHint">Suas respostas são mantidas ao voltar.</span><button type="button" id="flowNext">Continuar <span aria-hidden="true">→</span></button></div>';
  form.after(nav);
  const help = document.createElement('p'); help.id = 'flowHelp'; help.className = 'field-note'; help.dataset.flowUi = '';
  header.appendChild(help);
  const guidance = {
    cliente: 'Vamos começar com calma. Conte um pouco sobre você e o aparelho. Use Continuar para avançar e Voltar para corrigir; nada é enviado sem tocar no botão de envio.',
    tecnico: 'Vamos registrar a chegada do aparelho e conferir seu estado. Depois do recebimento, adicione as fotos e os testes. Você pode voltar para corrigir suas respostas.',
    checkout: 'Estamos na reta final. Confira os testes, a devolução e os dados da entrega. As mensagens só são preparadas quando você escolhe enviar.'
  };

  const atomic = '#blocoTermos, #areaDiagnostico, #areaPreOrcamento, #escolhasCliente, #listaPecas, #listaServicos, .resumo-registros, #areaReenviarPreOrcamento, #avisoEnviarLaudoSaida, #areaComprovanteReprovado';
  function questions(panel) {
    const items = new Set();
    for (const el of panel.querySelectorAll(atomic)) if (!el.parentElement.closest(atomic)) items.add(el);
    for (const control of panel.querySelectorAll('input, select, textarea, button')) {
      if (control.closest('[data-flow-ui], [hidden], dialog') || control.matches('input[type="hidden"], input[aria-hidden="true"]')) continue;
      if (control.closest(atomic)) continue;
      let unit;
      if (control.type === 'radio') unit = control.closest('fieldset');
      else if (control.closest('fieldset')?.querySelector('input[type="radio"]')) unit = control.closest('fieldset');
      else if (control.type === 'file') unit = control.parentElement;
      else if (control.type === 'checkbox') unit = control.closest('.checkbox-row') || control.closest('.field');
      else if (control.tagName === 'BUTTON') {
        // Ferramentas auxiliares (padrão, sugestão de serviços, calendário) ficam
        // junto à sua pergunta, não viram uma sequência de confirmações extras.
        if (control.closest('.pattern-helper')) unit = control.closest('.field');
        else if (control.classList.contains('date-picker-trigger') || control.id === 'btnUsarServicosAutorizados') unit = control.closest('.field');
        else if (control.id === 'btnNovoAtendimento') continue;
        else unit = control;
      } else unit = control.closest('.field') || control.parentElement;
      if (unit && panel.contains(unit)) items.add(unit);
    }
    const all = [...items].filter(el => ![...items].some(other => other !== el && other.contains(el)));
    return all.filter(el => visivelNoNegocio(el)).sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
  }
  function title(el) {
    if (el.id === 'blocoTermos') return 'Leia e aceite os termos';
    const photo = el.querySelector('input[type="file"]');
    if (photo) {
      const phase = photo.id.startsWith('comodato') ? 'Comodato' : photo.id.startsWith('fotoSaida') ? 'Foto de saída' : 'Foto de entrada';
      return `${phase} · ${photo.labels?.[0]?.textContent.trim() || 'Selecione uma foto'}`;
    }
    if (el.id === 'listaPecas') return 'Confira as peças escolhidas';
    if (el.id === 'listaServicos') return 'Confira os serviços escolhidos';
    if (el.classList.contains('resumo-registros')) return el.querySelector('#totalComPagamento') ? 'Confira os valores finais' : 'Confira o total dos itens';
    return (el.querySelector('legend, label, h2, h3')?.textContent || el.getAttribute('aria-label') || el.textContent || 'Confira esta etapa').trim().replace(/\s+/g, ' ').replace(/\s*\*\s*$/, '').slice(0, 140);
  }
  function clearProjection() {
    form.querySelectorAll('[data-flow-off], [data-flow-current]').forEach(el => { el.removeAttribute('data-flow-off'); el.removeAttribute('data-flow-current'); });
  }
  const context = '#avisoAgendamentoPendente, #avisoDefeitosPorEscolha, #avisoCheckoutReprovado, #avisoComodatoIndisponivel, #avisoReprovado, #avisoReprovadoModo';
  function project(parent, unit) {
    for (const child of parent.children) {
      // Avisos críticos e o reinício confirmado nunca desaparecem no recorte.
      if (child.id === 'btnNovoAtendimento' || child.matches(context)) continue;
      if (child === unit) { child.dataset.flowCurrent = ''; continue; }
      if (child.contains(unit) || [...child.querySelectorAll(context)].some(visivelNoNegocio)) project(child, unit);
      else child.dataset.flowOff = '';
    }
  }
  function stateFor(key) {
    if (!states.has(key)) states.set(key, { current: null, index: 0, review: false, previous: null, pending: new Set(), detour: null });
    return states.get(key);
  }
  function reviewFor(panel, list) {
    let review = panel.querySelector(':scope > .flow-review');
    if (!review) {
      review = document.createElement('section'); review.className = 'flow-review'; review.dataset.flowUi = ''; panel.appendChild(review);
    }
    review.replaceChildren();
    const heading = document.createElement('h3'); heading.textContent = 'Revise antes de continuar';
    const intro = document.createElement('p'); intro.textContent = 'Toque em uma pergunta para corrigir. Avançar pelas perguntas não envia mensagens nem aprova valores.';
    review.append(heading, intro);
    const ul = document.createElement('ul');
    list.forEach((unit, index) => {
      const li = document.createElement('li'), button = document.createElement('button'); button.type = 'button';
      // Só rótulos — nunca copia senha, dados pessoais ou conteúdo de fotos.
      button.textContent = `${String(index + 1).padStart(2, '0')}  ${title(unit)}`;
      button.addEventListener('click', () => { const state = stateFor(mode()); state.review = false; state.current = unit; state.detour = null; render(true); });
      li.appendChild(button); ul.appendChild(li);
    });
    review.appendChild(ul); return review;
  }
  function render(focus = false) {
    scheduled = false;
    const key = mode(), panel = $(panelIds[key]);
    if (isBusy()) { $('flowBack').disabled = true; $('flowNext').disabled = true; return; }
    clearProjection();
    if (!panel || key === 'os') {
      header.hidden = true; nav.hidden = true; document.body.removeAttribute('data-guided');
      form.querySelectorAll('[data-flow-action-off]').forEach(el => el.removeAttribute('data-flow-action-off'));
      lastMode = key; return;
    }
    header.hidden = false; nav.hidden = false; document.body.dataset.guided = '';
    const state = stateFor(key), list = questions(panel);
    // Algumas dependências aparecem ANTES da escolha no DOM (ex.: taxas de
    // cancelamento). Enfileira-as em vez de ir direto à revisão e omiti-las.
    const boundary = list.indexOf(state.detour || state.current);
    if (state.previous && boundary >= 0) {
      for (const unit of list.slice(0, boundary)) if (!state.previous.includes(unit)) state.pending.add(unit);
    }
    state.previous = list;
    for (const unit of state.pending) if (!list.includes(unit)) state.pending.delete(unit);
    if (!list.length) state.review = true;
    if (state.current && !list.includes(state.current)) state.current = list[Math.min(state.index, Math.max(0, list.length - 1))] || null;
    if (!state.current) state.current = list[0] || null;
    state.index = Math.max(0, list.indexOf(state.current));
    const review = key === 'cliente' ? null : reviewFor(panel, list), active = state.review && review || state.current;
    if (!active) return;
    project(panel, active);
    // Cliente é um painel composto de cards; os outros já são um único card.
    for (const id of ['blocoDadosOS', 'blocoTriagem', 'blocoTermos']) {
      if (key === 'cliente' && $(id).contains(active)) $(id).dataset.flowCard = '';
      else $(id).removeAttribute('data-flow-card');
    }
    $('flowHelp').textContent = guidance[key];
    $('flowStage').textContent = names[key];
    $('flowCount').textContent = state.review ? (key === 'cliente' ? 'Pronto para enviar' : 'Revisão da etapa') : `Pergunta ${state.index + 1} de ${list.length}`;
    $('flowTitle').textContent = state.review ? (key === 'cliente' ? 'Quando quiser, envie seu check-in.' : 'Tudo no seu ritmo.') : title(active);
    $('flowProgress').max = list.length + 1; $('flowProgress').value = state.review ? list.length + 1 : state.index + 1;
    $('flowBack').disabled = isBusy() || (!state.review && state.index === 0);
    $('flowNext').hidden = state.review; $('flowNext').disabled = isBusy();
    $('flowNext').firstChild.textContent = state.index === list.length - 1 ? (key === 'cliente' ? 'Concluir preenchimento ' : 'Revisar etapa ') : 'Continuar ';
    const controls = [...active.querySelectorAll('input,select,textarea')];
    const optional = controls.length && !controls.some(el => el.required || el.type === 'radio') && !active.querySelector('.date-picker-trigger');
    $('flowHint').textContent = state.review ? 'O envio continua no botão do atendimento.' : optional ? 'Opcional · você pode continuar sem preencher.' : 'Volte quando quiser, sem perder suas respostas.';
    for (const el of form.querySelectorAll('.btn-submit, #areaEnviarTermosCompletos')) el.toggleAttribute('data-flow-action-off', !state.review);
    $('flowFeedback').textContent = '';
    if (focus || lastMode !== key) {
      // Foco no título não abre teclado virtual sem intenção do operador.
      if (!document.querySelector('dialog[open]')) $('flowTitle').focus({ preventScroll: true });
    }
    lastMode = key;
  }
  function schedule() {
    if (!scheduled) { scheduled = true; queueMicrotask(() => render()); }
  }
  function validQuestion(unit) {
    const radios = [...unit.querySelectorAll('input[type="radio"]')].filter(visivelNoNegocio);
    if (radios.length && !radios.some(r => r.checked)) return { el: radios[0], message: 'Selecione uma opção para continuar.' };
    for (const el of unit.querySelectorAll('input,select,textarea')) {
      if (el.disabled || !visivelNoNegocio(el)) continue;
      if (el.type === 'file' && typeof obterFotoSalva === 'function' && obterFotoSalva(mode() === 'checkout' ? 'checkout' : 'checkin', el.id)) continue;
      if (el.willValidate && !el.checkValidity()) return { el, message: el.validationMessage || 'Confira este campo antes de continuar.' };
      if (el.id === 'cpf' && el.value && typeof validarCPF === 'function' && !validarCPF(el.value)) return { el, message: 'CPF inválido. Confira os dígitos informados.' };
    }
    const calendar = unit.querySelector('.date-picker-trigger');
    const date = unit.querySelector('input[type="datetime-local"]');
    if (calendar && date && (!date.value || !date.checkValidity())) return { el: calendar, message: 'Selecione uma data e um horário válidos no calendário.' };
    return null;
  }
  function move(direction) {
    if (isBusy()) return;
    const panel = $(panelIds[mode()]); if (!panel) return;
    const state = stateFor(mode()), list = questions(panel);
    if (direction > 0) {
      const error = validQuestion(state.current);
      if (error) { $('flowFeedback').textContent = error.message; error.el.focus(); return; }
      state.pending.delete(state.current);
      const pending = list.find(unit => state.pending.has(unit));
      if (pending) {
        state.detour ||= state.current; state.current = pending;
      } else if (state.detour) {
        state.current = list.includes(state.detour) ? state.detour : list[Math.min(state.index + 1, list.length - 1)]; state.detour = null;
      } else if (state.index >= list.length - 1) state.review = true;
      else { state.current = list[state.index + 1]; state.index++; }
    } else if (state.review) { state.review = false; state.current = list.at(-1); }
    else { state.current = list[Math.max(0, state.index - 1)]; state.detour = null; }
    render(true);
    header.scrollIntoView({ block: 'start', behavior: 'auto' });
  }
  function revelar(el) {
    const panel = $(panelIds[mode()]); if (!panel || !el || !panel.contains(el)) return false;
    const unit = questions(panel).find(item => item === el || item.contains(el));
    if (!unit) return false;
    const state = stateFor(mode()); state.current = unit; state.review = false; state.detour = null; render(); return true;
  }
  $('flowBack').addEventListener('click', () => move(-1));
  $('flowNext').addEventListener('click', () => move(1));
  form.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (!event.target.matches('input:not([type="file"]):not([type="checkbox"]):not([type="radio"])')) return;
    if (!header.hidden && !stateFor(mode()).review) { event.preventDefault(); move(1); }
  });
  form.addEventListener('submit', event => {
    if (!header.hidden && !stateFor(mode()).review) { event.preventDefault(); event.stopImmediatePropagation(); move(1); }
  }, true);
  form.addEventListener('input', schedule); form.addEventListener('change', schedule);
  document.addEventListener('darktech:modo', () => render());
  document.addEventListener('darktech:reiniciar', () => { states.clear(); render(); });
  const observer = new MutationObserver(records => {
    if (records.some(record => !record.target.closest?.('[data-flow-ui]'))) schedule();
  });
  observer.observe(form, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'disabled', 'inert', 'style', 'required'] });
  root.F5TECFluxo = Object.freeze({ atualizar: render, revelar, visivelNoNegocio });
  render();
})(window);
