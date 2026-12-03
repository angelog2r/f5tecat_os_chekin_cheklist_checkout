const test = require('node:test');
const assert = require('node:assert/strict');
const { app } = require('./helpers/app.cjs');
const foto = n => `data:image/jpeg;base64,${Buffer.from(`foto-${n}`).toString('base64')}`;
function abrir(t) {
  const a = app(); t.after(() => a.dom.window.close());
  a.w.setHistorico = a.w.eval('setHistorico'); a.w.getHistorico = a.w.eval('getHistorico');
  return a;
}
function anexar(w, id, file = new w.File(['nova'], `${id}.jpg`, { type: 'image/jpeg' })) {
  Object.defineProperty(w.document.getElementById(id), 'files', { configurable: true, value: [file] });
  return file;
}
function historico(w) {
  w.setHistorico([{ numero: '2026-0001', criadoEm: '2026-12-03T12:00:00Z', status: 'Agendamento de Entrega', fotos: {
    checkin: [foto('entrada')], checkout: [foto(1), foto(2), foto(7)],
    indices: { checkin: { fotoEntrada1: 0 }, checkout: { fotoSaida1: 0, fotoSaida2: 1, fotoSaida7: 2 } }
  } }]);
  w.eval("osSessaoNumero = '2026-0001'; statusOSAtual = 'Agendamento de Entrega'");
}

test('confirmação da pré-OS fica somente na aba 3 entre os dois envios', t => {
  const { doc, w } = abrir(t);
  const field = doc.getElementById('statusReparoField');
  assert.equal(field.closest('section').id, 'blocoOS');
  assert.equal(doc.querySelectorAll('#blocoTecnico [name=statusReparo]').length, 0);
  assert.ok(doc.getElementById('btnReenviarPreOrcamento').compareDocumentPosition(field) & 4);
  assert.ok(field.compareDocumentPosition(doc.getElementById('btnEnviarOrcamentoFinal')) & 4);
  assert.deepEqual([...field.querySelectorAll('input')].map(el => el.value), ['Aprovado', 'Reprovado', 'Cancelamento', 'Pendente']);
  let chamadas = 0; w.enviarWhatsApp = async () => { chamadas++; };
  doc.getElementById('btnEnviarOrcamentoFinal').click();
  assert.equal(chamadas, 1);
});

test('combina fotos salvas e anexos novos por campo sem ignorar substituições', t => {
  const { w } = abrir(t); historico(w);
  const nova = anexar(w, 'fotoSaida2');
  const extra = anexar(w, 'fotoSaida3');
  const fotos = w.obterFotosEtapaAtual('checkout');
  assert.equal(fotos.length, 4);
  assert.equal(fotos[1], nova);
  assert.ok(fotos.includes(extra));
  assert.equal(fotos[0].name, 'fotoSaida1.jpg');
  assert.equal(fotos[2].name, 'fotoSaida7.jpg');
  // Um campo opcional sem índice não deve herdar a imagem de outra posição.
  assert.equal(w.obterFotoSalva('checkout', 'fotoSaida4'), null);
});

test('fotos legadas sem mapa continuam recuperáveis', t => {
  const { w } = abrir(t);
  w.setHistorico([{ numero: '2026-0001', fotos: { checkout: [foto(1), foto(2), foto(7)] } }]);
  w.eval("osSessaoNumero = '2026-0001'; statusOSAtual = 'Agendamento de Entrega'");
  assert.equal(w.obterFotoSalva('checkout', 'fotoSaida7'), foto(7));
  assert.equal(w.obterFotosEtapaAtual('checkout').length, 3);
});

test('salvar checkout não relê fotos temporárias da entrada já persistida', async t => {
  const { w } = abrir(t); historico(w); w.eval("modoAtual = 'checkout'");
  const lidos = [];
  w.converterFotoBase64 = async id => { lidos.push(id); if (id.startsWith('fotoEntrada')) throw Error('arquivo de câmera expirado'); return null; };
  const numero = await w.salvarOS('Agendamento de Entrega');
  assert.equal(numero, '2026-0001');
  assert.equal(lidos.some(id => id.startsWith('fotoEntrada')), false);
  assert.equal(w.getHistorico()[0].fotos.checkin[0], foto('entrada'));
});

