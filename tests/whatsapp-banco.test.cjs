const test = require("node:test"),
  assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto"),
  fs = require("node:fs");
const { criarBancoNuvem } = require("./helpers/nuvem-banco.cjs");
test("outbox PostgreSQL: desativado, consentimento, RLS, dedupe, leases e sem reenvio ambíguo", async (t) => {
  const { db, empresa, usuario } = await criarBancoNuvem();
  t.after(() => db.close());
  await db.exec("reset role; create role service_role;");
  await db.exec(
    fs.readFileSync(
      "supabase/migrations/202612030002_whatsapp_outbox.sql",
      "utf8",
    ),
  );
  const outro = randomUUID();
  await db.query("insert into auth.users values($1)", [outro]);
  const como = async (id = usuario, role = "authenticated") => {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      id || "",
    ]);
    await db.exec("set role " + role);
  };
  const rpc = async (sql, args = []) => (await db.query(sql, args)).rows[0]?.r;
  await como();
  const dados = {
    numero: "2026-9901",
    status: "Em Análise",
    cliente: { nome: "Cliente QA", telefone: "(51) 99999-0000" },
    aparelho: { tipo: "Smartphone" },
    registros: [],
  };
  const os = await rpc("select public.f5_salvar_os($1,null,0,$2,$3) r", [
    empresa,
    dados,
    randomUUID(),
  ]);
  // Guardar o contrato de retorno do banco real.
  const osId = os.id;
  assert.ok(osId);
  const mudar = async (status) => {
    await db.exec("reset role");
    await db.query(
      "update public.f5_ordens set dados=jsonb_set(dados,'{status}',to_jsonb($2::text)) where id=$1",
      [osId, status],
    );
    await como();
  };
  const contar = async () =>
    Number(
      (await db.query("select count(*) n from public.f5_whatsapp_fila")).rows[0]
        .n,
    );
  await mudar("Check-out Concluído");
  assert.equal(await contar(), 0);
  await db.query(
    "select public.f5_configurar_whatsapp($1,true,'os_pronta_qa','pt_BR')",
    [empresa],
  );
  await mudar("Em Análise");
  await mudar("Check-out Concluído");
  assert.equal(await contar(), 0);
  await assert.rejects(
    db.query(
      "select public.f5_consentir_whatsapp($1,$2,'+5551888880000',true,'Autorização fictícia')",
      [empresa, osId],
    ),
    /telefone/,
  );
  await db.query(
    "select public.f5_consentir_whatsapp($1,$2,'+5551999990000',true,'Autorização fictícia')",
    [empresa, osId],
  );
  await mudar("Em Análise");
  await mudar("Check-out Concluído");
  await mudar("Agendamento de Entrega");
  assert.equal(await contar(), 1);
  const operacional = await rpc("select public.f5_ler_whatsapp($1,$2) r", [
    empresa,
    osId,
  ]);
  assert.equal(operacional.ativo, true);
  assert.equal(operacional.consentimento.ativo, true);
  assert.equal(operacional.fila.estado, "pendente");
  await assert.rejects(
    db.query(
      "insert into public.f5_whatsapp_config values($1,true,'indevido','pt_BR',now())",
      [empresa],
    ),
    /permission denied/,
  );
  await assert.rejects(
    db.query("select public.f5_whatsapp_reservar()"),
    /permission denied/,
  );
  await como(outro);
  assert.equal(await contar(), 0);
  await assert.rejects(
    db.query("select public.f5_ler_whatsapp($1,$2)", [empresa, osId]),
    /Acesso/,
  );
  await assert.rejects(
    db.query(
      "select public.f5_configurar_whatsapp($1,false,'os_pronta_qa','pt_BR')",
      [empresa],
    ),
    /Acesso/,
  );
  await como();
  await db.query("select public.f5_definir_membro($1,$2,'tecnico',true)", [
    empresa,
    outro,
  ]);
  await como(outro);
  await assert.rejects(
    db.query("select public.f5_ler_whatsapp($1,$2)", [empresa, osId]),
    /Acesso/,
  );
  await assert.rejects(
    db.query(
      "select public.f5_consentir_whatsapp($1,$2,'+5551999990000',true,'QA')",
      [empresa, osId],
    ),
    /Acesso/,
  );
  await como(null, "anon");
  await assert.rejects(
    db.query("select * from public.f5_whatsapp_consentimentos"),
    /permission denied/,
  );
  await como(null, "service_role");
  const fila = await rpc("select public.f5_whatsapp_reservar() r");
  assert.equal(fila.length, 1);
  assert.equal((await rpc("select public.f5_whatsapp_reservar() r")).length, 0);
  await assert.rejects(
    db.query("select public.f5_whatsapp_finalizar($1,$2,'aceito','wamid.QA')", [
      fila[0].id,
      randomUUID(),
    ]),
    /Reserva inválida/,
  );
  await db.query("select public.f5_whatsapp_finalizar($1,$2,'retentar',null)", [
    fila[0].id,
    fila[0].lease,
  ]);
  assert.equal((await rpc("select public.f5_whatsapp_reservar() r")).length, 0);
  await db.exec(
    "reset role; update public.f5_whatsapp_fila set proxima_em=now()-interval '1 minute'; set role service_role;",
  );
  const retry = (await rpc("select public.f5_whatsapp_reservar() r"))[0];
  assert.notEqual(retry.lease, fila[0].lease);
  await db.exec(
    "reset role; update public.f5_whatsapp_fila set reservado_em=now()-interval '6 minutes'; set role service_role;",
  );
  assert.equal((await rpc("select public.f5_whatsapp_reservar() r")).length, 0);
  await db.exec("reset role");
  assert.equal(
    (await db.query("select estado from public.f5_whatsapp_fila")).rows[0]
      .estado,
    "incerto",
  );
  await como();
  await mudar("Em Análise");
  await mudar("Concluído");
  assert.equal(await contar(), 1);
  // Outro atendimento: revogação cancela pendente antes de reservar.
  dados.numero = "2026-9902";
  const os2 = await rpc("select public.f5_salvar_os($1,null,0,$2,$3) r", [
    empresa,
    dados,
    randomUUID(),
  ]);
  await db.query(
    "select public.f5_consentir_whatsapp($1,$2,'+5551999990000',true,'Autorização fictícia')",
    [empresa, os2.id],
  );
  await db.exec("reset role");
  await db.query(
    "update public.f5_ordens set dados=jsonb_set(dados,'{status}','\"Concluído\"') where id=$1",
    [os2.id],
  );
  // Mesmo com troca de telefone no cadastro, precisa poder revogar o consentimento antigo.
  await db.query(
    "update public.f5_clientes set dados=jsonb_set(dados,'{telefone}','\"(51) 98888-0000\"') where id=(select cliente_id from public.f5_ordens where id=$1)",
    [os2.id],
  );
  await como();
  await db.query(
    "select public.f5_consentir_whatsapp($1,$2,'+5551999990000',false,'Revogação fictícia')",
    [empresa, os2.id],
  );
  await como(null, "service_role");
  assert.equal((await rpc("select public.f5_whatsapp_reservar() r")).length, 0);
  await db.exec("reset role");
  assert.equal(
    (
      await db.query(
        "select estado from public.f5_whatsapp_fila where os_id=$1",
        [os2.id],
      )
    ).rows[0].estado,
    "cancelado",
  );
});

