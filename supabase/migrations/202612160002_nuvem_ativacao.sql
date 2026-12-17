-- F5 Tec: arquivo ÚNICO de ativação da nuvem sobre a base real.
-- Contexto conferido em 2026-12-16: 18 tabelas f5_* da multiempresa já criadas
-- (registro histórico sob o nome f5tec_nuvem_multiempresa_1240), helpers
-- f5_papel(uuid) e f5_exigir(uuid,text[]) presentes, f5_e_membro(uuid) ausente
-- (o outbox antigo falhou com 42883 por isso), fila WhatsApp e modo sombra NÃO
-- aplicados. Este arquivo é idempotente: pode ser aplicado uma ou mais vezes,
-- sem reaplicar multiempresa, sem recriar tabelas existentes e sem apagar nada.
-- Ordem exata: rode ESTE arquivo no SQL Editor (ou create_migration) e pronto.
begin;

-- === 1. Helpers que faltarem (somente se ausentes; nunca substitui existente) ===
do $$
begin
  if to_regprocedure('public.f5_papel(uuid)') is null then
    create function public.f5_papel(p_empresa uuid) returns text
      language sql stable security definer set search_path='' as $fn$
        select papel from public.f5_membros where empresa_id=p_empresa and usuario_id=auth.uid() and ativo
      $fn$;
  end if;
end $$;
do $$
begin
  if to_regprocedure('public.f5_e_membro(uuid)') is null then
    create function public.f5_e_membro(p_empresa uuid) returns boolean
      language sql stable security definer set search_path='' as $fn$
        select exists (
          select 1 from public.f5_membros m
          where m.empresa_id=p_empresa and m.usuario_id=auth.uid() and m.ativo
        )
      $fn$;
  end if;
end $$;
do $$
begin
  if to_regprocedure('public.f5_exigir(uuid,text[])') is null then
    create function public.f5_exigir(p_empresa uuid, p_papeis text[]) returns text
      language plpgsql stable security definer set search_path='' as $fn$
      declare papel text;
      begin
        papel:=public.f5_papel(p_empresa);
        if papel is null or not(papel=any(p_papeis)) then raise exception 'Acesso negado' using errcode='42501'; end if;
        return papel;
      end $fn$;
  end if;
end $$;

-- === 2. Fila de mensagens (outbox WhatsApp) — preparação, sem envio ===
create table if not exists public.f5_whatsapp_config (
  empresa_id uuid primary key references public.f5_empresas(id),
  ativo boolean not null default false,
  modelo text not null check(modelo ~ '^[a-z0-9_]{1,128}$'),
  idioma text not null check(idioma ~ '^[a-z]{2}(_[A-Z]{2})?$'),
  atualizado_em timestamptz not null default now()
);
create table if not exists public.f5_whatsapp_consentimentos (
  empresa_id uuid not null, os_id uuid not null,
  telefone text not null check(telefone ~ '^\+[1-9][0-9]{7,14}$'),
  ativo boolean not null, referencia text not null check(length(trim(referencia)) between 1 and 500),
  registrado_por uuid not null references auth.users(id), registrado_em timestamptz not null default now(),
  primary key(empresa_id,os_id), foreign key(empresa_id,os_id) references public.f5_ordens(empresa_id,id)
);
create table if not exists public.f5_whatsapp_fila (
  id uuid primary key default gen_random_uuid(), empresa_id uuid not null, os_id uuid not null,
  tipo text not null default 'pronto' check(tipo='pronto'),
  telefone text not null, modelo text not null, idioma text not null, numero text not null,
  estado text not null default 'pendente' check(estado in ('pendente','em_envio','aceito','incerto','falhou','cancelado')),
  tentativas integer not null default 0 check(tentativas between 0 and 5),
  proxima_em timestamptz not null default now(), lease uuid, reservado_em timestamptz,
  mensagem_id text, criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now(),
  unique(empresa_id,os_id,tipo), foreign key(empresa_id,os_id) references public.f5_ordens(empresa_id,id)
);
alter table public.f5_whatsapp_config enable row level security;
alter table public.f5_whatsapp_consentimentos enable row level security;
alter table public.f5_whatsapp_fila enable row level security;
drop policy if exists f5_wa_config_leitura on public.f5_whatsapp_config;
drop policy if exists f5_wa_consentimento_leitura on public.f5_whatsapp_consentimentos;
drop policy if exists f5_wa_fila_leitura on public.f5_whatsapp_fila;
create policy f5_wa_config_leitura on public.f5_whatsapp_config for select to authenticated using(public.f5_papel(empresa_id)='administrador');
create policy f5_wa_consentimento_leitura on public.f5_whatsapp_consentimentos for select to authenticated using(public.f5_papel(empresa_id) in ('administrador','atendente'));
create policy f5_wa_fila_leitura on public.f5_whatsapp_fila for select to authenticated using(public.f5_papel(empresa_id) in ('administrador','atendente'));
revoke all on public.f5_whatsapp_config,public.f5_whatsapp_consentimentos,public.f5_whatsapp_fila from anon,authenticated;
grant select on public.f5_whatsapp_config,public.f5_whatsapp_consentimentos,public.f5_whatsapp_fila to authenticated;

