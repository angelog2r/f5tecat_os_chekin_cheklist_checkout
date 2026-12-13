import { totalItemOS } from "./itens-orcamento.mjs?v=15";
import { saldoClienteOS } from "./financeiro.mjs?v=15";
export function gerarCSV(linhas) {
  const celula = (valor) => {
    let texto = String(valor ?? "");
    // Células são dados, nunca fórmulas executáveis ao abrir no Excel/Calc.
    if (/^[\s]*[=+@-]/.test(texto) || /^[\t\r\n]/.test(texto))
      texto = "'" + texto;
    return '"' + texto.replaceAll('"', '""') + '"';
  };
  return (
    "\ufeff" + linhas.map((linha) => linha.map(celula).join(";")).join("\r\n")
  );
}
export function planilhaHistorico(ordens) {
  return gerarCSV([
    [
      "OS",
      "Cliente",
      "Telefone",
      "Tipo",
      "Marca",
      "Modelo",
      "Cor",
      "Status",
      "Prazo",
      "Total registrado (R$)",
      "Pago pelo cliente (R$)",
      "Falta pagar (R$)",
      "Forma da quitação",
      "Data da quitação",
      "Repasse previsto",
      "Repasse efetivo (R$)",
    ],
    ...ordens.map((os) => {
      const saldo = saldoClienteOS(os);
      return [
        os.numero,
        os.cliente?.nome,
        os.cliente?.telefone,
        os.aparelho?.tipo,
        os.aparelho?.marca,
        os.aparelho?.modelo,
        os.aparelho?.cor,
        os.status,
        os.operacao?.prazo,
        saldo.totalCentavos === null
          ? ""
          : (saldo.totalCentavos / 100).toFixed(2).replace(".", ","),
        (saldo.pagoCentavos / 100).toFixed(2).replace(".", ","),
        saldo.faltaCentavos === null
          ? ""
          : (saldo.faltaCentavos / 100).toFixed(2).replace(".", ","),
        os.financeiro?.quitacao?.forma,
        os.financeiro?.quitacao?.data,
        os.financeiro?.quitacao?.repassePrevisto,
        os.financeiro?.repasse
          ? (os.financeiro.repasse.centavos / 100).toFixed(2).replace(".", ",")
          : "",
      ];
    }),
  ]);
}
export function planilhaItens(ordens) {
  return gerarCSV([
    [
      "OS",
      "Categoria",
      "Descrição",
      "Quantidade",
      "Preço unitário (R$)",
      "Desconto na linha (R$)",
      "Total líquido da linha (R$)",
      "Selecionado",
    ],
    ...ordens.flatMap((os) =>
      (os.registros || []).map((r) => [
        os.numero,
        r.categoria,
        r.descricao,
        r.quantidade,
        Number(r.valor).toFixed(2).replace(".", ","),
        Number(r.desconto || 0)
          .toFixed(2)
          .replace(".", ","),
        totalItemOS(r).toFixed(2).replace(".", ","),
        r.selecionado === false ? "Não" : "Sim",
      ]),
    ),
  ]);
}
export function planilhaFinanceiro(resumo) {
  return gerarCSV([
    [
      "Data",
      "Tipo",
      "Valor efetivo (R$)",
      "Forma",
      "Categoria",
      "Vínculo",
      "Observação",
      "Origem",
    ],
    ...resumo.lancamentos.map((l) => [
      l.data,
      l.tipo,
      (l.centavos / 100).toFixed(2).replace(".", ","),
      l.forma,
      l.categoria,
      l.vinculo,
      l.observacao,
      l.origem,
    ]),
  ]);
}