test("migração remove grants padrão de tabelas e mantém acesso do worker somente por RPC", async (t) => {
  const { db } = await criarBancoNuvem();
  t.after(() => db.close());
  await db.exec(
    "reset role; create role service_role; alter default privileges in schema public grant all on tables to public, anon, authenticated, service_role;",
  );
  await db.exec(
    fs.readFileSync(
      "supabase/migrations/202612030002_whatsapp_outbox.sql",
      "utf8",
    ),
  );
  const tabelas = [
    "f5_whatsapp_config",
    "f5_whatsapp_consentimentos",
    "f5_whatsapp_fila",
  ];
  const privilegios = [
    "SELECT",
    "INSERT",
    "UPDATE",
    "DELETE",
    "TRUNCATE",
    "REFERENCES",
    "TRIGGER",
    "MAINTAIN",
  ];
  for (const tabela of tabelas) {
    for (const papel of ["anon", "authenticated", "service_role"]) {
      for (const privilegio of privilegios) {
        const resultado = await db.query(
          "select has_table_privilege($1,$2,$3) permitido",
          [papel, `public.${tabela}`, privilegio],
        );
        assert.equal(
          resultado.rows[0].permitido,
          papel === "authenticated" && privilegio === "SELECT",
          `${papel}: ${privilegio} ${tabela}`,
        );
      }
    }
  }
  const funcoes = await db.query(
    "select has_function_privilege('service_role','public.f5_whatsapp_reservar()','EXECUTE') reservar, has_function_privilege('service_role','public.f5_whatsapp_finalizar(uuid,uuid,text,text)','EXECUTE') finalizar",
  );
  assert.deepEqual(funcoes.rows[0], { reservar: true, finalizar: true });
  await db.exec("set role service_role;");
  assert.deepEqual(
    (await db.query("select public.f5_whatsapp_reservar() resultado")).rows[0]
      .resultado,
    [],
  );
  await assert.rejects(
    db.query("truncate public.f5_whatsapp_fila"),
    /permission denied/,
  );
});
