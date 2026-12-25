const { test, expect } = require("@playwright/test");
const {
  configurarAcessoSintetico,
  entrarAssistenciaSintetica,
} = require("../helpers/acesso-sintetico.cjs");

async function abrirCliente(page) {
  const erros = [];
  page.on("pageerror", (e) => erros.push(e.message));
  await page.route("https://**/*", (r) => r.abort());
  await configurarAcessoSintetico(page);
  await page.goto("./?sem-instrumentacao=1");
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#flowTitle")).toBeVisible();
  return erros;
}

function sobrepoe(a, b) {
  return (
    a.x < b.x + b.width - 1 &&
    a.x + a.width - 1 > b.x &&
    a.y < b.y + b.height - 1 &&
    a.y + a.height - 1 > b.y
  );
}

test("item 1: cliente sem contagem de perguntas nem barra de progresso", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const erros = await abrirCliente(page);
  await expect(page.locator("#flowCount")).toHaveCount(0);
  await expect(page.locator("#flowProgress")).toHaveCount(0);
  const cabeca = await page.locator("#flowHeader").textContent();
  expect(cabeca || "").not.toMatch(/Pergunta\s+\d+/);
  await page.locator("#cliente").fill("Pessoa fictícia da entrega");
  await page.locator("#flowNext").click();
  await expect(page.locator("#flowTitle")).not.toHaveText(/tua nome completo/i);
  await expect(page.locator("#flowCount")).toHaveCount(0);
  await expect(page.locator("#flowProgress")).toHaveCount(0);
  expect(erros).toEqual([]);
});

test("item 2: balão não bloqueia o clique (atravessa) e some só pelo avatar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrirCliente(page);
  const fala = page.locator("#teczinhoFala");
  await expect(fala).toBeVisible();
  const caixa = await fala.evaluate((el) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  const atravessa = await page.evaluate(
    ([x, y]) => {
      const el = document.elementFromPoint(x, y);
      return !el?.closest?.("#teczinhoFala");
    },
    [caixa.x, caixa.y],
  );
  expect(atravessa).toBe(true);
  const ponteiro = await fala.evaluate(
    (el) => getComputedStyle(el).pointerEvents,
  );
  expect(ponteiro).toBe("none");
  await page.locator("#teczinhoAvatar").click();
  await expect(fala).toBeHidden();
  await page.locator("#teczinhoAvatar").click();
  await expect(fala).toBeVisible();
});

async function abrirMenu(page) {
  await entrarAssistenciaSintetica(page);
  await expect(page.locator("body")).toHaveAttribute(
    "data-menu-assistencia",
    "",
  );
}

