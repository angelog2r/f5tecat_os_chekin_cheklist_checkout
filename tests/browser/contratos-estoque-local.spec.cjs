const { irParaAba } = require("../helpers/menu-navegacao.cjs");
const {
  entrarAssistenciaSintetica,
} = require("../helpers/acesso-sintetico.cjs");
const { test, expect } = require("@playwright/test");
const crypto = require("node:crypto");
const fs = require("node:fs");
const { fixture } = require("../helpers/qaqc-fixture.cjs");
const gestaoVazia = () => ({
  formato: 1,
  aparelhos: [],
  vinculos: [],
  comentarios: [],
  agenda: [],
  avaliacoes: [],
  contratos: [],
  geracoes: [],
  produtos: [],
  pecasEstoque: [],
  movimentosEstoque: [],
});
const base = "f5tec_os_history_v1";
const cliente = {
  id: "c1",
  nome: "Cliente recorrente sintético",
  cpf: "0",
  telefone: "51999990000",
  telefoneAdicional: "",
  endereco: "Fictício",
};
const aparelho = {
  id: "a1",
  clienteId: "c1",
  tipo: "PC / Notebook",
  marca: "QA",
  modelo: "Notebook recorrente",
  cor: "Preto",
  estadoEntrada: "Risco sintético",
};
async function iniciar(page, ordens = [], extraGestao = {}) {
  const erros = [],
    externos = [];
  page.on("pageerror", (e) => erros.push(e.message));
  page.on("request", (r) => {
    if (r.url().startsWith("https://")) externos.push(r.url());
  });
  await page.route("https://**/*", (r) => r.abort());
  // Somente hash sintético de teste; comparação SHA-256 real da UI, sem bypass.
  const hash = crypto
    .createHash("sha256")
    .update("contratos-estoque-sintetico")
    .digest("hex");
  await page.route("**/config.mjs*", async (r) => {
    const response = await r.fetch();
    await r.fulfill({
      response,
      body: (await response.text()).replace(
        /07334386287751ba02a4588c1a0875dbd074a61bd9e6ab7c48d244eacd0c99e0/g,
        hash,
      ),
    });
  });
  const dados = { ...gestaoVazia(), ...extraGestao, aparelhos: [aparelho] };
  await page.addInitScript(
    ({ base, ordens, cliente, dados }) => {
      if (localStorage.getItem(base) === null) {
        localStorage.setItem(base, JSON.stringify(ordens));
        localStorage.setItem(
          base + "_clientes_v1",
          JSON.stringify({ formato: 1, itens: [cliente] }),
        );
        localStorage.setItem(base + "_gestao_local_v1", JSON.stringify(dados));
      }
    },
    { base, ordens, cliente, dados },
  );
  await page.goto("./?sem-instrumentacao=1");
  await page.keyboard.press("Escape");
  await expect(page.locator("#teczinhoAvatar")).toBeVisible();
  // O balão (aberto por padrão) pode cobrir o rodapé: esconde antes do clique.
  if (await page.locator("#teczinhoFala").isVisible()) {
    await page.locator("#teczinhoAvatar").click();
    await expect(page.locator("#teczinhoFala")).toBeHidden();
  }
  await page.locator("#acessoTecnico > summary").click();
  await expect(page.locator("#gestaoLocal")).toBeHidden();
  await page.locator("#entrarAssistencia").click();
  await page.locator("#senhaAbas").fill("contratos-estoque-sintetico");
  await page.locator("#formAcessoProtegido button[type=submit]").click();
  await irParaAba(page, "quadro");
  return { erros, externos };
}
const aba = (page, nome) =>
  irParaAba(
    page,
    { Contratos: "contratos", Estoque: "estoque", Quadro: "quadro" }[nome],
  );
const estado = (page) =>
  page.evaluate(
    (base) => ({
      g: JSON.parse(localStorage.getItem(base + "_gestao_local_v1")),
      h: JSON.parse(localStorage.getItem(base)),
    }),
    base,
  );
