const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {app}=require('./helpers/app.cjs');

test('grafia F5Tec nos textos publicados e PDFs, preservando APIs, links e namespaces',()=>{
 for(const prefix of ['', 'dark-tech/']){
  for(const file of ['index.html','politica-privacidade.html','script.js']){
   const source=fs.readFileSync(prefix+file,'utf8');
   assert.doesNotMatch(source,/\bF5TEC\b/);
   assert.match(source,/F5Tec Assistência Técnica/);
  }
  const html=fs.readFileSync(prefix+'index.html','utf8');
  assert.match(html,/Sobre a F5Tec/);
  assert.match(html,/https:\/\/www\.youtube\.com\/@F5Tecat/);
  assert.match(html,/mailto:f5tecat@gmail\.com/);
  const script=fs.readFileSync(prefix+'script.js','utf8');
  assert.match(script,/window\.F5TEC_CONFIG/);assert.match(script,/window\.F5TECFluxo/);
  assert.match(script,/F5Tec_OS_\$\{os.numero\}/);
 }
 assert.equal(require('../config.js').storageKey,'f5tec_os_history_v1');
 assert.equal(require('../config.js').rascunhoKey,'f5tec_os_rascunho_v1');
});

test('mensagens novas usam F5Tec sem alterar os dados do histórico',t=>{
 const {dom,w}=app();t.after(()=>dom.window.close());
 const legado={numero:'2026-0001',observacao:'Mensagem antiga F5TEC'};
 w.eval('setHistorico')( [legado] );
 for(const mensagem of [w.gerarMensagemCheckin('https://example.invalid/'),w.saudacaoTecnico(),w.saudacaoCheckoutFinal(),w.secaoAvaliacaoAtendimento()]){
  assert.match(mensagem,/F5Tec/);assert.doesNotMatch(mensagem,/\bF5TEC\b/);
 }
 assert.equal(w.eval('getHistorico()')[0].observacao,legado.observacao);
});
