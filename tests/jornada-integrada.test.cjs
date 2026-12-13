const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { fixture } = require("./helpers/qaqc-fixture.cjs");
const { criarBancoNuvem } = require("./helpers/nuvem-banco.cjs");
const { validarHistorico } = require("../utils.mjs");
const {
  registrarEtapaOperacional,
  alterarOperacaoOS,
  resumoOperacional,
} = require("../modules/operacao-os.mjs");
const { congelarEvidenciasOS } = require("../modules/evidencias-os.mjs");
const {
  registrarQuitacaoOS,
  registrarRepasseOS,
  saldoClienteOS,
  calcularFinanceiro,
} = require("../modules/financeiro.mjs");
const { planilhaHistorico } = require("../modules/exportacao-planilha.mjs");
const {
  criarBackupCompleto,
  validarBackupCompleto,
  lerBaseCompleta,
  restaurarBaseCompleta,
} = require("../modules/backup-completo.mjs");
const { criarPersistenciaNuvem } = require("../modules/nuvem-persistencia.mjs");
const {
  criarSincronizadorNuvem,
} = require("../modules/nuvem-sincronizacao.mjs");
const foto =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==";
function armazenamento() {
  const map = new Map();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}
// Jornada de CONTRATOS de dados: não substitui UI/PDF reais, Auth HTTP ou aparelho físico.
test("jornada única de dados: entrada/evidências → etapas/parada → aprovação → cartão/repasse → encerramento → CSV/backup/restauração → dois caches", async (t) => {
  const b = await criarBancoNuvem();
  t.after(() => b.db.close());
  const os = fixture("Em Diagnóstico");
  os.numero = "2026-9901";
  os.checklist.hw = Object.fromEntries(
    Array.from({ length: 25 }, (_, i) => [`hw_${i}`, "OK"]),
  );
  os.fotos.checkin = [foto];
  os.fotos.checkout = [foto];
  os.termosSnapshot = {
    versao: "termos-local-1.0.0",
    capturadoEm: "2026-12-01T12:00:00Z",
    texto: "TERMOS QA",
  };
  congelarEvidenciasOS(os, null, "2026-12-01T12:00:00Z");
  assert.equal(os.evidencias.entrada.dados.fotos.checkin[0], foto);
  registrarEtapaOperacional(os, null, "2026-12-01T12:00:00Z");
  os.operacao = alterarOperacaoOS(
    os,
    "prazo",
    "2026-12-02",
    "2026-12-01T12:01:00Z",
  );
  os.operacao = alterarOperacaoOS(
    os,
    "parar",
    "Aguardando componente QA",
    "2026-12-01T12:02:00Z",
  );
  assert.equal(
    resumoOperacional(os, new Date("2026-12-03T12:00:00Z")).atrasoDias,
    1,
  );
  os.operacao = alterarOperacaoOS(os, "retomar", "", "2026-12-03T12:00:00Z");
  const anterior = structuredClone(os);
  os.status = "Orçamento Final Enviado";
  registrarEtapaOperacional(os, anterior, "2026-12-03T12:01:00Z");
  os.registros = [
    {
      descricao: "Serviço QA",
      categoria: "Serviço",
      quantidade: 2,
      valor: 100,
      desconto: 10,
      selecionado: true,
    },
  ];
  os.pagamento.total = 190;
  const base = "qa:cloud:integrado",
    a = armazenamento(),
    c = armazenamento();
  const pa = criarPersistenciaNuvem(a, base),
    pc = criarPersistenciaNuvem(c, base);
  const sync = (p) =>
    criarSincronizadorNuvem({
      ...p,
      api: b.api,
      empresa: b.empresa,
      papel: "administrador",
      novoId: randomUUID,
    });
  a.setItem(base, JSON.stringify(validarHistorico([os])));
  const sa = sync(pa),
    sc = sync(pc);
  await sa.sincronizar();
  await sc.sincronizar();
  let remoto = (await b.api.rpc("f5_ler_ordens", { p_empresa: b.empresa }))[0];
  const token = await b.api.rpc("f5_criar_link", {
    p_empresa: b.empresa,
    p_os: remoto.id,
    p_valores: true,
    p_dias: 1,
  });
  await b.api.rpc("f5_responder_orcamento", {
    p_token: token,
    p_revisao: remoto.revisao,
    p_decisao: "aprovado",
    p_nome: "QA",
  });
  assert.equal(saldoClienteOS(pa.lerLocal()[0]).faltaCentavos, 19000);
  assert.equal(
    calcularFinanceiro(pa.lerLocal(), [], "2026-12").recebidoCentavos,
    0,
  );
  let atual = pa.lerLocal()[0];
  atual.financeiro = registrarQuitacaoOS(atual, {
    id: "q-jornada",
    forma: "Cartão de Crédito",
    data: "2026-12-04",
    parcelas: 18,
    taxaOperadoraCentavos: 1000,
  });
  assert.equal(saldoClienteOS(atual).faltaCentavos, 0);
  assert.equal(calcularFinanceiro([atual], [], "2026-12").recebidoCentavos, 0);
  atual.financeiro = registrarRepasseOS(atual, {
    data: "2026-12-07",
    centavos: 18000,
  });
  assert.deepEqual(
    registrarRepasseOS(atual, { data: "2026-12-07", centavos: 18000 }),
    atual.financeiro,
  );
  const antesEncerrar = structuredClone(atual);
  atual.status = "Concluído";
  atual.encerradoEm = "2026-12-07T12:00:00Z";
  registrarEtapaOperacional(atual, antesEncerrar, atual.encerradoEm);
  congelarEvidenciasOS(atual, antesEncerrar, atual.encerradoEm);
  a.setItem(base, JSON.stringify(validarHistorico([atual])));
  await sa.sincronizar();
  await sc.sincronizar();
  await sa.sincronizar();
  await sc.sincronizar();
  assert.equal(pc.lerLocal()[0].encerradoEm, atual.encerradoEm);
  assert.equal(
    pc.lerLocal()[0].evidencias.entrada.capturadoEm,
    "2026-12-01T12:00:00Z",
  );
  assert.equal(pc.lerLocal()[0].fotos.checkout[0], foto);
  const caixa = calcularFinanceiro(pc.lerLocal(), [], "2026-12");
  assert.equal(caixa.recebidoCentavos, 18000);
  assert.equal(caixa.lancamentos.length, 1);
  assert.match(planilhaHistorico(pc.lerLocal()), /2026-9901/);
  const backup = await criarBackupCompleto(lerBaseCompleta(c, base), "1.24.0"),
    payload = await validarBackupCompleto(JSON.parse(JSON.stringify(backup)));
  const restaurado = armazenamento();
  restaurarBaseCompleta(
    restaurado,
    base,
    payload,
    lerBaseCompleta(restaurado, base),
  );
  const conferido = await criarBackupCompleto(
    lerBaseCompleta(restaurado, base),
    "1.24.0",
  );
  assert.deepEqual(conferido.payload, backup.payload);
  assert.equal(conferido.sha256, backup.sha256);
  remoto = (await b.api.rpc("f5_ler_ordens", { p_empresa: b.empresa }))[0];
  assert.equal(remoto.revisao, 2);
  assert.equal(remoto.dados.financeiro.repasse.centavos, 18000);
});
