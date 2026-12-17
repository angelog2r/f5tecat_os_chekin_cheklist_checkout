const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { PGlite } = require("@electric-sql/pglite");
const { randomUUID } = require("node:crypto");

// Simula a base REAL conferida em 2026-12-16: somente a multiempresa aplicada
// (18 tabelas f5_*, f5_papel/f5_exigir presentes, f5_e_membro ausente). O
// arquivo único de ativação precisa funcionar nela e ser idempotente.
async function baseReal() {
  const db = new PGlite();
  await db.exec(
    "create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;",
  );
  await db.exec(
    "create schema storage; create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]); create table storage.objects(id uuid default gen_random_uuid() primary key, bucket_id text, name text, path_tokens text[], metadata jsonb, created_at timestamptz default now()); alter table storage.objects enable row level security; create or replace function storage.foldername(p_name text) returns text[] language sql immutable as $$ select (string_to_array(p_name,'/'))[1:array_length(string_to_array(p_name,'/'),1)-1] $$; create or replace function storage.create_signed_url(p_bucket text, p_name text, p_seconds integer) returns text language sql as $$ select '/object/sign/'||p_bucket||'/'||p_name||'?token='||encode(sha256((p_bucket||p_name||p_seconds)::bytea),'hex') $$;",
  );
  await db.exec(
    fs.readFileSync(
      "supabase/migrations/202612030001_nuvem_multiempresa.sql",
      "utf8",
    ),
  );
  return db;
}
const ATIVACAO = "supabase/migrations/202612160002_nuvem_ativacao.sql";

test("ativação única cria o que falta na base real e é idempotente", async () => {
  const db = await baseReal();
  // Estado anterior (evidência de 2026-12-16): 18 tabelas; f5_e_membro ausente.
  const antes = await db.query(
    "select count(*)::int n from information_schema.tables where table_schema='public' and table_name like 'f5_%'",
  );
  assert.equal(antes.rows[0].n, 18);
  assert.equal(
    (
      await db.query(
        "select count(*)::int n from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname='f5_e_membro'",
      )
    ).rows[0].n,
    0,
  );
  const sql = fs.readFileSync(ATIVACAO, "utf8");
  await db.exec(sql); // 1ª aplicação
  await db.exec(sql); // 2ª aplicação: idempotente
  const helpers = (
    await db.query(
      "select p.proname, pg_get_function_identity_arguments(p.oid) args from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('f5_e_membro','f5_papel','f5_exigir') order by 1,2",
    )
  ).rows;
  assert.deepEqual(helpers, [
    { proname: "f5_e_membro", args: "p_empresa uuid" },
    { proname: "f5_exigir", args: "p_empresa uuid, p_papeis text[]" },
    { proname: "f5_papel", args: "p_empresa uuid" },
  ]);
  const tabelas = (
    await db.query(
      "select table_name from information_schema.tables where table_schema='public' and table_name in ('f5_whatsapp_config','f5_whatsapp_consentimentos','f5_whatsapp_fila','f5_configuracoes','f5_foto_objetos') order by 1",
    )
  ).rows.map((r) => r.table_name);
  assert.equal(tabelas.length, 5);
  const policies = (
    await db.query(
      "select policyname, tablename from pg_policies where policyname in ('f5_wa_config_leitura','f5_wa_consentimento_leitura','f5_wa_fila_leitura','f5_equipe_leitura','f5_fotos_equipe') order by 2,1",
    )
  ).rows;
  assert.ok(policies.length >= 6, JSON.stringify(policies));
  const gatilho = (
    await db.query(
      "select count(*)::int n from pg_trigger where tgname='f5_whatsapp_pronto' and not tgisinternal",
    )
  ).rows[0].n;
  assert.equal(gatilho, 1);
  const bucket = (
    await db.query("select id, public from storage.buckets where id='f5-fotos'")
  ).rows;
  assert.deepEqual(bucket, [{ id: "f5-fotos", public: false }]);
  // Nada de leitura anônima direta; fila nasce vazia.
  await db.exec("set role anon");
  await assert.rejects(
    () => db.query("select * from public.f5_whatsapp_fila"),
    /permission denied|Acesso negado/,
  );
  await db.close();
});

test("fila de mensagens e sombra funcionam após a ativação", async () => {
  const db = await baseReal();
  await db.exec(fs.readFileSync(ATIVACAO, "utf8"));
  const usuario = randomUUID();
  await db.query("insert into auth.users values($1)", [usuario]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    usuario,
  ]);
  await db.exec("set role authenticated");
  const empresa = (
    await db.query(
      "select public.f5_criar_empresa('Empresa QA de ativação') id",
    )
  ).rows[0].id;
  // f5_e_membro confere participação ativa.
  const membro = (await db.query("select public.f5_e_membro($1) ok", [empresa]))
    .rows[0].ok;
  assert.equal(membro, true);
  // Configuração por revisão (modo sombra).
  const revisao = (
    await db.query(
      "select public.f5_salvar_config($1,'modelo_mensagens',$2,0) r",
      [empresa, JSON.stringify({ modelo: "qa" })],
    )
  ).rows[0].r;
  assert.equal(revisao, 1);
  // Fila: nasce vazia (sem lançamento automático sem consentimento).
  const fila = (
    await db.query(
      "select coalesce(jsonb_agg(estado),'[]'::jsonb) e from public.f5_whatsapp_fila where empresa_id=$1",
      [empresa],
    )
  ).rows[0].e;
  assert.deepEqual(fila, []);
  await db.close();
});
