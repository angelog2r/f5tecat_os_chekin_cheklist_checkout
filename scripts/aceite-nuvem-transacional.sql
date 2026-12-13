-- Aceite sintético real de RPC/RLS. Executar como postgres em ambiente autorizado.
-- Tudo, inclusive usuários temporários, fica em uma transação revertida.
-- Não testa login GoTrue, envio de email, JWT HTTP nem dados reais.
begin;
do $$
declare
  administrador uuid:=gen_random_uuid(); tecnico uuid:=gen_random_uuid(); atendente uuid:=gen_random_uuid(); externo uuid:=gen_random_uuid();
  empresa uuid; outra uuid; salvo jsonb; repetido jsonb; dados jsonb; publico jsonb; token text; oculto text; mutacao uuid:=gen_random_uuid();
  recusas integer:=0;
begin
  insert into auth.users(id) values(administrador),(tecnico),(atendente),(externo);
  perform set_config('request.jwt.claim.sub',administrador::text,true);
  set local role authenticated;
  empresa:=public.f5_criar_empresa('QA TRANSACIONAL DESCARTAVEL A');
  perform public.f5_definir_membro(empresa,tecnico,'tecnico',true);
  perform public.f5_definir_membro(empresa,atendente,'atendente',true);
  dados:='{"numero":"2026-9999999998","status":"Orçamento Final Enviado","cliente":{"nome":"PESSOA PRIVADA QA"},"aparelho":{"modelo":"Modelo QA","senha":"SEGREDO QA"},"registros":[{"descricao":"Serviço QA","categoria":"Serviço","quantidade":2,"valor":50,"desconto":10,"selecionado":true}],"pagamento":{"total":90},"termosSnapshot":{"versao":1,"texto":"TERMOS QA","capturadoEm":"2026-12-03T12:00:00Z"},"workflow":{"recebimentos":[]}}';
  salvo:=public.f5_salvar_os(empresa,null,0,dados,mutacao);
  repetido:=public.f5_salvar_os(empresa,null,0,dados,mutacao);
  if salvo<>repetido or jsonb_array_length(public.f5_ler_ordens(empresa))<>1 then raise exception 'FAIL retry/idempotência'; end if;
  begin perform public.f5_salvar_os(empresa,(salvo->>'id')::uuid,0,dados,gen_random_uuid()); exception when serialization_failure then recusas:=recusas+1; end;
  perform public.f5_comentar(empresa,(salvo->>'id')::uuid,'INTERNO QA',true);
  perform public.f5_comentar(empresa,(salvo->>'id')::uuid,'PUBLICO QA',false);
  token:=public.f5_criar_link(empresa,(salvo->>'id')::uuid,true,1);
  oculto:=public.f5_criar_link(empresa,(salvo->>'id')::uuid,false,1);
  if position('SEGREDO QA' in public.f5_ler_ordens(empresa)::text)>0 then raise exception 'FAIL senha persistida'; end if;
  perform set_config('request.jwt.claim.sub',tecnico::text,true);
  if exists(select 1 from public.f5_pagamentos where empresa_id=empresa) then raise exception 'FAIL RLS pagamentos técnico'; end if;
  begin perform public.f5_salvar_base(empresa,'manuais',0,'[]'); exception when insufficient_privilege then recusas:=recusas+1; end;
  begin perform public.f5_definir_membro(empresa,tecnico,'administrador',true); exception when insufficient_privilege then recusas:=recusas+1; end;
  begin perform public.f5_excluir_os(empresa,(salvo->>'id')::uuid,1); exception when insufficient_privilege then recusas:=recusas+1; end;
  begin perform public.f5_salvar_os(empresa,(salvo->>'id')::uuid,1,dados||'{"financeiro":{}}',gen_random_uuid()); exception when insufficient_privilege then recusas:=recusas+1; end;
  perform set_config('request.jwt.claim.sub',atendente::text,true);
  begin perform public.f5_excluir_os(empresa,(salvo->>'id')::uuid,1); exception when insufficient_privilege then recusas:=recusas+1; end;
  begin perform public.f5_salvar_base(empresa,'catalogo',0,'[]'); exception when insufficient_privilege then recusas:=recusas+1; end;
  dados:=dados||'{"workflow":{"recebimentos":[{"id":"qa-r1","centavos":1000,"forma":"PIX"}]}}';
  salvo:=public.f5_salvar_os(empresa,(salvo->>'id')::uuid,1,dados,gen_random_uuid());
  if (public.f5_ler_ordens(empresa)#>>'{0,dados,workflow,recebimentos,0,id}')<>'qa-r1' then raise exception 'FAIL recebimento atendente'; end if;
  perform set_config('request.jwt.claim.sub',externo::text,true);
  outra:=public.f5_criar_empresa('QA TRANSACIONAL DESCARTAVEL B');
  if exists(select 1 from public.f5_ordens where empresa_id=empresa) then raise exception 'FAIL isolamento tabelas'; end if;
  begin perform public.f5_ler_ordens(empresa); exception when insufficient_privilege then recusas:=recusas+1; end;
  perform set_config('request.jwt.claim.sub','',true);
  set local role anon;
  publico:=public.f5_portal(oculto);
  if publico ? 'total' or publico#>'{itens,0,valor}' is not null or position('INTERNO QA' in publico::text)>0 or position('PESSOA PRIVADA QA' in publico::text)>0 or publico->'termos'->>'texto'<>'TERMOS QA' then raise exception 'FAIL projeção privada'; end if;
  publico:=public.f5_portal(token);
  if (publico->>'total')::numeric<>90 then raise exception 'FAIL total portal'; end if;
  perform public.f5_responder_orcamento(token,2,'aprovado','CLIENTE QA');
  perform public.f5_comentar_portal(token,'COMENTARIO QA');
  begin perform count(*) from public.f5_ordens; exception when insufficient_privilege then recusas:=recusas+1; end;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',administrador::text,true);
  if public.f5_ler_ordens(empresa)#>'{0,dados,financeiro}' is not null then raise exception 'FAIL aprovação criou quitação'; end if;
  perform public.f5_revogar_links(empresa,(salvo->>'id')::uuid);
  set local role anon;
  begin perform public.f5_portal(token); exception when insufficient_privilege then recusas:=recusas+1; end;
  reset role;
  if recusas<>10 then raise exception 'FAIL esperadas 10 recusas, obtidas %',recusas; end if;
end $$;
rollback;
select 'PASS: RPC, 10 recusas, 3 papéis, isolamento, retry, CAS, portal, aprovação sem quitação e revogação; fixtures revertidas' as aceite;