test("item 3: faixa de descrição não sobrepõe menu, rodapé nem versão", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrirCliente(page);
  await page.locator("#cliente").fill("Pessoa fictícia da faixa");
  await abrirMenu(page);
  await page.locator("#btnModoEstoque").click();
  const faixa = page.locator("#menuAssistenciaDescricao");
  await expect(faixa).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute(
    "data-menu-assistencia",
    "",
  );
  const medicao = await page.evaluate(() => {
    const elo = (el) => {
      if (!el) return null;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return {
        tag: el.tagName.toLowerCase(),
        display: cs.display,
        flexDirection: cs.flexDirection,
        flexGrow: cs.flexGrow,
        flexShrink: cs.flexShrink,
        flexBasis: cs.flexBasis,
        minHeight: cs.minHeight,
        altura: Math.round(r.height),
        topo: Math.round(r.top),
        clientHeight: el.clientHeight,
        scrollHeight: el.scrollHeight,
      };
    };
    const faixa = document.getElementById("menuAssistenciaDescricao");
    const grade = document.querySelector(".abas-principais");
    const conteudoEl = document.getElementById("conteudoAssistencia");
    const coletar = (alvo) => {
      const achados = [];
      const ver = (regra) => {
        if (regra.selectorText && alvo.matches(regra.selectorText)) {
          const props = {};
          for (const prop of [
            "display",
            "flex",
            "flex-grow",
            "flex-shrink",
            "flex-basis",
            "min-height",
            "max-height",
            "height",
            "overflow",
            "overflow-y",
            "position",
            "padding-top",
          ]) {
            const valor = regra.style.getPropertyValue(prop);
            if (valor)
              props[prop] =
                valor + (regra.style.getPropertyPriority(prop) ? "!" : "");
          }
          if (Object.keys(props).length)
            achados.push({ sel: regra.selectorText.slice(0, 70), props });
        }
        if (regra.cssRules) for (const sub of regra.cssRules) ver(sub);
      };
      for (const folha of document.styleSheets) {
        try {
          for (const regra of folha.cssRules) ver(regra);
        } catch {
          /* folha externa sem acesso neste teste */
        }
      }
      return achados;
    };
    const csConteudo = getComputedStyle(conteudoEl);
    return {
      regrasConteudo: coletar(conteudoEl),
      alturaCssConteudo: csConteudo.height,
      maxAlturaConteudo: csConteudo.maxHeight,
      overflowConteudo: csConteudo.overflow,
      posicaoConteudo: csConteudo.position,
      quantosConteudo: document.querySelectorAll("#conteudoAssistencia").length,
      cadeiaConteudo: [
        conteudoEl.parentElement,
        conteudoEl.parentElement?.parentElement,
        conteudoEl.parentElement?.parentElement?.parentElement,
      ]
        .filter(Boolean)
        .map(
          (el) =>
            `${el.tagName.toLowerCase()}.${String(el.className || "").slice(0, 30)}:${getComputedStyle(el).display}`,
        )
        .join(" < "),
      rodape: elo(document.querySelector(".site-footer")),
      conteudoRodape: elo(document.querySelector(".site-footer-content")),
      detalhes: elo(document.getElementById("acessoTecnico")),
      conteudo: elo(document.getElementById("conteudoAssistencia")),
      nav: elo(document.querySelector(".mode-switch")),
      grade: elo(grade),
      faixaPai: String(faixa.parentElement?.className || ""),
      gradePai: String(grade.parentElement?.className || ""),
      faixaBottom: Math.round(faixa.getBoundingClientRect().bottom),
      viewport: innerHeight,
      scrollY: Math.round(scrollY),
    };
  });
  expect(
    medicao.faixaBottom,
    `cadeia do menu: ${JSON.stringify(medicao)}`,
  ).toBeLessThanOrEqual(medicao.viewport);
  const geometry = await page.evaluate(() => {
    const rect = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, width: r.width, height: r.height };
    };
    return {
      faixa: rect("#menuAssistenciaDescricao"),
      novo: rect("#btnNovoAtendimento"),
      estoque: rect("#btnModoEstoque"),
      versao: rect(".site-footer-versao"),
      sobre: rect("#btnSobreF5Tec"),
      sair: rect("#sairAssistencia"),
      viewport: { width: innerWidth, height: innerHeight },
    };
  });
  expect(geometry.faixa.y).toBeGreaterThanOrEqual(0);
  expect(geometry.faixa.y + geometry.faixa.height).toBeLessThanOrEqual(
    geometry.viewport.height,
  );
  for (const chave of ["novo", "estoque", "versao", "sobre", "sair"]) {
    if (geometry[chave])
      expect(
        sobrepoe(geometry.faixa, geometry[chave]),
        `faixa sobre ${chave}`,
      ).toBe(false);
  }
});

