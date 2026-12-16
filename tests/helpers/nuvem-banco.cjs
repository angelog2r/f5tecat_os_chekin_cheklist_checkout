const { PGlite } = require("@electric-sql/pglite");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
async function criarBancoNuvem() {
  const db = new PGlite();
  await db.exec(
    "create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;",
  );
  // Shim do Storage do Supabase: o bucket privado e as URLs assinadas são
  // testados por simulação, com a mesma assinatura chamada pelas migrations.
  await db.exec(
    "create schema storage; create table storage.buckets(id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]); create table storage.objects(id uuid default gen_random_uuid() primary key, bucket_id text, name text, path_tokens text[], metadata jsonb, created_at timestamptz default now()); alter table storage.objects enable row level security; create or replace function storage.foldername(p_name text) returns text[] language sql immutable as $$ select (string_to_array(p_name,'/'))[1:array_length(string_to_array(p_name,'/'),1)-1] $$; create or replace function storage.create_signed_url(p_bucket text, p_name text, p_seconds integer) returns text language sql as $$ select '/object/sign/'||p_bucket||'/'||p_name||'?token='||encode(sha256((p_bucket||p_name||p_seconds)::bytea),'hex') $$;",
  );
  await db.exec(
    fs.readFileSync(
      "supabase/migrations/202612030001_nuvem_multiempresa.sql",
      "utf8",
    ),
  );
  await db.exec(
    fs.readFileSync(
      "supabase/migrations/202612160001_nuvem_sombra.sql",
      "utf8",
    ),
  );
  const usuario = randomUUID();
  await db.query("insert into auth.users values($1)", [usuario]);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    usuario,
  ]);
  await db.exec("set role authenticated");
  const empresa = (
    await db.query(
      "select public.f5_criar_empresa('Empresa QA de sincronização') id",
    )
  ).rows[0].id;
  const argumentos = {
    f5_ler_base: ["p_empresa", "p_tipo"],
    f5_salvar_base: [
      "p_empresa",
      "p_tipo",
      "p_revisao",
      "p_dados",
      "p_mutacao",
    ],
    f5_ler_ordens: ["p_empresa"],
    f5_excluir_os: ["p_empresa", "p_os", "p_revisao"],
    f5_criar_link: ["p_empresa", "p_os", "p_valores", "p_dias"],
    f5_portal: ["p_token"],
    f5_revogar_links: ["p_empresa", "p_os"],
    f5_comentar: ["p_empresa", "p_os", "p_texto", "p_interno"],
    f5_comentar_portal: ["p_token", "p_texto"],
    f5_responder_orcamento: ["p_token", "p_revisao", "p_decisao", "p_nome"],
    f5_ler_atividade: ["p_empresa", "p_os"],
    f5_avaliar: ["p_token", "p_nota", "p_texto"],
    f5_salvar_os: ["p_empresa", "p_os", "p_revisao", "p_dados", "p_mutacao"],
    f5_ler_config: ["p_empresa"],
    f5_salvar_config: ["p_empresa", "p_chave", "p_valor", "p_revisao"],
    f5_uso: ["p_empresa"],
    f5_registrar_foto: [
      "p_empresa",
      "p_os",
      "p_caminho",
      "p_bytes",
      "p_largura",
      "p_altura",
    ],
    f5_fotos_portal: ["p_token"],
  };
  const api = {
    projeto: "https://abcdefghijklmnopqrst.supabase.co",
    usuario: () => ({ id: usuario }),
    async rpc(nome, args) {
      if (nome === "f5_minhas_empresas")
        return (await db.query("select * from public.f5_minhas_empresas()"))
          .rows;
      if (!argumentos[nome]) throw new Error("RPC de teste não prevista");
      const chaves = argumentos[nome];
      return (
        await db.query(
          `select public.${nome}(${chaves.map((_, i) => "$" + (i + 1)).join(",")}) r`,
          chaves.map((k) => args[k]),
        )
      ).rows[0].r;
    },
  };
  // Aceite sem login: qualquer papel não autenticado vira `anon`, com o mesmo
  // resultado de quem chama o PostgREST só com a chave pública do projeto.
  async function semLogin() {
    await db.query("reset role");
    await db.query("select set_config('request.jwt.claim.sub','',false)");
    await db.exec("set role anon");
  }
  async function comLogin() {
    await db.query("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      usuario,
    ]);
    await db.exec("set role authenticated");
  }
  return { db, empresa, api, usuario, semLogin, comLogin };
}
module.exports = { criarBancoNuvem };
