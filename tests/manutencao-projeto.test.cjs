const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {validateProject}=require('../scripts/check-project.cjs');
const {app}=require('./helpers/app.cjs');

test('versões SemVer, changelog, laboratório e Node do CI são consistentes',()=>{
 assert.deepEqual(validateProject(),{version:require('../package.json').version,node:fs.readFileSync('.nvmrc','utf8').trim()});
});

test('guard rejeita divergências de lockfile, changelog e Node dos workflows',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'f5tec-config-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const files=['package.json','package-lock.json','config.js','dark-tech/config.js','.nvmrc','CHANGELOG.md','.github/workflows/test.yml','.github/workflows/deploy.yml'];
 for(const file of files){fs.mkdirSync(path.dirname(path.join(dir,file)),{recursive:true});fs.copyFileSync(file,path.join(dir,file));}
 assert.doesNotThrow(()=>validateProject(dir));
 for(const [file,replacement,error] of [
  ['package-lock.json',JSON.stringify({...JSON.parse(fs.readFileSync('package-lock.json')),version:'0.0.0'}),/lockfile/],
  ['CHANGELOG.md','# Sem release',/Changelog/],
  ['.nvmrc','24.0.0\n',/engines/],
  ['.github/workflows/test.yml',"node-version: '22'\n",/deve ler Node/]
 ]){
  fs.writeFileSync(path.join(dir,file),replacement);assert.throws(()=>validateProject(dir),error);
  fs.copyFileSync(file,path.join(dir,file));
 }
});

test('CSP e política de produção/laboratório permitem novos uploads somente temporários',()=>{
 for(const prefix of ['', 'dark-tech/']){
  const html=fs.readFileSync(prefix+'index.html','utf8');
  const csp=html.match(/connect-src ([^;]+);/)[1];
  assert.equal(csp,"'self' https://litterbox.catbox.moe https://tmpfiles.org");
  const policy=fs.readFileSync(prefix+'politica-privacidade.html','utf8');
  assert.match(policy,/72 horas/);assert.match(policy,/uma hora/);
  assert.match(policy,/Não fazemos novos uploads para OnlyFiles, Catbox/);
  assert.match(policy,/não garantimos exclusão automática/);
  assert.match(policy,/Links gerados anteriormente não são revogados/);
 }
});

test('indisponibilidade temporária nunca dispara upload permanente nem perde anexos ou marca laudo',async t=>{
 const {dom,w,doc}=app();t.after(()=>dom.window.close());const urls=[];
 w.processarFotoArquivo=async()=> 'data:image/jpeg;base64,Zm90bw==';
 w.fetch=async(url,options)=>{urls.push(url);assert.equal(options.body.get('expire'),null);return {ok:false,status:403};};
 w.abrirWhatsApp=()=>{throw Error('Não deve abrir mensagem incompleta');};
 const file=new w.File(['foto'],'foto.jpg',{type:'image/jpeg'});
 const input=doc.getElementById('fotoSaida1');Object.defineProperty(input,'files',{value:[file]});
 await assert.rejects(w.enviarMensagemComFotos('5551999990000','Laudo',[file]),/Nenhum laudo foi marcado como enviado/);
 assert.deepEqual(urls,['https://litterbox.catbox.moe/resources/internals/api.php','https://tmpfiles.org/api/v1/upload']);
 assert.equal(input.files[0],file);assert.equal(w.eval('laudoSaidaEnviado'),false);
 assert.equal(w.eval('getHistorico().length'),0);
});
