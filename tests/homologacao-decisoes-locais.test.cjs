const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("./helpers/app.cjs");
const { fixture } = require("./helpers/qaqc-fixture.cjs");
const cfg = require("../config.mjs").default;
function abrir(t) {
  const a = app();
  t.after(() => a.w.close());
  return a;
}
async function aguardarSalvamento(doc) {
  for (let i = 0; i < 200 && doc.getElementById("salvarOSLocal").disabled; i++)
    await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(
    doc.getElementById("salvarOSLocal").disabled,
    false,
    "salvamento termina",
  );
}
for (const [resposta, cancelada] of [
  ["Aprovado", false],
  ["Cancelamento", true],
])
  test(`8/11: mensagem final ${resposta}, data antes da gravação final e fuso`, (t) => {
    const { w, doc } = abrir(t);
    w.setHistorico([fixture("Check-out Concluído")]);
    doc.getElementById("statusReparo").value = resposta;
    w.eval(
      'registrosCancelados = [{id: "removido", categoria: "Peça", descricao: "Tela retirada", valor: 100, quantidade: 1}];',
    );
    const instante = "2026-12-14T01:30:00Z";
    const mensagem = w.gerarMensagemCheckout("2026-0001", instante);
    assert.match(
      mensagem,
      new RegExp(
        `Encerramento: \\*${new Date(instante).toLocaleDateString("pt-BR")}\\*`,
      ),
    );
    assert.doesNotMatch(mensagem, /1969|1970|\uFFFD|\uFE0F/);
    if (cancelada) {
      assert.match(
        mensagem,
        /STATUS DO ATENDIMENTO: Cancelado|STATUS DO ATENDIMENTO:.*Cancelad/,
      );
      assert.match(mensagem, /Tela retirada/);
      assert.doesNotMatch(
        mensagem,
        /Todos os itens listados foram incluídos|Encerrada \(Concluída\)|\*GARANTIA\*/,
      );
    } else {
      assert.match(mensagem, /HISTÓRICO DE ATENDIMENTO/);
      assert.equal(
        w.calcularDataGarantia(w.getHistorico()[0], instante).toISOString(),
        "2027-03-14T01:30:00.000Z",
      );
    }
    assert.equal(w.fmtDataCurta(null), "—");
    assert.equal(w.fmtDataCurta(undefined), "—");
    assert.equal(w.fmtDataCurta(""), "—");
    assert.equal(w.fmtDataCurta("inválida"), "—");
  });
