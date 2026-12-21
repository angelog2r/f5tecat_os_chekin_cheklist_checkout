const { test, expect } = require("@playwright/test");

test("estilo inicial continua escuro quando as folhas externas ainda não chegaram", async ({
  page,
}) => {
  await page.route("**/*.css*", (route) => route.abort());
  await page.goto("./?sem-instrumentacao=1");
  const cores = await page.evaluate(() => {
    const corpo = getComputedStyle(document.body);
    const cartao = getComputedStyle(document.getElementById("blocoDadosOS"));
    return {
      fundo: corpo.backgroundColor,
      texto: corpo.color,
      cartao: cartao.backgroundColor,
      folhasCriticas: document.querySelectorAll("style[data-critical]").length,
    };
  });
  expect(cores).toEqual({
    fundo: "rgb(8, 13, 17)",
    texto: "rgb(224, 236, 239)",
    cartao: "rgb(16, 25, 31)",
    folhasCriticas: 1,
  });
});
