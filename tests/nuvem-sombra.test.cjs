const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const {
  criarFilaSombra,
  criarPersistenciaSombra,
  validarFilaFotos,
  recuperarJournalSombra,
} = require("../modules/nuvem-sombra.mjs");
const { validarHistorico } = require("../utils.mjs");
const USUARIO = randomUUID(),
  EMPRESA = randomUUID();
function memstorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    chaves: () => [...m.keys()],
  };
}
const ordem = (numero = "2026-9901") =>
  validarHistorico([
    {
      numero,
      status: "Em Diagnóstico",
      cliente: { nome: "Pessoa fictícia" },
      aparelho: { tipo: "Smartphone", modelo: "QA" },
      registros: [],
      pagamento: { total: 100 },
      workflow: { aparelhoRecebido: true },
    },
  ])[0];
function fakeRemoto() {
  const remotas = new Map(),
    mutacoes = new Map();
  let fora = false,
    falharFoto = false;
  return {
    remotas,
    mutacoes,
    get fora() {
      return fora;
    },
    set fora(v) {
      fora = v;
    },
    get falharFoto() {
      return falharFoto;
    },
    set falharFoto(v) {
      falharFoto = v;
    },
    api: {
      projeto: "https://fake.supabase.co",
      usuario: () => ({ id: USUARIO }),
      async rpc(nome, args) {
        if (fora) throw new Error("Nuvem fora do ar (simulado).");
        if (nome === "f5_registrar_foto" && falharFoto)
          throw new Error("Storage fora do ar (simulado).");
        if (nome === "f5_salvar_os") {
          if (mutacoes.has(args.p_mutacao)) return mutacoes.get(args.p_mutacao);
          const numero = args.p_dados.numero,
            atual = remotas.get(numero);
          if (atual && atual.revisao !== args.p_revisao)
            throw new Error("Revisão divergente (simulado).");
          const r = atual
            ? { ...atual, revisao: atual.revisao + 1, dados: args.p_dados }
            : {
                id: randomUUID(),
                revisao: 1,
                excluida: false,
                dados: args.p_dados,
              };
          remotas.set(numero, r);
          const confirmacao = { id: r.id, revisao: r.revisao, numero };
          mutacoes.set(args.p_mutacao, confirmacao);
          return confirmacao;
        }
        if (nome === "f5_ler_ordens")
          return [...remotas.values()].map((r) => ({
            id: r.id,
            revisao: r.revisao,
            excluida: r.excluida,
            dados: r.dados,
          }));
        if (nome === "f5_registrar_foto") return null;
        throw new Error("RPC inesperada: " + nome);
      },
    },
  };
}
function criar(storage, remoto) {
  return criarFilaSombra({
    storage,
    base: "f5tec_os_history_v1",
    api: remoto.api,
    empresa: EMPRESA,
    papel: "administrador",
    novoId: randomUUID,
  });
}
test("modo sombra salva offline primeiro e sincroniza depois sem perder nada", async () => {
  const storage = memstorage(),
    remoto = fakeRemoto();
  storage.setItem("f5tec_os_history_v1", JSON.stringify([ordem()]));
  const fila = criar(storage, remoto);
  await fila.enfileirar(ordem());
  assert.equal(fila.pendencias(), 1);
  assert.match(fila.indicador().texto, /cópia pendente/);
  // Nuvem fora do ar: a tentativa falha sem tocar na base local nem na fila.
  remoto.fora = true;
  const antes = storage.getItem("f5tec_os_history_v1");
  const tentativa = await fila.sincronizarAgora();
  assert.equal(tentativa.ok, false);
  assert.equal(storage.getItem("f5tec_os_history_v1"), antes);
  assert.equal(fila.pendencias(), 1);
  assert.equal(fila.indicador().tipo, "falha");
  assert.match(fila.indicador().texto, /Preserve a base local/);
  assert.doesNotMatch(fila.indicador().texto, /base local está inteira/);
  // A fila persiste entre "recargas" (novo objeto sobre o mesmo storage).
  const recarregada = criar(storage, remoto);
  assert.equal(recarregada.pendencias(), 1);
  // Conexão volta: a cópia sobe e o indicador some sozinho.
  remoto.fora = false;
  const ok = await recarregada.sincronizarAgora();
  assert.equal(ok.ok, true);
  assert.equal(recarregada.pendencias(), 0);
  assert.equal(recarregada.indicador(), null);
  assert.equal(remoto.remotas.size, 1);
  assert.equal(
    remoto.remotas.get("2026-9901").dados.cliente.nome,
    "Pessoa fictícia",
  );
});
test("fila por número substitui a entrada anterior com nova operação", async () => {
  const storage = memstorage(),
    remoto = fakeRemoto();
  storage.setItem("f5tec_os_history_v1", JSON.stringify([ordem()]));
  const fila = criar(storage, remoto);
  await fila.enfileirar(ordem());
  const primeira = JSON.parse(
    storage.getItem("f5tec_os_history_v1:nuvem-sombra"),
  ).fila[0];
  const editada = ordem();
  editada.aparelho.modelo = "Modelo novo";
  // O autosave local grava primeiro; o modo sombra só espelha o que foi salvo.
  storage.setItem("f5tec_os_history_v1", JSON.stringify([editada]));
  await fila.enfileirar(editada);
  const estado = JSON.parse(
    storage.getItem("f5tec_os_history_v1:nuvem-sombra"),
  );
  assert.equal(estado.fila.length, 1);
  assert.notEqual(estado.fila[0].operacao, primeira.operacao);
  assert.equal(estado.fila[0].dados.aparelho.modelo, "Modelo novo");
  await fila.sincronizarAgora();
  assert.equal(
    remoto.remotas.get("2026-9901").dados.aparelho.modelo,
    "Modelo novo",
  );
});
test("conflito de dois dispositivos não apaga a fila nem a base local", async () => {
  const storage = memstorage(),
    remoto = fakeRemoto();
  storage.setItem("f5tec_os_history_v1", JSON.stringify([ordem()]));
  const fila = criar(storage, remoto);
  await fila.enfileirar(ordem());
  // Outro dispositivo sincroniza a mesma OS primeiro (revisão remota avança).
  remoto.remotas.set("2026-9901", {
    id: randomUUID(),
    revisao: 7,
    excluida: false,
    dados: ordem(),
  });
  const antes = storage.getItem("f5tec_os_history_v1");
  const r = await fila.sincronizarAgora();
  assert.equal(r.ok, false);
  assert.equal(storage.getItem("f5tec_os_history_v1"), antes);
  assert.equal(fila.pendencias(), 1);
});
test("journal atômico aplica a cópia remota e recusa carimbo inesperado", async () => {
  const storage = memstorage();
  storage.setItem("f5tec_os_history_v1", JSON.stringify([ordem()]));
  const persistencia = criarPersistenciaSombra(storage, "f5tec_os_history_v1");
  const local = persistencia.lerLocal();
  const { carimboNuvem } = require("../modules/nuvem-sincronizacao.mjs");
  const esperado = await carimboNuvem(local);
  const baixada = [ordem("2026-9902")];
  await assert.rejects(
    () =>
      persistencia.aplicarLocal(
        baixada,
        { versao: 1, bases: {}, fila: [] },
        "0".repeat(64),
      ),
    /mudou antes da aplicação/,
  );
  assert.equal(
    JSON.parse(storage.getItem("f5tec_os_history_v1"))[0].numero,
    "2026-9901",
  );
  await persistencia.aplicarLocal(
    baixada,
    {
      versao: 1,
      bases: {
        "2026-9902": {
          id: randomUUID(),
          revisao: 1,
          hash: "a".repeat(64),
        },
      },
      fila: [],
    },
    esperado,
  );
  assert.equal(
    JSON.parse(storage.getItem("f5tec_os_history_v1"))[0].numero,
    "2026-9902",
  );
  const seq = JSON.parse(storage.getItem("f5tec_os_history_v1:sequencias"));
  assert.equal(seq["2026"], 9902);
  // Journal órfão (queda no meio da gravação) restaura os originais.
  storage.setItem(
    "f5tec_os_history_v1:nuvem-sombra-journal",
    JSON.stringify({
      versao: 1,
      antes: ['[{"numero":"2026-9901"}]', null, null],
    }),
  );
  assert.equal(recuperarJournalSombra(storage, "f5tec_os_history_v1"), true);
  assert.equal(
    storage.getItem("f5tec_os_history_v1:nuvem-sombra-journal"),
    null,
  );
  assert.equal(
    JSON.parse(storage.getItem("f5tec_os_history_v1"))[0].numero,
    "2026-9901",
  );
});
test("fotos vão por cópia comprimida ao bucket privado, com reenvio idempotente", async () => {
  const storage = memstorage(),
    remoto = fakeRemoto();
  const enviadas = [];
  remoto.api.storageEnviar = async (caminho, blob) => {
    enviadas.push({ caminho, bytes: blob.size });
  };
  const os = ordem();
  os.fotos = { checkin: ["data:image/jpeg;base64,QUJDRA=="] };
  storage.setItem("f5tec_os_history_v1", JSON.stringify([os]));
  const fila = criarFilaSombra({
    storage,
    base: "f5tec_os_history_v1",
    api: remoto.api,
    empresa: EMPRESA,
    papel: "administrador",
    novoId: randomUUID,
    comprimir: async (dataURL) => ({
      blob: new Blob([dataURL], { type: "image/jpeg" }),
      largura: 1280,
      altura: 960,
    }),
  });
  await fila.enfileirar(os);
  await fila.sincronizarAgora();
  assert.equal(fila.pendencias(), 0);
  assert.equal(enviadas.length, 1);
  assert.match(
    enviadas[0].caminho,
    /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[0-9a-f]{64}\.jpg$/,
  );
  assert.equal(fila.indicador(), null);
  // Reprocessar não reenvia o mesmo arquivo.
  await fila.processarFotos();
  assert.equal(enviadas.length, 1);
  // Falha do storage na foto: a pendência permanece e nada local se perde.
  const os2 = ordem("2026-9903");
  os2.fotos = { checkin: ["data:image/jpeg;base64,RUZHSg=="] };
  storage.setItem("f5tec_os_history_v1", JSON.stringify([os, os2]));
  await fila.enfileirar(os2);
  remoto.falharFoto = true;
  await fila.sincronizarAgora();
  assert.equal(fila.pendencias() >= 1, true);
  assert.equal(fila.indicador().tipo, "falha");
  assert.match(fila.indicador().texto, /Preserve a base local/);
  assert.doesNotMatch(fila.indicador().texto, /base local está inteira/);
  const localDepoisDaFalha = JSON.parse(storage.getItem("f5tec_os_history_v1"));
  assert.deepEqual(
    localDepoisDaFalha.find((atendimento) => atendimento.numero === os2.numero)
      .fotos,
    os2.fotos,
  );
  // Storage volta: a foto sobe e o indicador some. O reenvio usa o MESMO
  // caminho do bucket (idempotência por caminho; nunca duplica objeto).
  remoto.falharFoto = false;
  await fila.sincronizarAgora();
  assert.equal(fila.pendencias(), 0);
  assert.equal(fila.indicador(), null);
  assert.equal(new Set(enviadas.map((e) => e.caminho)).size, 2);
  assert.equal(enviadas[1].caminho, enviadas[2].caminho);
});
test("fila de fotos inválida nunca é aplicada silenciosamente", () => {
  assert.throws(() => validarFilaFotos('{"versao":2}'), /inválida/);
  assert.throws(
    () => validarFilaFotos('{"versao":1,"pendentes":["x"],"enviadas":{}}'),
    /inválida/,
  );
  assert.deepEqual(validarFilaFotos(null), {
    versao: 1,
    pendentes: [],
    enviadas: {},
  });
});