const enviar = (page, id) =>
  page.locator("#" + id + " button[type=submit]").click();
// O aviso anterior continua na tela. Sem limpá-lo, uma espera pelo mesmo texto
// passa antes de a operação atual gravar (a gravação aguarda uma Web Lock).
const limparAviso = (page) =>
  page.locator("#gestaoAviso").evaluate((el) => (el.textContent = ""));

test("25 nativo offline: contrato por cliente/aparelho gera período sem duplicar na recarga e restaura no backup", async ({
  page,
}) => {
  const { erros, externos } = await iniciar(page);
  await aba(page, "Contratos");
  await page.locator("#gestao_tituloContrato").fill("Revisão mensal sintética");
  await page.locator("#gestao_clienteContrato").selectOption("c1");
  await page.locator("#gestao_aparelhoContrato").selectOption("a1");
  await page.locator("#gestao_desc_0").fill("Revisão mensal do notebook");
  await page.locator("#gestao_valor_0").fill("150,00");
  await enviar(page, "gestaoContratoForm");
  await expect(page.locator("#gestaoAviso")).toContainText("Alteração salva");
  expect((await estado(page)).h).toHaveLength(0);
  await page.locator("#gestaoGerarContratos").click();
  await expect(page.locator("#gestaoAviso")).toContainText("1 OS criada");
  let dados = await estado(page);
  expect(dados.h).toHaveLength(1);
  expect(dados.g.geracoes).toHaveLength(1);
  expect(dados.h[0].status).toBe("Agendamento Pendente");
  expect(dados.h[0].workflow.aparelhoRecebido).toBe(false);
  expect(dados.h[0].checkout.financeiroAprovado).toBe(false);
  expect(dados.h[0].financeiro).toBeUndefined();
  await page.locator("#gestaoGerarContratos").click();
  await expect(page.locator("#gestaoAviso")).toContainText("Nenhum período");
  await page.reload();
  if (await page.locator("#bootScreen").evaluate((e) => e.open))
    await page.keyboard.press("Escape");
  // Recarregar exige a senha de novo; este trecho testa a geração, não o bloqueio.
  await entrarAssistenciaSintetica(page, "contratos-estoque-sintetico");
  await expect(page.locator("#conteudoAssistencia")).toBeVisible();
  await irParaAba(page, "quadro");
  await aba(page, "Contratos");
  dados = await estado(page);
  expect(dados.h).toHaveLength(1);
  expect(dados.g.geracoes).toHaveLength(1);
  const restaurado = await page.evaluate(async (base) => {
    const api = await import("./modules/backup-completo.mjs?v=26");
    const b = await api.criarBackupCompleto(
      api.lerBaseCompleta(localStorage, base),
      "homologacao",
    );
    const p = await api.validarBackupCompleto(b);
    api.restaurarBaseCompleta(
      localStorage,
      base + "_destino_sintetico",
      p,
      api.lerBaseCompleta(localStorage, base + "_destino_sintetico"),
    );
    const r = await api.criarBackupCompleto(
      api.lerBaseCompleta(localStorage, base + "_destino_sintetico"),
      "qa",
    );
    return { versao: b.versao, g: r.payload.gestaoLocal };
  }, base);
  expect(restaurado.versao).toBe(4);
  expect(restaurado.g).toEqual(dados.g);
  await page
    .locator("#gestaoLocal")
    .screenshot({ path: ".cache/homologacao-local/contrato-local-mobile.png" });
  expect(erros).toEqual([]);
  expect(externos).toEqual([]);
});

