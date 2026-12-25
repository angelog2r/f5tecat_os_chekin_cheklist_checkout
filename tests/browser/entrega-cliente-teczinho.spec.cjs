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
  // Voltar à técnica sem senha de novo.
  await page.locator("#acessoTecnico > summary").click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-menu-assistencia",
    "",
  );
  await page.locator("#btnModoQuadro").click();
  await page.locator("#btnModoQuadro").click();
  await expect(page.locator("#dialogAcessoProtegido")).toBeHidden();
  await expect(page.locator("#conteudoAssistencia")).toBeVisible();
  // Recarregar mantém a sessão local (sem pedir senha).
  await page.reload();
  await page.waitForFunction(() => window.F5TECBoot);
  await page.keyboard.press("Escape");
  await expect(page.locator("#dialogAcessoProtegido")).toBeHidden();
  await expect(page.locator("#conteudoAssistencia")).toBeVisible();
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
  await abrirCliente(page);
  for (let i = 0; i < 40; i++) {
    await page.evaluate(() => {
      const roots = [
        ...document.querySelectorAll("[data-flow-current]"),
      ].filter((el) => el.offsetParent !== null || el.getClientRects().length);
      const scopes = roots.length
        ? roots
        : [document.getElementById("painelCliente")];
      for (const root of scopes) {
        for (const el of root.querySelectorAll("input, select, textarea")) {
          if (
            el.disabled ||
            ["hidden", "file", "button", "submit"].includes(el.type)
          )
            continue;
          if (el.type === "radio") {
            const first = root.querySelector(
              `input[type="radio"][name="${el.name}"]:not(:disabled)`,
            );
            if (first && !first.checked) first.click();
            continue;
          }
          if (el.type === "checkbox") {
            if (el.required && !el.checked) el.click();
            continue;
          }
          if (el.tagName === "SELECT") {
            if (!el.value) {
              const opt = [...el.options].find((o) => o.value);
              if (opt) {
                el.value = opt.value;
                el.dispatchEvent(new Event("change", { bubbles: true }));
              }
            }
            continue;
          }
          if (!el.value) {
            const valor =
              el.type === "date"
                ? "2030-01-01"
                : el.type === "tel"
                  ? "(51) 99999-0001"
                  : el.type === "number"
                    ? "1"
                    : el.type === "password"
                      ? "0000"
                      : "Fictício teste";
            el.value = valor;
            el.dispatchEvent(new Event("input", { bubbles: true }));
            el.dispatchEvent(new Event("change", { bubbles: true }));
          }
        }
      }
    });
    const proximo = page.locator("#flowNext");
    if (!(await proximo.isVisible())) break;
    await proximo.click();
    await page.waitForTimeout(250);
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