test("modo sombra preserva base e exibe falha quando há recuperação pendente", async () => {
  const storage = memstorage(),
    remoto = fakeRemoto(),
    base = "f5tec_os_history_v1";
  const original = JSON.stringify([ordem()]);
  storage.setItem(base, original);
  const fila = criar(storage, remoto),
    persistencia = criarPersistenciaSombra(storage, base);
  const { carimboNuvem } = require("../modules/nuvem-sincronizacao.mjs");
  const hash = await carimboNuvem(persistencia.lerLocal());
  const pendente = base + ":nuvem-sombra-journal";
  storage.setItem(pendente, "journal sintético");
  assert.throws(() => persistencia.lerLocal(), /operação interrompida/);
  assert.throws(() => persistencia.lerEstado(), /operação interrompida/);
  assert.throws(
    () => persistencia.gravarEstado({ versao: 1, bases: {}, fila: [] }),
    /operação interrompida/,
  );
  await assert.rejects(
    persistencia.aplicarLocal(
      [ordem("2026-9902")],
      { versao: 1, bases: {}, fila: [] },
      hash,
    ),
    /operação interrompida/,
  );
  await assert.rejects(fila.enfileirar(ordem()), /operação interrompida/);
  const indicador = fila.indicador();
  assert.equal(indicador.tipo, "falha");
  assert.match(indicador.texto, /Preserve a base local/);
  assert.doesNotMatch(indicador.texto, /base local está inteira/);
  assert.equal(storage.getItem(base), original);
  assert.equal(storage.getItem(pendente), "journal sintético");
  assert.equal(storage.getItem(base + ":nuvem-sombra"), null);
  assert.equal(remoto.remotas.size, 0);
});