create or replace function public.f5_configurar_whatsapp(p_empresa uuid,p_ativo boolean,p_modelo text,p_idioma text) returns void language plpgsql security definer set search_path='' as $$
begin
  perform public.f5_exigir(p_empresa,array['administrador']);
  if p_ativo is null then raise exception 'Informe a ativação'; end if;
  insert into public.f5_whatsapp_config values(p_empresa,p_ativo,p_modelo,p_idioma,now())
    on conflict(empresa_id) do update set ativo=excluded.ativo,modelo=excluded.modelo,idioma=excluded.idioma,atualizado_em=now();
  if not p_ativo then update public.f5_whatsapp_fila set estado='cancelado',atualizado_em=now() where empresa_id=p_empresa and estado='pendente'; end if;
end $$;
create or replace function public.f5_consentir_whatsapp(p_empresa uuid,p_os uuid,p_telefone text,p_ativo boolean,p_referencia text) returns void language plpgsql security definer set search_path='' as $$
declare atual text;
begin
  perform public.f5_exigir(p_empresa,array['administrador','atendente']);
  select regexp_replace(c.dados->>'telefone','[^0-9]','','g') into atual from public.f5_ordens o join public.f5_clientes c on c.id=o.cliente_id and c.empresa_id=o.empresa_id where o.empresa_id=p_empresa and o.id=p_os and not o.excluida;
  if atual is null or p_ativo is null or (p_ativo and not(substring(p_telefone from 2)=atual or (length(atual) in (10,11) and substring(p_telefone from 2)='55'||atual))) then raise exception 'Confirme o telefone da OS e o consentimento'; end if;
  insert into public.f5_whatsapp_consentimentos values(p_empresa,p_os,p_telefone,p_ativo,p_referencia,auth.uid(),now())
    on conflict(empresa_id,os_id) do update set telefone=excluded.telefone,ativo=excluded.ativo,referencia=excluded.referencia,registrado_por=excluded.registrado_por,registrado_em=now();
  update public.f5_whatsapp_fila set estado='cancelado',atualizado_em=now() where empresa_id=p_empresa and os_id=p_os and estado='pendente' and (not p_ativo or telefone<>p_telefone);
end $$;
create or replace function public.f5_whatsapp_ao_pronto() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.excluida or coalesce(new.dados->>'status','') not in ('Check-out Concluído','Agendamento de Entrega','Concluído') or (tg_op='UPDATE' and old.dados->>'status' is not distinct from new.dados->>'status') then return new; end if;
  insert into public.f5_whatsapp_fila(empresa_id,os_id,telefone,modelo,idioma,numero)
    select new.empresa_id,new.id,c.telefone,g.modelo,g.idioma,new.numero from public.f5_whatsapp_config g join public.f5_whatsapp_consentimentos c on c.empresa_id=g.empresa_id and c.os_id=new.id where g.empresa_id=new.empresa_id and g.ativo and c.ativo
    on conflict(empresa_id,os_id,tipo) do nothing;
  return new;
end $$;
drop trigger if exists f5_whatsapp_pronto on public.f5_ordens;
create trigger f5_whatsapp_pronto after insert or update on public.f5_ordens for each row execute function public.f5_whatsapp_ao_pronto();

