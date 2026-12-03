// Diagnóstico manual: hospeda somente esta imagem sintética, nunca fotos do app.
// Requer rede externa. Não faz parte de npm test/build nem usa segredos.
const fs = require('node:fs');
const jpeg = fs.readFileSync(require('node:path').join(__dirname, 'fixtures/photo-probe.jpg'));
const origem = 'https://angelog2r.github.io';
const provedores = [
 ['Litterbox','https://litterbox.catbox.moe/resources/internals/api.php','fileToUpload', {reqtype:'fileupload',time:'72h'}],
 ['Catbox','https://catbox.moe/user/api.php','fileToUpload',{reqtype:'fileupload'}],
 ['Tmpfiles','https://tmpfiles.org/api/v1/upload','file',{}],
 ['0x0.st','https://0x0.st','file',{}]
];
(async () => {
 const relatorio = [];
 for (const [nome,endpoint,campo,extras] of provedores) {
  const inicio = Date.now();
  try {
   const dados = new FormData();
   for(const [k,v] of Object.entries(extras)) dados.append(k,v);
   dados.append(campo,new Blob([jpeg],{type:'image/jpeg'}),'foto.jpg');
   const res = await fetch(endpoint,{method:'POST',body:dados,headers:{Origin:origem},signal:AbortSignal.timeout(45000),redirect:'follow'});
   const texto = (await res.text()).slice(0,1500);
   const cors = res.headers.get('access-control-allow-origin');
   relatorio.push({nome,http:res.status,cors,corsCompativel:cors==='*'||cors===origem,urlFinal:res.url,resposta:texto,ms:Date.now()-inicio});
  } catch(e) { relatorio.push({nome,erro:e.message,causa:e.cause?.code,ms:Date.now()-inicio}); }
 }
 const saida = JSON.stringify({data:new Date().toISOString(),imagem:'JPEG sintético TEST ONLY, 96x96; nenhum dado de cliente',nota:'Requisição Node com Origin, não prova CORS em navegador.',resultados:relatorio},null,2);
 console.log(saida);
 if(process.env.GITHUB_ACTIONS) for(const item of relatorio) console.log('::notice title=Diagnóstico de hospedagem::'+JSON.stringify(item).replace(/%/g,'%25').replace(/\r/g,'%0D').replace(/\n/g,'%0A'));
 if(process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,'## Diagnóstico real dos provedores\n\n```json\n'+saida+'\n```\n');
})().catch(e=>{console.error(e);process.exitCode=1});