test("modo sombra recusa aplicação se recuperação começa durante cálculo assíncrono", async () => {
  const storage = memstorage(),
    base = "f5tec_os_history_v1";
  const original = JSON.stringify([ordem()]);
  storage.setItem(base, original);
  const persistencia = criarPersistenciaSombra(storage, base);
  const { carimboNuvem } = require("../modules/nuvem-sincronizacao.mjs");
  const hash = await carimboNuvem(persistencia.lerLocal());
  const aplicacao = persistencia.aplicarLocal(
    [ordem("2026-9902")],
    { versao: 1, bases: {}, fila: [] },
    hash,
  );
  storage.setItem(base + ":restauracao-completa", "journal sintético");
  await assert.rejects(aplicacao, /operação interrompida/);
  assert.equal(storage.getItem(base), original);
  assert.equal(storage.getItem(base + ":nuvem-sombra-journal"), null);
  assert.equal(
    storage.getItem(base + ":restauracao-completa"),
    "journal sintético",
  );
});

test("salvamentos simultâneos na mesma aba preservam as duas entradas da fila sombra", async () => {
  const storage = memstorage(),
    remoto = fakeRemoto(),
    base = "f5tec_os_history_v1";
  const primeira = ordem("2026-9901"),
    segunda = ordem("2026-9902");
  storage.setItem(base, JSON.stringify([primeira, segunda]));
  const fila = criar(storage, remoto);
  await Promise.all([fila.enfileirar(primeira), fila.enfileirar(segunda)]);
  const pendentes = JSON.parse(storage.getItem(base + ":nuvem-sombra")).fila;
  assert.deepEqual(pendentes.map((m) => m.dados.numero).sort(), [
    "2026-9901",
    "2026-9902",
  ]);
  assert.equal(new Set(pendentes.map((m) => m.operacao)).size, 2);
  assert.equal(fila.pendencias(), 2);
  const resultado = await fila.sincronizarAgora();
  assert.equal(resultado.ok, true);
  assert.equal(fila.pendencias(), 0);
  assert.deepEqual([...remoto.remotas.keys()].sort(), [
    "2026-9901",
    "2026-9902",
  ]);
  assert.deepEqual(
    JSON.parse(storage.getItem(base))
      .map((os) => os.numero)
      .sort(),
    ["2026-9901", "2026-9902"],
  );
});

