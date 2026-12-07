const {test,expect}=require('@playwright/test');

test('promoção preserva histórico, sequência, rascunho e fotos legados sem importar laboratório',async({page})=>{
  const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.route('https://**/*',r=>r.abort());
  await page.goto('./politica-privacidade.html');
  const saved=await page.evaluate(async()=>{
    const ano=new Date().getFullYear();
    const historico=JSON.stringify([{numero:`${ano}-0042`,status:'Em Diagnóstico',cliente:{nome:'Cliente legado sintético'},aparelho:{modelo:'Modelo teste'}}]);
    const sequencia=JSON.stringify({[ano]:85});
    localStorage.setItem('f5tec_os_history_v1',historico);localStorage.setItem('f5tec_os_history_v1:sequencias',sequencia);
    localStorage.setItem('f5tec_os_rascunho_v1',JSON.stringify({fields:{cliente:'Rascunho anterior sintético'},checks:{},radios:{},registrosOS:[],chaveFotosRascunho:'legado-fotos',salvoEm:new Date().toISOString()}));
    const laboratorio=JSON.stringify([{numero:`${ano}-0999`,cliente:{nome:'Somente laboratório'}}]);
    localStorage.setItem('f5tec_darktech_os_history_v1',laboratorio);
    await new Promise((resolve,reject)=>{const script=document.createElement('script');script.src='./rascunho-fotos.js';script.onload=resolve;script.onerror=reject;document.head.appendChild(script)});
    const canvas=document.createElement('canvas');canvas.width=4;canvas.height=4;
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg'));
    await F5TECFotosRascunho.salvar('legado-fotos','fotoEntrada1',new File([blob],'sintetica.jpg',{type:'image/jpeg'}));
    return{ano,historico,sequencia,laboratorio};
  });
  await page.goto('./');await page.waitForFunction(()=>window.F5TECFluxo&&window.F5TECBoot&&!document.getElementById('bootScreen').open);
  await expect(page.locator('#cliente')).toBeVisible();await expect(page.locator('#cliente')).toHaveValue('Rascunho anterior sintético');
  await expect(page.locator('#cpf')).toBeHidden();await expect(page.locator('.experiment-bar')).toHaveCount(0);
  const atual=await page.evaluate(async()=>({historico:localStorage.getItem(F5TEC_CONFIG.storageKey),sequencia:localStorage.getItem(F5TEC_CONFIG.storageKey+':sequencias'),laboratorio:localStorage.getItem('f5tec_darktech_os_history_v1'),proximo:gerarNumeroOS(),fotos:(await F5TECFotosRascunho.ler(chaveFotosRascunho)).length,arquivo:document.getElementById('fotoEntrada1').files.length,link:gerarLinkCheckin('tecnico')}));
  expect(atual.historico).toBe(saved.historico);expect(atual.sequencia).toBe(saved.sequencia);expect(atual.laboratorio).toBe(saved.laboratorio);
  expect(atual.proximo).toBe(`${saved.ano}-0086`);expect(atual.fotos).toBe(1);expect(atual.arquivo).toBe(1);
  expect(new URL(atual.link).pathname).toBe('/f5tecat_os_chekin_cheklist_checkout/');expect(errors).toEqual([]);
});
