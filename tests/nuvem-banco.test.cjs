const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const { PGlite } = require("@electric-sql/pglite");

test("PostgreSQL real em WASM: transações, RLS, papéis, concorrência otimista e projeção anônima", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(
    "create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$; grant usage on schema auth to authenticated;",
  );
  await db.exec(
    fs.readFileSync(
      "supabase/migrations/202612030001_nuvem_multiempresa.sql",
      "utf8",
    ),
  );
  const usuarios = Array.from({ length: 4 }, () => randomUUID());
  for (const id of usuarios)
    await db.query("insert into auth.users values($1)", [id]);
  async function como(indice) {
    await db.exec("reset role");
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      indice === null ? "" : usuarios[indice],
    ]);
    await db.exec(indice === null ? "set role anon" : "set role authenticated");
  }
  const rpc = async (sql, params = []) =>
    (await db.query(sql, params)).rows[0]?.r;
  await como(0);
  const a = await rpc("select public.f5_criar_empresa($1) r", ["Empresa QA A"]);
  await como(1);
  const b = await rpc("select public.f5_criar_empresa($1) r", ["Empresa QA B"]);
  await como(0);
  await db.query("select public.f5_definir_membro($1,$2,'tecnico',true)", [
    a,
    usuarios[2],
  ]);
  await db.query("select public.f5_definir_membro($1,$2,'atendente',true)", [
    a,
    usuarios[3],
  ]);
  const dados = {
    numero: "2026-9901",
    status: "Orçamento Final Enviado",
    criadoEm: "2026-12-03T12:00:00Z",
    cliente: {
      nome: "PESSOA-PRIVADA",
      cpf: "CPF-PRIVADO",
      telefone: "FONE-PRIVADO",
    },
    aparelho: {
      tipo: "Smartphone",
      marca: "QA",
      modelo: "Modelo QA",
      cor: "Preto",
      senha: "SENHA-NUNCA",
      padrao: "PADRAO-NUNCA",
    },
    registros: [
      {
        id: 1,
        descricao: "Serviço público",
        categoria: "Serviço",
        quantidade: 1,
        valor: 777.13,
        desconto: 10,
        selecionado: true,
      },
    ],
    pagamento: { total: 767.13, forma: "PIX" },
    financeiro: {
      versao: 1,
      quitacao: {
        id: "q1",
        forma: "PIX",
        centavos: 76713,
        data: "2026-12-03",
        parcelas: 1,
        taxaOperadoraCentavos: 0,
      },
      observacao: "FINANCEIRO-PRIVADO",
      senha: "SENHA-NUNCA",
    },
    workflow: { aparelhoRecebido: true, recebimentos: [] },
    checklist: { perfil: "movel", hw: { hw_0: "OK" } },
    triagem: { caiu: "Não" },
    operacao: {
      prazo: "2026-12-31",
      eventosEtapa: [
        {
          status: "Em Orçamento",
          etapa: "Aguardando aprovação",
          em: "2026-12-03T12:00:00Z",
        },
      ],
    },
    observacaoPDF: "NOTA-INTERNA-DO-DOCUMENTO",
    termosSnapshot: {
      versao: "termos-local-1.23.0",
      capturadoEm: "2026-12-03T12:00:00Z",
      texto: "TERMOS-PUBLICOS",
      privado: { segredo: "NAO-PUBLICAR-TERMO-EXTRA" },
    },
    evidencias: {
      versao: 1,
      entrada: {
        capturadoEm: "2026-12-03T12:00:00Z",
        dados: { aparelho: { modelo: "MODELO-CONGELADO" } },
      },
    },
    fotos: { checkin: ["data:image/png;base64,QA"] },
  };
  const salvar = (empresa, id, revisao, d, mutacao = randomUUID()) =>
    rpc("select public.f5_salvar_os($1,$2,$3,$4,$5) r", [
      empresa,
      id,
      revisao,
      d,
      mutacao,
    ]);
  await assert.rejects(salvar(a, null, 0, null), /OS inválida/);
  const criada = await salvar(a, null, 0, dados);
  const ler = (empresa) => rpc("select public.f5_ler_ordens($1) r", [empresa]);
  await t.test(
    "todas as 18 tabelas têm RLS e as relações preservam registros/arquivos/eventos",
    async () => {
      const rls = (
        await db.query(
          "select relname, relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and relkind='r' and relname like 'f5_%'",
        )
      ).rows;
      assert.equal(rls.length, 18);
      assert.ok(rls.every((r) => r.relrowsecurity));
      const leitura = await ler(a);
      assert.equal(leitura[0].dados.registros[0].valor, 777.13);
      assert.equal(leitura[0].dados.operacao.eventosEtapa.length, 1);
      assert.equal(leitura[0].dados.fotos.checkin.length, 1);
      assert.equal(leitura[0].dados.financeiro.quitacao.centavos, 76713);
      assert.equal(JSON.stringify(leitura).includes("SENHA-NUNCA"), false);
      assert.equal(JSON.stringify(leitura).includes("PADRAO-NUNCA"), false);
      assert.equal(
        await rpc("select public.f5_reservar_numero($1,2026) r", [a]),
        "2026-9902",
      );
    },
  );
  await t.test(
    "outra conta não lê nem escreve OS, não injeta comentário por FK e não eleva papel",
    async () => {
      await como(1);
      assert.equal(
        (await db.query("select * from public.f5_ordens")).rows.length,
        0,
      );
      await assert.rejects(ler(a), /Acesso negado/);
      await assert.rejects(salvar(a, criada.id, 1, dados), /Acesso negado/);
      await assert.rejects(
        db.query("select public.f5_comentar($1,$2,'Ataque FK',false)", [
          b,
          criada.id,
        ]),
        /foreign key/,
      );
      await assert.rejects(
        db.query(
          "insert into public.f5_membros values($1,$2,'administrador',true)",
          [a, usuarios[1]],
        ),
        /permission denied/,
      );
      await como(0);
      await assert.rejects(
        db.query("select public.f5_definir_membro($1,$2,'tecnico',true)", [
          a,
          usuarios[0],
        ]),
        /administrador ativo/,
      );
    },
  );
  let atual = criada;
  await t.test(
    "técnico não acessa Financeiro/configuração, mas pode atualizar documento sem apagar pagamento",
    async () => {
      await como(0);
      await db.query("select public.f5_salvar_base($1,'manuais',0,$2)", [
        a,
        [{ observacao: "MANUAL-PRIVADO" }],
      ]);
      await como(2);
      assert.equal(
        (await db.query("select * from public.f5_pagamentos")).rows.length,
        0,
      );
      assert.equal(
        (await db.query("select * from public.f5_bases where tipo='manuais'"))
          .rows.length,
        0,
      );
      const tecnico = (await ler(a))[0].dados;
      assert.equal(
        JSON.stringify(tecnico).includes("FINANCEIRO-PRIVADO"),
        false,
      );
      assert.equal(tecnico.financeiro, undefined);
      await assert.rejects(
        salvar(a, atual.id, atual.revisao, dados),
        /não grava Financeiro/,
      );
      await assert.rejects(
        db.query("select public.f5_salvar_base($1,'catalogo',0,'[]')", [a]),
        /Acesso negado/,
      );
      await assert.rejects(
        db.query(
          "select public.f5_definir_membro($1,$2,'administrador',true)",
          [a, usuarios[2]],
        ),
        /Acesso negado/,
      );
      await assert.rejects(
        db.query("select public.f5_excluir_os($1,$2,$3)", [
          a,
          atual.id,
          atual.revisao,
        ]),
        /Acesso negado/,
      );
      tecnico.aparelho.modelo = "Modelo editado por técnico";
      tecnico.evidencias.entrada.dados.aparelho.modelo =
        "Não deve sobrescrever";
      atual = await salvar(a, atual.id, atual.revisao, tecnico);
      await como(0);
      const depois = (await ler(a))[0].dados;
      assert.equal(depois.financeiro.quitacao.centavos, 76713);
      assert.equal(depois.aparelho.modelo, "Modelo editado por técnico");
      assert.equal(
        depois.evidencias.entrada.dados.aparelho.modelo,
        "MODELO-CONGELADO",
      );
    },
  );
  await t.test(
    "revisão antiga e número duplicado falham sem sobrescrever; atendente recebe mas não exclui/configura",
    async () => {
      await como(3);
      await assert.rejects(
        salvar(a, atual.id, 1, dados),
        /Conflito de revisão/,
      );
      await assert.rejects(salvar(a, null, 0, dados), /duplicate key/);
      assert.equal((await ler(a)).length, 1);
      atual = await salvar(a, atual.id, atual.revisao, {
        ...dados,
        aparelho: { ...dados.aparelho, modelo: "Modelo atendente" },
      });
      await assert.rejects(
        db.query("select public.f5_excluir_os($1,$2,$3)", [
          a,
          atual.id,
          atual.revisao,
        ]),
        /Acesso negado/,
      );
      await assert.rejects(
        db.query("select public.f5_salvar_base($1,'manuais',1,'[]')", [a]),
        /Acesso negado/,
      );
      await como(0);
      await assert.rejects(
        db.query("select public.f5_excluir_os($1,$2,$3)", [
          a,
          atual.id,
          atual.revisao,
        ]),
        /histórico financeiro/,
      );
    },
  );
  let oculto, visivel;
  await t.test(
    "portal oculto não envia valores, cliente privado, comentários internos, fotos ou livro financeiro",
    async () => {
      await como(0);
      await db.query(
        "select public.f5_comentar($1,$2,'COMENTARIO-INTERNO',true)",
        [a, atual.id],
      );
      await db.query(
        "select public.f5_comentar($1,$2,'Comentário público da equipe',false)",
        [a, atual.id],
      );
      oculto = await rpc("select public.f5_criar_link($1,$2,false,30) r", [
        a,
        atual.id,
      ]);
      visivel = await rpc("select public.f5_criar_link($1,$2,true,30) r", [
        a,
        atual.id,
      ]);
      assert.match(oculto, /^[a-f0-9]{64}$/);
      assert.notEqual(visivel, oculto);
      await como(null);
      await assert.rejects(
        db.query("select * from public.f5_ordens"),
        /permission denied/,
      );
      await assert.rejects(
        db.query("select public.f5_token($1)", [oculto]),
        /permission denied/,
      );
      const publico = await rpc("select public.f5_portal($1) r", [oculto]),
        texto = JSON.stringify(publico);
      for (const marcador of [
        "767.13",
        "777.13",
        "FINANCEIRO-PRIVADO",
        "CPF-PRIVADO",
        "FONE-PRIVADO",
        "PESSOA-PRIVADA",
        "COMENTARIO-INTERNO",
        "NOTA-INTERNA",
        "data:image",
      ])
        assert.equal(texto.includes(marcador), false, marcador);
      assert.equal(publico.total, undefined);
      assert.equal(publico.itens[0].valor, undefined);
      assert.equal(publico.itens[0].desconto, undefined);
      assert.match(texto, /TERMOS-PUBLICOS/);
      assert.match(texto, /Comentário público/);
      await assert.rejects(
        db.query(
          "select public.f5_responder_orcamento($1,$2,'aprovado','Pessoa fictícia')",
          [oculto, atual.revisao],
        ),
        /valores visíveis/,
      );
    },
  );
  await t.test(
    "resposta pública é persistida uma vez, rejeita orçamento antigo e não quita nem altera etapa",
    async () => {
      await como(null);
      const publico = await rpc("select public.f5_portal($1) r", [visivel]);
      assert.equal(publico.total, 767.13);
      assert.equal(
        JSON.stringify(publico).includes("NAO-PUBLICAR-TERMO-EXTRA"),
        false,
      );
      await assert.rejects(
        db.query(
          "select public.f5_responder_orcamento($1,1,'aprovado','Pessoa fictícia')",
          [visivel],
        ),
        /Orçamento mudou/,
      );
      for (let i = 0; i < 2; i++)
        await db.query(
          "select public.f5_responder_orcamento($1,$2,'aprovado','Pessoa fictícia')",
          [visivel, atual.revisao],
        );
      await assert.rejects(
        db.query(
          "select public.f5_responder_orcamento($1,$2,'recusado','Pessoa fictícia')",
          [visivel, atual.revisao],
        ),
        /já tem resposta/,
      );
      await db.query(
        "select public.f5_comentar_portal($1,'Comentário de QA')",
        [visivel],
      );
      await assert.rejects(
        db.query("select public.f5_avaliar($1,5,'QA')", [visivel]),
        /após encerramento/,
      );
      await como(0);
      const r = (await db.query("select * from public.f5_respostas_orcamento"))
        .rows;
      assert.equal(r.length, 1);
      const os = (await ler(a))[0];
      assert.equal(os.revisao, atual.revisao);
      assert.equal(os.dados.status, "Orçamento Final Enviado");
      assert.equal(os.dados.financeiro.quitacao.id, "q1");
      await db.query("select public.f5_revogar_links($1,$2)", [a, atual.id]);
      await como(null);
      await assert.rejects(
        rpc("select public.f5_portal($1) r", [visivel]),
        /Link inválido/,
      );
      await assert.rejects(
        rpc("select public.f5_portal($1) r", [visivel.slice(1)]),
        /Link inválido/,
      );
    },
  );
  await t.test(
    "atividade interna, bases e gestão de membros têm autorização própria",
    async () => {
      await como(0);
      const atividade = await rpc("select public.f5_ler_atividade($1,$2) r", [
        a,
        atual.id,
      ]);
      assert.equal(atividade.respostas.length, 1);
      assert.equal(
        atividade.comentarios.some((c) => c.visibilidade === "interno"),
        true,
      );
      const membros = await rpc("select public.f5_listar_membros($1) r", [a]);
      assert.equal(membros.length, 3);
      assert.deepEqual(
        await rpc("select public.f5_ler_base($1,'manuais') r", [a]),
        { revisao: 1, dados: [{ observacao: "MANUAL-PRIVADO" }] },
      );
      await como(2);
      await assert.rejects(
        rpc("select public.f5_listar_membros($1) r", [a]),
        /Acesso negado/,
      );
      await assert.rejects(
        rpc("select public.f5_ler_base($1,'manuais') r", [a]),
        /Acesso negado/,
      );
      assert.deepEqual(
        await rpc("select public.f5_ler_base($1,'catalogo') r", [a]),
        { revisao: 0, dados: [] },
      );
      await como(1);
      await assert.rejects(
        rpc("select public.f5_ler_atividade($1,$2) r", [a, atual.id]),
        /Acesso negado/,
      );
      await assert.rejects(
        rpc("select public.f5_ler_atividade($1,$2) r", [b, atual.id]),
        /OS não encontrada/,
      );
      await como(null);
      await assert.rejects(
        rpc("select public.f5_ler_atividade($1,$2) r", [a, atual.id]),
        /permission denied/,
      );
    },
  );
});