test("inclusões da mesma OS mantêm ordem quando cálculo da primeira é lento", async () => {
  const storage = memstorage(),
    remoto = fakeRemoto(),
    base = "f5tec_os_history_v1";
  const anterior = ordem(),
    atual = ordem();
  anterior.aparelho.modelo = "anterior";
  atual.aparelho.modelo = "atual";
  storage.setItem(base, JSON.stringify([atual]));
  let liberarPrimeira;
  const bloqueio = new Promise((resolve) => {
    liberarPrimeira = resolve;
  });
  const iniciadas = [];
  const { carimboNuvem } = require("../modules/nuvem-sincronizacao.mjs");
  const fila = criarFilaSombra({
    storage,
    base,
    api: remoto.api,
    empresa: EMPRESA,
    papel: "administrador",
    novoId: randomUUID,
    async calcularCarimbo(dados) {
      iniciadas.push(dados.aparelho.modelo);
      if (dados.aparelho.modelo === "anterior") await bloqueio;
      return carimboNuvem(dados);
    },
  });
  const primeira = fila.enfileirar(anterior),
    segunda = fila.enfileirar(atual);
  await new Promise(setImmediate);
  assert.deepEqual(iniciadas, ["anterior"]);
  liberarPrimeira();
  await Promise.all([primeira, segunda]);
  const itens = JSON.parse(storage.getItem(base + ":nuvem-sombra")).fila;
  assert.equal(itens.length, 1);
  assert.equal(itens[0].dados.aparelho.modelo, "atual");
  assert.deepEqual(iniciadas, ["anterior", "atual"]);
});