create or replace function public.f5_ler_whatsapp(p_empresa uuid,p_os uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
  perform public.f5_exigir(p_empresa,array['administrador','atendente']);
  if not exists(select 1 from public.f5_ordens where empresa_id=p_empresa and id=p_os and not excluida) then raise exception 'OS não encontrada' using errcode='42501'; end if;
  return jsonb_build_object(
    'ativo',coalesce((select ativo from public.f5_whatsapp_config where empresa_id=p_empresa),false),
    'consentimento',(select jsonb_build_object('ativo',ativo,'telefone',telefone,'referencia',referencia,'data',registrado_em) from public.f5_whatsapp_consentimentos where empresa_id=p_empresa and os_id=p_os),
    'fila',(select jsonb_build_object('estado',estado,'tentativas',tentativas,'data',atualizado_em) from public.f5_whatsapp_fila where empresa_id=p_empresa and os_id=p_os)
  );
end $$;
create or replace function public.f5_whatsapp_reservar() returns jsonb language plpgsql security definer set search_path='' as $$
declare resultado jsonb;
begin
  update public.f5_whatsapp_fila set estado='incerto',atualizado_em=now() where estado='em_envio' and reservado_em<now()-interval '5 minutes';
  update public.f5_whatsapp_fila f set estado='cancelado',atualizado_em=now() where f.estado='pendente' and not exists(
    select 1 from public.f5_whatsapp_config g join public.f5_whatsapp_consentimentos c on c.empresa_id=g.empresa_id join public.f5_ordens o on o.id=c.os_id and o.empresa_id=c.empresa_id join public.f5_clientes cli on cli.id=o.cliente_id and cli.empresa_id=o.empresa_id
    where g.empresa_id=f.empresa_id and c.os_id=f.os_id and g.ativo and c.ativo and c.telefone=f.telefone and g.modelo=f.modelo and g.idioma=f.idioma and not o.excluida and o.dados->>'status' in ('Check-out Concluído','Agendamento de Entrega','Concluído')
    and (substring(f.telefone from 2)=regexp_replace(cli.dados->>'telefone','[^0-9]','','g') or (length(regexp_replace(cli.dados->>'telefone','[^0-9]','','g')) in (10,11) and substring(f.telefone from 2)='55'||regexp_replace(cli.dados->>'telefone','[^0-9]','','g')))
  );
  with candidatas as (select id from public.f5_whatsapp_fila where estado='pendente' and proxima_em<=now() and tentativas<5 order by criado_em,id for update skip locked limit 10),
  reservadas as (update public.f5_whatsapp_fila f set estado='em_envio',lease=gen_random_uuid(),reservado_em=now(),tentativas=tentativas+1,atualizado_em=now() from candidatas c where f.id=c.id returning f.*)
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'lease',lease,'telefone',telefone,'modelo',modelo,'idioma',idioma,'numero',numero)),'[]') into resultado from reservadas;
  return resultado;
end $$;
create or replace function public.f5_whatsapp_finalizar(p_id uuid,p_lease uuid,p_estado text,p_mensagem text) returns void language plpgsql security definer set search_path='' as $$
begin
  if p_estado not in ('aceito','incerto','falhou','retentar') or p_estado is null then raise exception 'Estado inválido'; end if;
  if p_estado='aceito' and (p_mensagem is null or length(p_mensagem) not between 1 and 512 or p_mensagem !~ '^[A-Za-z0-9_.=-]+$') then raise exception 'Identificador inválido'; end if;
  update public.f5_whatsapp_fila set estado=case when p_estado='retentar' and tentativas<5 then 'pendente' when p_estado='retentar' then 'falhou' else p_estado end,
    proxima_em=now()+interval '15 minutes',mensagem_id=case when p_estado='aceito' then p_mensagem else null end,atualizado_em=now()
    where id=p_id and lease=p_lease and estado='em_envio';
  if not found then raise exception 'Reserva inválida' using errcode='40001'; end if;
end $$;
revoke all on function public.f5_whatsapp_ao_pronto(),public.f5_whatsapp_reservar(),public.f5_whatsapp_finalizar(uuid,uuid,text,text),public.f5_configurar_whatsapp(uuid,boolean,text,text),public.f5_consentir_whatsapp(uuid,uuid,text,boolean,text) from public,anon,authenticated;
grant execute on function public.f5_configurar_whatsapp(uuid,boolean,text,text),public.f5_consentir_whatsapp(uuid,uuid,text,boolean,text) to authenticated;
grant execute on function public.f5_whatsapp_reservar(),public.f5_whatsapp_finalizar(uuid,uuid,text,text) to service_role;
revoke all on function public.f5_ler_whatsapp(uuid,uuid) from public,anon,authenticated;
grant execute on function public.f5_ler_whatsapp(uuid,uuid) to authenticated;

