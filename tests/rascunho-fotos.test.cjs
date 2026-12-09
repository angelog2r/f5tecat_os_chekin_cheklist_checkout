const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { IDBFactory } = require('fake-indexeddb');
function modulo(indexedDB = new IDBFactory()) {
  const contexto = { indexedDB, F5TEC_CONFIG: require('../config.js') }; vm.runInNewContext(fs.readFileSync('rascunho-fotos.js', 'utf8'), contexto); return contexto.F5TECFotosRascunho;
}
test('QC-05: rascunho guarda arquivo local, restaura por chave e não mistura atendimentos', async () => {
  const fotos = modulo(); const arquivo = new Blob(['imagem sintética'], { type: 'image/jpeg' });
  await fotos.salvar('atendimento-A', 'fotoEntrada1', arquivo); await fotos.salvar('atendimento-B', 'fotoEntrada1', new Blob(['B']));
  const salvas = await fotos.ler('atendimento-A'); assert.equal(salvas.length, 1); assert.equal(salvas[0].id, 'fotoEntrada1'); assert.equal(await salvas[0].arquivo.text(), 'imagem sintética');
  await fotos.excluir('atendimento-A'); assert.equal((await fotos.ler('atendimento-A')).length, 0); assert.equal((await fotos.ler('atendimento-B')).length, 1);
  await fotos.excluir(); assert.equal((await fotos.ler('atendimento-B')).length, 0);
});
test('QC-05: substituir ou remover foto atualiza somente a posição correspondente', async () => {
  const fotos = modulo(); await fotos.salvar('A', 'fotoEntrada1', new Blob(['1'])); await fotos.salvar('A', 'fotoEntrada2', new Blob(['2']));
  await fotos.salvar('A', 'fotoEntrada1', new Blob(['nova'])); let salvas = await fotos.ler('A'); assert.equal(salvas.length, 2); assert.equal(await salvas.find(f => f.id === 'fotoEntrada1').arquivo.text(), 'nova');
  await fotos.salvar('A', 'fotoEntrada1', null); salvas = await fotos.ler('A'); assert.equal(salvas.length, 1); assert.equal(salvas[0].id, 'fotoEntrada2');
});
test('QC-05: armazenamento indisponível falha explicitamente, sem prometer salvamento', async () => {
  const fotos = modulo(null); await assert.rejects(fotos.salvar('A', 'fotoEntrada1', new Blob(['f'])), /não permite salvar/); await assert.rejects(fotos.ler('A'), /não permite salvar/);
});
test('R03: geração invalidada enquanto o banco abria impede foto tardia após limpeza',async()=>{
 const fotos=modulo();let valido=true;const pendente=fotos.salvar('A','fotoEntrada1',new Blob(['sintética']),()=>valido);valido=false;
 await assert.rejects(pendente,/mudou durante/);assert.equal((await fotos.ler('A')).length,0);
});

test('configuração ausente não abre banco de fotos de nenhum ambiente',async()=>{
 let aberturas=0;const contexto={indexedDB:{open(){aberturas++;throw Error('Não deve abrir');}}};
 vm.runInNewContext(fs.readFileSync('rascunho-fotos.js','utf8'),contexto);
 await assert.rejects(contexto.F5TECFotosRascunho.ler('A'),/nenhum banco foi aberto/);
 assert.equal(aberturas,0);
});

test('módulo compartilhado mantém os dois bancos legados separados na mesma origem',async()=>{
 const indexedDB=new IDBFactory();
 const criar=cfg=>{const context={indexedDB,F5TEC_CONFIG:cfg};vm.runInNewContext(fs.readFileSync('rascunho-fotos.js','utf8'),context);return context.F5TECFotosRascunho;};
 const prod=criar(require('../config.js')),lab=criar(require('../scripts/project-config.cjs').readLabConfig());
 await prod.salvar('mesma-chave','fotoEntrada1',new Blob(['produção']));
 await lab.salvar('mesma-chave','fotoEntrada1',new Blob(['laboratório']));
 assert.equal(await (await prod.ler('mesma-chave'))[0].arquivo.text(),'produção');
 assert.equal(await (await lab.ler('mesma-chave'))[0].arquivo.text(),'laboratório');
 await lab.excluir();assert.equal((await prod.ler('mesma-chave')).length,1);
});