test("falha de uma inclusão sombra não bloqueia inclusão posterior", async () => {
  const storage = memstorage(),
    remoto = fakeRemoto(),
    base = "f5tec_os_history_v1";
  let chamadas = 0;
  const { carimboNuvem } = require("../modules/nuvem-sincronizacao.mjs");
  const fila = criarFilaSombra({
    storage,
    base,
    api: remoto.api,
    empresa: EMPRESA,
    papel: "administrador",
    novoId: randomUUID,
    async calcularCarimbo(dados) {
      if (++chamadas === 1) throw new Error("falha sintética");
      return carimboNuvem(dados);
    },
  });
  const primeira = fila.enfileirar(ordem("2026-9901"));
  const segunda = fila.enfileirar(ordem("2026-9902"));
  await assert.rejects(primeira, /falha sintética/);
  await segunda;
  const itens = JSON.parse(storage.getItem(base + ":nuvem-sombra")).fila;
  assert.deepEqual(
    itens.map((m) => m.dados.numero),
    ["2026-9902"],
  );
});

test("confirmação em trânsito não apaga outra OS enfileirada, inclusive após reabrir", async () => {
  const storage = memstorage(),
    remoto = fakeRemoto(),
    base = "f5tec_os_history_v1";
  const primeira = ordem("2026-9901"),
    segunda = ordem("2026-9902");
  storage.setItem(base, JSON.stringify([primeira]));
  let liberar,
    notificar,
    atrasar = true;
  const confirmou = new Promise((resolve) => {
    notificar = resolve;
  });
  const espera = new Promise((resolve) => {
    liberar = resolve;
  });
  const rpcOriginal = remoto.api.rpc;
  remoto.api.rpc = async (nome, args) => {
    const resultado = await rpcOriginal(nome, args);
    if (nome === "f5_salvar_os" && atrasar) {
      atrasar = false;
      notificar();
      await espera;
    }
    return resultado;
  };
  const fila = criar(storage, remoto);
  await fila.enfileirar(primeira);
  const original = JSON.parse(storage.getItem(base + ":nuvem-sombra")).fila[0]
    .operacao;
  const sincronizacao = fila.sincronizarAgora();
  await confirmou;
  storage.setItem(base, JSON.stringify([primeira, segunda]));
  await fila.enfileirar(segunda);
  liberar();
  const resultado = await sincronizacao;
  assert.equal(resultado.ok, false);
  assert.match(resultado.erro, /Fila da cópia mudou/);
  const pendentes = JSON.parse(storage.getItem(base + ":nuvem-sombra")).fila;
  assert.deepEqual(
    pendentes.map((m) => m.dados.numero),
    ["2026-9901", "2026-9902"],
  );
  assert.equal(pendentes[0].operacao, original);
  assert.deepEqual(
    JSON.parse(storage.getItem(base)).map((o) => o.numero),
    ["2026-9901", "2026-9902"],
  );
  const reaberta = criar(storage, remoto);
  assert.equal(reaberta.pendencias(), 2);
  assert.equal((await reaberta.sincronizarAgora()).ok, true);
  assert.equal(reaberta.pendencias(), 0);
  assert.equal(remoto.mutacoes.size, 2);
  assert.deepEqual([...remoto.remotas.keys()].sort(), [
    "2026-9901",
    "2026-9902",
  ]);
});

