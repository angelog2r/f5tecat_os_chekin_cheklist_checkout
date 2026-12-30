const { test, expect } = require("@playwright/test");
const { fecharSobre } = require("../helpers/sobre.cjs");
async function abrir(page) {
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.route("https://**/*", (r) => r.abort());
  // Regressões do domínio no formulário completo (fallback sem guia).
  await page.route("**/f5tec-pages/modules/fluxo-guiado.mjs*", (route) =>
    route.abort(),
  );
  await page.goto("./");
  await fecharSobre(page);
  await page.evaluate(() => {
    window.mensagensTeste = [];
    reservarJanelaWhatsApp = () => null;
    abrirWhatsApp = (url) => {
      window.mensagensTeste.push(new URL(url).searchParams.get("text"));
      return true;
    };
  });
  return erros;
}
test("histórico não conclui OS incompleta pelo seletor", async ({ page }) => {
  const erros = await abrir(page);
  await page.evaluate(() => {
    setHistorico([{ numero: "2026-0001", status: "Em Diagnóstico" }]);
    alternarModo("historico", true);
  });
  await page.locator(".status-select").selectOption("Concluído");
  await expect(page.locator("#dialogoModal")).toBeVisible();
  await expect(page.locator("#dialogoMensagem")).toContainText(
    "Aprovação financeira",
  );
  expect(await page.evaluate(() => getHistorico()[0].status)).toBe(
    "Em Diagnóstico",
  );
  expect(erros).toEqual([]);
});
test("opção de desistência sem recebimento foi removida; cancelamento usa o fluxo normal", async ({
  page,
}) => {
  const erros = await abrir(page);
  await page.evaluate(() => {
    document.getElementById("telefone").value = "(51) 99999-0000";
    document.getElementById("cliente").value = "Camila Teste";
    document.getElementById("aparelhoRecebido").checked = true;
    alternarModo("os", true);
  });
  await expect(page.locator("#desistenciaSemRecebimento")).toHaveCount(0);
  await page.locator("#formaPagamento").selectOption("PIX");
  await page.locator("#statusReparo").selectOption("Cancelamento");
  await page.locator(".btn-submit").click();
  await expect(page.locator("#blocoCheckout")).toBeVisible();
  expect(await page.evaluate(() => obterDadosPagamento().totalFinal)).toBe(50);
  const mensagens = await page.evaluate(() => window.mensagensTeste);
  expect(mensagens).toHaveLength(1);
  expect(mensagens[0]).toContain("cancelado");
  expect(mensagens[0]).not.toContain("Não recebemos o aparelho");
  expect(erros).toEqual([]);
});
test("sem confirmação de pagamento: somente avaria pendente bloqueia encerramento físico", async ({
  page,
}) => {
  const erros = await abrir(page);
  await page.evaluate(() => {
    const f = "data:image/jpeg;base64,YWJj";
    setHistorico([
      {
        numero: "2026-0001",
        status: "Agendamento de Entrega",
        cliente: { nome: "Marina Teste", telefone: "(51) 99999-0000" },
        diagnostico: { statusReparo: "Aprovado" },
        registros: [
          {
            id: 1,
            categoria: "Serviço",
            descricao: "Reparo",
            quantidade: 1,
            valor: 500,
          },
        ],
        pagamento: { forma: "PIX", total: 500 },
        checkout: {
          financeiroAprovado: true,
          laudoSaidaEnviado: true,
          aparelhoTestado: true,
          pagamentoRecebido: false,
          servicosRealizados: "Reparo realizado",
          tipoEntregaFinal: "Retirada na loja",
          dataHoraAgendamento: "2026-12-07T14:00",
          respostaAgendamentoEntrega: "Sim",
        },
        checklist: {
          out: Object.fromEntries(
            Array.from({ length: 25 }, (_, i) => ["out_" + i, "OK"]),
          ),
        },
        comodato: {
          solicitado: true,
          disponivel: true,
          disponibilidade: "Sim",
          marca: "Samsung",
          modelo: "A10",
          cor: "Azul",
          recolhido: true,
          devolucao: { estado: "Defeito" },
        },
        workflow: {
          confirmacaoRecebimentoExplicita: true,
          aparelhoRecebido: true,
          recebimentos: [],
        },
        fotos: {
          checkin: [f, f, f, f, f],
          checkout: [f, f, f, f, f, f],
          indices: {
            checkin: {
              fotoEntrada1: 0,
              fotoEntrada2: 1,
              comodatoFotoFrente: 2,
              comodatoFotoVerso: 3,
              comodatoFotoIMEI: 4,
            },
            checkout: {
              fotoSaida1: 0,
              fotoSaida2: 1,
              fotoSaida7: 2,
              comodatoDevFrente: 3,
              comodatoDevVerso: 4,
              comodatoDevIMEI: 5,
            },
          },
        },
      },
    ]);
    carregarOSNoFormulario("2026-0001");
    alternarModo("checkout", true);
  });
  await expect(page.locator("#controleRecebimentos")).toBeHidden();
  await expect(page.locator("#chkPagamentoRecebido")).toBeHidden();
  expect(await page.evaluate(() => atualizarEstadoEnvio())).toBe(false);
  await page.locator("#resolucaoAvaria").selectOption("resolvida");
  await page
    .locator("#motivoResolucaoAvaria")
    .fill("Avaria avaliada e resolvida com o cliente; kit conferido.");
  expect(await page.evaluate(() => atualizarEstadoEnvio())).toBe(true);
  await page.evaluate(() => {
    obterLinkFotoPublica = async (arquivo) =>
      "https://example.invalid/" + arquivo.name;
  });
  await page.locator(".btn-submit").click();
  expect(await page.evaluate(() => getHistorico()[0].status)).toBe("Concluído");
  expect(await page.evaluate(() => comodatoLiberado(getHistorico()[0]))).toBe(
    true,
  );
  await expect
    .poll(() => page.evaluate(() => window.mensagensTeste.length), {
      timeout: 10000,
    })
    .toBeGreaterThan(0);
  const mensagem = await page.evaluate(() => window.mensagensTeste.at(-1));
  expect(mensagem).toContain("Avalie nosso atendimento");
  expect(mensagem).toContain("https://g.page/");
  for (const categoria of [
    "APARELHO DO CLIENTE — ENTRADA",
    "COMODATO — ENTREGA AO CLIENTE",
    "APARELHO DO CLIENTE — SAÍDA",
    "COMODATO — DEVOLUÇÃO À ASSISTÊNCIA",
  ])
    expect(mensagem).toContain("*" + categoria + "*");
  expect((mensagem.match(/https:\/\/example.invalid\//g) || []).length).toBe(
    11,
  );
  expect(mensagem).not.toContain("Saldo:");
  expect(erros).toEqual([]);
});
test("duas abas registram comodato sem identificador único; controle é pela descrição e fotos", async ({
  page,
  context,
}) => {
  const erros = await abrir(page);
  const segunda = await context.newPage();
  await abrir(segunda);
  for (const p of [page, segunda])
    await p.evaluate(() => {
      document.querySelector(
        'input[name="comodato"][value="Sim (Sujeito a disponibilidade)"]',
      ).checked = true;
      document.querySelector(
        'input[name="disponibilidadeComodato"][value="Sim"]',
      ).checked = true;
      document.getElementById("comodatoMarca").value = "Samsung";
      document.getElementById("comodatoModelo").value = "A10";
    });
  expect(await page.evaluate(() => salvarOS("Agendamento"))).toBe("2026-0001");
  expect(await segunda.evaluate(() => salvarOS("Agendamento"))).toBe(
    "2026-0002",
  );
  expect(erros).toEqual([]);
});
test("link transporta apenas declaração identificada de aceite; nunca senha ou assinatura autenticada", async ({
  page,
  context,
}) => {
  const erros = await abrir(page);
  await page.locator("#aceiteTermos").check();
  const hash = await page.evaluate(() => {
    document.getElementById("senha").value = "NUNCA-NO-LINK";
    return new URL(gerarLinkCheckin("tecnico")).hash;
  });
  const outra = await context.newPage();
  await outra.route("https://**/*", (r) => r.abort());
  await outra.goto("./" + hash);
  await fecharSobre(outra);
  expect(await outra.locator("#aceiteTermos").isChecked()).toBe(false);
  expect(await outra.locator("#senha").inputValue()).toBe("");
  expect(await outra.evaluate(() => textoEvidenciaAceite())).toContain(
    "declaração de aceite recebida pelo link",
  );
  expect(erros).toEqual([]);
});

test("agenda aceita mantém fotos e comandos inertes até confirmar recebimento; filtro final é dropdown", async ({
  page,
}) => {
  const erros = await abrir(page);
  await page.evaluate(() => {
    document.getElementById("servicoEntrega").value = "Sim";
    atualizarCamposEntrega();
    alternarModo("tecnico", true);
  });
  await expect(page.locator("#aparelhoRecebido")).toBeDisabled();
  await page
    .locator('input[name="confirmacaoAgendamento"][value="Sim"]')
    .check();
  await expect(page.locator("#aparelhoRecebido")).toBeEnabled();
  expect(await page.locator("#blocoBancada").evaluate((el) => el.inert)).toBe(
    true,
  );
  await expect(page.locator(".btn-submit")).toHaveAttribute(
    "aria-disabled",
    "true",
  );
  await page.evaluate(() => enviarWhatsApp());
  await expect(page.locator("#blocoTecnico")).toBeVisible();
  await page
    .locator('[data-confirmacao="aparelhoRecebido"] input[value="Sim"]')
    .check();
  expect(await page.locator("#blocoBancada").evaluate((el) => el.inert)).toBe(
    false,
  );
  await page.locator("#btnMarcarTodosOKHw").click();
  expect(await page.locator('input[name="hw_0"][value="OK"]').isChecked()).toBe(
    true,
  );
  await page
    .locator('[data-confirmacao="aparelhoRecebido"] input[value="Não"]')
    .check();
  expect(await page.locator("#blocoBancada").evaluate((el) => el.inert)).toBe(
    true,
  );
  await page.evaluate(() => {
    setHistorico([
      { numero: "2026-0001", status: "Agendamento" },
      { numero: "2026-0002", status: "Em Diagnóstico" },
    ]);
    alternarModo("historico", true);
  });
  await expect(page.locator("#filtroStatus")).toHaveJSProperty(
    "tagName",
    "SELECT",
  );
  await page.locator("#filtroStatus").selectOption("Agendamento");
  await expect(page.locator(".os-card")).toHaveCount(1);
  await expect(page.locator(".os-card")).toContainText("2026-0001");
  expect(erros).toEqual([]);
});

for (const tipo of ["Retirada na loja", "Tele-busca e Entrega"])
  test(`checkout envia e reenvia checklist antes de escolher ${tipo}; depois confirma agendamento`, async ({
    page,
  }) => {
    const erros = await abrir(page);
    await page.evaluate(() => {
      const f =
        "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=";
      setHistorico([
        {
          numero: "2026-0001",
          status: "Em Manutenção",
          cliente: { nome: "Cliente Teste", telefone: "(51) 99999-0000" },
          diagnostico: { statusReparo: "Aprovado" },
          registros: [
            {
              id: 1,
              categoria: "Serviço",
              descricao: "Reparo",
              quantidade: 1,
              valor: 100,
            },
          ],
          pagamento: { forma: "PIX", total: 100 },
          checkout: {
            financeiroAprovado: true,
            servicosRealizados: "Reparo realizado",
          },
          workflow: {
            confirmacaoRecebimentoExplicita: true,
            aparelhoRecebido: true,
          },
          checklist: {
            out: Object.fromEntries(
              Array.from({ length: 25 }, (_, i) => ["out_" + i, "OK"]),
            ),
          },
          fotos: {
            checkout: [f, f],
            indices: { checkout: { fotoSaida1: 0, fotoSaida2: 1 } },
          },
        },
      ]);
      carregarOSNoFormulario("2026-0001");
      alternarModo("checkout", true);
      obterLinkFotoPublica = async (arquivo) =>
        "https://example.invalid/" + arquivo.name;
    });
    const botao = page.locator("#btnEnviarLaudoSaida");
    await expect(botao).toBeEnabled();
    await botao.click();
    await expect(page.locator("#retornoEnvioCheckout")).toContainText("IMEI");
    await expect(page.locator("#fotoSaida7")).toBeFocused();
    expect(await page.evaluate(() => window.mensagensTeste.length)).toBe(0);
    await page.evaluate(() => {
      const h = getHistorico();
      h[0].fotos.checkout.push(h[0].fotos.checkout[0]);
      h[0].fotos.indices.checkout.fotoSaida7 = 2;
      setHistorico(h);
      atualizarEstadoEnvio();
    });
    await botao.click();
    await expect(botao).toBeEnabled();
    await expect(botao).toContainText("Reenviar");
    await expect(page.locator("#tipoEntregaFinal")).toHaveValue("");
    await expect(page.locator("#dataHoraAgendamento")).toHaveValue("");
    await botao.click();
    await expect(botao).toBeEnabled();
    expect(await page.evaluate(() => window.mensagensTeste.length)).toBe(2);
    for (const mensagem of await page.evaluate(() => window.mensagensTeste)) {
      expect(mensagem).toContain("COMO DESEJA RECEBER O APARELHO?");
      expect(
        (mensagem.match(/https:\/\/example.invalid\//g) || []).length,
      ).toBe(3);
    }
    expect(await page.evaluate(() => getHistorico()[0].status)).toBe(
      "Check-out Concluído",
    );
    await page.locator("#tipoEntregaFinal").selectOption(tipo);
    await page.evaluate(() => {
      document.getElementById("dataHoraAgendamento").value = "2026-12-09T14:00";
      document
        .getElementById("dataHoraAgendamento")
        .dispatchEvent(new Event("change", { bubbles: true }));
    });
    if (tipo === "Tele-busca e Entrega")
      await page.locator("#enderecoEntregaFinal").fill("Rua Teste, 1");
    await page
      .locator(
        '[data-confirmacao="respostaAgendamentoEntrega"] input[value="Sim"]',
      )
      .check();
    await page.locator("#btnEnviarConfirmacaoAgendamento").click();
    // O clique dispara salvarOS assíncrono antes de preparar o WhatsApp.
    // Aguarda o efeito real, sem presumir que click() espera o listener concluir.
    await expect
      .poll(() => page.evaluate(() => window.mensagensTeste.length))
      .toBe(3);
    expect(await page.evaluate(() => window.mensagensTeste.at(-1))).toContain(
      "14:00",
    );
    expect(
      await page.evaluate(
        () => getHistorico()[0].checkout.respostaAgendamentoEntrega,
      ),
    ).toBe("Sim");
    expect(await page.evaluate(() => getHistorico()[0].status)).not.toBe(
      "Concluído",
    );
    await expect(page.locator("#blocoCheckout")).toBeVisible();
    expect(erros).toEqual([]);
  });

test("termos completos em botão separado abaixo do histórico: somente checkout, avança após termos e preserva OS", async ({
  page,
}) => {
  const erros = await abrir(page);
  await expect(page.locator("#areaEnviarTermosCompletos")).toBeHidden();
  await page.evaluate(() => {
    setHistorico([
      {
        numero: "2026-0001",
        status: "Concluído",
        termosAceitos: true,
        cliente: { nome: "Cliente Termos", telefone: "(51) 99999-0000" },
      },
    ]);
    carregarOSNoFormulario("2026-0001");
    alternarModo("checkout", true);
    window.historicoAntesTermos = JSON.stringify(getHistorico());
    // A mensagem usa o snapshot dos termos da OS (ou o texto canônico atual);
    // a região HTML pode conter marcadores de apresentação que não são conteúdo.
    window.textoIntegralTermos =
      getHistorico()[0].termosSnapshot?.texto || window.obterTermosCompletos();
    enviarMensagemComFotos = async () => {
      throw Error("termos não podem enviar fotos");
    };
    uploadFotoPublica = async () => {
      throw Error("termos não podem fazer upload");
    };
  });
  const botao = page.locator("#btnEnviarTermosCompletos");
  await expect(botao).toBeVisible();
  expect(
    await page.evaluate(
      () => document.querySelector(".btn-submit").nextElementSibling.id,
    ),
  ).toBe("areaEnviarTermosCompletos");
  await botao.click();
  await expect(page.locator("#blocoHistorico")).toBeVisible();
  await expect(botao).toBeHidden();
  const primeira = await page.evaluate(() => window.mensagensTeste[0]);
  expect(primeira).toContain(
    await page.evaluate(() => window.textoIntegralTermos),
  );
  expect(primeira).toContain("total validade legal.");
  expect(primeira).not.toContain("FOTOS DO ATENDIMENTO");
  expect(primeira).not.toContain("Não é assinatura autenticada");
  expect(await page.evaluate(() => window.mensagensTeste.length)).toBe(1);
  expect(
    await page.evaluate(
      () => JSON.stringify(getHistorico()) === window.historicoAntesTermos,
    ),
  ).toBe(true);
  await expect(page.locator("#blocoHistorico")).toBeVisible();
  expect(erros).toEqual([]);
});

test("sem fonte segura de identificador, aceite é desmarcado e usuário recebe aviso", async ({
  page,
}) => {
  const erros = await abrir(page);
  await page.evaluate(() => {
    Object.defineProperty(window, "crypto", { configurable: true, value: {} });
  });
  await page.locator("#aceiteTermos").click();
  await expect(page.locator("#aceiteTermos")).not.toBeChecked();
  await expect(page.locator("#referenciaAceite")).toHaveValue("");
  await expect(page.locator("#dialogoMensagem")).toContainText(
    "não permite gerar identificadores seguros",
  );
  expect(erros).toEqual([]);
});
