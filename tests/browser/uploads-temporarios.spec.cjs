const {test,expect}=require('@playwright/test');

test('Uploads temporários no navegador: multipart 72h, alternativa e falha sem destino permanente',async({page})=>{
 const calls=[];let phase='primary';
 await page.route('https://**/*',async route=>{
  const request=route.request();const url=request.url();calls.push({url,body:request.postData()});
  if(phase==='fail'||(phase==='fallback'&&url.includes('litterbox')))return route.fulfill({status:403,body:'indisponível',headers:{'access-control-allow-origin':'*'}});
  if(url==='https://litterbox.catbox.moe/resources/internals/api.php')return route.fulfill({status:200,body:'https://litter.catbox.moe/synthetic.jpg',contentType:'text/plain',headers:{'access-control-allow-origin':'*'}});
  if(url==='https://tmpfiles.org/api/v1/upload')return route.fulfill({status:200,json:{data:{url:'https://tmpfiles.org/123/synthetic.jpg'}},headers:{'access-control-allow-origin':'*'}});
  await route.abort();
 });
 await page.goto('./');await page.waitForFunction(()=>window.F5TECBoot&&!document.getElementById('bootScreen').open);
 const upload=()=>page.evaluate(()=>uploadFotoPublica(new File(['imagem sintetica'],'cliente.jpg',{type:'image/jpeg'})));
 expect(await upload()).toBe('https://litter.catbox.moe/synthetic.jpg');
 expect(calls[0].body).toContain('name="time"\r\n\r\n72h');
 expect(calls[0].body).toContain('filename="foto.jpg"');
 expect(calls[0].body).not.toContain('name="expire"');
 phase='fallback';expect(await upload()).toBe('https://tmpfiles.org/dl/123/synthetic.jpg');
 phase='fail';
 const failure=await page.evaluate(async()=>{try{await uploadFotoPublica(new File(['imagem sintetica'],'foto.jpg'));return null;}catch(error){return error.message;}});
 expect(failure).toContain('Nenhum laudo foi marcado como enviado');
 expect(calls.map(c=>c.url)).toEqual([
  'https://litterbox.catbox.moe/resources/internals/api.php',
  'https://litterbox.catbox.moe/resources/internals/api.php','https://tmpfiles.org/api/v1/upload',
  'https://litterbox.catbox.moe/resources/internals/api.php','https://tmpfiles.org/api/v1/upload'
 ]);
 expect(await page.evaluate(()=>laudoSaidaEnviado)).toBe(false);
});
