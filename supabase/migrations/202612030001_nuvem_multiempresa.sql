-- F5 Tec: armazenamento multiempresa. Não importa nem apaga dados do navegador.
-- Sem chaves secretas. Escritas somente por RPCs com auth.uid, papel e revisão.
begin;
create table public.f5_empresas (
  id uuid primary key default gen_random_uuid(), nome text not null check(length(trim(nome)) between 1 and 120),
  criado_em timestamptz not null default now()
);
create table public.f5_membros (
  empresa_id uuid not null references public.f5_empresas(id), usuario_id uuid not null references auth.users(id),
  papel text not null check(papel in ('administrador','tecnico','atendente')), ativo boolean not null default true,
  primary key(empresa_id,usuario_id)
);
create table public.f5_clientes (
  id uuid primary key default gen_random_uuid(), empresa_id uuid not null references public.f5_empresas(id), dados jsonb not null,
  unique(empresa_id,id), check(jsonb_typeof(dados)='object')
);
create table public.f5_aparelhos (
  id uuid primary key default gen_random_uuid(), empresa_id uuid not null references public.f5_empresas(id),
  cliente_id uuid not null, dados jsonb not null, unique(empresa_id,id),
  foreign key(empresa_id,cliente_id) references public.f5_clientes(empresa_id,id), check(jsonb_typeof(dados)='object')
);
create table public.f5_ordens (
  id uuid primary key default gen_random_uuid(), empresa_id uuid not null references public.f5_empresas(id),
  numero text not null check(numero ~ '^\d{4}-\d{4,10}$'), cliente_id uuid not null, aparelho_id uuid not null,
  revisao bigint not null default 1 check(revisao>0), dados jsonb not null, excluida boolean not null default false,
  atualizado_em timestamptz not null default now(), unique(empresa_id,id), unique(empresa_id,numero),
  foreign key(empresa_id,cliente_id) references public.f5_clientes(empresa_id,id),
  foreign key(empresa_id,aparelho_id) references public.f5_aparelhos(empresa_id,id), check(jsonb_typeof(dados)='object')
);
create table public.f5_itens (
  empresa_id uuid not null, os_id uuid not null, posicao integer not null check(posicao>=0), dados jsonb not null,
  primary key(os_id,posicao), foreign key(empresa_id,os_id) references public.f5_ordens(empresa_id,id)
);
create table public.f5_pagamentos (
  empresa_id uuid not null, os_id uuid primary key, dados jsonb not null default '{}',
  foreign key(empresa_id,os_id) references public.f5_ordens(empresa_id,id), check(jsonb_typeof(dados)='object')
);
create table public.f5_fotos (
  empresa_id uuid not null, os_id uuid primary key, dados jsonb not null default '{}',
  foreign key(empresa_id,os_id) references public.f5_ordens(empresa_id,id), check(jsonb_typeof(dados)='object')
);
create table public.f5_documentos (
  empresa_id uuid not null, os_id uuid primary key, dados jsonb not null default '{}',
  foreign key(empresa_id,os_id) references public.f5_ordens(empresa_id,id), check(jsonb_typeof(dados)='object')
);
create table public.f5_checklists (
  empresa_id uuid not null, os_id uuid primary key, dados jsonb not null default '{}',
  foreign key(empresa_id,os_id) references public.f5_ordens(empresa_id,id), check(jsonb_typeof(dados)='object')
);
create table public.f5_eventos_etapa (
  empresa_id uuid not null, os_id uuid not null, posicao integer not null, dados jsonb not null,
  primary key(os_id,posicao), foreign key(empresa_id,os_id) references public.f5_ordens(empresa_id,id)
);
create table public.f5_comentarios (
  id uuid primary key default gen_random_uuid(), empresa_id uuid not null, os_id uuid not null,
  visibilidade text not null check(visibilidade in ('interno','publico')), autor text not null check(autor in ('equipe','cliente')),
  texto text not null check(length(trim(texto)) between 1 and 2000), criado_em timestamptz not null default now(),
  foreign key(empresa_id,os_id) references public.f5_ordens(empresa_id,id)
);
create table public.f5_bases (
  empresa_id uuid not null references public.f5_empresas(id), tipo text not null check(tipo in ('catalogo','manuais','clientes')),
  revisao bigint not null default 1 check(revisao>0), dados jsonb not null default '[]', primary key(empresa_id,tipo),
  check(jsonb_typeof(dados)='array')
);
create table public.f5_sequencias (
  empresa_id uuid not null references public.f5_empresas(id), ano integer not null check(ano between 1900 and 9999),
  ultimo bigint not null check(ultimo between 0 and 9999999999), primary key(empresa_id,ano)
);
create table public.f5_tokens_publicos (
  hash bytea primary key, empresa_id uuid not null, os_id uuid not null, mostrar_valores boolean not null default false,
  expira_em timestamptz not null, revogado boolean not null default false,
  foreign key(empresa_id,os_id) references public.f5_ordens(empresa_id,id)
);
create table public.f5_respostas_orcamento (
  id uuid primary key default gen_random_uuid(), empresa_id uuid not null, os_id uuid not null, revisao bigint not null,
  decisao text not null check(decisao in ('aprovado','recusado')), nome text not null check(length(trim(nome)) between 1 and 200),
  criado_em timestamptz not null default now(), unique(os_id,revisao),
  foreign key(empresa_id,os_id) references public.f5_ordens(empresa_id,id)
);
create table public.f5_avaliacoes (
  empresa_id uuid not null, os_id uuid primary key, nota integer not null check(nota between 1 and 5),
  texto text not null check(length(texto)<=2000), criado_em timestamptz not null default now(),
  foreign key(empresa_id,os_id) references public.f5_ordens(empresa_id,id)
);

