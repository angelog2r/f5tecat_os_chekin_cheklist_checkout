-- F5 Tec: complementos do modo sombra (plano FREE).
-- Configurações por empresa, índices de busca, painel de uso, metadados de
-- fotos em bucket privado com URL assinada curta. Sem acesso anônimo a
-- tabelas: o link público continua somente pelas RPCs de token validado.
begin;

create table public.f5_configuracoes (
  empresa_id uuid not null references public.f5_empresas(id),
  chave text not null check(chave ~ '^[a-z0-9_]{1,40}$'),
  valor jsonb not null,
  revisao bigint not null default 1 check(revisao>0),
  atualizado_em timestamptz not null default now(),
  primary key(empresa_id,chave),
  check(jsonb_typeof(valor) in ('object','array','string','number','boolean'))
);

-- Metadados das cópias comprimidas no bucket privado. O fluxo de captura e a
-- foto original permanecem no dispositivo; aqui só a cópia da nuvem.
create table public.f5_foto_objetos (
  empresa_id uuid not null,
  os_id uuid not null,
  caminho text primary key check(caminho ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{64}\.jpg$'),
  bytes integer not null check(bytes between 1 and 5242880),
  largura integer check(largura between 1 and 20000),
  altura integer check(altura between 1 and 20000),
  criado_em timestamptz not null default now(),
  foreign key(empresa_id,os_id) references public.f5_ordens(empresa_id,id)
);

-- Índices de busca para lista de OS, busca de clientes, financeiro e relatórios.
create index f5_ordens_atualizado_em on public.f5_ordens(empresa_id, atualizado_em desc);
create index f5_ordens_status on public.f5_ordens(empresa_id, ((dados->>'status')));
create index f5_clientes_nome on public.f5_clientes(empresa_id, ((dados->>'nome')));
create index f5_clientes_telefone on public.f5_clientes(empresa_id, ((dados->>'telefone')));
create index f5_clientes_cpf on public.f5_clientes(empresa_id, ((dados->>'cpf')));
create index f5_foto_objetos_os on public.f5_foto_objetos(empresa_id, os_id);
create index f5_eventos_etapa_os on public.f5_eventos_etapa(os_id, posicao);
create index f5_comentarios_os on public.f5_comentarios(os_id, criado_em);
create index f5_tokens_expira_em on public.f5_tokens_publicos(expira_em) where not revogado;

-- RLS nas tabelas novas; nenhum DML direto nem leitura anônima.
do $$ declare tabela text; begin
  foreach tabela in array array['configuracoes','foto_objetos'] loop
    execute format('alter table public.f5_%I enable row level security',tabela);
    execute format('revoke all on public.f5_%I from public, anon, authenticated',tabela);
    execute format('create policy f5_equipe_leitura on public.f5_%I for select to authenticated using(public.f5_papel(empresa_id) is not null)',tabela);
    execute format('grant select on public.f5_%I to authenticated',tabela);
  end loop;
end $$;

create function public.f5_ler_config(p_empresa uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(chave,valor),'{}'::jsonb) from public.f5_configuracoes
    where empresa_id=p_empresa and public.f5_papel(p_empresa) is not null
$$;
create function public.f5_salvar_config(p_empresa uuid,p_chave text,p_valor jsonb,p_revisao bigint) returns bigint language plpgsql security definer set search_path='' as $$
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

-- Painel de uso do plano FREE: banco, storage, contagens e alertas antes dos limites.
create function public.f5_uso(p_empresa uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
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

create function public.f5_registrar_foto(p_empresa uuid,p_os uuid,p_caminho text,p_bytes integer,p_largura integer,p_altura integer) returns void language plpgsql security definer set search_path='' as $$
begin
  perform public.f5_exigir(p_empresa,array['administrador','tecnico','atendente']);
  if p_caminho is null or p_caminho !~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f]{64}\.jpg$' then raise exception 'Caminho de foto inválido'; end if;
  if not exists(select 1 from public.f5_ordens where empresa_id=p_empresa and id=p_os and not excluida) then raise exception 'OS não encontrada'; end if;
  insert into public.f5_foto_objetos(empresa_id,os_id,caminho,bytes,largura,altura) values(p_empresa,p_os,p_caminho,p_bytes,p_largura,p_altura)
    on conflict(caminho) do nothing;
end $$;

-- Link público: fotos daquela OS, só por URL assinada curta. Sem token válido
-- (ou sem storage), nada é devolvido. O bucket é privado.
create function public.f5_fotos_portal(p_token text) returns jsonb language plpgsql stable security definer set search_path='' as $$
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

-- Bucket privado das cópias comprimidas. Limites do plano FREE respeitados.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('f5-fotos','f5-fotos',false,5242880,array['image/jpeg'])
on conflict (id) do nothing;
create policy f5_fotos_equipe on storage.objects for all to authenticated
  using (bucket_id='f5-fotos' and public.f5_papel((storage.foldername(name))[1]::uuid) is not null)
  with check (bucket_id='f5-fotos' and public.f5_papel((storage.foldername(name))[1]::uuid) is not null);

-- Endurece SOMENTE as funções novas desta migration. As permissões já
-- existentes (equipe e portal) permanecem exatamente como a base definiu:
-- anon segue somente pelas RPCs de token validado, mais as fotos por URL
-- assinada curta desta OS.
do $$ declare f record; begin
  for f in select p.oid::regprocedure assinatura from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname in ('f5_ler_config','f5_salvar_config','f5_uso','f5_registrar_foto','f5_fotos_portal') loop
    execute format('revoke all on function %s from public, anon, authenticated',f.assinatura);
  end loop;
end $$;
grant execute on function public.f5_ler_config(uuid),public.f5_salvar_config(uuid,text,jsonb,bigint),public.f5_uso(uuid),public.f5_registrar_foto(uuid,uuid,text,integer,integer,integer) to authenticated;
grant execute on function public.f5_fotos_portal(text) to anon,authenticated;
commit;