test("edição da mesma OS durante confirmação preserva recibo e sincroniza após reabrir", async () => {
  const storage = memstorage(),
    remoto = fakeRemoto(),
    base = "f5tec_os_history_v1";
  const original = ordem(),
    atual = ordem();
  original.aparelho.modelo = "versão anterior";
  atual.aparelho.modelo = "edição posterior";
  storage.setItem(base, JSON.stringify([original]));
  let liberar,
    notificar,
    atrasar = true;
  const confirmou = new Promise((resolve) => {
    notificar = resolve;
  });
  const espera = new Promise((resolve) => {
    liberar = resolve;
  });
  const rpcOriginal = remoto.api.rpc;
  remoto.api.rpc = async (nome, args) => {
    const resultado = await rpcOriginal(nome, args);
    if (nome === "f5_salvar_os" && atrasar) {
      atrasar = false;
      notificar();
      await espera;
    }
    return resultado;
  };
  const fila = criar(storage, remoto);
  await fila.enfileirar(original);
  const sincronizacao = fila.sincronizarAgora();
  await confirmou;
  const emEnvio = JSON.parse(storage.getItem(base + ":nuvem-sombra")).fila[0];
  assert.equal(emEnvio.emEnvio, true);
  storage.setItem(base, JSON.stringify([atual]));
  await fila.enfileirar(atual);
  const antes = JSON.parse(storage.getItem(base + ":nuvem-sombra")).fila;
  assert.deepEqual(
    antes.map((m) => m.dados.aparelho.modelo),
    ["versão anterior", "edição posterior"],
  );
  assert.equal(antes[0].operacao, emEnvio.operacao);
  liberar();
  const tentativa = await sincronizacao;
  assert.equal(tentativa.ok, false);
  assert.match(tentativa.erro, /Fila da cópia mudou/);
  const reaberta = criar(storage, remoto);
  assert.equal(reaberta.pendencias(), 2);
  assert.equal((await reaberta.sincronizarAgora()).ok, true);
  assert.equal(reaberta.pendencias(), 0);
  assert.equal(remoto.mutacoes.size, 2);
  assert.equal(remoto.remotas.get(original.numero).revisao, 2);
  assert.equal(
    remoto.remotas.get(original.numero).dados.aparelho.modelo,
    "edição posterior",
  );
  assert.equal(
    JSON.parse(storage.getItem(base))[0].aparelho.modelo,
    "edição posterior",
  );
});