-- === 3. Modo sombra (configurações, índices, uso, fotos privadas) ===
create table if not exists public.f5_configuracoes (
  empresa_id uuid not null references public.f5_empresas(id),
  chave text not null check(chave ~ '^[a-z0-9_]{1,40}$'),
  valor jsonb not null,
  revisao bigint not null default 1 check(revisao>0),
  atualizado_em timestamptz not null default now(),
  primary key(empresa_id,chave),
  check(jsonb_typeof(valor) in ('object','array','string','number','boolean'))
);
create table if not exists public.f5_foto_objetos (
  empresa_id uuid not null,
  os_id uuid not null,
  caminho text primary key check(caminho ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{64}\.jpg$'),
  bytes integer not null check(bytes between 1 and 5242880),
  largura integer check(largura between 1 and 20000),
  altura integer check(altura between 1 and 20000),
  criado_em timestamptz not null default now(),
  foreign key(empresa_id,os_id) references public.f5_ordens(empresa_id,id)
);
create index if not exists f5_ordens_atualizado_em on public.f5_ordens(empresa_id, atualizado_em desc);
create index if not exists f5_ordens_status on public.f5_ordens(empresa_id, ((dados->>'status')));
create index if not exists f5_clientes_nome on public.f5_clientes(empresa_id, ((dados->>'nome')));
create index if not exists f5_clientes_telefone on public.f5_clientes(empresa_id, ((dados->>'telefone')));
create index if not exists f5_clientes_cpf on public.f5_clientes(empresa_id, ((dados->>'cpf')));
create index if not exists f5_foto_objetos_os on public.f5_foto_objetos(empresa_id, os_id);
create index if not exists f5_eventos_etapa_os on public.f5_eventos_etapa(os_id, posicao);
create index if not exists f5_comentarios_os on public.f5_comentarios(os_id, criado_em);
create index if not exists f5_tokens_expira_em on public.f5_tokens_publicos(expira_em) where not revogado;

do $$ declare tabela text; begin
  foreach tabela in array array['configuracoes','foto_objetos'] loop
    execute format('alter table public.f5_%I enable row level security',tabela);
    execute format('revoke all on public.f5_%I from public, anon, authenticated',tabela);
    execute format('drop policy if exists f5_equipe_leitura on public.f5_%I',tabela);
    execute format('create policy f5_equipe_leitura on public.f5_%I for select to authenticated using(public.f5_papel(empresa_id) is not null)',tabela);
    execute format('grant select on public.f5_%I to authenticated',tabela);
  end loop;
end $$;

create or replace function public.f5_ler_config(p_empresa uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(chave,valor),'{}'::jsonb) from public.f5_configuracoes
    where empresa_id=p_empresa and public.f5_papel(p_empresa) is not null
$$;
create or replace function public.f5_salvar_config(p_empresa uuid,p_chave text,p_valor jsonb,p_revisao bigint) returns bigint language plpgsql security definer set search_path='' as $$
declare atual public.f5_configuracoes; prox bigint;
begin
  perform public.f5_exigir(p_empresa,array['administrador']);
  if p_chave is null or p_chave !~ '^[a-z0-9_]{1,40}$' then raise exception 'Chave de configuração inválida'; end if;
  select * into atual from public.f5_configuracoes where empresa_id=p_empresa and chave=p_chave for update;
  if p_revisao is null or p_revisao<>coalesce(atual.revisao,0) then raise exception 'Conflito de revisão' using errcode='40001'; end if;
  prox:=coalesce(atual.revisao,0)+1;
  insert into public.f5_configuracoes(empresa_id,chave,valor,revisao) values(p_empresa,p_chave,p_valor,prox)
    on conflict(empresa_id,chave) do update set valor=excluded.valor,revisao=excluded.revisao,atualizado_em=now();
  return prox;
end $$;
create or replace function public.f5_uso(p_empresa uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare papel text; r record; tabelas jsonb:='{}'; linhas jsonb:='{}'; objetos bigint:=0; bytes_storage bigint:=0; banco bigint; alertas jsonb:='[]';
begin
  papel:=public.f5_exigir(p_empresa,array['administrador']);
  for r in select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind='r' and c.relname like 'f5\_%' escape '\' order by relname loop
    tabelas:=tabelas||jsonb_build_object(r.relname,pg_total_relation_size('public.'||r.relname));
    execute format('select count(*) from public.%I',r.relname) into objetos;
    linhas:=linhas||jsonb_build_object(r.relname,objetos);
  end loop;
  if to_regclass('storage.objects') is not null then
    execute 'select count(*),coalesce(sum((metadata->>''size'')::bigint),0) from storage.objects where bucket_id=$1' into objetos,bytes_storage using 'f5-fotos';
  else
    objetos:=0;
  end if;
  banco:=pg_database_size(current_database());
  if banco > 400*1024*1024 then alertas:=alertas||to_jsonb('Banco acima de 80% do limite FREE (500 MB).'); end if;
  if bytes_storage > 800*1024*1024 then alertas:=alertas||to_jsonb('Storage acima de 80% do limite FREE (1 GB).'); end if;
  return jsonb_build_object(
    'bancoBytes',banco,'tabelasBytes',tabelas,'linhas',linhas,
    'fotos',jsonb_build_object('objetos',objetos,'bytes',bytes_storage),
    'limites',jsonb_build_object('bancoBytes',524288000,'fotosBytes',1073741824),
    'alertas',alertas);
end $$;
create or replace function public.f5_registrar_foto(p_empresa uuid,p_os uuid,p_caminho text,p_bytes integer,p_largura integer,p_altura integer) returns void language plpgsql security definer set search_path='' as $$
begin
  perform public.f5_exigir(p_empresa,array['administrador','tecnico','atendente']);
  if p_caminho is null or p_caminho !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f]{64}\.jpg$' then raise exception 'Caminho de foto inválido'; end if;
  if not exists(select 1 from public.f5_ordens where empresa_id=p_empresa and id=p_os and not excluida) then raise exception 'OS não encontrada'; end if;
  insert into public.f5_foto_objetos(empresa_id,os_id,caminho,bytes,largura,altura) values(p_empresa,p_os,p_caminho,p_bytes,p_largura,p_altura)
    on conflict(caminho) do nothing;
end $$;
create or replace function public.f5_fotos_portal(p_token text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t public.f5_tokens_publicos; assinada text; item record; saida jsonb:='[]'; falta_storage boolean:=to_regprocedure('storage.create_signed_url(text,text,integer)') is null;
begin
  t:=public.f5_token(p_token);
  for item in select caminho,bytes,largura,altura from public.f5_foto_objetos where empresa_id=t.empresa_id and os_id=t.os_id order by criado_em,caminho loop
    assinada:=null;
    if not falta_storage then
      execute 'select storage.create_signed_url($1,$2,$3)' into assinada using 'f5-fotos',item.caminho,3600;
    end if;
    saida:=saida||jsonb_build_object('url',assinada,'bytes',item.bytes,'largura',item.largura,'altura',item.altura);
  end loop;
  return jsonb_build_object('fotos',saida,'assinaturaDisponivel',not falta_storage);
end $$;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('f5-fotos','f5-fotos',false,5242880,array['image/jpeg'])
on conflict (id) do nothing;
drop policy if exists f5_fotos_equipe on storage.objects;
create policy f5_fotos_equipe on storage.objects for all to authenticated
  using (bucket_id='f5-fotos' and public.f5_papel((storage.foldername(name))[1]::uuid) is not null)
  with check (bucket_id='f5-fotos' and public.f5_papel((storage.foldername(name))[1]::uuid) is not null);

do $$ declare f record; begin
  for f in select p.oid::regprocedure assinatura from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('f5_ler_config','f5_salvar_config','f5_uso','f5_registrar_foto','f5_fotos_portal') loop
    execute format('revoke all on function %s from public, anon, authenticated',f.assinatura);
  end loop;
end $$;
grant execute on function public.f5_ler_config(uuid),public.f5_salvar_config(uuid,text,jsonb,bigint),public.f5_uso(uuid),public.f5_registrar_foto(uuid,uuid,text,integer,integer,integer) to authenticated;
grant execute on function public.f5_fotos_portal(text) to anon,authenticated;
commit;