test('processamento de imagem é reutilizado por File e falha permite tentar novamente', async t => {
  const { w } = abrir(t); let leituras = 0, falhar = false;
  w.FileReader = class {
    readAsDataURL() { leituras++; queueMicrotask(() => falhar ? this.onerror() : this.onload({ target: { result: foto(1) } })); }
  };
  w.Image = class { constructor() { this.width = 1600; this.height = 1200; } set src(v) { queueMicrotask(() => this.onload()); } };
  w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} });
  w.HTMLCanvasElement.prototype.toDataURL = () => foto('comprimida');
  anexar(w, 'fotoSaida1');
  const valores = await Promise.all([w.converterFotoBase64('fotoSaida1'), w.converterFotoBase64('fotoSaida1')]);
  assert.equal(valores[0], foto('comprimida')); assert.equal(leituras, 1);
  await w.converterFotoBase64('fotoSaida1'); assert.equal(leituras, 1);
  anexar(w, 'fotoSaida1'); falhar = true;
  await assert.rejects(w.converterFotoBase64('fotoSaida1'), /Selecione novamente.*JPEG/);
  falhar = false; await w.converterFotoBase64('fotoSaida1'); assert.equal(leituras, 3);
});

function prepararCheckout(t) {
  const a = abrir(t), { w, doc } = a; historico(w);
  w.alternarModo('checkout', true);
  w.eval('financeiroAprovado = true; laudoSaidaEnviado = false;');
  doc.getElementById('telefone').value = '(51) 99999-0000';
  doc.getElementById('servicosRealizados').value = 'Limpeza e troca de conector';
  doc.querySelectorAll('#blocoCheckout input[name^="out_"][value="OK"]').forEach(el => { el.checked = true; });
  doc.getElementById('tipoEntregaFinal').value = 'Retirada na loja';
  doc.getElementById('dataHoraAgendamento').value = '2026-12-05T14:30';
  doc.getElementById('chkAparelhoTestado').checked = true;
  doc.getElementById('chkPagamentoRecebido').checked = true;
  w.reservarJanelaWhatsApp = () => null;
  w.mostrarOpcoesDialogo = async () => "ok";
  return a;
}

test('última etapa gera laudo e fotos sem exigir envio antecipado e só então conclui', async t => {
  const { w, doc } = prepararCheckout(t);
  assert.equal(w.atualizarEstadoEnvio(), true);
  assert.match(doc.getElementById('textoBotaoEnvio').textContent, /Laudo de encerramento/);
  let compartilhado;
  w.enviarMensagemComFotos = async (numero, mensagem, arquivos) => { compartilhado = { numero, mensagem, arquivos }; return true; };
  await w.enviarWhatsApp();
  assert.equal(compartilhado.arquivos.length, 3);
  assert.match(compartilhado.mensagem, /LAUDO DE ENCERRAMENTO/);
  assert.match(compartilhado.mensagem, /Limpeza e troca de conector/);
  assert.match(compartilhado.mensagem, /TERMOS COMPLETOS/);
  assert.equal(w.getHistorico()[0].status, 'Concluído');
  assert.equal(w.getHistorico()[0].checkout.laudoSaidaEnviado, true);
});

test('cancelar compartilhamento final mantém status e encerramento pendente', async t => {
  const { w } = prepararCheckout(t);
  w.enviarMensagemComFotos = async () => false;
  await w.enviarWhatsApp();
  assert.equal(w.getHistorico()[0].status, 'Agendamento de Entrega');
  assert.equal(w.getHistorico()[0].checkout.laudoSaidaEnviado, false);
});