test("26 nativo offline: associação, execução, baixa única, falha atômica, devolução física e serviço sem peça", async ({
  page,
}) => {
  const o = fixture("Aprovado");
  o.registros = [
    {
      id: 1,
      categoria: "Peça",
      descricao: "Peça de teste",
      quantidade: 2,
      valor: 60,
      selecionado: true,
    },
  ];
  const foto =
    "data:image/jpeg;base64," +
    fs.readFileSync("tests/fixtures/photo-probe.jpg").toString("base64");
  o.fotos = {
    checkin: [foto],
    checkout: [foto],
    indices: {
      checkin: { fotoEntrada1: 0 },
      checkout: { fotoSaida1: 0, fotoSaida2: 0, fotoSaida7: 0 },
    },
  };
  const servico = fixture("Aprovado");
  servico.numero = "2026-0002";
  servico.registros = [
    {
      id: 1,
      categoria: "Serviço",
      descricao: "Somente serviço",
      quantidade: 1,
      valor: 50,
    },
  ];
  servico.fotos = o.fotos;
  const { erros, externos } = await iniciar(page, [o, servico]);
  await aba(page, "Estoque");
  for (const [id, valor] of Object.entries({
    produtoDescricao: "Peça sintética local",
    produtoCusto: "20",
    produtoPreco: "60",
    produtoMinimo: "1",
    produtoInicial: "3",
  }))
    await page.locator("#gestao_" + id).fill(valor);
  await enviar(page, "gestaoProdutoForm");
  await expect(page.locator("#gestaoAviso")).toContainText("Alteração salva");
  const p = (await estado(page)).g.produtos[0];
  await page.locator("#gestao_osSelecionada").selectOption("2026-0001");
  await page.locator("#gestao_vinculoItem").selectOption("1");
  await page.locator("#gestao_vinculoProduto").selectOption(p.id);
  await enviar(page, "gestaoVinculoEstoqueForm");
  await limparAviso(page);
  await page
    .getByRole("button", { name: "Confirmar vínculo", exact: true })
    .click();
  await expect(page.locator("#gestaoAviso")).toContainText("Alteração salva");
  expect((await estado(page)).g.movimentosEstoque).toHaveLength(1);
  await aba(page, "Quadro");
  for (const num of ["2026-0001", "2026-0001", "2026-0002"]) {
    const card = page
      .locator(".gestao-os")
      .filter({ has: page.getByRole("heading", { name: new RegExp(num) }) });
    await card.getByLabel("Mover para etapa").selectOption("Em reparo");
    await card.getByRole("button", { name: "Mover OS", exact: true }).click();
    await limparAviso(page);
    await page.getByRole("button", { name: "Mover", exact: true }).click();
    await expect(page.locator("#gestaoAviso")).toContainText(
      "Etapa atualizada",
    );
  }
  let dados = await estado(page);
  expect(
    dados.g.movimentosEstoque.filter((m) => m.tipo === "Consumo"),
  ).toHaveLength(1);
  expect(dados.g.movimentosEstoque.reduce((s, m) => s + m.delta, 0)).toBe(1);
  expect(dados.h[0].fotos).toEqual(o.fotos);
  expect(dados.h[1].status).toBe("Em Manutenção");
  const antes = await page.evaluate(
    (base) => ({
      h: localStorage.getItem(base),
      g: localStorage.getItem(base + "_gestao_local_v1"),
    }),
    base,
  );
  // Injeta uma falha de quota somente na fixture. Exercita o setter ES real e seu journal.
  const falha = await page.evaluate(async (base) => {
    const { setHistorico, getHistorico } =
      await import("./modules/aplicacao/historico-repositorio.mjs?v=26");
    const h = getHistorico();
    h[0].registros[0].quantidade = 3;
    const set = Storage.prototype.setItem;
    let falhou = false;
    Storage.prototype.setItem = function (k, v) {
      if (k === base + "_gestao_local_v1" && !falhou) {
        falhou = true;
        throw new DOMException("Quota de teste", "QuotaExceededError");
      }
      return set.call(this, k, v);
    };
    try {
      setHistorico(h);
      return "FALHA NÃO OCORREU";
    } catch (e) {
      return e.message;
    } finally {
      Storage.prototype.setItem = set;
    }
  }, base);
  expect(falha).toContain("anteriores recuperados");
  expect(
    await page.evaluate(
      (base) => ({
        h: localStorage.getItem(base),
        g: localStorage.getItem(base + "_gestao_local_v1"),
      }),
      base,
    ),
  ).toEqual(antes);
  await aba(page, "Estoque");
  await page.locator("#gestao_osSelecionada").selectOption("2026-0001");
  await expect(page.locator("#gestaoConteudo")).toContainText("ESTOQUE BAIXO");
  await page
    .getByLabel("Motivo da devolução física")
    .fill("Peça fisicamente devolvida na conferência sintética");
  await page
    .getByRole("button", { name: "Devolver consumo desta peça", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Confirmar devolução", exact: true })
    .click();
  await expect(page.locator("#gestaoAviso")).toContainText("Alteração salva");
  dados = await estado(page);
  expect(dados.g.movimentosEstoque.reduce((s, m) => s + m.delta, 0)).toBe(3);
  expect(dados.g.pecasEstoque[0].suspenso).toBe(true);
  await page
    .locator("#gestaoLocal")
    .screenshot({ path: ".cache/homologacao-local/estoque-local-mobile.png" });
  expect(erros).toEqual([]);
  expect(externos).toEqual([]);
});

test("25 nativo: geração ao desbloquear a aplicação é idempotente entre aberturas", async ({
  page,
}) => {
  const agora = new Date(),
    inicio = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
  const contrato = {
    id: "ct_automatico",
    clienteId: "c1",
    aparelhoId: "a1",
    titulo: "Recorrência automática sintética",
    inicio,
    periodicidadeMeses: 1,
    ativo: true,
    itens: [
      {
        id: "i1",
        categoria: "Serviço",
        descricao: "Revisão",
        quantidade: 1,
        valorCentavos: 10000,
      },
    ],
  };
  const { erros, externos } = await iniciar(page, [], {
    contratos: [contrato],
  });
  await expect.poll(async () => (await estado(page)).g.geracoes.length).toBe(1);
  expect((await estado(page)).h).toHaveLength(1);
  await page.reload();
  if (await page.locator("#bootScreen").evaluate((e) => e.open))
    await page.keyboard.press("Escape");
  // Recarregar exige a senha de novo; este trecho testa a geração, não o bloqueio.
  await entrarAssistenciaSintetica(page, "contratos-estoque-sintetico");
  await expect(page.locator("#conteudoAssistencia")).toBeVisible();
  await irParaAba(page, "quadro");
  await aba(page, "Contratos");
  await page.locator("#gestaoGerarContratos").click();
  await expect(page.locator("#gestaoAviso")).toContainText("Nenhum período");
  expect((await estado(page)).h).toHaveLength(1);
  expect((await estado(page)).g.geracoes).toHaveLength(1);
  expect(erros).toEqual([]);
  expect(externos).toEqual([]);
});

test("25/26 nativo: boot recupera journal interrompido antes de ler histórico inconsistente", async ({
  page,
}) => {
  await page.addInitScript((base) => {
    if (sessionStorage.getItem("journal_fixture")) return;
    sessionStorage.setItem("journal_fixture", "1");
    localStorage.setItem(base, "HISTORICO-INTERROMPIDO-SINTETICO");
    localStorage.setItem(
      base + ":transacao-gestao",
      JSON.stringify({ formato: 1, antes: ["[]", null] }),
    );
  }, base);
  const { erros, externos } = await iniciar(page);
  expect((await estado(page)).h).toEqual([]);
  expect(
    await page.evaluate(
      (base) => localStorage.getItem(base + ":transacao-gestao"),
      base,
    ),
  ).toBeNull();
  expect(erros).toEqual([]);
  expect(externos).toEqual([]);
});
