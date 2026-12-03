// Integração real opcional. Usa só JPEG sintético; não abre WhatsApp nem lê histórico.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium, request } = require(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const base = 'https://angelog2r.github.io/f5tecat_os_chekin_cheklist_checkout/';
const root = path.join(__dirname, '..');
const arquivos = new Set(require('./public-files.cjs'));
function registrar(resultado) {
  const texto = JSON.stringify(resultado);
  console.log(texto);
  if (process.env.GITHUB_ACTIONS) console.log('::notice title=Upload real em Chromium::' + texto.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A'));
}
(async () => {
 const browser = await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN || '/usr/bin/google-chrome',args:['--no-sandbox']});
 try {
  const page = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  // Serve o checkout desta revisão sob a origem verdadeira do Pages.
  // Apenas os arquivos da aplicação são interceptados; o upload vai à rede real.
  await page.route(base+'**', async route => {
   const nome = decodeURIComponent(new URL(route.request().url()).pathname.slice(new URL(base).pathname.length)) || 'index.html';
   if (!arquivos.has(nome)) return route.fulfill({status:404,body:'Not found'});
   await route.fulfill({path:path.join(root,nome)});
  });
  const requisicoes=[];
  page.on('request',r=>{if(r.method()==='POST')requisicoes.push(new URL(r.url()).hostname)});
  await page.goto(base);
  await page.waitForFunction(()=>typeof obterLinkFotoPublica==='function');
  const jpeg = fs.readFileSync(path.join(__dirname,'fixtures/photo-probe.jpg')).toString('base64');
  const resultado = await page.evaluate(async base64 => {
   const bin=atob(base64),bytes=Uint8Array.from(bin,c=>c.charCodeAt(0));
   const arquivo=new File([bytes],'foto-sintetica.jpg',{type:'image/jpeg'});
   return {link:await obterLinkFotoPublica(arquivo),origem:location.origin};
  },jpeg);
  assert.match(resultado.link,/^https:\/\/tmpfiles.org\/dl\/[a-zA-Z0-9_-]+\//);
  // Confere que o link realmente entrega uma imagem, não somente JSON de sucesso.
  const imagem=await request.newContext();
  try {
   const res=await imagem.get(resultado.link,{timeout:30000});
   assert.equal(res.ok(),true);
   if (!/^image\//.test(res.headers()['content-type'] || '')) {
    const texto = await res.text();
    const original = resultado.link.replace('/dl/','/');
    const pagina = await imagem.get(original,{timeout:30000});
    registrar({etapa:'inspecao-do-link',link:resultado.link,tipo:res.headers()['content-type'],html:texto.slice(0,3500),original,httpOriginal:pagina.status(),tipoOriginal:pagina.headers()['content-type'],htmlOriginal:(await pagina.text()).slice(0,5500)});
    throw Error('Link retornou HTML em vez de imagem; consulte a inspeção nas anotações');
   }
   const bytes=await res.body(); assert.ok(bytes.length>100);
   registrar({sucesso:true,...resultado,provedoresContatados:requisicoes,httpImagem:res.status(),tipo:res.headers()['content-type'],bytes:bytes.length,nota:'Imagem sintética. Upload real no Chromium com CORS; sem envio WhatsApp.'});
  } finally { await imagem.dispose(); }
 } finally { await browser.close(); }
})().catch(e=>{registrar({sucesso:false,erro:e.message});process.exitCode=1});
