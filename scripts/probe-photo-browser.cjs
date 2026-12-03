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
   const canvas=document.createElement('canvas');canvas.width=96;canvas.height=96;
   const desenho=canvas.getContext('2d');desenho.fillStyle='#995533';desenho.fillRect(0,0,96,96);desenho.fillStyle='white';desenho.fillText('TEST TWO',10,45);
   const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.6));
   const segundo=new File([blob],'foto-sintetica-2.jpg',{type:'image/jpeg'});
   const links=await Promise.all([obterLinkFotoPublica(arquivo),obterLinkFotoPublica(segundo)]);
   return {link:links[0],links,origem:location.origin};
  },jpeg);
  assert.match(resultado.link,/^https:\/\/tmpfiles.org\/(?:dl\/)?[a-zA-Z0-9_-]+\//);
  // Confere que o link realmente entrega uma imagem, não somente JSON de sucesso.
  const imagem=await request.newContext();
  try {
   const verificadas=[];
   for (const linkAtual of resultado.links) {
   let res=await imagem.get(linkAtual,{timeout:30000});
   assert.equal(res.ok(),true);
   let urlImagem = linkAtual;
   if (!/^image\//.test(res.headers()['content-type'] || '')) {
    // Página oficial do provedor: interpreta HTML sem executar scripts/propagandas.
    const html = await res.text();
    const src = /<img\b[^>]*id=["']img_preview["'][^>]*src=["']([^"']+)["']/i.exec(html)?.[1];
    assert.ok(src, 'Página deve exibir a imagem enviada');
    const destino = new URL(src, linkAtual);
    assert.equal(destino.origin, 'https://tmpfiles.org');
    assert.ok(destino.pathname.startsWith('/dl/')); assert.equal(destino.search,''); assert.equal(destino.hash,'');
    urlImagem=destino.href;
    res=await imagem.get(urlImagem,{timeout:30000});
   }
   assert.equal(res.ok(),true);assert.match(res.headers()['content-type'],/^image\//);
   const bytes=await res.body();assert.ok(bytes.length>100);
   const visualizacao=await browser.newPage();
   try {
    await visualizacao.goto(urlImagem);
    await visualizacao.waitForFunction(()=>document.images[0]?.complete && document.images[0].naturalWidth>0);
    verificadas.push({link:linkAtual,httpImagem:res.status(),tipo:res.headers()['content-type'],bytes:bytes.length,imagemVisivelNoChrome:true});
   } finally {await visualizacao.close();}
   }
   assert.equal(verificadas.length,2);assert.equal(requisicoes.length,2);
   registrar({sucesso:true,...resultado,provedoresContatados:requisicoes,verificadas,nota:'Duas imagens sintéticas distintas. Uploads reais no Chrome com CORS e leitura/visualização real de ambas; sem envio WhatsApp.'});
  } finally { await imagem.dispose(); }
 } finally { await browser.close(); }
})().catch(e=>{registrar({sucesso:false,erro:e.message});process.exitCode=1});