test('checklist, financeiro, serviços e fotos continuam obrigatórios no encerramento', t => {
  const { w, doc } = prepararCheckout(t);
  assert.equal(w.atualizarEstadoEnvio(), true);
  doc.getElementById('servicosRealizados').value = ''; assert.equal(w.atualizarEstadoEnvio(), false);
  doc.getElementById('servicosRealizados').value = 'Teste';
  doc.getElementById('chkPagamentoRecebido').checked = false; assert.equal(w.atualizarEstadoEnvio(), false);
  doc.getElementById('chkPagamentoRecebido').checked = true;
  w.eval('financeiroAprovado = false'); assert.equal(w.atualizarEstadoEnvio(), false);
  w.eval('financeiroAprovado = true');
  const h = w.getHistorico(); h[0].fotos.checkout = []; w.setHistorico(h);
  assert.equal(w.atualizarEstadoEnvio(), false);
});

test('agendamentos exibem entrada/coleta e saída/devolução sem migrar chaves históricas', async t => {
  const { w, doc } = abrir(t);
  assert.match(w.secaoStatusAtendimento('Agendamento'), /entrada — coleta\/busca/);
  assert.match(w.secaoStatusAtendimento('Agendamento de Entrega'), /saída — entrega\/devolução/);
  w.sincronizarStatusEtapas('Agendamento');
  assert.match(doc.getElementById('statusOSCheckout').textContent, /entrada/);
  w.renderizarFiltroStatus();
  assert.ok([...doc.querySelectorAll('#filtroStatus button')].some(b => /saída/.test(b.textContent)));
  doc.getElementById('telefone').value = '(51) 99999-0000';
  doc.getElementById('servicoEntrega').value = 'Sim';
  const urls = []; w.abrirWhatsApp = url => urls.push(decodeURIComponent(url));
  await w.enviarConfirmacaoColeta();
  doc.getElementById('tipoEntregaFinal').value = 'Retirada na loja';
  doc.getElementById('dataHoraAgendamento').value = '2026-12-05T14:30';
  await w.enviarConfirmacaoAgendamento();
  assert.match(urls[0], /entrada — coleta\/busca/);
  assert.match(urls[1], /saída — entrega\/devolução/);
});

test('fallback oferece laudo completo e fotos locais sem publicar anexos', async t => {
  const { w, doc } = abrir(t); const revogadas = [];
  w.URL.createObjectURL = () => `blob:local-${Math.random()}`;
  w.URL.revokeObjectURL = url => revogadas.push(url);
  const resultado = w.mostrarFotosParaDownload([new w.File(['foto'], 'foto.jpg')], 'https://wa.me/5551999990000', 'LAUDO DE ENCERRAMENTO completo');
  assert.ok(doc.querySelector('a[download="f5tec-laudo.txt"]'));
  assert.equal(doc.querySelectorAll('dialog[open] a[download]').length, 2);
  doc.querySelector('dialog[open]').close();
  assert.equal(await resultado, false); assert.equal(revogadas.length, 2);
});

test('substituir foto em histórico legado preserva o mapa das demais fotos', async t => {
  const { w } = abrir(t);
  w.converterFotoBase64 = async id => id === 'fotoSaida2' ? foto('nova') : null;
  const resultado = await w.capturarFotosEtapa(['fotoSaida1', 'fotoSaida2', 'fotoSaida7'], [foto(1), foto(2), foto(7)]);
  assert.equal(resultado.fotos.length, 3);
  assert.equal(resultado.fotos[resultado.indices.fotoSaida1], foto(1));
  assert.equal(resultado.fotos[resultado.indices.fotoSaida2], foto('nova'));
  assert.equal(resultado.fotos[resultado.indices.fotoSaida7], foto(7));
});

test('compartilhamento nativo cancelado não é declarado como envio', async t => {
  const { w } = abrir(t);
  w.navigator.canShare = () => true;
  w.navigator.share = async () => { throw new w.DOMException('Cancelado', 'AbortError'); };
  assert.equal(await w.enviarMensagemComFotos('5551999990000', 'Laudo', [new w.File(['foto'], 'foto.jpg', { type: 'image/jpeg' })]), false);
});
