const {test,expect}=require('@playwright/test');

for(const blocked of ['app-entry.mjs','modules/fotos-upload.mjs','script.js'])test(`Falha de ${blocked} impede inicialização parcial e mantém recuperação/dados`,async({page})=>{
 await page.route('https://**/*',r=>r.abort());
 await page.addInitScript(()=>localStorage.setItem('f5tec_os_history_v1',JSON.stringify([{numero:'2026-0042',cliente:{nome:'Legado sintético'}}])));
 await page.route(`**/${blocked}*`,r=>r.abort());
 await page.goto('./');
 await expect(page.locator('#bootScreen')).toHaveAttribute('data-state','error',{timeout:5000});
 await expect(page.locator('#bootRetry')).toBeVisible();await expect(page.locator('#bootError')).not.toBeEmpty();
 expect(await page.evaluate(()=>typeof alternarModo)).toBe('undefined');
 expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('f5tec_os_history_v1'))[0].cliente.nome)).toBe('Legado sintético');
});

test('Grafo ES é compartilhado no laboratório, com MIME correto, sem copiar estado ou carregar guia antes do núcleo',async({page})=>{
 const loaded=[];const errors=[];page.on('pageerror',e=>errors.push(e.message));
 page.on('response',r=>{if(new URL(r.url()).pathname.endsWith('.mjs'))loaded.push({path:new URL(r.url()).pathname,type:r.headers()['content-type']});});
 await page.route('https://**/*',r=>r.abort());
 await page.goto('./dark-tech/');
 await page.waitForFunction(()=>window.F5TECFluxo&&window.F5TECBoot&&!document.getElementById('bootScreen').open);
 expect(loaded).toHaveLength(5);
 for(const resource of loaded){expect(resource.type).toContain('text/javascript');expect(resource.path).not.toContain('/dark-tech/');}
 expect(new Set(loaded.map(r=>r.path)).size).toBe(5);
 expect(await page.evaluate(()=>({hardware:F5TECModulos.dados.itensHardware.length,key:F5TEC_CONFIG.storageKey}))).toEqual({hardware:25,key:'f5tec_darktech_os_history_v1'});
 await expect(page.locator('#cliente')).toBeVisible();await expect(page.locator('#cpf')).toBeHidden();
 expect(errors).toEqual([]);
});