test("item 3: balão do Teczinho troca o texto por painel (Quadro, Calendário, Início)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrirCliente(page);
  await page.locator("#cliente").fill("Pessoa fictícia dos painéis");
  await abrirMenu(page);
  await page.locator("#btnModoQuadro").click();
  await page.locator("#btnModoQuadro").click();
  await expect(page.locator("#teczinhoFala")).toContainText("Quadro");
  await page.locator("#voltarMenuAssistencia").click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-menu-assistencia",
    "",
  );
  await page.locator("#btnModoCalendario").click();
  await page.locator("#btnModoCalendario").click();
  await expect(page.locator("#teczinhoFala")).toContainText("Calendário");
  await page.locator("#voltarMenuAssistencia").click();
  await page.locator("#btnModoInicio").click();
  await page.locator("#btnModoInicio").click();
  await expect(page.locator("#teczinhoFala")).toContainText("Início");
  const fonte = await page.evaluate(
    () => document.getElementById("flowHelp")?.textContent || "",
  );
  expect(fonte).toContain("Início");
});

test("item 4: Acesso Restrito sem erro antes de tentativa inválida real", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrirCliente(page);
  await page.locator("#acessoTecnico > summary").click();
  await page.locator("#entrarAssistencia").click();
  await expect(page.locator("#dialogAcessoProtegido")).toBeVisible();
  await expect(page.locator("#erroSenhaAbas")).toBeHidden();
  // Enviar vazio não é tentativa: nenhum erro falso.
  await page.locator("#formAcessoProtegido button[type=submit]").click();
  await expect(page.locator("#erroSenhaAbas")).toBeHidden();
  // Tentativa inválida de verdade: erro aparece.
  await page.locator("#senhaAbas").fill("senha-errada-ficticia");
  await page.locator("#formAcessoProtegido button[type=submit]").click();
  await expect(page.locator("#erroSenhaAbas")).toBeVisible();
  // Digitar limpa o erro na hora.
  await page.locator("#senhaAbas").pressSequentially("x");
  await expect(page.locator("#erroSenhaAbas")).toBeHidden();
  // Fechar e reabrir: nasce limpo.
  await page.locator("#cancelarSenha").click();
  await expect(page.locator("#dialogAcessoProtegido")).toBeHidden();
  await page.locator("#entrarAssistencia").click();
  await expect(page.locator("#dialogAcessoProtegido")).toBeVisible();
  await expect(page.locator("#erroSenhaAbas")).toBeHidden();
});

test("item 5: sessão técnica sobrevive ao Novo Atendimento e à navegação", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrirCliente(page);
  await page.locator("#cliente").fill("Pessoa fictícia da sessão");
  await abrirMenu(page);
  await page.locator("#btnNovoAtendimento").click();
  await page.locator("#btnNovoAtendimento").click();
  await page
    .locator("#dialogoBotoes button")
    .filter({ hasText: "Sim, reiniciar" })
    .click();
  await expect(page.locator("#flowTitle")).toBeVisible();
  await expect(page.locator("#dialogAcessoProtegido")).toBeHidden();
  // Voltar à técnica sem senha de novo (botão fixo "Menu" da sessão aberta).
  await page.locator("#voltarMenuAssistencia").click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-menu-assistencia",
    "",
  );
  await page.locator("#btnModoQuadro").click();
  await page.locator("#btnModoQuadro").click();
  await expect(page.locator("#dialogAcessoProtegido")).toBeHidden();
  await expect(page.locator("#btnModoQuadro")).toHaveAttribute(
    "aria-selected",
    "true",
  );
  // Recarregar mantém a sessão local (sem pedir senha).
  await page.reload();
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#dialogAcessoProtegido")).toBeHidden();
  await expect(page.locator("#btnModoQuadro")).toBeVisible();
});

