// Diagnóstico manual: hospeda somente esta imagem sintética, nunca fotos do app.
// Requer rede externa. Não faz parte de npm test/build nem usa segredos.
const fs = require('node:fs');
const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/4gHYSUNDX1BST0ZJTEUAAQEAAAHIAAAAAAQwAABtbnRyUkdCIFhZWiAH4AABAAEAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAACRyWFlaAAABFAAAABRnWFlaAAABKAAAABRiWFlaAAABPAAAABR3dHB0AAABUAAAABRyVFJDAAABZAAAAChnVFJDAAABZAAAAChiVFJDAAABZAAAAChjcHJ0AAABjAAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAAgAAAAcAHMAUgBHAEJYWVogAAAAAAAAb6IAADj1AAADkFhZWiAAAAAAAABimQAAt4UAABjaWFlaIAAAAAAAACSgAAAPhAAAts9YWVogAAAAAAAA9tYAAQAAAADTLXBhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABtbHVjAAAAAAAAAAEAAAAMZW5VUwAAACAAAAAcAEcAbwBvAGcAbABlACAASQBuAGMALgAgADIAMAAxADb/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCABgAGADASIAAhEBAxEB/8QAGAABAQEBAQAAAAAAAAAAAAAAAAQDAQX/xAApEAACAgICAgEDAwUAAAAAAAAAAQIDBBESMQUhExQiQSNhcTIzUZHR/8QAFwEBAQEBAAAAAAAAAAAAAAAAAAECBf/EABgRAQEBAQEAAAAAAAAAAAAAAAARAQJB/9oADAMBAAIRAxEAPwDyQAdNzgAAAAAAAAAAAAAAAAAAAAAAAAAAAAALcfAjfiyv+uxq1DXOM1ZuO3pdRa/0RFNF8K8PKpkpcrlHi10tPfsm3xca2eOcJVVrKonfaoONUefL70mvbjrpr8nYeOjPJjQs/F5ylxX9zXLetf0/v30b5fkK8immKzc5RhCqLo4/ZFxik2nz/Ztehd5GmduFNzuvnRbzndZXGM3Ha1H03vp+2/yZvTUxFPDl9ZDFotryLJNRXx8kt71r7kv+G0fF2WTrjRfRap3RpcoN6hJ9b2uu/a30ZY+X9P5KOXGPJRs5cX62t9FeLnYeFOtUfPOH1Nd1jnFJqMG9JJP2/b9+i7fEyMY+KyHa6+VakrXV7b7S3vrrSM6vH3XVQuhKHxSUnKbb1Xx7UvXfX87RdjeWx40Ykb4W/JVP9SUUnyjxcY/le0nr+EiV5GPThZOLjW32RucHudah03vaUn/lEvSzlAADbAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//Z', 'base64');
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