test("6/12: ferramentas bloqueadas, erro inicial oculto, sessão local e bloqueio explícito", async (t) => {
  const { w, doc } = abrir(t);
  const area = doc.getElementById("conteudoAssistencia");
  assert.equal(area.hidden, true);
  assert.equal(doc.getElementById("nuvemLocal").hidden, true);
  assert.equal(doc.getElementById("erroSenhaAbas").hidden, true);
  doc.getElementById("btnModoHistorico").click();
  assert.equal(w.sessao.obterEstado().modoAtual, "cliente");
  doc.getElementById("entrarAssistencia").click();
  assert.equal(doc.getElementById("dialogAcessoProtegido").open, true);
  assert.equal(doc.getElementById("erroSenhaAbas").hidden, true);
  doc.getElementById("dialogAcessoProtegido").close();
  w.alternarModo("tecnico", true); // seam de teste; não prova a senha real
  assert.equal(area.hidden, false);
  w.alternarModo("os");
  w.sessao.definirAcessoDesbloqueado(false);
  w.restaurarSessaoAssistencia();
  assert.equal(w.sessao.obterEstado().modoAtual, "os");
  assert.equal(w.sessao.obterEstado().abasProtegidasDesbloqueadas, true);
  doc.getElementById("sairAssistencia").click();
  assert.equal(area.hidden, true);
  assert.equal(w.sessao.obterEstado().abasProtegidasDesbloqueadas, false);
  w.restaurarSessaoAssistencia();
  assert.equal(w.sessao.obterEstado().abasProtegidasDesbloqueadas, false);
  w.alternarModo("tecnico", true);
  w.reiniciarFormulario();
  assert.equal(area.hidden, true, "novo atendimento não herda desbloqueio");
});
test("10: excluir OS sem movimentação atualiza pendentes no financeiro aberto na mesma aba", async (t) => {
  const { w, doc } = abrir(t);
  const os = fixture("Em Manutenção");
  os.diagnostico.statusReparo = "Aprovado";
  os.pagamento.total = 100;
  os.workflow = {};
  os.checkout = {};
  w.setHistorico([os]);
  doc.getElementById("financeiroLocal").open = true;
  doc.getElementById("finAtualizar").click();
  assert.match(doc.getElementById("finPendentes").textContent, /2026-0001/);
  w.confirmarAcao = async () => true;
  await w.excluirOS(os.numero);
  assert.equal(w.getHistorico().length, 0);
  assert.equal(doc.getElementById("finPendentes").textContent, "");
  assert.equal(doc.getElementById("finOS").options.length, 1);
});
test("13: valores não positivos/desconto inválido têm erro local sem substituir valor salvo", (t) => {
  const { w, doc } = abrir(t);
  w.eval(
    'registrosOS = [{id: "p1", categoria: "Peça", descricao: "Tela", quantidade: 1, valor: 100}];',
  );
  w.renderizarRegistrosOS();
  const inputs = doc.querySelectorAll(".registro-edicao input");
  inputs[1].value = "-1";
  inputs[1].dispatchEvent(new w.Event("change"));
  assert.equal(inputs[1].getAttribute("aria-invalid"), "true");
  assert.match(inputs[1].parentElement.textContent, /maior que zero/);
  assert.equal(w.eval("registrosOS[0].valor"), 100);
  inputs[1].value = "0";
  inputs[1].dispatchEvent(new w.Event("change"));
  assert.equal(inputs[1].getAttribute("aria-invalid"), "true");
  inputs[2].value = "200";
  inputs[2].dispatchEvent(new w.Event("change"));
  assert.match(inputs[2].parentElement.textContent, /Desconto inválido/);
  assert.match(
    doc.querySelector(".registro-edicao").textContent,
    /Qtd.*Valor unitário.*Desconto/,
  );
});
test("2/3/7/14/18: formulário novo sem campos removidos visíveis, sem CPF no rodapé e senha mascarada", (t) => {
  const { w, doc } = abrir(t);
  for (const id of [
    "estadoEntrada",
    "acessoriosEntrada",
    "comodatoMarca",
    "comodatoModelo",
    "comodatoCor",
  ])
    assert.equal(doc.getElementById(id).closest(".field").hidden, true, id);
  assert.equal(doc.getElementById("senha").type, "password");
  assert.doesNotMatch(
    doc.querySelector("footer").textContent,
    /023\.349\.620-31/,
  );
  assert.doesNotMatch(
    doc.querySelector(".terms-box").textContent,
    /Declaro que testei/,
  );
  doc.getElementById("tipo").value = "PC / Notebook";
  w.atualizarPerfilAtendimento();
  assert.match(doc.getElementById("modelo").placeholder, /ThinkPad/);
  assert.doesNotMatch(
    doc.getElementById("ajudaSenhaDispositivo").textContent,
    /padrão/,
  );
});
test("15: domingo e feriados nacionais bloqueados, calendário local usa texto HH:MM", (t) => {
  const { w, doc } = abrir(t);
  assert.match(w.avisoDiaComercial("2026-12-13"), /Domingo/);
  assert.match(w.avisoDiaComercial("2026-12-25"), /Natal/);
  assert.match(w.avisoDiaComercial("2026-11-20"), /Consciência Negra/);
  assert.equal(w.avisoDiaComercial("2026-12-14"), "");
  assert.match(w.avisoDiaComercial("2026-02-30"), /inválida/);
  assert.equal(doc.getElementById("horarioRetiradaRascunho").type, "text");
});
test("9: Salvar OS inicial persiste sem WhatsApp/rede, sem inventar envio nem quitação", async (t) => {
  const { w, doc } = abrir(t);
  for (const [id, value] of Object.entries({
    cliente: "Cliente fictício",
    cpf: "0",
    telefone: "51999990000",
    marca: "Marca",
    modelo: "Modelo",
    cor: "Preto",
    senha: "SOMENTE MEMÓRIA",
    defeito: "Teste",
    servicoEntrega: "Não",
  }))
    doc.getElementById(id).value = value;
  for (const grupo of doc.querySelectorAll("#perguntasTriagem fieldset"))
    grupo.querySelector("input").checked = true;
  doc.getElementById("aceiteTermos").checked = true;
  w.open = () => {
    throw new Error("Não pode abrir WhatsApp");
  };
  w.fetch = () => {
    throw new Error("Não pode usar rede");
  };
  doc.getElementById("salvarOSLocal").click();
  await aguardarSalvamento(doc);
  assert.match(
    doc.getElementById("salvarOSLocalAviso").textContent,
    /salva localmente/,
  );
  const raw = w.localStorage.getItem(cfg.storageKey);
  assert.doesNotMatch(raw, /SOMENTE MEMÓRIA/);
  assert.equal(w.getHistorico().length, 1);
  assert.equal(w.getHistorico()[0].preOrcamento.enviado, false);
  assert.equal(w.getHistorico()[0].checkout.laudoSaidaEnviado, false);
  assert.equal(w.getHistorico()[0].checkout.financeiroAprovado, false);
});
for (const [resposta, esperado] of [
  ["Aprovado", "Concluído"],
  ["Cancelamento", "Cancelado"],
])
  test(`9: salvar laudo e encerrar ${resposta} localmente sem declarar WhatsApp enviado`, async (t) => {
    const { w, doc } = abrir(t);
    const os = fixture("Em Manutenção");
    os.diagnostico.statusReparo = resposta;
    os.fotos.checkin = [];
    os.fotos.indices.checkin = {};
    os.checkout.laudoSaidaEnviado = false;
    os.checkout.resumoFinalEnviado = false;
    os.checkout.confirmacaoAparelhoTestado =
      resposta === "Aprovado" ? "Sim" : "Não";
    os.checkout.aparelhoTestado = resposta === "Aprovado";
    w.setHistorico([os]);
    w.carregarOSNoFormulario(os.numero);
    w.alternarModo("checkout", true);
    w.open = () => {
      throw new Error("Não pode abrir janela");
    };
    w.fetch = () => {
      throw new Error("Não pode usar rede");
    };
    doc.getElementById("salvarOSLocal").click();
    await aguardarSalvamento(doc);
    assert.match(
      doc.getElementById("salvarOSLocalAviso").textContent,
      /salva localmente/,
      "primeiro salva o laudo",
    );
    assert.equal(w.getHistorico()[0].checkout.laudoSaidaSalvoLocal, true);
    assert.equal(w.getHistorico()[0].checkout.laudoSaidaEnviado, false);
    doc.getElementById("salvarOSLocal").click();
    await aguardarSalvamento(doc);
    assert.match(
      doc.getElementById("salvarOSLocalAviso").textContent,
      /salva localmente/,
      "depois encerra com as conferências reais",
    );
    const final = w.getHistorico()[0];
    assert.equal(final.status, esperado);
    assert.equal(final.checkout.resumoFinalEnviado, false);
    assert.equal(final.checkout.laudoSaidaEnviado, false);
    assert.ok(Date.parse(final.encerradoEm));
    assert.equal(
      w.calcularDataGarantia(final).getTime() - Date.parse(final.encerradoEm),
      90 * 86400000,
    );
    assert.deepEqual(JSON.parse(JSON.stringify(final.fotos)), os.fotos);
  });