test("item 6: assistida extrai nome do começo do texto; diálogo sem corte", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await abrirCliente(page);
  await page.locator("#cliente").fill("Pessoa fictícia da assistida");
  await abrirMenu(page);
  await page.locator("#btnModoInicio").evaluate((e) => e.click());
  await page.getByRole("button", { name: "Criar OS assistida" }).click();
  const dialogo = page.locator(".assistida-dialog");
  await expect(dialogo).toBeVisible();
  const dentro = async () => {
    const box = await dialogo.boundingBox();
    const vp = page.viewportSize();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1);
    expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1);
  };
  await dentro();
  await expect(
    page.getByRole("button", { name: "Falar descrição" }),
  ).toBeVisible();
  await expect(page.getByLabel(/Foto do aparelho/)).toBeAttached();
  await page
    .locator("#assistidaTexto")
    .fill("Maria Exemplo — (51) 99999-0001, iPhone 12, tela trincada");
  await page.getByRole("button", { name: "Extrair campos do texto" }).click();
  await expect(page.locator("#assistidaNome")).toHaveValue("Maria Exemplo");
  await expect(page.locator("#assistidaTelefone")).toHaveValue(
    "(51) 99999-0001",
  );
  await expect(page.locator("#assistidaMarca")).toHaveValue("Apple");
  await expect(page.locator("#assistidaModelo")).toHaveValue("iPhone 12");
  await expect(page.locator("#assistidaDefeito")).toHaveValue("tela trincada");
  await dentro();
  // Editar antes de salvar continua possível; cancelar não salva nada.
  await page.locator("#assistidaNome").fill("Maria Exemplo Revisada");
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialogo).toBeHidden();
  // No computador o diálogo também não encosta nas bordas.
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("button", { name: "Criar OS assistida" }).click();
  await expect(dialogo).toBeVisible();
  await dentro();
  await page.getByRole("button", { name: "Cancelar" }).click();
});

test("item 7: Revisar respostas abre no topo, título visível", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  test.setTimeout(120000);
  await abrirCliente(page);
  const valores = {
    cliente: "Cliente fictício da revisão",
    cpf: "0",
    telefone: "51999990000",
    marca: "Marca QA",
    modelo: "Modelo QA",
    cor: "Preto",
    senha: "0000",
    defeito: "Não liga QA",
  };
  for (let i = 0; i < 40; i++) {
    const atual = page.locator("[data-flow-current]");
    for (const campo of await atual
      .locator(
        "input:not([type=radio]):not([type=checkbox]):not([type=file]),textarea",
      )
      .all()) {
      const id = await campo.getAttribute("id");
      if (valores[id]) await campo.fill(valores[id]);
    }
    for (const campo of await atual.locator("select").all())
      await campo.selectOption(
        (await campo.getAttribute("id")) === "tipo" ? "Smartphone" : "Não",
      );
    const nomes = await atual
      .locator("input[type=radio]")
      .evaluateAll((es) => [...new Set(es.map((e) => e.name))]);
    for (const nome of nomes) {
      const radios = atual.locator(`input[name="${nome}"]`);
      const nao = atual.locator(`input[name="${nome}"][value="Não"]`);
      await ((await nao.count()) ? nao : radios.first()).check();
    }
    if (await atual.locator("#aceiteTermos").count())
      await atual.locator("#aceiteTermos").check();
    if (await page.locator("#flowNext").isHidden()) break;
    await page.locator("#flowNext").click();
  }
  await expect(page.locator(".btn-submit")).toContainText("Revisar respostas");
  await page.locator(".btn-submit").click();
  const revisao = page.locator("#flowRevisao");
  await expect(revisao).toBeVisible();
  const medidas = await page.evaluate(() => {
    const dlg = document.getElementById("flowRevisao");
    const titulo = document.getElementById("flowRevisaoTitulo");
    const d = dlg.getBoundingClientRect();
    const t = titulo.getBoundingClientRect();
    return {
      rolagem: dlg.scrollTop,
      tituloTopo: t.top - d.top,
      dentroDaViewport: t.top >= 0 && t.bottom <= innerHeight,
    };
  });
  expect(medidas.rolagem).toBe(0);
  expect(medidas.tituloTopo).toBeGreaterThanOrEqual(0);
  expect(medidas.tituloTopo).toBeLessThan(120);
  expect(medidas.dentroDaViewport).toBe(true);
});