test("resposta perdida e edição posterior preservam identificador original após reabrir", async () => {
  const storage = memstorage(),
    remoto = fakeRemoto(),
    base = "f5tec_os_history_v1";
  const original = ordem(),
    atual = ordem();
  atual.aparelho.modelo = "edição depois da queda";
  storage.setItem(base, JSON.stringify([original]));
  let perder = true;
  const rpcOriginal = remoto.api.rpc;
  remoto.api.rpc = async (nome, args) => {
    const resultado = await rpcOriginal(nome, args);
    if (nome === "f5_salvar_os" && perder) {
      perder = false;
      throw new Error("resposta perdida sintética");
    }
    return resultado;
  };
  const fila = criar(storage, remoto);
  await fila.enfileirar(original);
  assert.equal((await fila.sincronizarAgora()).ok, false);
  const anterior = JSON.parse(storage.getItem(base + ":nuvem-sombra")).fila[0];
  assert.equal(anterior.emEnvio, true);
  storage.setItem(base, JSON.stringify([atual]));
  const reaberta = criar(storage, remoto);
  await reaberta.enfileirar(atual);
  const pendentes = JSON.parse(storage.getItem(base + ":nuvem-sombra")).fila;
  assert.equal(pendentes.length, 2);
  assert.equal(pendentes[0].operacao, anterior.operacao);
  assert.equal((await reaberta.sincronizarAgora()).ok, true);
  assert.equal(remoto.mutacoes.size, 2);
  assert.equal(
    remoto.remotas.get(original.numero).dados.aparelho.modelo,
    "edição depois da queda",
  );
  assert.equal(reaberta.pendencias(), 0);
});

test("recibo de envio sombra e edição posterior são conciliados no banco sintético", async (t) => {
  const { criarBancoNuvem } = require("./helpers/nuvem-banco.cjs");
  const banco = await criarBancoNuvem();
  t.after(() => banco.db.close());
  const storage = memstorage(),
    base = "f5tec_os_history_v1";
  const original = ordem(),
    atual = ordem();
  atual.aparelho.modelo = "edição posterior sintética";
  storage.setItem(base, JSON.stringify([original]));
  let perder = true;
  const api = {
    ...banco.api,
    async rpc(nome, args) {
      const resultado = await banco.api.rpc(nome, args);
      if (nome === "f5_salvar_os" && perder) {
        perder = false;
        throw new Error("resposta perdida após confirmação sintética");
      }
      return resultado;
    },
  };
  const parametros = {
    storage,
    base,
    api,
    empresa: banco.empresa,
    papel: "administrador",
    novoId: randomUUID,
  };
  const fila = criarFilaSombra(parametros);
  await fila.enfileirar(original);
  assert.equal((await fila.sincronizarAgora()).ok, false);
  const identificador = JSON.parse(storage.getItem(base + ":nuvem-sombra"))
    .fila[0].operacao;
  storage.setItem(base, JSON.stringify([atual]));
  const reaberta = criarFilaSombra(parametros);
  await reaberta.enfileirar(atual);
  assert.equal(
    JSON.parse(storage.getItem(base + ":nuvem-sombra")).fila[0].operacao,
    identificador,
  );
  const resultado = await reaberta.sincronizarAgora();
  assert.equal(resultado.ok, true, resultado.erro);
  const remotas = await banco.api.rpc("f5_ler_ordens", {
    p_empresa: banco.empresa,
  });
  assert.equal(remotas.length, 1);
  assert.equal(remotas[0].revisao, 2);
  assert.equal(remotas[0].dados.aparelho.modelo, "edição posterior sintética");
  assert.equal(reaberta.pendencias(), 0);
  await banco.db.exec("reset role");
  const recibos = (
    await banco.db.query("select operacao from public.f5_mutacoes")
  ).rows;
  assert.equal(recibos.length, 2);
  assert.ok(recibos.some((r) => r.operacao === identificador));
});