test("9: backup completo restaura sinais locais sem inventar envio, e recusa tipo inválido", async () => {
  const {
    criarBackupCompleto,
    validarBackupCompleto,
    restaurarBaseCompleta,
    lerBaseCompleta,
  } = require("../modules/backup-completo.mjs");
  const os = fixture("Em Manutenção");
  os.fotos = { checkin: [], checkout: [] };
  os.preOrcamento = { salvoLocal: true, enviado: false };
  os.checkout.laudoSaidaSalvoLocal = true;
  os.checkout.laudoSaidaEnviado = false;
  const raws = [JSON.stringify([os]), null, null, null, null];
  const backup = await criarBackupCompleto(raws, "1.26.0-homologacao-parcial");
  const payload = await validarBackupCompleto(backup);
  const mapa = new Map();
  const storage = {
    getItem: (k) => mapa.get(k) ?? null,
    setItem: (k, v) => mapa.set(k, v),
    removeItem: (k) => mapa.delete(k),
  };
  restaurarBaseCompleta(storage, "teste", payload, [
    null,
    null,
    null,
    null,
    null,
  ]);
  const restaurada = JSON.parse(lerBaseCompleta(storage, "teste")[0])[0];
  assert.equal(restaurada.preOrcamento.salvoLocal, true);
  assert.equal(restaurada.preOrcamento.enviado, false);
  assert.equal(restaurada.checkout.laudoSaidaSalvoLocal, true);
  assert.equal(restaurada.checkout.laudoSaidaEnviado, false);
  os.checkout.laudoSaidaSalvoLocal = "sim";
  await assert.rejects(
    criarBackupCompleto(
      [JSON.stringify([os]), null, null, null, null],
      "teste",
    ),
    /laudoSaidaSalvoLocal/,
  );
});
