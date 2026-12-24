const { test, expect } = require("@playwright/test");
const { fecharSobre } = require("../helpers/sobre.cjs");
const fs = require("node:fs");
const foto =
  "data:image/jpeg;base64," +
  fs.readFileSync("tests/fixtures/photo-probe.jpg").toString("base64");
for (const ambiente of ["./", "./dark-tech/"])
  for (const formato of ["a4", "58mm"])
    test(`Comprovante solicitado ${formato}: PDF real e compartilhamento explícito em ${ambiente}`, async ({
      page,
    }) => {
      const erros = [];
      let downloads = 0;
      page.on("pageerror", (e) => erros.push(e.message));
      page.on("download", () => downloads++);
      await page.route("https://**/*", (r) => r.abort());
      await page.goto(ambiente);
      await page.waitForFunction(() => window.__f5guia);
      await fecharSobre(page);
      await page.evaluate((foto) => {
        setHistorico([
          {
            numero: "2026-0001",
            status: "Agendamento de Entrega",
            cliente: { nome: "Cliente sintético", telefone: "(51) 99999-0000" },
            aparelho: {
              tipo: "PC / Notebook",
              marca: "Teste",
              modelo: "Modelo",
            },
            diagnostico: { statusReparo: "Aprovado" },
            pagamento: { forma: "PIX", total: 100 },
            registros: [
              {
                id: 1,
                categoria: "Serviço",
                descricao: "Serviço realizado",
                quantidade: 1,
                valor: 100,
              },
            ],
            workflow: {
              confirmacaoRecebimentoExplicita: true,
              aparelhoRecebido: true,
            },
            checkout: {
              financeiroAprovado: true,
              laudoSaidaEnviado: true,
              aparelhoTestado: true,
              servicosRealizados: "Serviço realizado",
              tipoEntregaFinal: "Retirada na loja",
              dataHoraAgendamento: "2027-01-15T10:00",
              respostaAgendamentoEntrega: "Sim",
            },
            checklist: {
              perfil: "pc",
              hw: Object.fromEntries(
                Array.from({ length: 19 }, (_, i) => [`hw_${i}`, "OK"]),
              ),
              out: Object.fromEntries(
                Array.from({ length: 19 }, (_, i) => [`out_${i}`, "OK"]),
              ),
            },
            fotos: {
              checkin: [foto],
              checkout: [foto],
              indices: {
                checkin: { fotoEntrada1: 0, fotoEntrada2: 0 },
                checkout: { fotoSaida1: 0, fotoSaida2: 0, fotoSaida7: 0 },
              },
            },
          },
        ]);
        carregarOSNoFormulario("2026-0001");
        alternarModo("checkout", true);
        window.__mensagens = [];
        window.__conversas = [];
        window.__shares = [];
        reservarJanelaWhatsApp = () => null;
        enviarMensagemComFotos = async (n, msg) => {
          window.__mensagens.push(msg);
          return true;
        };
        abrirWhatsApp = (url) => {
          window.__conversas.push(url);
          return true;
        };
        Object.defineProperty(navigator, "canShare", {
          configurable: true,
          value: () => true,
        });
        Object.defineProperty(navigator, "share", {
          configurable: true,
          value: async (dados) => {
            const ativo = navigator.userActivation.isActive;
            const arquivo = dados.files[0],
              bytes = await arquivo.arrayBuffer();
            const texto = new TextDecoder().decode(bytes);
            window.__shares.push({
              ativo,
              nome: arquivo.name,
              tipo: arquivo.type,
              tamanho: arquivo.size,
              cabecalho: texto.slice(0, 5),
              largura: Number(
                texto.match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)/)?.[1],
              ),
              text: dados.text,
            });
          },
        });
        __f5guia.revelar(
          document.querySelector('input[name="solicitacaoPDF"]'),
        );
      }, foto);
      await expect(
        page.locator('input[name="solicitacaoPDF"]:checked'),
      ).toHaveCount(0);
      await expect(page.locator("#formatoComprovantePDF")).toBeDisabled();
      await page.locator('input[name="solicitacaoPDF"][value="Não"]').check();
      await expect(page.locator("#formatoComprovantePDF")).toBeHidden();
      await page.locator('input[name="solicitacaoPDF"][value="Sim"]').check();
      await expect(page.locator("#formatoComprovantePDF")).toHaveValue("");
      await page.locator("#formatoComprovantePDF").selectOption(formato);
      await page.locator(".btn-submit").click();
      await expect(page.locator("#statusComprovantePDF")).toContainText(
        "pronto — OS 2026-0001",
      );
      expect(await page.evaluate(() => window.__shares.length)).toBe(0);
      expect(downloads).toBe(0);
      expect(
        await page.evaluate(() => getHistorico()[0].checkout.solicitacaoPDF),
      ).toBe("Sim");
      expect(
        await page.evaluate(
          () => getHistorico()[0].checkout.formatoComprovantePDF,
        ),
      ).toBe(formato);
      expect(await page.evaluate(() => window.__mensagens[0])).toContain(
        "disponível em PDF, nos formatos A4 ou 58 mm",
      );
      await page.evaluate(() => enviarTermosCompletosWhatsApp());
      await expect(page.locator("#blocoHistorico")).toBeVisible();
      await expect(
        page.locator("#btnCompartilharComprovantePDF"),
      ).toBeVisible();
      await page.locator("#btnCompartilharComprovantePDF").click();
      await expect
        .poll(() => page.evaluate(() => window.__shares.length))
        .toBe(1);
      const pdf = await page.evaluate(() => window.__shares[0]);
      expect(pdf.ativo).toBe(true);
      expect(pdf.cabecalho).toBe("%PDF-");
      expect(pdf.tipo).toBe("application/pdf");
      expect(pdf.tamanho).toBeGreaterThan(1000);
      expect(pdf.nome).toBe(
        `F5Tec_OS_2026-0001_${formato === "a4" ? "A4" : "58mm"}.pdf`,
      );
      expect(pdf.largura).toBeCloseTo(
        ((formato === "a4" ? 210 : 58) * 72) / 25.4,
        1,
      );
      expect(pdf.text).toContain("2026-0001");
      await expect(page.locator("#statusComprovantePDF")).toContainText(
        "não confirma a entrega",
      );
      await page.evaluate(() =>
        Object.defineProperty(navigator, "share", {
          configurable: true,
          value: async () => {
            throw new DOMException("cancelado", "AbortError");
          },
        }),
      );
      await page.locator("#btnCompartilharComprovantePDF").click();
      await expect(page.locator("#statusComprovantePDF")).toContainText(
        "cancelado",
      );
      expect(downloads).toBe(0);
      await page.evaluate(() =>
        Object.defineProperty(navigator, "canShare", {
          configurable: true,
          value: () => false,
        }),
      );
      await page.locator("#btnCompartilharComprovantePDF").click();
      await expect(page.locator("#statusComprovantePDF")).toContainText(
        "não anexa o arquivo",
      );
      const download = page.waitForEvent("download");
      await page.locator("#btnBaixarComprovantePDF").click();
      const arquivo = await download;
      expect(
        fs
          .readFileSync(await arquivo.path())
          .subarray(0, 5)
          .toString(),
      ).toBe("%PDF-");
      await page.evaluate(
        () => (document.getElementById("telefone").value = "(11) 98888-1111"),
      );
      await page.locator("#btnAbrirWhatsAppComprovantePDF").click();
      expect(
        await page.evaluate(() => new URL(window.__conversas.at(-1)).pathname),
      ).toBe("/5551999990000");
      expect(await page.evaluate(() => window.__mensagens.length)).toBe(1);
      expect(await page.evaluate(() => getHistorico()[0].status)).toBe(
        "Concluído",
      );
      expect(erros).toEqual([]);
    });
