const test=require('node:test');const assert=require('node:assert/strict');const{app}=require('./helpers/app.cjs');
const foto=i=>'data:image/jpeg;base64,'+Buffer.from('foto-'+i).toString('base64');
function abrir(t){const a=app();t.after(()=>a.dom.window.close());a.w.getHistorico=a.w.eval('getHistorico');a.w.setHistorico=a.w.eval('setHistorico');return a;}
function mockPDF(w,largura){const imagens=[];let pagina=1;w.gerarQRCodeDataURL=async()=>null;w.jspdf={jsPDF:function(){return{internal:{pageSize:{getWidth:()=>largura}},setFontSize(){},setFont(){},setDrawColor(){},setFillColor(){},line(){},rect(){},text(){},splitTextToSize:t=>[String(t)],addPage(){pagina++},addImage(data,tipo,x,y,width,height){imagens.push({data,x,y,width,height,pagina})},save(){}}}};return imagens;}
for(const formato of ['A4',58,80])test(`PDF ${formato} inclui as 19 fotos de entrada, saída, comodato e devolução sem depender de checkbox`,async t=>{
 const{w,doc}=abrir(t);const os={numero:'2026-0001',fotos:{checkin:Array.from({length:9},(_,i)=>foto(i)),checkout:Array.from({length:10},(_,i)=>foto(i+9))}};
 for(const id of ['pdfIncluirFotosCheckin','pdfIncluirFotosCheckout']){assert.equal(doc.getElementById(id).disabled,true);assert.equal(doc.getElementById(id).checked,true);doc.getElementById(id).checked=false;}
 const imagens=mockPDF(w,formato==='A4'?210:formato);if(formato==='A4')await w.gerarPDFA4(os.numero,os);else await w.gerarPDFTermico(os.numero,formato,os);
 assert.deepEqual(imagens.map(i=>i.data),[...os.fotos.checkin,...os.fotos.checkout]);for(const i of imagens){assert.ok(i.y+i.height<=(formato==='A4'?270:385));assert.ok(i.x+i.width<=(formato==='A4'?210:formato));}assert.ok(imagens.at(-1).pagina>1);
});

test('PDF incorpora anexos novos ainda não salvos nos campos opcionais e comodato, sem mudar status ou outras fotos',async t=>{
 const{w,doc}=abrir(t);const os={numero:'2026-0001',status:'Concluído',fotos:{checkin:[foto(1)],checkout:[foto(2)],indices:{checkin:{fotoEntrada1:0},checkout:{fotoSaida1:0}}}};w.setHistorico([os]);w.eval("osSessaoNumero='2026-0001'");
 const novos={fotoEntrada6:foto(6),comodatoFotoIMEI:foto('comodato-imei'),fotoSaida6:foto(16),comodatoDevIMEI:foto('devolucao-imei')};for(const id of Object.keys(novos))Object.defineProperty(doc.getElementById(id),'files',{configurable:true,value:[new w.File(['foto'],id+'.jpg')]});w.converterFotoBase64=async id=>novos[id]||null;
 const pronto=await w.prepararFotosAtendimentoPDF(os);assert.deepEqual(Array.from(pronto.fotos.checkin),[foto(1),foto(6),foto('comodato-imei')]);assert.deepEqual(Array.from(pronto.fotos.checkout),[foto(2),foto(16),foto('devolucao-imei')]);assert.equal(pronto.status,'Concluído');assert.equal(w.getHistorico()[0].status,'Concluído');assert.equal(w.getHistorico()[0].fotos.indices.checkout.comodatoDevIMEI,2);
});

test('PDF de outra OS não captura arquivos do atendimento aberto nem contamina o histórico',async t=>{
 const{w,doc}=abrir(t);w.eval("osSessaoNumero='2026-0002'");Object.defineProperty(doc.getElementById('fotoEntrada1'),'files',{value:[new w.File(['f'],'foto-outra.jpg')]});w.converterFotoBase64=()=>{throw Error('não deve capturar outra OS')};const os={numero:'2026-0001',fotos:{checkin:[foto(1)]}};assert.equal(await w.prepararFotosAtendimentoPDF(os),os);
});

test('erro na leitura de uma foto impede gerar PDF parcial e não altera as fotos salvas',async t=>{
 const{w,doc}=abrir(t);const os={numero:'2026-0001',status:'Concluído',fotos:{checkin:[foto(1)],checkout:[foto(2)]}};w.setHistorico([os]);w.eval("osSessaoNumero='2026-0001'");Object.defineProperty(doc.getElementById('fotoEntrada6'),'files',{value:[new w.File(['f'],'foto.jpg')]});w.converterFotoBase64=async id=>{if(id==='fotoEntrada6')throw Error('foto ilegível');return null};const imagens=mockPDF(w,210);await assert.rejects(w.gerarPDFA4(os.numero),/foto ilegível/);assert.equal(imagens.length,0);assert.deepEqual(Array.from(w.getHistorico()[0].fotos.checkin),[foto(1)]);
});