create table public.f5_mutacoes (
  empresa_id uuid not null references public.f5_empresas(id), operacao uuid not null, pedido_hash bytea not null,
  resultado jsonb not null, criado_em timestamptz not null default now(), primary key(empresa_id,operacao)
);

create function public.f5_papel(p_empresa uuid) returns text language sql stable security definer set search_path='' as $$
  select papel from public.f5_membros where empresa_id=p_empresa and usuario_id=auth.uid() and ativo
$$;
create function public.f5_exigir(p_empresa uuid, p_papeis text[]) returns text language plpgsql stable security definer set search_path='' as $$
declare papel text;
begin
  papel:=public.f5_papel(p_empresa);
  if papel is null or not(papel=any(p_papeis)) then raise exception 'Acesso negado' using errcode='42501'; end if;
  return papel;
end $$;
-- Remove credenciais e movimentos financeiros recursivamente do documento técnico.
-- Recebimentos/quitação ficam exclusivamente em f5_pagamentos, com RLS própria.
create function public.f5_limpar(p jsonb) returns jsonb language plpgsql immutable set search_path='' as $$
declare resultado jsonb; k text; v jsonb;
begin
  if jsonb_typeof(p)='object' then
    resultado:='{}';
    for k,v in select * from jsonb_each(p) loop
      if not(k=any(array['senha','senhaAbas','sequenciaPadrao','padrao','password','financeiro','recebimentos'])) then
        resultado:=resultado||jsonb_build_object(k,public.f5_limpar(v));
      end if;
    end loop;
    return resultado;
  elsif jsonb_typeof(p)='array' then
    select coalesce(jsonb_agg(public.f5_limpar(value)),'[]') into resultado from jsonb_array_elements(p);
    return resultado;
  end if;
  return p;
end $$;

