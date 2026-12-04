const { test, expect } = require('@playwright/test');
async function abrir(page) {
 const erros=[];page.on('pageerror',e=>erros.push(e.message));
 await page.route('https://**/*',r=>r.abort());
 await page.goto('./');await page.waitForFunction(()=>window.F5TECBoot&&!document.getElementById('bootScreen').open);
 await page.evaluate(()=>{window.mensagensTeste=[];reservarJanelaWhatsApp=()=>null;abrirWhatsApp=url=>{window.mensagensTeste.push(new URL(url).searchParams.get('text'));return true};});
 return erros;
}
test('histórico não conclui OS incompleta pelo seletor',async({page})=>{
 const erros=await abrir(page);await page.evaluate(()=>{setHistorico([{numero:'2026-0001',status:'Em Diagnóstico'}]);alternarModo('historico',true)});
 await page.locator('.status-select').selectOption('Concluído');await expect(page.locator('#dialogoModal')).toBeVisible();await expect(page.locator('#dialogoMensagem')).toContainText('Aprovação financeira');
 expect(await page.evaluate(()=>getHistorico()[0].status)).toBe('Em Diagnóstico');expect(erros).toEqual([]);
});
test('desistência antes da coleta encerra sem fotos, com texto administrativo e isenção persistente',async({page})=>{
 const erros=await abrir(page);await page.evaluate(()=>{document.getElementById('telefone').value='(51) 99999-0000';document.getElementById('cliente').value='Camila Teste';alternarModo('os',true)});
 await page.locator('#desistenciaSemRecebimento').check();await page.locator('#formaPagamento').selectOption('PIX');await page.locator('#statusReparo').selectOption('Cancelamento');await page.locator('.btn-submit').click();
 await expect(page.locator('#blocoCheckout')).toBeVisible();await expect(page.locator('#fotosSaida')).toBeHidden();await expect(page.locator('#avisoEnviarLaudoSaida')).toBeHidden();
 expect(await page.evaluate(()=>obterDadosPagamento().totalFinal)).toBe(0);await page.locator('.btn-submit').click();
 await expect(page.locator('#blocoHistorico')).toBeVisible();expect(await page.evaluate(()=>getHistorico()[0].status)).toBe('Cancelado');
 const mensagens=await page.evaluate(()=>window.mensagensTeste);expect(mensagens).toHaveLength(2);for(const m of mensagens){expect(m).toContain('Não recebemos o aparelho');expect(m).not.toContain('Após abertura técnica')}
 await page.reload();await page.waitForFunction(()=>window.F5TECBoot&&!document.getElementById('bootScreen').open);expect(await page.evaluate(()=>getHistorico()[0].registros)).toEqual([]);expect(erros).toEqual([]);
});
test('saldo parcial e avaria bloqueiam saída; quitação e resolução permitem encerramento físico',async({page})=>{
 const erros=await abrir(page);
 await page.evaluate(()=>{
  const f='data:image/jpeg;base64,YWJj';
  setHistorico([{numero:'2026-0001',status:'Agendamento de Entrega',cliente:{nome:'Marina Teste',telefone:'(51) 99999-0000'},diagnostico:{statusReparo:'Aprovado'},registros:[{id:1,categoria:'Serviço',descricao:'Reparo',quantidade:1,valor:500}],pagamento:{forma:'PIX',total:500},checkout:{financeiroAprovado:true,laudoSaidaEnviado:true,aparelhoTestado:true,pagamentoRecebido:false,servicosRealizados:'Reparo realizado',tipoEntregaFinal:'Retirada na loja',dataHoraAgendamento:'2026-12-07T14:00',respostaAgendamentoEntrega:'Sim'},checklist:{out:Object.fromEntries(Array.from({length:25},(_,i)=>['out_'+i,'OK']))},comodato:{solicitado:true,disponivel:true,disponibilidade:'Sim',marca:'Samsung',modelo:'A10',cor:'Azul',recolhido:true,devolucao:{estado:'Defeito'}},workflow:{comodatoUnidade:'RESERVA-01',comodatoEntregue:true,recebimentos:[]},fotos:{checkout:[f,f,f,f,f,f],indices:{checkout:{fotoSaida1:0,fotoSaida2:1,fotoSaida7:2,comodatoDevFrente:3,comodatoDevVerso:4,comodatoDevIMEI:5}}}}]);carregarOSNoFormulario('2026-0001');alternarModo('checkout',true);
 });
 await page.locator('#valorRecebimento').fill('200,00');await page.locator('#btnRegistrarRecebimento').click();await expect(page.locator('#saldoAtendimento')).toContainText('300,00');expect(await page.evaluate(()=>atualizarEstadoEnvio())).toBe(false);
 await page.locator('#valorRecebimento').fill('300,00');await page.locator('#btnRegistrarRecebimento').click();expect(await page.evaluate(()=>atualizarEstadoEnvio())).toBe(false);
 await page.locator('#resolucaoAvaria').selectOption('resolvida');await page.locator('#motivoResolucaoAvaria').fill('Avaria avaliada e resolvida com o cliente; kit conferido.');expect(await page.evaluate(()=>atualizarEstadoEnvio())).toBe(true);
 await page.evaluate(()=>{enviarMensagemComFotos=async()=>true});await page.locator('.btn-submit').click();expect(await page.evaluate(()=>getHistorico()[0].status)).toBe('Concluído');expect(await page.evaluate(()=>comodatoLiberado(getHistorico()[0]))).toBe(true);expect(erros).toEqual([]);
});
test('duas abas não reservam a mesma unidade e desistência libera a reserva não entregue',async({page,context})=>{
 const erros=await abrir(page);const segunda=await context.newPage();await abrir(segunda);
 for(const p of [page,segunda])await p.evaluate(()=>{document.querySelector('input[name="comodato"][value="Sim (Sujeito a disponibilidade)"]').checked=true;document.querySelector('input[name="disponibilidadeComodato"][value="Sim"]').checked=true;document.getElementById('comodatoUnidade').value='RESERVA-02';});
 expect(await page.evaluate(()=>salvarOS('Agendamento'))).toBe('2026-0001');
 expect(await segunda.evaluate(async()=>{try{await salvarOS('Agendamento');return ''}catch(e){return e.message}})).toContain('indisponível');
 await page.evaluate(async()=>{document.getElementById('desistenciaSemRecebimento').checked=true;document.getElementById('statusReparo').value='Cancelamento';document.getElementById('chkPagamentoRecebido').checked=true;financeiroAprovado=true;await salvarOS('Cancelado')});
 expect(await segunda.evaluate(()=>salvarOS('Agendamento'))).toBe('2026-0002');expect(erros).toEqual([]);
});
test('link transporta apenas declaração identificada de aceite; nunca senha ou assinatura autenticada',async({page,context})=>{
 const erros=await abrir(page);await page.locator('#aceiteTermos').check();const hash=await page.evaluate(()=>{document.getElementById('senha').value='NUNCA-NO-LINK';return new URL(gerarLinkCheckin('tecnico')).hash});
 const outra=await context.newPage();await outra.route('https://**/*',r=>r.abort());await outra.goto('./'+hash);await outra.waitForFunction(()=>window.F5TECBoot&&!document.getElementById('bootScreen').open);
 expect(await outra.locator('#aceiteTermos').isChecked()).toBe(false);expect(await outra.locator('#senha').inputValue()).toBe('');expect(await outra.evaluate(()=>textoEvidenciaAceite())).toContain('declaração de aceite recebida pelo link');expect(erros).toEqual([]);
});