test("falha ao marcar envio interrompe antes da rede e conserva fila original", async () => {
  const storage = memstorage(),
    remoto = fakeRemoto(),
    base = "f5tec_os_history_v1";
  storage.setItem(base, JSON.stringify([ordem()]));
  let chamadas = 0;
  const rpcOriginal = remoto.api.rpc;
  remoto.api.rpc = async (...args) => {
    chamadas++;
    return rpcOriginal(...args);
  };
  const fila = criar(storage, remoto);
  await fila.enfileirar(ordem());
  const antes = storage.getItem(base + ":nuvem-sombra"),
    set = storage.setItem;
  storage.setItem = (chave, valor) => {
    if (
      chave === base + ":nuvem-sombra" &&
      JSON.parse(valor).fila.some((m) => m.emEnvio)
    )
      throw new Error("quota sintética");
    return set(chave, valor);
  };
  const tentativa = await fila.sincronizarAgora();
  assert.equal(tentativa.ok, false);
  assert.match(tentativa.erro, /quota sintética/);
  assert.equal(chamadas, 0);
  assert.equal(storage.getItem(base + ":nuvem-sombra"), antes);
  storage.setItem = set;
  assert.equal((await fila.sincronizarAgora()).ok, true);
  assert.equal(fila.pendencias(), 0);
});

test("edição remota concorrente impede reenvio da mesma OS sem apagar fila local", async (t) => {
  const { criarBancoNuvem } = require("./helpers/nuvem-banco.cjs");
  const banco = await criarBancoNuvem();
  t.after(() => banco.db.close());
  const storage = memstorage(),
    base = "f5tec_os_history_v1";
  const original = ordem(),
    atual = ordem();
  atual.aparelho.modelo = "edição local pendente";
  storage.setItem(base, JSON.stringify([original]));
  let perder = true;
  const api = {
    ...banco.api,
    async rpc(nome, args) {
      const resultado = await banco.api.rpc(nome, args);
      if (nome === "f5_salvar_os" && perder) {
        perder = false;
        throw new Error("resposta perdida sintética");
      }
      return resultado;
    },
  };
  const parametros = {
    storage,
    base,
    api,
    empresa: banco.empresa,
    papel: "administrador",
    novoId: randomUUID,
  };
  const fila = criarFilaSombra(parametros);
  await fila.enfileirar(original);
  assert.equal((await fila.sincronizarAgora()).ok, false);
  const operacaoOriginal = JSON.parse(storage.getItem(base + ":nuvem-sombra"))
    .fila[0].operacao;
  const primeiraRemota = (
    await banco.api.rpc("f5_ler_ordens", { p_empresa: banco.empresa })
  )[0];
  const edicaoOutroDispositivo = structuredClone(primeiraRemota.dados);
  edicaoOutroDispositivo.aparelho.modelo = "edição remota concorrente";
  await banco.api.rpc("f5_salvar_os", {
    p_empresa: banco.empresa,
    p_os: primeiraRemota.id,
    p_revisao: primeiraRemota.revisao,
    p_dados: edicaoOutroDispositivo,
    p_mutacao: randomUUID(),
  });
  storage.setItem(base, JSON.stringify([atual]));
  const reaberta = criarFilaSombra(parametros);
  await reaberta.enfileirar(atual);
  const resultado = await reaberta.sincronizarAgora();
  assert.equal(resultado.ok, false);
  assert.match(resultado.erro, /conflito|revisão/i);
  const pendentes = JSON.parse(storage.getItem(base + ":nuvem-sombra")).fila;
  assert.equal(pendentes.length, 1);
  assert.notEqual(pendentes[0].operacao, operacaoOriginal);
  assert.equal(pendentes[0].dados.aparelho.modelo, "edição local pendente");
  assert.equal(pendentes[0].emEnvio, true);
  assert.equal(
    JSON.parse(storage.getItem(base))[0].aparelho.modelo,
    "edição local pendente",
  );
  const remota = (
    await banco.api.rpc("f5_ler_ordens", { p_empresa: banco.empresa })
  )[0];
  assert.equal(remota.revisao, 2);
  assert.equal(remota.dados.aparelho.modelo, "edição remota concorrente");
  assert.equal(criarFilaSombra(parametros).pendencias(), 1);
});
