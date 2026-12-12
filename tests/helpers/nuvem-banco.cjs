const { PGlite } = require("@electric-sql/pglite");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
async function criarBancoNuvem() {
  const db = new PGlite();
  await db.exec(
    "create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to authenticated;",
  );
  await db.exec(
    fs.readFileSync(
      "supabase/migrations/202612030001_nuvem_multiempresa.sql",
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
  return { db, empresa, api, usuario };
}
module.exports = { criarBancoNuvem };
