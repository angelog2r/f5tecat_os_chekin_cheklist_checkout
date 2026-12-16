const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { criarBancoNuvem } = require("./helpers/nuvem-banco.cjs");
const { criarClienteNuvem } = require("../modules/nuvem-api.mjs");

// Aceite do modo sombra no Postgres real embarcado: as migrations rodam de
// verdade e comprovam as garantias de segurança do plano FREE.
test("sem login, nenhuma leitura de tabelas nem de configurações é possível", async (t) => {
  const { db, empresa, semLogin, comLogin } = await criarBancoNuvem();
  t.after(() => db.close());
  // Com login, a equipe enxerga a própria empresa.
  const cheio = await db.query("select count(*)::int n from public.f5_ordens");
  assert.equal(cheio.rows[0].n, 0);
  await semLogin();
  // Sem login: ou o select é negado por permissão, ou devolve 0 linhas por
  // RLS — nunca dados de nenhuma empresa.
  for (const tabela of ["f5_ordens", "f5_configuracoes", "f5_foto_objetos"]) {
    const r = await db
      .query(`select count(*)::int n from public.${tabela}`)
      .then((x) => x.rows[0].n)
      .catch(() => "negado");
    assert.ok(r === 0 || r === "negado", `${tabela}: ${r}`);
  }
  // As RPCs de equipe não têm EXECUTE para anon.
  for (const chamada of [
    ["f5_ler_config", [empresa]],
    ["f5_uso", [empresa]],
    ["f5_ler_ordens", [empresa]],
  ]) {
    await assert.rejects(
      () =>
        db.query(
          `select public.${chamada[0]}(${chamada[1].map((_, i) => "$" + (i + 1)).join(",")})`,
          chamada[1],
        ),
      /permission denied|Acesso negado|function public/,
    );
  }
  // O portal público continua sendo somente por token: com token inválido,
  // a RPC responde pelo verbo (EXECUTE concedido) mas recusa o link.
  await assert.rejects(
    () => db.query("select public.f5_portal($1)", ["0".repeat(64)]),
    /Link inválido ou expirado|Link público inválido/,
  );
  await comLogin();
});
test("offline primeiro: cópia idempotente por operação e conflito nunca apaga", async (t) => {
  const { db, empresa, api, semLogin, comLogin } = await criarBancoNuvem();
  t.after(() => db.close());
  const operacao = randomUUID(),
    mutacao = randomUUID();
  const dados = {
    numero: "2026-9001",
    status: "Em Diagnóstico",
    cliente: { nome: "Pessoa fictícia" },
    aparelho: { tipo: "Smartphone", modelo: "QA" },
    registros: [],
    pagamento: { total: 100 },
    workflow: { aparelhoRecebido: true },
    entrega: {},
    checkout: {},
    diagnostico: {},
    diagnosticoSaida: {},
    comodato: {},
    preOrcamento: {},
    fotos: {},
    checklist: {},
    triagem: {},
  };
  const r1 = await api.rpc("f5_salvar_os", {
    p_empresa: empresa,
    p_os: null,
    p_revisao: 0,
    p_dados: dados,
    p_mutacao: operacao,
  });
  assert.equal(r1.revisao, 1);
  // A MESMA operação repetida (retry da fila) não cria segunda revisão.
  const r2 = await api.rpc("f5_salvar_os", {
    p_empresa: empresa,
    p_os: null,
    p_revisao: 0,
    p_dados: dados,
    p_mutacao: operacao,
  });
  assert.deepEqual(r2, r1);
  // Conflito: a revisão antiga é recusada e nada do remoto é apagado.
  await assert.rejects(
    () =>
      api.rpc("f5_salvar_os", {
        p_empresa: empresa,
        p_os: r1.id,
        p_revisao: 0,
        p_dados: { ...dados, aparelho: { tipo: "Smartphone", modelo: "X" } },
        p_mutacao: mutacao,
      }),
    /revisão|Revisão|registro|conflito|Conflito|40001/i,
  );
  const lista = await api.rpc("f5_ler_ordens", { p_empresa: empresa });
  assert.equal(lista.length, 1);
  assert.equal(lista[0].dados.aparelho.modelo, "QA");
  await semLogin();
  await comLogin();
});
test("foto privada: só existe no bucket e aparece por URL assinada curta do portal", async (t) => {
  const { db, empresa, api, semLogin, comLogin } = await criarBancoNuvem();
  t.after(() => db.close());
  const r = await api.rpc("f5_salvar_os", {
    p_empresa: empresa,
    p_os: null,
    p_revisao: 0,
    p_dados: {
      numero: "2026-9002",
      status: "Em Diagnóstico",
      cliente: { nome: "Pessoa fictícia" },
      aparelho: { tipo: "Smartphone", modelo: "QA" },
      registros: [],
      pagamento: { total: 10 },
      workflow: {},
      entrega: {},
      checkout: {},
      diagnostico: {},
      diagnosticoSaida: {},
      comodato: {},
      preOrcamento: {},
      fotos: {},
      checklist: {},
      triagem: {},
    },
    p_mutacao: randomUUID(),
  });
  const caminho = `${empresa}/${r.id}/${"a".repeat(64)}.jpg`;
  await api.rpc("f5_registrar_foto", {
    p_empresa: empresa,
    p_os: r.id,
    p_caminho: caminho,
    p_bytes: 1024,
    p_largura: 1280,
    p_altura: 960,
  });
  const token = await api.rpc("f5_criar_link", {
    p_empresa: empresa,
    p_os: r.id,
    p_valores: true,
    p_dias: 7,
  });
  await semLogin();
  // Sem login, só a RPC de token devolve — e só URL assinada, nunca o caminho
  // direto do bucket privado.
  const portal = await db.query("select public.f5_fotos_portal($1) r", [token]);
  const fotos = portal.rows[0].r;
  assert.equal(fotos.assinaturaDisponivel, true);
  assert.equal(fotos.fotos.length, 1);
  assert.match(fotos.fotos[0].url, /^\/object\/sign\/f5-fotos\//);
  assert.match(fotos.fotos[0].url, /token=/);
  // Nunca o caminho direto do bucket privado — só a URL assinada curta.
  assert.ok(fotos.fotos[0].url.includes("/object/sign/"));
  assert.ok(!/^\/object\/f5-fotos\//.test(fotos.fotos[0].url));
  // Comentário interno existe na base, mas o portal jamais o devolve.
  await comLogin();
  await api.rpc("f5_comentar", {
    p_empresa: empresa,
    p_os: r.id,
    p_texto: "Comentário interno sigiloso do técnico",
    p_interno: true,
  });
  await semLogin();
  const vista = await db.query("select public.f5_portal($1) r", [token]);
  assert.ok(
    !JSON.stringify(vista.rows[0].r).includes("sigiloso"),
    "comentário interno vazou para o portal",
  );
  await comLogin();
});
test("configurações e painel de uso do plano FREE", async (t) => {
  const { db, empresa, api, semLogin, comLogin } = await criarBancoNuvem();
  t.after(() => db.close());
  const prox = await api.rpc("f5_salvar_config", {
    p_empresa: empresa,
    p_chave: "pix",
    p_valor: JSON.stringify("+55 51 99737 1944"),
    p_revisao: 0,
  });
  assert.equal(prox, 1);
  await assert.rejects(
    () =>
      api.rpc("f5_salvar_config", {
        p_empresa: empresa,
        p_chave: "pix",
        p_valor: JSON.stringify("+55 51 00000 0000"),
        p_revisao: 0,
      }),
    /Conflito de revisão/,
  );
  await assert.rejects(
    () =>
      api.rpc("f5_salvar_config", {
        p_empresa: empresa,
        p_chave: "chave inválida!",
        p_valor: JSON.stringify("x"),
        p_revisao: 1,
      }),
    /Chave de configuração inválida/,
  );
  const cfgs = await api.rpc("f5_ler_config", { p_empresa: empresa });
  assert.equal(cfgs.pix, "+55 51 99737 1944");
  const uso = await api.rpc("f5_uso", { p_empresa: empresa });
  assert.equal(uso.limites.bancoBytes, 524288000);
  assert.equal(uso.limites.fotosBytes, 1073741824);
  assert.ok(Number.isInteger(uso.bancoBytes) && uso.bancoBytes > 0);
  assert.ok(Number.isInteger(uso.fotos.objetos) && uso.fotos.objetos >= 0);
  assert.ok(Array.isArray(uso.alertas));
  await semLogin();
  await comLogin();
});
test("nuvem pausada mostra erro claro e nunca toca a base local", async () => {
  const respostas = [];
  const api = criarClienteNuvem({
    url: "https://abcdefghijklmnopqrst.supabase.co",
    chave: "sb_publishable_ficticia_para_testes",
    fetch: async () =>
      new Response("<html>Upgrade</html>", {
        status: 503,
        headers: { "content-type": "text/html" },
      }),
    timeout: 5000,
    aoSessao: (s) => respostas.push(s),
  });
  // Cenário do link do cliente: a RPC pública recebe erro claro de projeto
  // pausado, sem tocar em nada local (nenhuma sessão foi criada nem alterada).
  await assert.rejects(
    () => api.rpc("f5_portal", { p_token: "0".repeat(64) }),
    /pausad[ao] ou fora do ar/,
  );
  assert.deepEqual(respostas, []);
});