-- Validação mínima também no backend; validação do navegador não é autorização.
create function public.f5_validar_documento(p jsonb) returns void language plpgsql immutable set search_path='' as $$
declare item jsonb; k text; bruto numeric; desconto numeric;
begin
  if jsonb_array_length(p->'registros')>5000 then raise exception 'Itens acima do limite'; end if;
  foreach k in array array['workflow','pagamento','fotos','checklist','triagem','operacao','termosSnapshot','evidencias','assinatura','financeiro'] loop
    if p ? k and jsonb_typeof(p->k) is distinct from 'object' then raise exception 'Seção inválida: %',k; end if;
  end loop;
  if p#>'{workflow,recebimentos}' is not null and jsonb_typeof(p#>'{workflow,recebimentos}') is distinct from 'array' then raise exception 'Recebimentos inválidos'; end if;
  if p#>'{operacao,eventosEtapa}' is not null and jsonb_typeof(p#>'{operacao,eventosEtapa}') is distinct from 'array' then raise exception 'Eventos inválidos'; end if;
  if p#>'{pagamento,total}' is not null then
    if jsonb_typeof(p#>'{pagamento,total}')<>'number' then raise exception 'Total inválido'; end if;
    if (p#>>'{pagamento,total}')::numeric<0 then raise exception 'Total negativo'; end if;
  end if;
  for item in select value from jsonb_array_elements(p->'registros') loop
    if jsonb_typeof(item) is distinct from 'object' or jsonb_typeof(item->'descricao') is distinct from 'string' or coalesce(item->>'categoria','') not in ('Peça','Serviço') or jsonb_typeof(item->'quantidade') is distinct from 'number' or jsonb_typeof(item->'valor') is distinct from 'number' then raise exception 'Item inválido'; end if;
    if (item->>'quantidade')::numeric<1 or (item->>'quantidade')::numeric<>trunc((item->>'quantidade')::numeric) or (item->>'valor')::numeric<0 then raise exception 'Quantidade/preço inválido'; end if;
    if item ? 'selecionado' and jsonb_typeof(item->'selecionado')<>'boolean' then raise exception 'Seleção de item inválida'; end if;
    if item ? 'desconto' then
      if jsonb_typeof(item->'desconto')<>'number' then raise exception 'Desconto inválido'; end if;
      desconto:=(item->>'desconto')::numeric; bruto:=round((item->>'quantidade')::numeric*(item->>'valor')::numeric*100)/100;
      if desconto<0 or desconto>bruto or desconto*100<>trunc(desconto*100) then raise exception 'Desconto inválido'; end if;
    end if;
  end loop;
end $$;
create function public.f5_preservar_pagamentos(anterior jsonb,novo jsonb) returns jsonb language plpgsql immutable set search_path='' as $$
declare item jsonb; f jsonb; n jsonb; original jsonb;
begin
  anterior:=coalesce(anterior,'{}');novo:=coalesce(novo,'{}');
  if anterior ? 'financeiro' and not(novo ? 'financeiro') then novo:=novo||jsonb_build_object('financeiro',anterior->'financeiro'); end if;
  for item in select value from jsonb_array_elements(coalesce(anterior->'recebimentos','[]')) loop
    if not exists(select 1 from jsonb_array_elements(coalesce(novo->'recebimentos','[]')) x where x.value=item) then raise exception 'Recebimentos anteriores são imutáveis; registre correção/estorno sem apagar o original'; end if;
  end loop;
  f:=anterior->'financeiro';n:=novo->'financeiro';
  if f is not null then
    for item in select value from jsonb_array_elements(coalesce(f->'correcoes','[]')) loop
      if not exists(select 1 from jsonb_array_elements(coalesce(n->'correcoes','[]')) x where x.value=item) then raise exception 'Correções financeiras anteriores são imutáveis'; end if;
    end loop;
    for item in select value from jsonb_array_elements(coalesce(f->'conciliacoesLegadas','[]')) loop
      if not exists(select 1 from jsonb_array_elements(coalesce(n->'conciliacoesLegadas','[]')) x where x.value=item) then raise exception 'Conciliações anteriores são imutáveis'; end if;
    end loop;
    if f ? 'quitacao' and ((f->'quitacao') is distinct from (n->'quitacao') or (f ? 'repasse' and (f->'repasse') is distinct from (n->'repasse'))) then
      original:=jsonb_build_object('versao',1,'quitacao',f->'quitacao')||case when f ? 'repasse' then jsonb_build_object('repasse',f->'repasse') else '{}'::jsonb end;
      if not exists(select 1 from jsonb_array_elements(coalesce(n->'correcoes','[]')) c where c.value->'anterior'=original and length(trim(c.value->>'motivo'))>=5 and c.value->>'id' is not null and c.value->>'registradoEm' is not null) then raise exception 'Quitação/repasse não pode ser apagado ou trocado sem correção com original e motivo'; end if;
    end if;
  end if;
  return novo;
end $$;

-- RLS em TODAS as tabelas. Sem DML direto para papéis de API, inclusive administrador.
do $$ declare tabela text; begin
  foreach tabela in array array['empresas','membros','clientes','aparelhos','ordens','itens','pagamentos','fotos','documentos','checklists','eventos_etapa','comentarios','bases','sequencias','tokens_publicos','respostas_orcamento','avaliacoes','mutacoes'] loop
    execute format('alter table public.f5_%I enable row level security',tabela);
    execute format('revoke all on public.f5_%I from public, anon, authenticated',tabela);
  end loop;
end $$;
create policy f5_empresa_leitura on public.f5_empresas for select to authenticated using(public.f5_papel(id) is not null);
create policy f5_membro_leitura on public.f5_membros for select to authenticated using(public.f5_papel(empresa_id)='administrador' or (usuario_id=auth.uid() and ativo));
do $$ declare tabela text; begin
  foreach tabela in array array['clientes','aparelhos','ordens','itens','fotos','documentos','checklists','eventos_etapa','comentarios','respostas_orcamento','avaliacoes'] loop
    execute format('create policy f5_equipe_leitura on public.f5_%I for select to authenticated using(public.f5_papel(empresa_id) is not null)',tabela);
    execute format('grant select on public.f5_%I to authenticated',tabela);
  end loop;
end $$;
create policy f5_pagamento_leitura on public.f5_pagamentos for select to authenticated using(public.f5_papel(empresa_id) in ('administrador','atendente'));
create policy f5_base_leitura on public.f5_bases for select to authenticated using(public.f5_papel(empresa_id)='administrador' or (tipo in ('catalogo','clientes') and public.f5_papel(empresa_id) is not null));
create policy f5_sequencia_leitura on public.f5_sequencias for select to authenticated using(public.f5_papel(empresa_id) is not null);
create policy f5_token_leitura on public.f5_tokens_publicos for select to authenticated using(public.f5_papel(empresa_id) in ('administrador','atendente'));
grant select on public.f5_empresas,public.f5_membros,public.f5_pagamentos,public.f5_bases,public.f5_sequencias,public.f5_tokens_publicos to authenticated;

create function public.f5_criar_empresa(p_nome text) returns uuid language plpgsql security definer set search_path='' as $$
declare id uuid;
begin
  if auth.uid() is null then raise exception 'Login necessário' using errcode='42501'; end if;
  if (select count(*) from public.f5_membros where usuario_id=auth.uid() and papel='administrador')>=10 then raise exception 'Limite de empresas atingido'; end if;
  insert into public.f5_empresas(nome) values(trim(p_nome)) returning f5_empresas.id into id;
  insert into public.f5_membros values(id,auth.uid(),'administrador',true);
  return id;
end $$;
create function public.f5_minhas_empresas() returns table(id uuid,nome text,papel text) language sql stable security definer set search_path='' as $$
  select e.id,e.nome,m.papel from public.f5_empresas e join public.f5_membros m on m.empresa_id=e.id where m.usuario_id=auth.uid() and m.ativo order by e.nome,e.id
$$;
create function public.f5_definir_membro(p_empresa uuid,p_usuario uuid,p_papel text,p_ativo boolean) returns void language plpgsql security definer set search_path='' as $$
begin
  perform public.f5_exigir(p_empresa,array['administrador']);
  -- Serializa alterações de papéis para não remover dois últimos admins ao mesmo tempo.
  perform 1 from public.f5_empresas where id=p_empresa for update;
  if exists(select 1 from public.f5_membros where empresa_id=p_empresa and usuario_id=p_usuario and papel='administrador' and ativo)
    and (p_papel<>'administrador' or not p_ativo)
    and (select count(*) from public.f5_membros where empresa_id=p_empresa and papel='administrador' and ativo)<=1 then
    raise exception 'A empresa precisa manter um administrador ativo';
  end if;
  insert into public.f5_membros values(p_empresa,p_usuario,p_papel,p_ativo)
    on conflict(empresa_id,usuario_id) do update set papel=excluded.papel,ativo=excluded.ativo;
end $$;
create function public.f5_reservar_numero(p_empresa uuid,p_ano integer) returns text language plpgsql security definer set search_path='' as $$
declare n bigint;
begin
  perform public.f5_exigir(p_empresa,array['administrador','atendente','tecnico']);
  insert into public.f5_sequencias values(p_empresa,p_ano,1) on conflict(empresa_id,ano) do update set ultimo=public.f5_sequencias.ultimo+1 returning ultimo into n;
  return p_ano::text||'-'||lpad(n::text,greatest(4,length(n::text)),'0');
end $$;

create function public.f5_gravar_os_interno(p_empresa uuid,p_os uuid,p_revisao bigint,p_dados jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare papel text; atual public.f5_ordens; cli uuid; ap uuid; ordem uuid; corpo jsonb:='{}'; limpo jsonb; documentos jsonb:='{}'; anteriores jsonb; k text; prox bigint; v_ano integer; v_seq bigint;
begin
  papel:=public.f5_exigir(p_empresa,array['administrador','tecnico','atendente']);
  if jsonb_typeof(p_dados) is distinct from 'object' or octet_length(p_dados::text)>52428800 then raise exception 'OS inválida ou acima de 50 MiB'; end if;
  if p_revisao is null or p_revisao<0 then raise exception 'Revisão inválida'; end if;
  if coalesce(p_dados->>'numero','') !~ '^\d{4}-\d{4,10}$' then raise exception 'Número de OS inválido'; end if;
  if jsonb_typeof(p_dados->'cliente') is distinct from 'object' or jsonb_typeof(p_dados->'aparelho') is distinct from 'object' or jsonb_typeof(p_dados->'registros') is distinct from 'array' then raise exception 'Cliente, aparelho e itens são necessários'; end if;
  if papel='tecnico' and ((p_dados ? 'financeiro') or jsonb_array_length(coalesce(p_dados#>'{workflow,recebimentos}','[]'))>0) then raise exception 'Técnico não grava Financeiro' using errcode='42501'; end if;
  if p_os is not null then select * into atual from public.f5_ordens where id=p_os and empresa_id=p_empresa for update; end if;
  if p_os is not null and atual.id is null then raise exception 'OS não encontrada' using errcode='42501'; end if;
  if (atual.id is null and p_revisao<>0) or (atual.id is not null and (atual.revisao<>p_revisao or atual.excluida)) then raise exception 'Conflito de revisão; nenhuma OS foi sobrescrita' using errcode='40001'; end if;
  perform public.f5_validar_documento(p_dados);
  limpo:=public.f5_limpar(p_dados);
  foreach k in array array['status','criadoEm','atualizadoEm','encerradoEm','entrega','checkout','diagnostico','diagnosticoSaida','comodato','preOrcamento','pagamento','termosAceitos','workflow','operacao','observacaoPDF'] loop
    if limpo ? k then corpo:=corpo||jsonb_build_object(k,limpo->k); end if;
  end loop;
  -- Eventos têm tabela vinculada; não duplicar no corpo.
  if corpo#>'{operacao,eventosEtapa}' is not null then corpo:=jsonb_set(corpo,'{operacao}',(corpo->'operacao')-'eventosEtapa'); end if;
  if atual.id is null then
    insert into public.f5_clientes(empresa_id,dados) values(p_empresa,limpo->'cliente') returning id into cli;
    insert into public.f5_aparelhos(empresa_id,cliente_id,dados) values(p_empresa,cli,limpo->'aparelho') returning id into ap;
    insert into public.f5_ordens(empresa_id,numero,cliente_id,aparelho_id,dados) values(p_empresa,p_dados->>'numero',cli,ap,corpo) returning id,revisao into ordem,prox;
  else
    if atual.numero<>p_dados->>'numero' then raise exception 'Número de OS existente não pode mudar'; end if;
    ordem:=atual.id; prox:=atual.revisao+1;
    update public.f5_clientes set dados=limpo->'cliente' where id=atual.cliente_id and empresa_id=p_empresa;
    update public.f5_aparelhos set dados=limpo->'aparelho' where id=atual.aparelho_id and empresa_id=p_empresa;
    update public.f5_ordens set dados=corpo,revisao=prox,atualizado_em=now() where id=ordem;
  end if;
  delete from public.f5_itens where os_id=ordem;
  insert into public.f5_itens select p_empresa,ordem,(ordinality-1)::integer,value from jsonb_array_elements(limpo->'registros') with ordinality;
  insert into public.f5_fotos values(p_empresa,ordem,coalesce(limpo->'fotos','{}')) on conflict(os_id) do update set dados=excluded.dados;
  foreach k in array array['assinatura','evidencias','termosSnapshot'] loop
    if limpo ? k then documentos:=documentos||jsonb_build_object(k,limpo->k); end if;
  end loop;
  -- Preservar snapshots originais na edição, inclusive por técnicos e mudanças de cadastro.
  select dados into anteriores from public.f5_documentos where os_id=ordem;
  anteriores:=coalesce(anteriores,'{}');
  foreach k in array array['assinatura','termosSnapshot'] loop
    if anteriores ? k then documentos:=documentos||jsonb_build_object(k,anteriores->k); end if;
  end loop;
  if anteriores ? 'evidencias' then documentos:=documentos||jsonb_build_object('evidencias',coalesce(documentos->'evidencias','{}')||(anteriores->'evidencias')); end if;
  insert into public.f5_documentos values(p_empresa,ordem,coalesce(documentos,'{}')) on conflict(os_id) do update set dados=excluded.dados;
  insert into public.f5_checklists values(p_empresa,ordem,jsonb_build_object('checklist',coalesce(limpo->'checklist','{}'),'triagem',coalesce(limpo->'triagem','{}'))) on conflict(os_id) do update set dados=excluded.dados;
  delete from public.f5_eventos_etapa where os_id=ordem;
  insert into public.f5_eventos_etapa select p_empresa,ordem,(ordinality-1)::integer,value from jsonb_array_elements(coalesce(limpo#>'{operacao,eventosEtapa}','[]')) with ordinality;
  if papel<>'tecnico' then
    insert into public.f5_pagamentos values(p_empresa,ordem,public.f5_preservar_pagamentos((select dados from public.f5_pagamentos where os_id=ordem),jsonb_strip_nulls(jsonb_build_object('financeiro',public.f5_limpar(p_dados->'financeiro'),'recebimentos',public.f5_limpar(coalesce(p_dados#>'{workflow,recebimentos}','[]')))))) on conflict(os_id) do update set dados=excluded.dados;
  end if;
  v_ano:=split_part(p_dados->>'numero','-',1)::integer; v_seq:=split_part(p_dados->>'numero','-',2)::bigint;
  insert into public.f5_sequencias values(p_empresa,v_ano,v_seq) on conflict(empresa_id,ano) do update set ultimo=greatest(public.f5_sequencias.ultimo,excluded.ultimo);
  return jsonb_build_object('id',ordem,'revisao',prox,'numero',p_dados->>'numero');
end $$;

-- Recibo de mutação garante retry seguro após perda da resposta de rede.
create function public.f5_salvar_os(p_empresa uuid,p_os uuid,p_revisao bigint,p_dados jsonb,p_mutacao uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare hash bytea; recibo public.f5_mutacoes; resultado jsonb;
begin
  perform public.f5_exigir(p_empresa,array['administrador','tecnico','atendente']);
  if p_mutacao is null then raise exception 'Identificador de operação necessário'; end if;
  hash:=sha256(convert_to(jsonb_build_object('os',p_os,'revisao',p_revisao,'dados',p_dados)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended(p_empresa::text||p_mutacao::text,0));
  select * into recibo from public.f5_mutacoes where empresa_id=p_empresa and operacao=p_mutacao;
  if recibo.operacao is not null then
    if recibo.pedido_hash<>hash then raise exception 'Identificador de operação reutilizado para outro conteúdo'; end if;
    return recibo.resultado;
  end if;
  resultado:=public.f5_gravar_os_interno(p_empresa,p_os,p_revisao,p_dados);
  insert into public.f5_mutacoes values(p_empresa,p_mutacao,hash,resultado,now());
  return resultado;
end $$;

create function public.f5_ler_ordens(p_empresa uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare papel text; resultado jsonb;
begin
  papel:=public.f5_exigir(p_empresa,array['administrador','tecnico','atendente']);
  select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'revisao',o.revisao,'excluida',o.excluida,'dados',
    o.dados||jsonb_build_object('numero',o.numero,'idInterno',o.id,'cliente',c.dados,'aparelho',a.dados,'registros',coalesce((select jsonb_agg(i.dados order by i.posicao) from public.f5_itens i where i.os_id=o.id),'[]'),'fotos',coalesce(f.dados,'{}'))||coalesce(d.dados,'{}')||coalesce(ch.dados,'{}')||
    case when o.dados ? 'operacao' then jsonb_build_object('operacao',(o.dados->'operacao')||jsonb_build_object('eventosEtapa',coalesce((select jsonb_agg(ev.dados order by ev.posicao) from public.f5_eventos_etapa ev where ev.os_id=o.id),'[]'))) else '{}'::jsonb end||
    case when papel<>'tecnico' then (coalesce(p.dados,'{}')-'recebimentos')||jsonb_build_object('workflow',coalesce(o.dados->'workflow','{}')||jsonb_build_object('recebimentos',coalesce(p.dados->'recebimentos','[]'))) else '{}'::jsonb end
  ) order by o.numero),'[]') into resultado
  from public.f5_ordens o join public.f5_clientes c on c.id=o.cliente_id join public.f5_aparelhos a on a.id=o.aparelho_id
  left join public.f5_fotos f on f.os_id=o.id left join public.f5_documentos d on d.os_id=o.id left join public.f5_checklists ch on ch.os_id=o.id left join public.f5_pagamentos p on p.os_id=o.id where o.empresa_id=p_empresa;
  return resultado;
end $$;
create function public.f5_excluir_os(p_empresa uuid,p_os uuid,p_revisao bigint) returns void language plpgsql security definer set search_path='' as $$
declare atual public.f5_ordens;
begin
  perform public.f5_exigir(p_empresa,array['administrador']);
  select * into atual from public.f5_ordens where empresa_id=p_empresa and id=p_os for update;
  if atual.id is null or atual.revisao is distinct from p_revisao then raise exception 'Conflito de revisão' using errcode='40001'; end if;
  if exists(select 1 from public.f5_pagamentos where os_id=p_os and ((dados ? 'financeiro') or jsonb_array_length(coalesce(dados->'recebimentos','[]'))>0)) then raise exception 'OS com histórico financeiro não pode ser excluída'; end if;
  update public.f5_ordens set excluida=true,revisao=revisao+1,atualizado_em=now() where id=p_os;
  update public.f5_tokens_publicos set revogado=true where os_id=p_os;
end $$;
create function public.f5_gravar_base_interno(p_empresa uuid,p_tipo text,p_revisao bigint,p_dados jsonb) returns bigint language plpgsql security definer set search_path='' as $$
declare atual public.f5_bases; prox bigint; item jsonb; novo_item jsonb;
begin
  perform public.f5_exigir(p_empresa,array['administrador']);
  perform 1 from public.f5_empresas where id=p_empresa for update;
  select * into atual from public.f5_bases where empresa_id=p_empresa and tipo=p_tipo for update;
  if p_revisao is null or p_revisao<>coalesce(atual.revisao,0) then raise exception 'Conflito de revisão' using errcode='40001'; end if;
  if jsonb_typeof(p_dados) is distinct from 'array' or octet_length(p_dados::text)>6000000 then raise exception 'Base inválida'; end if;
  if p_tipo='manuais' and atual.empresa_id is not null then
    for item in select value from jsonb_array_elements(atual.dados) loop
      select value into novo_item from jsonb_array_elements(p_dados) where value->>'id'=item->>'id';
      if novo_item is null or (novo_item is distinct from item and not coalesce((not(item ? 'correcao') and (novo_item-'correcao')=(item-'correcao') and length(trim(novo_item#>>'{correcao,motivo}'))>=5 and novo_item#>>'{correcao,id}' is not null and novo_item#>>'{correcao,registradoEm}' is not null),false)) then raise exception 'Lançamento manual anterior não pode ser apagado/trocado; registre correção com motivo'; end if;
    end loop;
  end if;
  prox:=coalesce(atual.revisao,0)+1;
  insert into public.f5_bases values(p_empresa,p_tipo,prox,public.f5_limpar(p_dados)) on conflict(empresa_id,tipo) do update set revisao=excluded.revisao,dados=excluded.dados;
  return prox;
end $$;
create function public.f5_salvar_base(p_empresa uuid,p_tipo text,p_revisao bigint,p_dados jsonb,p_mutacao uuid default gen_random_uuid()) returns bigint language plpgsql security definer set search_path='' as $$
declare hash bytea; recibo public.f5_mutacoes; resultado bigint;
begin
  perform public.f5_exigir(p_empresa,array['administrador']);
  if p_mutacao is null then raise exception 'Identificador de operação necessário'; end if;
  hash:=sha256(convert_to(jsonb_build_object('base',p_tipo,'revisao',p_revisao,'dados',p_dados)::text,'UTF8'));
  perform pg_advisory_xact_lock(hashtextextended(p_empresa::text||p_mutacao::text,0));
  select * into recibo from public.f5_mutacoes where empresa_id=p_empresa and operacao=p_mutacao;
  if recibo.operacao is not null then
    if recibo.pedido_hash<>hash then raise exception 'Identificador de operação reutilizado para outro conteúdo'; end if;
    return (recibo.resultado#>>'{}')::bigint;
  end if;
  resultado:=public.f5_gravar_base_interno(p_empresa,p_tipo,p_revisao,p_dados);
  insert into public.f5_mutacoes values(p_empresa,p_mutacao,hash,to_jsonb(resultado),now());
  return resultado;
end $$;
create function public.f5_comentar(p_empresa uuid,p_os uuid,p_texto text,p_interno boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare id uuid;
begin
  perform public.f5_exigir(p_empresa,array['administrador','tecnico','atendente']);
  if p_interno is null then raise exception 'Escolha explicitamente visibilidade interna ou pública'; end if;
  insert into public.f5_comentarios(empresa_id,os_id,visibilidade,autor,texto) values(p_empresa,p_os,case when p_interno then 'interno' else 'publico' end,'equipe',trim(p_texto)) returning f5_comentarios.id into id;
  return id;
end $$;

-- Atividade tem contrato próprio: comentários internos nunca são unidos ao documento da OS.
create function public.f5_ler_atividade(p_empresa uuid,p_os uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform public.f5_exigir(p_empresa,array['administrador','tecnico','atendente']);
  if not exists(select 1 from public.f5_ordens where empresa_id=p_empresa and id=p_os and not excluida) then raise exception 'OS não encontrada' using errcode='42501'; end if;
  return jsonb_build_object(
    'comentarios',coalesce((select jsonb_agg(jsonb_build_object('id',id,'visibilidade',visibilidade,'autor',autor,'texto',texto,'data',criado_em) order by criado_em,id) from public.f5_comentarios where empresa_id=p_empresa and os_id=p_os),'[]'),
    'respostas',coalesce((select jsonb_agg(jsonb_build_object('revisao',revisao,'decisao',decisao,'nome',nome,'data',criado_em) order by criado_em,id) from public.f5_respostas_orcamento where empresa_id=p_empresa and os_id=p_os),'[]'),
    'avaliacao',(select jsonb_build_object('nota',nota,'texto',texto,'data',criado_em) from public.f5_avaliacoes where empresa_id=p_empresa and os_id=p_os));
end $$;
create function public.f5_listar_membros(p_empresa uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  perform public.f5_exigir(p_empresa,array['administrador']);
  return coalesce((select jsonb_agg(jsonb_build_object('usuario',usuario_id,'papel',papel,'ativo',ativo) order by usuario_id) from public.f5_membros where empresa_id=p_empresa),'[]');
end $$;
create function public.f5_ler_base(p_empresa uuid,p_tipo text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if p_tipo in ('catalogo','clientes') then perform public.f5_exigir(p_empresa,array['administrador','tecnico','atendente']);
  elsif p_tipo='manuais' then perform public.f5_exigir(p_empresa,array['administrador']);
  else raise exception 'Tipo de base inválido'; end if;
  return coalesce((select jsonb_build_object('revisao',revisao,'dados',dados) from public.f5_bases where empresa_id=p_empresa and tipo=p_tipo),jsonb_build_object('revisao',0,'dados','[]'::jsonb));
end $$;

-- Tokens de alta entropia: só o hash é persistido. Anônimo não lê tabelas.
create function public.f5_criar_link(p_empresa uuid,p_os uuid,p_valores boolean,p_dias integer default 30) returns text language plpgsql security definer set search_path='' as $$
declare token text;
begin
  perform public.f5_exigir(p_empresa,array['administrador','atendente']);
  if p_dias is null or p_dias<1 or p_dias>90 then raise exception 'Validade de 1 a 90 dias'; end if;
  if not exists(select 1 from public.f5_ordens where empresa_id=p_empresa and id=p_os and not excluida) then raise exception 'OS não encontrada'; end if;
  token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
  insert into public.f5_tokens_publicos values(sha256(convert_to(token,'UTF8')),p_empresa,p_os,p_valores,now()+make_interval(days=>p_dias),false);
  return token;
end $$;
create function public.f5_revogar_links(p_empresa uuid,p_os uuid) returns void language plpgsql security definer set search_path='' as $$
begin
  perform public.f5_exigir(p_empresa,array['administrador','atendente']);
  update public.f5_tokens_publicos set revogado=true where empresa_id=p_empresa and os_id=p_os;
end $$;
create function public.f5_token(p_token text) returns public.f5_tokens_publicos language plpgsql stable security definer set search_path='' as $$
declare t public.f5_tokens_publicos;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then raise exception 'Link inválido ou expirado' using errcode='42501'; end if;
  select * into t from public.f5_tokens_publicos where hash=sha256(convert_to(p_token,'UTF8')) and not revogado and expira_em>now();
  if t.hash is null or not exists(select 1 from public.f5_ordens where id=t.os_id and not excluida) then raise exception 'Link inválido ou expirado' using errcode='42501'; end if;
  return t;
end $$;
create function public.f5_portal(p_token text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t public.f5_tokens_publicos; o public.f5_ordens; ap jsonb; resultado jsonb; termos jsonb;
begin
  t:=public.f5_token(p_token); select * into o from public.f5_ordens where id=t.os_id;
  select dados into ap from public.f5_aparelhos where id=o.aparelho_id;
  select dados->'termosSnapshot' into termos from public.f5_documentos where os_id=o.id;
  if jsonb_typeof(termos)='object' then termos:=jsonb_build_object('versao',termos->>'versao','capturadoEm',termos->>'capturadoEm','texto',termos->>'texto'); else termos:=null; end if;
  resultado:=jsonb_build_object('numero',o.numero,'revisao',o.revisao,'status',o.dados->>'status','aparelho',jsonb_build_object('tipo',ap->>'tipo','marca',ap->>'marca','modelo',ap->>'modelo','cor',ap->>'cor'),'termos',termos,
    'comentarios',coalesce((select jsonb_agg(jsonb_build_object('texto',c.texto,'autor',c.autor,'data',c.criado_em) order by c.criado_em,c.id) from public.f5_comentarios c where c.os_id=o.id and c.visibilidade='publico'),'[]'),
    'itens',coalesce((select jsonb_agg(jsonb_build_object('descricao',i.dados->>'descricao','quantidade',i.dados->'quantidade')||case when t.mostrar_valores then jsonb_build_object('valor',i.dados->'valor','desconto',i.dados->'desconto') else '{}'::jsonb end order by i.posicao) from public.f5_itens i where i.os_id=o.id and (i.dados->>'selecionado' is distinct from 'false')),'[]'),
    'resposta', (select jsonb_build_object('decisao',r.decisao,'nome',r.nome,'data',r.criado_em,'revisao',r.revisao) from public.f5_respostas_orcamento r where r.os_id=o.id order by r.criado_em desc limit 1),
    'avaliacao',(select jsonb_build_object('nota',a.nota,'texto',a.texto) from public.f5_avaliacoes a where a.os_id=o.id));
  if t.mostrar_valores then resultado:=resultado||jsonb_build_object('total',o.dados#>'{pagamento,total}'); end if;
  return resultado;
end $$;
create function public.f5_responder_orcamento(p_token text,p_revisao bigint,p_decisao text,p_nome text) returns void language plpgsql security definer set search_path='' as $$
declare t public.f5_tokens_publicos; o public.f5_ordens; anterior public.f5_respostas_orcamento;
begin
  t:=public.f5_token(p_token);
  select * into o from public.f5_ordens where id=t.os_id for update;
  if not t.mostrar_valores then raise exception 'Aprovação exige orçamento com valores visíveis'; end if;
  if o.revisao is distinct from p_revisao then raise exception 'Orçamento mudou; atualize antes de responder' using errcode='40001'; end if;
  if coalesce(o.dados->>'status','') not in ('Em Orçamento','Orçamento Final Enviado') then raise exception 'OS não está aguardando resposta de orçamento'; end if;
  select * into anterior from public.f5_respostas_orcamento where os_id=o.id and revisao=p_revisao;
  if anterior.id is not null then
    if anterior.decisao=p_decisao and anterior.nome=trim(p_nome) then return; end if;
    raise exception 'Esta versão já tem resposta; solicite revisão à assistência';
  end if;
  insert into public.f5_respostas_orcamento(empresa_id,os_id,revisao,decisao,nome) values(t.empresa_id,t.os_id,p_revisao,p_decisao,trim(p_nome));
  -- Resposta é evento próprio: não cria pagamento/repasse nem pula guardas técnicas.
end $$;
create function public.f5_comentar_portal(p_token text,p_texto text) returns void language plpgsql security definer set search_path='' as $$
declare t public.f5_tokens_publicos;
begin
  t:=public.f5_token(p_token);
  perform 1 from public.f5_ordens where id=t.os_id for update;
  if (select count(*) from public.f5_comentarios where os_id=t.os_id and autor='cliente' and criado_em>now()-interval '1 hour')>=10 then raise exception 'Limite de comentários por hora atingido'; end if;
  insert into public.f5_comentarios(empresa_id,os_id,visibilidade,autor,texto) values(t.empresa_id,t.os_id,'publico','cliente',trim(p_texto));
end $$;
create function public.f5_avaliar(p_token text,p_nota integer,p_texto text) returns void language plpgsql security definer set search_path='' as $$
declare t public.f5_tokens_publicos;
begin
  t:=public.f5_token(p_token);
  if not exists(select 1 from public.f5_ordens where id=t.os_id and dados->>'status' in ('Concluído','Entregue','Cancelado','Sem Reparo')) then raise exception 'Avaliação disponível após encerramento'; end if;
  insert into public.f5_avaliacoes values(t.empresa_id,t.os_id,p_nota,p_texto,now()) on conflict(os_id) do nothing;
end $$;

-- Revoga EXECUTE padrão inclusive dos auxiliares SECURITY DEFINER.
do $$ declare f record; begin
  for f in select p.oid::regprocedure assinatura from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'f5\_%' escape '\' loop
    execute format('revoke all on function %s from public, anon, authenticated',f.assinatura);
  end loop;
end $$;
grant execute on function public.f5_ler_atividade(uuid,uuid),public.f5_listar_membros(uuid),public.f5_ler_base(uuid,text),public.f5_papel(uuid),public.f5_criar_empresa(text),public.f5_minhas_empresas(),public.f5_definir_membro(uuid,uuid,text,boolean),public.f5_reservar_numero(uuid,integer),public.f5_salvar_os(uuid,uuid,bigint,jsonb,uuid),public.f5_ler_ordens(uuid),public.f5_excluir_os(uuid,uuid,bigint),public.f5_salvar_base(uuid,text,bigint,jsonb,uuid),public.f5_comentar(uuid,uuid,text,boolean),public.f5_criar_link(uuid,uuid,boolean,integer),public.f5_revogar_links(uuid,uuid) to authenticated;
grant execute on function public.f5_portal(text),public.f5_responder_orcamento(text,bigint,text,text),public.f5_comentar_portal(text,text),public.f5_avaliar(text,integer,text) to anon,authenticated;
commit;
